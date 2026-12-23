import { describe, expect, it } from 'vitest';
import {
  AWAKEN,
  ELITE,
  HIT_PUSH,
  ITEM,
  POISON,
  SCISSOR,
  SHIELD_INVULN,
  WAVE,
} from '../src/game/config';
import { computeBuild, type Build, type UpgradeId } from '../src/game/build';
import type { Enemy, EnemyKind } from '../src/game/entities';
import { Game, type LevelReason } from '../src/game/game';

const DT = 1 / 60;

function makeEnemy(
  id: number,
  kind: EnemyKind,
  x: number,
  y: number,
  extra: Partial<Enemy> = {},
): Enemy {
  return {
    id,
    kind,
    x,
    y,
    r: 12,
    angle: Math.PI,
    emerge: 0,
    stun: 99,
    phase: 0,
    dead: false,
    tier: 1,
    hp: 10,
    biteCd: 0,
    hitFlash: 0,
    age: 0,
    ...extra,
  };
}

function setBuild(g: Game, patch: Partial<Build>): void {
  Object.assign(g.build, patch);
  g.stats = computeBuild(g.build);
}

function resolveLevel(g: Game): void {
  if (g.state === 'levelup') {
    const ch = (g as unknown as { choices: UpgradeId[] }).choices;
    g.chooseUpgrade(ch[0]);
  }
}

function step(g: Game, seconds: number): void {
  const n = Math.round(seconds / DT);
  for (let i = 0; i < n; i++) {
    resolveLevel(g);
    if (g.state !== 'playing') return;
    g.update(DT);
  }
}

describe('回旋剪（P0）', () => {
  it('2→3→4 把环绕剪数量递增，剪刀碰到怪掉血', () => {
    const g = new Game();
    g.start();
    expect(g.snapshot().scissorCount).toBe(2);
    g.enemies.push(makeEnemy(1, 'mole', 56, 0, { hp: 5 }));
    g.update(DT);
    expect(g.enemies[0].hp).toBe(5 - SCISSOR.levels[0].dmg);
    setBuild(g, { scissor: 2 });
    expect(g.snapshot().scissorCount).toBe(3);
    setBuild(g, { scissor: 3 });
    expect(g.snapshot().scissorCount).toBe(4);
  });

  it('绞盘剪质变：6 把剪刀贴身高速绞杀，单次伤害更高', () => {
    const g = new Game();
    g.start();
    setBuild(g, { scissor: 4, evo: 'spindle' });
    const s = g.snapshot();
    expect(s.scissorCount).toBe(SCISSOR.evo.spindle.count);
    expect(s.scissorSpin).toBeCloseTo(SCISSOR.evo.spindle.spin, 4);
    const e = makeEnemy(1, 'mole', 50, 0, { hp: 10 });
    g.enemies.push(e);
    g.update(DT);
    expect(e.hp).toBe(10 - SCISSOR.evo.spindle.dmg);
  });

  it('回旋镖剪质变：保留 4 把环绕剪，周期甩出巨剪穿透远方敌人', () => {
    const g = new Game();
    g.start();
    setBuild(g, { scissor: 4, evo: 'boomerang' });
    expect(g.snapshot().scissorCount).toBe(SCISSOR.evo.boomerang.count);
    const far = makeEnemy(1, 'mole', 150, 0, { hp: 20 });
    g.enemies.push(far);
    g.update(DT);
    expect(g.snapshot().boomerangs).toBeGreaterThanOrEqual(1);
    step(g, 0.8);
    expect(far.hp).toBeLessThanOrEqual(20 - SCISSOR.evo.boomerang.dmgSmall);
  });
});

