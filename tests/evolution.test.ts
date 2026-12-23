import { describe, expect, it } from 'vitest';
import { ELITE, SPAWN } from '../src/game/config';
import type { Enemy, EnemyKind, EnemyTier } from '../src/game/entities';
import { Game } from '../src/game/game';

const DT = 1 / 60;

function enemy(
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
    emerge: 99,
    stun: 0,
    phase: 0,
    dead: false,
    tier: 1,
    hp: 1,
    biteCd: 0,
    hitFlash: 0,
    age: 0,
    ...extra,
  };
}

describe('怪物三阶进化（P0）', () => {
  it('到 42 秒全体小怪升 2 阶，到 76 秒升 3 阶：血量、体型跟着涨', () => {
    const toasts: string[] = [];
    const g = new Game({ onToast: (t) => toasts.push(t) });
    g.start();
    const e = enemy(1, 'mole', 420, 0, { tier: 1, hp: 1, r: 12 });
    g.enemies.push(e);

    g.time = SPAWN.evolve.tier2At - 0.5;
    g.update(DT);
    expect(g.evolveTier).toBe(1);
    expect(e.tier).toBe(1);
    expect(e.hp).toBe(1);

    g.time = SPAWN.evolve.tier2At + 0.01;
    g.update(DT);
    expect(g.evolveTier).toBe(2);
    expect(e.tier).toBe(2);
    expect(e.hp).toBe(2);
    expect(e.r).toBe(12 + SPAWN.evolve.radiusAdd[1]);
    expect(toasts.some((t) => t.includes('第 2 阶'))).toBe(true);
    expect(g.shake).toBeGreaterThan(0);

    const rAfter2 = e.r;
    g.update(DT);
    expect(e.tier).toBe(2);
    expect(e.r).toBe(rAfter2);

    g.time = SPAWN.evolve.tier3At + 0.01;
    g.update(DT);
    expect(g.evolveTier).toBe(3);
    expect(e.tier).toBe(3);
    expect(e.hp).toBe(3);
    expect(e.r).toBe(12 + SPAWN.evolve.radiusAdd[2]);
    expect(toasts.some((t) => t.includes('第 3 阶'))).toBe(true);
    expect(g.snapshot().evolveTier).toBe(3);
  });

  it('进化后的小怪更快；重开后回到 1 阶', () => {
    const dist = (tier: EnemyTier): number => {
      const g = new Game();
      g.start();
      g.time = 1;
      const e = enemy(1, 'mole', 400, 0, { tier, hp: tier, emerge: 0 });
      g.enemies.push(e);
      const x0 = e.x;
      g.update(DT);
      return x0 - e.x;
    };
    const d1 = dist(1);
    const d2 = dist(2);
    const d3 = dist(3);
    expect(d2 / d1).toBeCloseTo(SPAWN.evolve.speedMul[1], 2);
    expect(d3 / d1).toBeCloseTo(SPAWN.evolve.speedMul[2], 2);

    const g = new Game();
    g.start();
    g.time = SPAWN.evolve.tier3At + 0.1;
    g.update(DT);
    expect(g.evolveTier).toBe(3);
    g.start();
    expect(g.snapshot().evolveTier).toBe(1);
  });

  it('Boss 在场时进化顺延，Boss 离场后再进化；精英怪不参与进化', () => {
    const g = new Game();
    g.start();
    const normal = enemy(1, 'mole', 420, 0, { tier: 1, hp: 1, r: 12 });
    const elite = enemy(2, 'molelord', 440, 0, {
      elite: true,
      tier: 1,
      hp: ELITE.hpBase,
      maxHp: ELITE.hpBase,
      r: ELITE.radius,
      mode: 'rest',
      modeT: 99,
      cd: 99,
    });
    const boss = enemy(3, 'moleking', 460, 0, {
      boss: true,
      tier: 1,
      hp: 64,
      maxHp: 64,
      r: 23,
      mode: 'rest',
      modeT: 99,
      cd: 99,
    });
    g.enemies.push(normal, elite, boss);
    g.time = SPAWN.evolve.tier2At + 0.1;
    g.update(DT);
    expect(g.evolveTier).toBe(1);
    expect(normal.tier).toBe(1);

    boss.dead = true;
    g.update(DT);
    expect(g.evolveTier).toBe(2);
    expect(normal.tier).toBe(2);
    expect(normal.hp).toBe(2);
    expect(elite.tier).toBe(1);
    expect(elite.hp).toBe(ELITE.hpBase);
  });

  it('新刷出的怪直接带当前阶；3 阶后乌鸦血更厚、体积更大', () => {
    const g = new Game();
    g.start();
    g.time = SPAWN.evolve.tier3At + 0.01;
    g.update(DT);
    expect(g.evolveTier).toBe(3);
    const before = g.enemies.length;
    (g as unknown as { spawnCrow: () => void }).spawnCrow();
    expect(g.enemies.length).toBe(before + 1);
    const fresh = g.enemies[g.enemies.length - 1];
    expect(fresh.kind).toBe('crow');
    expect(fresh.tier).toBe(3);
    expect(fresh.hp).toBe(3);
    expect(fresh.r).toBe(SPAWN.crow.radius + SPAWN.evolve.radiusAdd[2]);
  });
});

describe('新怪：刺猬与蝗虫（P0）', () => {
  it('刺猬 16 秒后出现，到期自动消失', () => {
    const g = new Game();
    g.start();
    g.player.hp = 999;
    g.time = SPAWN.hedgehog.start + 0.01;
    (g as unknown as { hedgeTimer: number }).hedgeTimer = 0.01;
    g.update(DT);
    expect(g.snapshot().hedgehogs).toBeGreaterThanOrEqual(1);
    const h = g.enemies.find((e) => e.kind === 'hedgehog')!;
    h.age = SPAWN.hedgehog.ttl + 0.01;
    g.update(DT);
    expect(g.enemies.some((e) => e.id === h.id)).toBe(false);
  });

  it('蝗虫 34 秒后成群出现（一次一小群），到期自动消失', () => {
    const g = new Game();
    g.start();
    g.player.hp = 999;
    g.time = SPAWN.locust.start + 0.01;
    (g as unknown as { locustTimer: number }).locustTimer = 0.01;
    g.update(DT);
    const locusts = g.enemies.filter((e) => e.kind === 'locust');
    expect(locusts.length).toBeGreaterThanOrEqual(SPAWN.locust.countBase);
    expect(g.snapshot().locusts).toBe(locusts.length);
    for (const l of locusts) {
      expect(l.tier).toBe(g.snapshot().evolveTier);
      expect(l.vx).toBeDefined();
      l.age = SPAWN.locust.ttl + 0.01;
    }
    g.update(DT);
    expect(g.enemies.filter((e) => e.kind === 'locust').length).toBe(0);
  });
});
