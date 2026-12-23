import { describe, expect, it } from 'vitest';
import { BOSS, ITEM, PLAYER } from '../src/game/config';
import type { Enemy } from '../src/game/entities';
import { Game, type LevelReason } from '../src/game/game';
import type { UpgradeId } from '../src/game/build';

const DT = 1 / 60;

function resolveLevel(g: Game): void {
  if (g.state !== 'levelup') return;
  const choices = (g as unknown as { choices: UpgradeId[] }).choices;
  g.chooseUpgrade(choices[0]);
}

function stepBot(
  g: Game,
  seconds: number,
  steer: (t: number) => [number, number],
  hpFloor = 999,
): void {
  const n = Math.round(seconds / DT);
  for (let i = 0; i < n; i++) {
    resolveLevel(g);
    if (g.state !== 'playing') return;
    if (g.player.hp < hpFloor) g.player.hp = hpFloor;
    const [dx, dy] = steer(i * DT);
    g.setMove(dx, dy);
    g.update(DT);
  }
}

const loopSteer = (t: number): [number, number] => {
  const c = t % 4;
  if (c < 1.5) return [1, 0];
  if (c < 2) return [0, 1];
  if (c < 3) return [-1, 0];
  return [0, -1];
};

function makeBoss(
  kind: 'moleking' | 'crowking',
  x: number,
  y: number,
  extra: Partial<Enemy> = {},
): Enemy {
  return {
    id: 777,
    kind,
    x,
    y,
    r: kind === 'moleking' ? BOSS.moleking.radius : BOSS.crowking.radius,
    angle: Math.PI,
    emerge: 0,
    stun: 0,
    phase: 0,
    dead: false,
    boss: true,
    bossPhase: 1,
    slamT: 99,
    hp: 20,
    maxHp: 20,
    mode: 'rest',
    modeT: 99,
    cd: 99,
    biteCd: 0,
    hitFlash: 0,
    ...extra,
  };
}