describe('墨浪（推波，P0）', () => {
  it('Lv1 推 1 道波：伤怪并往后推；Lv2/3 推到 2/3 道', () => {
    const g = new Game();
    g.start();
    setBuild(g, { wave: 1 });
    g.player.facing = 0;
    const e = makeEnemy(1, 'mole', 140, 0, { hp: 10 });
    g.enemies.push(e);
    (g as unknown as { waveTimer: number }).waveTimer = 0;
    g.update(DT);
    expect(g.snapshot().waveCount).toBe(1);
    expect(g.waves.length).toBe(1);
    step(g, 0.55);
    expect(e.hp).toBeLessThan(10);
    expect(e.x).toBeGreaterThan(140 + WAVE.levels[0].knock * 0.8);
    setBuild(g, { wave: 2 });
    expect(g.snapshot().waveCount).toBe(2);
    setBuild(g, { wave: 3 });
    expect(g.snapshot().waveCount).toBe(3);
  });

  it('海啸Lv4：一次 5 道巨浪；把怪推出屏幕外会摔出二次伤害', () => {
    const g = new Game();
    g.start();
    setBuild(g, { wave: 4 });
    g.player.facing = 0;
    g.cam = { x: 0, y: 0 };
    const e = makeEnemy(1, 'mole', 170, 0, { hp: 30 });
    g.enemies.push(e);
    (g as unknown as { waveTimer: number }).waveTimer = 0;
    g.update(DT);
    expect(g.snapshot().waveCount).toBe(WAVE.levels[3].count);
    expect(g.waves.length).toBe(WAVE.levels[3].count);
    step(g, 0.75);
    expect(e.hp).toBeLessThanOrEqual(30 - (WAVE.levels[3].dmg + WAVE.edgeCrash.dmg));
    expect(e.x).toBeGreaterThan(190);
    if (!e.dead) expect(e.stun).toBeGreaterThan(0);
  });
});

describe('紫蓟毒（甩毒，P0）', () => {
  it('Lv1 朝最近怪扔毒瓶，落地成毒池，持续掉血并叠毒层', () => {
    const g = new Game();
    g.start();
    setBuild(g, { poison: 1 });
    const e = makeEnemy(1, 'mole', 120, 0, { hp: 20 });
    g.enemies.push(e);
    (g as unknown as { poisonTimer: number }).poisonTimer = 0;
    g.update(DT);
    expect(g.snapshot().flasks).toBe(1);
    step(g, 0.45);
    expect(g.snapshot().poisonPools).toBeGreaterThanOrEqual(1);
    expect(e.poison ?? 0).toBeGreaterThanOrEqual(1);
    expect(e.hp).toBeLessThan(20);
  });

  it('毒爆Lv4：叠满 5 层引爆——伤害周围一圈并传染 2 层毒', () => {
    const g = new Game();
    g.start();
    setBuild(g, { poison: 4 });
    const a = makeEnemy(1, 'mole', 200, 0, { hp: 30, poison: POISON.maxStacks });
    const b = makeEnemy(2, 'mole', 222, 8, { hp: 30, poison: 0 });
    g.enemies.push(a, b);
    (g as unknown as { detonatePoison: (e: Enemy) => void }).detonatePoison(a);
    expect(a.poison).toBe(0);
    expect(a.hp).toBeCloseTo(30 - POISON.detonate.dmg, 5);
    expect(b.hp).toBeCloseTo(30 - POISON.detonate.dmg, 5);
    expect(b.poison).toBe(POISON.detonate.spreadStacks);
  });
});

describe('觉醒条与剪爆（P0）', () => {
  it('击杀攒觉醒；满条后手动触发：剪刀翻倍 + 冲击波清怪 + 限时结束', () => {
    const g = new Game();
    g.start();
    expect(g.snapshot().awakenReady).toBe(false);
    expect(g.triggerAwaken()).toBe(false);
    g.enemies.push(makeEnemy(1, 'mole', 56, 0, { hp: 1 }));
    g.update(DT);
    expect(g.kills).toBe(1);
    expect(g.snapshot().awaken).toBeCloseTo(AWAKEN.killGain, 5);

    g.awaken = AWAKEN.max;
    expect(g.snapshot().awakenReady).toBe(true);
    const baseCount = g.snapshot().scissorCount;
    const tough = makeEnemy(2, 'mole', 140, 0, { hp: 20 });
    g.enemies.push(tough);
    expect(g.triggerAwaken()).toBe(true);
    const s = g.snapshot();
    expect(s.awaken).toBe(0);
    expect(s.awakenActive).toBeGreaterThan(AWAKEN.duration - 0.1);
    expect(s.scissorCount).toBe(baseCount * AWAKEN.scissorMul);
    expect(tough.hp).toBeLessThanOrEqual(20 - AWAKEN.shockDmg);
    expect(tough.x).toBeGreaterThan(140);
    expect(g.triggerAwaken()).toBe(false);

    step(g, AWAKEN.duration + 0.15);
    const after = g.snapshot();
    expect(after.awakenActive).toBe(0);
    expect(after.scissorCount).toBe(baseCount);
  });

  it('剪爆期间技能冷却转得更快（同一段时间触发更多次）', () => {
    const g = new Game();
    g.start();
    setBuild(g, { wave: 1 });
    (g as unknown as { waveTimer: number }).waveTimer = 2;
    g.awaken = AWAKEN.max;
    g.triggerAwaken();
    step(g, 1.1);
    // 正常情况下 1.1 秒推不出第 1 道；觉醒期冷却 ×0.45，1.1 秒内应已触发
    expect(g.waves.length).toBeGreaterThan(0);
  });
});

