import { describe, expect, it } from 'vitest';
import {
  TITLES,
  emptyProfile,
  equipTitle,
  mergeRun,
  newlyUnlocked,
  sanitizeProfile,
  titleById,
  titleModifiers,
  titleProgress,
  type RunSummary,
} from '../src/game/titles';

function run(over: Partial<RunSummary> = {}): RunSummary {
  return {
    time: 20,
    areaM2: 30,
    kills: 5,
    level: 2,
    moleKills: 3,
    crowKills: 2,
    bossKills: 0,
    itemsUsed: 1,
    hits: 0,
    ...over,
  };
}

describe('称号系统', () => {
  it('初始档案只有默认称号并佩戴，共 11 个称号', () => {
    const p = emptyProfile();
    expect(p.unlocked).toEqual(['lamb']);
    expect(p.equipped).toBe('lamb');
    expect(titleById(p.equipped).name).toBe('刚入职');
    expect(new Set(TITLES.map((t) => t.id)).size).toBe(TITLES.length);
    expect(TITLES).toHaveLength(11);
    expect(newlyUnlocked(p.unlocked, p)).toEqual([]);
  });

  it('每个称号都有名字、说明和明确效果；默认称号无加成', () => {
    for (const def of TITLES) {
      expect(def.name.length).toBeGreaterThan(0);
      expect(def.desc.length).toBeGreaterThan(4);
      expect(def.effect.length).toBeGreaterThan(4);
    }
    const base = titleModifiers('lamb');
    expect(base).toEqual({
      xpMul: 1,
      cellPickupBonus: 0,
      moleSpeedMul: 1,
      crowSpeedMul: 1,
      bossDmgMul: 1,
      bossHpMul: 1,
      invulnAdd: 0,
      startShields: 0,
      itemDurMul: 1,
      mowRAdd: 0,
      sizeScale: 1,
    });
  });

  it('11 个称号各带不同常驻效果，未知称号回退默认无加成', () => {
    expect(titleModifiers('grass_newbie').xpMul).toBeCloseTo(1.2);
    expect(titleModifiers('grass_king').cellPickupBonus).toBe(1);
    expect(titleModifiers('mole_bane').moleSpeedMul).toBeCloseTo(0.7);
    expect(titleModifiers('crow_scare').crowSpeedMul).toBeCloseTo(0.7);
    expect(titleModifiers('boss_challenger').bossDmgMul).toBeCloseTo(1.3);
    expect(titleModifiers('boss_tyrant').bossHpMul).toBeCloseTo(0.75);
    expect(titleModifiers('stubborn').invulnAdd).toBeCloseTo(0.7);
    expect(titleModifiers('flawless').startShields).toBe(1);
    expect(titleModifiers('gourmet').itemDurMul).toBeCloseTo(1.4);
    const binge = titleModifiers('binge');
    expect(binge.mowRAdd).toBe(10);
    expect(binge.sizeScale).toBeCloseTo(1.08);
    expect(titleModifiers('nope')).toEqual(titleModifiers('lamb'));
    // 除默认外，每个称号至少有一项不是基础值
    const base = titleModifiers('lamb');
    for (const def of TITLES) {
      if (def.id === 'lamb') continue;
      expect(titleModifiers(def.id)).not.toEqual(base);
    }
  });

  it('mergeRun 累计总量并记录单局最佳（无伤面积只取 hits=0 的局）', () => {
    let p = emptyProfile();
    p = mergeRun(p, run({ areaM2: 50, time: 30, hits: 1, bossKills: 1, itemsUsed: 2 }));
    expect(p.bestNoHitArea).toBe(0);
    p = mergeRun(
      p,
      run({ areaM2: 120, time: 95, hits: 0, bossKills: 2, itemsUsed: 5, moleKills: 50, crowKills: 30 }),
    );
    expect(p.totalRuns).toBe(2);
    expect(p.totalArea).toBe(170);
    expect(p.totalKills).toBe(10);
    expect(p.totalMoleKills).toBe(53);
    expect(p.totalCrowKills).toBe(32);
    expect(p.totalBossKills).toBe(3);
    expect(p.totalItemsUsed).toBe(7);
    expect(p.bestArea).toBe(120);
    expect(p.bestTime).toBe(95);
    expect(p.bestBossKills).toBe(2);
    expect(p.bestNoHitArea).toBe(120);
    expect(p.bestItemsUsed).toBe(5);
    expect(p.bestLevel).toBe(2);
    // 不改动已解锁列表
    expect(p.unlocked).toEqual(['lamb']);
  });

  it('达到条件时解锁对应称号，已解锁的不重复返回', () => {
    let p = mergeRun(
      emptyProfile(),
      run({ areaM2: 120, time: 95, hits: 0, bossKills: 1, itemsUsed: 1, moleKills: 10, crowKills: 0 }),
    );
    const first = newlyUnlocked(['lamb'], p)
      .map((t) => t.id)
      .sort();
    expect(first).toEqual(['boss_challenger', 'flawless', 'stubborn']);
    p = { ...p, unlocked: ['lamb', ...first] };
    expect(newlyUnlocked(p.unlocked, p)).toEqual([]);

    p = mergeRun(p, run({ areaM2: 130, time: 30, hits: 0, bossKills: 2, itemsUsed: 5 }));
    const second = newlyUnlocked(p.unlocked, p)
      .map((t) => t.id)
      .sort();
    expect(second).toEqual(['gourmet', 'grass_newbie']);
  });

  it('满足全部条件时能解锁除默认外的所有 10 个称号', () => {
    const p = mergeRun(
      emptyProfile(),
      run({
        areaM2: 1000,
        time: 100,
        hits: 0,
        bossKills: 5,
        itemsUsed: 5,
        moleKills: 60,
        crowKills: 40,
        kills: 100,
      }),
    );
    const got = newlyUnlocked(p.unlocked, p)
      .map((t) => t.id)
      .sort();
    const expected = TITLES.filter((t) => t.id !== 'lamb')
      .map((t) => t.id)
      .sort();
    expect(got).toEqual(expected);
    expect(got).toHaveLength(10);
  });

  it('equipTitle 只能佩戴已解锁称号，未解锁/未知 id 原样返回', () => {
    const p = emptyProfile();
    expect(equipTitle(p, 'grass_king')).toBe(p);
    expect(equipTitle(p, 'lamb')).toBe(p);
    expect(equipTitle(p, 'hack')).toBe(p);
    const p2 = { ...p, unlocked: [...p.unlocked, 'grass_newbie'] };
    const p3 = equipTitle(p2, 'grass_newbie');
    expect(p3.equipped).toBe('grass_newbie');
    expect(p3.unlocked).toEqual(p2.unlocked);
    expect(equipTitle(p3, 'grass_king')).toBe(p3);
  });

  it('sanitizeProfile 容忍坏数据、过滤未知称号并保证默认称号在列', () => {
    expect(sanitizeProfile(null)).toEqual(emptyProfile());
    expect(sanitizeProfile('oops')).toEqual(emptyProfile());
    const p = sanitizeProfile({
      totalArea: 250.5,
      totalRuns: 3.9,
      unlocked: ['grass_newbie', 'hack', 42, 'lamb'],
      equipped: 'hack',
      bestArea: -5,
      bestTime: 'x',
      bestItemsUsed: Infinity,
    });
    expect(p.unlocked).toEqual(['lamb', 'grass_newbie']);
    expect(p.equipped).toBe('lamb');
    expect(p.totalArea).toBe(250.5);
    expect(p.totalRuns).toBe(3);
    expect(p.bestArea).toBe(0);
    expect(p.bestTime).toBe(0);
    expect(p.bestItemsUsed).toBe(0);
    const p2 = sanitizeProfile({ unlocked: ['lamb', 'mole_bane'], equipped: 'mole_bane' });
    expect(p2.equipped).toBe('mole_bane');
    // 佩戴了未解锁的称号时回退到默认
    const p3 = sanitizeProfile({ unlocked: ['lamb'], equipped: 'mole_bane' });
    expect(p3.equipped).toBe('lamb');
  });

  it('titleProgress 给出封顶进度，titleById 未知 id 回退默认，mergeRun 不改原对象', () => {
    const p = emptyProfile();
    const grassKing = titleById('grass_king');
    expect(titleProgress(grassKing, p)).toEqual({ cur: 0, goal: 1000, pct: 0 });
    const partial = { ...p, totalArea: 250 };
    expect(titleProgress(grassKing, partial).cur).toBe(250);
    expect(titleProgress(grassKing, partial).pct).toBeCloseTo(25);
    const huge = { ...p, totalArea: 99999 };
    expect(titleProgress(grassKing, huge).cur).toBe(1000);
    expect(titleProgress(grassKing, huge).pct).toBe(100);
    expect(titleProgress(titleById('lamb'), p).pct).toBe(100);
    expect(titleById('nope').id).toBe('lamb');

    const before = emptyProfile();
    const after = mergeRun(before, run());
    expect(after).not.toBe(before);
    expect(before.totalRuns).toBe(0);
    expect(before.totalArea).toBe(0);
  });
});