describe('大 Boss（P0）', () => {
  it('第一只 Boss 在约 30 秒到来：鼹鼠王，血量 64（baseHp）', () => {
    const g = new Game();
    g.start();
    let t = 0;
    while (g.snapshot().boss === null && t < BOSS.first + 4) {
      stepBot(g, 0.1, loopSteer);
      t += 0.1;
    }
    const s = g.snapshot();
    expect(s.boss).not.toBeNull();
    expect(s.boss!.kind).toBe('moleking');
    expect(s.boss!.name).toBe(BOSS.moleking.name);
    expect(s.boss!.maxHp).toBe(BOSS.baseHp);
    expect(s.boss!.hp).toBe(BOSS.baseHp);
    expect(s.boss!.phase).toBe(1);
    expect(g.bossSpawned).toBe(1);
    expect(s.time).toBeGreaterThanOrEqual(BOSS.first - 0.05);
    expect(s.time).toBeLessThan(BOSS.first + 3.5);
    expect(s.bossTimer).toBeCloseTo(
      Math.max(BOSS.intervalMin, BOSS.interval - s.time * BOSS.intervalRamp),
      1,
    );
  });

  it('第二只 Boss 换成鸦王，血量 64+28=92', () => {
    const g = new Game();
    g.start();
    g.player.hp = 999;
    const forceTimer = (v: number): void => {
      (g as unknown as { bossTimer: number }).bossTimer = v;
    };
    forceTimer(0.01);
    stepBot(g, 0.1, () => [0, 0]);
    expect(g.snapshot().boss?.kind).toBe('moleking');
    g.enemies = [];
    forceTimer(0.01);
    stepBot(g, 0.1, () => [0, 0]);
    const s = g.snapshot();
    expect(s.boss?.kind).toBe('crowking');
    expect(s.boss?.name).toBe(BOSS.crowking.name);
    expect(s.boss?.maxHp).toBe(BOSS.baseHp + BOSS.hpStep);
    expect(s.boss?.hp).toBe(BOSS.baseHp + BOSS.hpStep);
    expect(g.bossSpawned).toBe(2);
  });

  it('回旋剪能持续磨 Boss；打死后掉苹果+随机道具+12 草屑，并给一次宝箱选卡', () => {
    const levels: LevelReason[] = [];
    const g = new Game({ onLevelUp: (_lv, _c, reason) => levels.push(reason) });
    g.start();
    g.player.hp = 999;
    g.enemies.push(makeBoss('moleking', 56, 0, { hp: 8, maxHp: 8 }));
    let guard = 0;
    while (g.bossKills === 0 && guard < 60 * 6) {
      g.update(DT);
      guard += 1;
    }
    expect(g.bossKills).toBe(1);
    const s = g.snapshot();
    expect(s.boss).toBeNull();
    expect(s.kills).toBe(0); // Boss 不混进普通击杀
    expect(s.state).toBe('levelup');
    expect(levels).toEqual(['chest']);
    expect(g.items).toHaveLength(2);
    expect(g.items.map((it) => it.kind)).toContain('apple');
    expect(g.pickups.length).toBeGreaterThanOrEqual(BOSS.dropPickups);
  });

  it('毛球能炸伤 Boss，在范围内可补刀击杀', () => {
    const g = new Game();
    g.start();
    g.player.hp = 999;
    g.enemies.push(makeBoss('crowking', 60, 0, { hp: 30, maxHp: 92 }));
    g.items.push({
      id: 901,
      kind: 'woolbomb',
      x: g.player.x,
      y: g.player.y,
      age: 0,
      ttl: ITEM.ttl,
      phase: 0,
      dead: false,
    });
    g.update(DT);
    const s = g.snapshot();
    expect(s.boss).toBeNull();
    expect(s.bossKills).toBe(1);
    expect(s.itemsUsed).toBe(1);
    expect(s.state).toBe('levelup');
  });

  it('称号：敢顶大的让所有伤害打 Boss ×1.3；草原老油条让 Boss 出场血量 ×0.75', () => {
    const g = new Game();
    g.setTitle('boss_challenger');
    g.start();
    const boss = makeBoss('moleking', 400, 0, { hp: 100, maxHp: 100 });
    g.enemies.push(boss);
    (g as unknown as { damageBoss: (e: Enemy, d: number) => void }).damageBoss(boss, 10);
    expect(boss.hp).toBeCloseTo(100 - 13, 5);

    const g2 = new Game();
    g2.setTitle('boss_tyrant');
    g2.start();
    g2.player.hp = 999;
    (g2 as unknown as { bossTimer: number }).bossTimer = 0.01;
    g2.update(DT);
    const s = g2.snapshot();
    expect(s.boss?.maxHp).toBe(Math.max(12, Math.round(BOSS.baseHp * 0.75)));
  });

  it('鼹鼠王半血进入二阶段「暴怒」：提示、砸地预警圈与砸中掉心', () => {
    const toasts: string[] = [];
    const g = new Game({ onToast: (t) => toasts.push(t) });
    g.start();
    g.player.hp = PLAYER.maxHpBase;
    g.player.invuln = 0;
    const boss = makeBoss('moleking', 300, 0, { hp: 64, maxHp: 64, bossPhase: 1 });
    g.enemies.push(boss);
    (g as unknown as { damageBoss: (e: Enemy, d: number) => void }).damageBoss(boss, 32);
    expect(boss.hp).toBe(32);
    expect(boss.bossPhase).toBe(2);
    expect(g.snapshot().boss?.phase).toBe(2);
    expect(toasts.some((t) => t.includes('暴走'))).toBe(true);
    expect(BOSS.moleking.p2.dashSpeed).toBeGreaterThan(BOSS.moleking.dashSpeed);
    expect(BOSS.moleking.p2.cd).toBeLessThan(BOSS.moleking.cd);

    boss.slamT = 0.05;
    g.update(DT * 4);
    expect(g.slams.length).toBe(BOSS.moleking.p2.slamCount);
    g.slams = [];
    const hp0 = g.player.hp;
    g.slams.push({
      id: 999,
      x: g.player.x,
      y: g.player.y,
      r: BOSS.moleking.p2.slamRadius,
      t: 0.01,
      delay: BOSS.moleking.p2.slamDelay,
      dead: false,
    });
    g.update(DT);
    expect(g.player.hp).toBe(hp0 - 1);
    expect(g.hits).toBe(1);
    expect(g.slams.length).toBe(0);
  });
});
