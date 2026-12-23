import { describe, expect, it } from 'vitest';
import { ITEM, PLAYER } from '../src/game/config';
import type { ItemKind } from '../src/game/entities';
import { Game } from '../src/game/game';
import {
  ITEM_DEFS,
  ITEM_KINDS,
  itemWeights,
  rollItemKind,
  type ItemWeightCtx,
} from '../src/game/items';
import { mulberry32 } from '../src/game/rng';
import type { UpgradeId } from '../src/game/build';

const DT = 1 / 60;

function resolveLevel(g: Game): void {
  if (g.state !== 'levelup') return;
  const choices = (g as unknown as { choices: UpgradeId[] }).choices;
  g.chooseUpgrade(choices[0]);
}

function step(g: Game, seconds: number, dir = { x: 0, y: 0 }): void {
  const n = Math.round(seconds / DT);
  for (let i = 0; i < n; i++) {
    resolveLevel(g);
    if (g.state !== 'playing') return;
    g.setMove(dir.x, dir.y);
    g.update(DT);
  }
}

function drop(g: Game, kind: ItemKind, dx = 0, dy = 0): void {
  g.items.push({
    id: 900 + g.items.length,
    kind,
    x: g.player.x + dx,
    y: g.player.y + dy,
    age: 0,
    ttl: ITEM.ttl,
    phase: 0,
    dead: false,
  });
}

describe('道具定义与权重分配', () => {
  it('5 种道具都有名称与说明', () => {
    expect(ITEM_KINDS).toHaveLength(5);
    expect(new Set(ITEM_KINDS).size).toBe(5);
    for (const k of ITEM_KINDS) {
      expect(ITEM_DEFS[k].name.length).toBeGreaterThan(1);
      expect(ITEM_DEFS[k].desc.length).toBeGreaterThan(4);
    }
  });

  it('权重合理：残血苹果变多、Boss 在场毛球变多、同名增益生效中不猛刷', () => {
    const base: ItemWeightCtx = {
      hp: 3,
      maxHp: 3,
      bossAlive: false,
      whirl: 0,
      clover: 0,
      pinwheel: 0,
    };
    const full = itemWeights(base);
    const low = itemWeights({ ...base, hp: 1 });
    expect(low.apple).toBeGreaterThan(full.apple);
    const withBoss = itemWeights({ ...base, bossAlive: true });
    expect(withBoss.woolbomb).toBeGreaterThan(full.woolbomb);
    const active = itemWeights({ ...base, whirl: 5, clover: 5, pinwheel: 5 });
    expect(active.whirl).toBeLessThan(full.whirl);
    expect(active.clover).toBeLessThan(full.clover);
    expect(active.pinwheel).toBeLessThan(full.pinwheel);
    for (const k of ITEM_KINDS) expect(full[k]).toBeGreaterThan(0);
  });

  it('rollItemKind 只返回合法道具，300 次随机能覆盖全部 5 种', () => {
    const base: ItemWeightCtx = {
      hp: 3,
      maxHp: 3,
      bossAlive: false,
      whirl: 0,
      clover: 0,
      pinwheel: 0,
    };
    const rnd = mulberry32(2027);
    const seen = new Set<ItemKind>();
    for (let i = 0; i < 300; i++) {
      const k = rollItemKind(rnd, base);
      expect(ITEM_KINDS).toContain(k);
      seen.add(k);
    }
    expect(seen.size).toBe(5);
    expect(rollItemKind(() => 0, base)).toBe('apple');
    expect(rollItemKind(() => 0.9999, base)).toBe('woolbomb');
  });
});