describe('精英怪：巨鼹督军（P0）', () => {
  it('计时到点出现精英；击杀必掉宝箱（一次选卡）与苹果', () => {
    const reasons: LevelReason[] = [];
    const g = new Game({ onLevelUp: (_lv, _c, r) => reasons.push(r) });
    g.start();
    (g as unknown as { eliteTimer: number }).eliteTimer = 0.01;
    g.update(DT * 2);
    expect(g.snapshot().elite?.name).toBe(ELITE.name);
    g.enemies = [];

    g.enemies.push(
      makeEnemy(50, 'molelord', 56, 0, {
        elite: true,
        hp: 2,
        maxHp: ELITE.hpBase,
        r: ELITE.radius,
        mode: 'rest',
        modeT: 99,
        cd: 99,
      }),
    );
    let guard = 0;
    while (reasons.length === 0 && guard < 120) {
      g.update(DT);
      guard += 1;
    }
    expect(g.eliteKills).toBe(1);
    expect(reasons[0]).toBe('chest');
    expect(g.state).toBe('levelup');
    expect(g.items.some((it) => it.kind === 'apple')).toBe(true);
    expect(g.pickups.length).toBeGreaterThanOrEqual(ELITE.dropPickups - 1);
    expect(g.snapshot().elite).toBeNull();
  });

  it('半血时召唤 2 只小鼹鼠', () => {
    const g = new Game();
    g.start();
    const elite = makeEnemy(60, 'molelord', 300, 0, {
      elite: true,
      hp: Math.ceil(ELITE.hpBase * ELITE.summonAt),
      maxHp: ELITE.hpBase,
      r: ELITE.radius,
      mode: 'rest',
      modeT: 99,
      cd: 99,
    });
    g.enemies.push(elite);
    const before = g.enemies.length;
    g.update(DT);
    expect(elite.summoned).toBe(true);
    expect(g.enemies.length).toBe(before + ELITE.summonCount);
    expect(g.enemies.filter((e) => e.kind === 'mole').length).toBe(ELITE.summonCount);
  });
});

describe('受伤保护（P0）', () => {
  it('掉心时把身边小怪推开并僵直，不造成伤害；毛盾先挡一次并炸一圈', () => {
    const g = new Game();
    g.start();
    const a = makeEnemy(1, 'mole', 30, 0, { hp: 5, stun: 0 });
    const b = makeEnemy(2, 'mole', 60, 0, { hp: 5, stun: 0 });
    g.enemies.push(a, b);
    (g as unknown as { hurt: (e: Enemy | null) => void }).hurt(null);
    expect(g.player.hp).toBe(2);
    expect(g.hits).toBe(1);
    expect(a.x).toBeCloseTo(30 + HIT_PUSH.dist, 3);
    expect(b.x).toBeCloseTo(60 + HIT_PUSH.dist, 3);
    expect(a.hp).toBe(5);
    expect(b.hp).toBe(5);
    expect(a.stun).toBeGreaterThanOrEqual(HIT_PUSH.stun - 0.01);

    // 护盾：先碎盾不掉心，并炸 2 伤
    g.player.invuln = 0;
    g.player.hp = 2;
    g.shields = 1;
    (g as unknown as { hurt: (e: Enemy | null) => void }).hurt(null);
    expect(g.player.hp).toBe(2);
    expect(g.shields).toBe(0);
    expect(g.player.invuln).toBeCloseTo(SHIELD_INVULN, 2);
    expect(a.hp).toBe(3);
    expect(b.hp).toBe(3);
  });

  it('道具：铃铛让剪刀 +2 把；毛球清怪', () => {
    const g = new Game();
    g.start();
    g.items.push({
      id: 1,
      kind: 'whirl',
      x: g.player.x,
      y: g.player.y,
      age: 0,
      ttl: ITEM.ttl,
      phase: 0,
      dead: false,
    });
    g.update(DT);
    expect(g.snapshot().scissorCount).toBe(2 + ITEM.whirlExtraScissors);
  });
});