describe('道具效果（P0）', () => {
  it('旋风铃铛：6 秒内剪刀多转 2 把且转速加快，到期恢复且永久构筑不变', () => {
    const g = new Game();
    g.start();
    g.player.hp = 999;
    const baseCount = g.snapshot().scissorCount;
    const baseSpin = g.snapshot().scissorSpin;
    drop(g, 'whirl');
    step(g, DT);
    const s = g.snapshot();
    expect(s.itemsUsed).toBe(1);
    expect(s.buffs.whirl).toBeGreaterThan(ITEM.durations.whirl - 0.1);
    expect(s.scissorCount).toBe(baseCount + ITEM.whirlExtraScissors);
    expect(s.scissorSpin).toBeGreaterThan(baseSpin * 1.5);
    expect(s.build.scissor).toBe(1);
    step(g, ITEM.durations.whirl + 0.3);
    const after = g.snapshot();
    expect(after.buffs.whirl).toBe(0);
    expect(after.buffMax.whirl).toBe(0);
    expect(after.scissorCount).toBe(baseCount);
  });

  it('四叶草：吸力半径变大，吸进来的草屑经验翻倍', () => {
    const g = new Game();
    g.start();
    g.player.hp = 999;
    const baseMagnet = g.snapshot().magnetR;
    drop(g, 'clover');
    step(g, DT);
    expect(g.snapshot().magnetR).toBe(baseMagnet + ITEM.cloverMagnetAdd);
    g.pickups.length = 0;
    const xp0 = g.xp;
    g.pickups.push({
      x: g.player.x + 4,
      y: g.player.y,
      vx: 0,
      vy: 0,
      age: 0.5,
      phase: 0,
      dead: false,
    });
    g.update(DT);
    expect(g.xp - xp0).toBe(ITEM.cloverXpMul);
    // 没有四叶草时只 +1
    const g2 = new Game();
    g2.start();
    g2.player.hp = 999;
    g2.pickups.length = 0;
    const xp1 = g2.xp;
    g2.pickups.push({
      x: g2.player.x + 4,
      y: g2.player.y,
      vx: 0,
      vy: 0,
      age: 0.5,
      phase: 0,
      dead: false,
    });
    g2.update(DT);
    expect(g2.xp - xp1).toBe(1);
  });

  it('红苹果：掉血回一颗心，满心换成草屑；小风车：提速 + 剪刀转速加快且不改永久构筑', () => {
    const g = new Game();
    g.start();
    g.player.hp = 1;
    drop(g, 'apple');
    step(g, DT);
    expect(g.player.hp).toBe(2);
    expect(g.snapshot().itemsUsed).toBe(1);

    g.player.hp = PLAYER.maxHpBase;
    g.pickups.length = 0;
    const xp0 = g.xp;
    drop(g, 'apple');
    step(g, DT);
    expect(g.xp).toBe(xp0 + ITEM.appleXpFallback);
    expect(g.snapshot().itemsUsed).toBe(2);

    const before = g.snapshot();
    drop(g, 'pinwheel');
    step(g, DT);
    const after = g.snapshot();
    expect(after.speed).toBeCloseTo(before.speed * ITEM.pinwheelSpeedMul);
    expect(after.scissorSpin).toBeCloseTo(before.scissorSpin * ITEM.pinwheelSpinMul, 1);
    expect(after.build).toEqual(before.build);
    expect(after.mowR).toBe(before.mowR);
  });

  it('见啥吃啥称号让道具效果多留四成时间（铃铛 6 秒变 8.4 秒）', () => {
    const g = new Game();
    g.setTitle('gourmet');
    g.start();
    g.player.hp = 999;
    drop(g, 'whirl');
    step(g, DT);
    expect(g.snapshot().buffs.whirl).toBeCloseTo(ITEM.durations.whirl * 1.4, 1);
    expect(g.snapshot().buffMax.whirl).toBeCloseTo(ITEM.durations.whirl * 1.4, 1);
  });

  it('毛球：清掉 155px 内小怪、远处不受牵连，并计数', () => {
    const g = new Game();
    g.start();
    const add = (id: number, x: number, y: number): void => {
      g.enemies.push({
        id,
        kind: 'mole',
        x: g.player.x + x,
        y: g.player.y + y,
        r: 12,
        angle: 0,
        emerge: 0,
        stun: 99,
        phase: 0,
        dead: false,
        hp: 1,
      });
    };
    add(1, 60, 0);
    add(2, -80, 10);
    add(3, 220, 0);
    drop(g, 'woolbomb');
    step(g, DT);
    const s = g.snapshot();
    expect(s.itemsUsed).toBe(1);
    expect(s.kills).toBe(2);
    expect(g.enemies.map((e) => e.id)).toEqual([3]);
    expect(g.pickups.length).toBeGreaterThanOrEqual(6);
  });

  it('道具按表刷出：5 秒前没有，5 秒多出第一件；残血时第一件保底苹果；同屏不超上限', () => {
    const g = new Game();
    g.start();
    g.player.hp = 999;
    step(g, 4.5);
    expect(g.snapshot().itemsOnField).toBe(0);
    step(g, 1);
    expect(g.snapshot().itemsOnField).toBeGreaterThanOrEqual(1);
    expect(g.snapshot().itemsOnField).toBeLessThanOrEqual(g.snapshot().maxOnField);

    const g2 = new Game();
    g2.start();
    g2.player.hp = 1;
    step(g2, 5.3);
    expect(g2.items[0]?.kind).toBe('apple');

    step(g, 11);
    expect(g.snapshot().itemsOnField).toBeLessThanOrEqual(g.snapshot().maxOnField);
  });
});
