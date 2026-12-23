import { describe, expect, it } from 'vitest';
import { ITEM, POISON, SCISSOR, WAVE } from '../src/game/config';
import { mulberry32 } from '../src/game/rng';
import {
  applyUpgrade,
  availableUpgrades,
  BUILD_DEFS,
  cardView,
  computeBuild,
  effectiveScissorCount,
  emptyBuild,
  poisonRuntime,
  rollOffer,
  scissorRuntime,
  waveRuntime,
  type UpgradeId,
} from '../src/game/build';

describe('构筑：回旋骨锯 + 深潜黑潮 + 星彩孢子 + 被动', () => {
  it('开局带 1 把回旋骨锯，其余为 0，倍率都是 1', () => {
    const b = emptyBuild();
    expect(b).toEqual({
      scissor: 1,
      evo: null,
      wave: 0,
      poison: 0,
      whetstone: 0,
      quickhand: 0,
      wide: 0,
      magnet: 0,
    });
    const s = computeBuild(b);
    expect(s).toEqual({ dmgMul: 1, cdMul: 1, areaMul: 1, magnetBonus: 0, xpMul: 1 });
    const rt = scissorRuntime(b, s);
    expect(rt.count).toBe(SCISSOR.levels[0].count);
    expect(rt.dmg).toBe(SCISSOR.levels[0].dmg);
    expect(rt.evo).toBeNull();
    expect(waveRuntime(b, s)).toBeNull();
    expect(poisonRuntime(b, s)).toBeNull();
  });

  it('骨锯 1→2→3 级加把数和质量，3 级后出现两个质变分支，二选一后另一分支消失', () => {
    const b = emptyBuild();
    expect(applyUpgrade(b, 'scissor')).toBe(true);
    expect(b.scissor).toBe(2);
    expect(scissorRuntime(b, computeBuild(b)).count).toBe(3);
    expect(applyUpgrade(b, 'scissor')).toBe(true);
    expect(b.scissor).toBe(3);
    expect(scissorRuntime(b, computeBuild(b)).count).toBe(4);
    expect(applyUpgrade(b, 'scissor')).toBe(false);
    expect(availableUpgrades(b)).toContain('evo_spindle');
    expect(availableUpgrades(b)).toContain('evo_boomerang');
    expect(availableUpgrades(b)).not.toContain('scissor');

    expect(applyUpgrade(b, 'evo_spindle')).toBe(true);
    expect(b.scissor).toBe(4);
    expect(b.evo).toBe('spindle');
    const s = computeBuild(b);
    const spindle = scissorRuntime(b, s);
    expect(spindle.count).toBe(SCISSOR.evo.spindle.count);
    expect(spindle.spin).toBe(SCISSOR.evo.spindle.spin);
    expect(spindle.dmg).toBe(SCISSOR.evo.spindle.dmg);
    expect(availableUpgrades(b)).not.toContain('evo_spindle');
    expect(availableUpgrades(b)).not.toContain('evo_boomerang');
    expect(applyUpgrade(b, 'evo_boomerang')).toBe(false);
  });

  it('回旋眼柄质变保留 4 把环绕骨锯，并带 1.2 秒一发的巨眼柄参数', () => {
    const b = emptyBuild();
    b.scissor = 3;
    expect(applyUpgrade(b, 'evo_boomerang')).toBe(true);
    const s = computeBuild(b);
    const rt = scissorRuntime(b, s);
    expect(rt.evo).toBe('boomerang');
    expect(rt.count).toBe(SCISSOR.evo.boomerang.count);
    expect(rt.throwEvery).toBeCloseTo(SCISSOR.evo.boomerang.throwEvery);
    expect(rt.boomDmg).toBeGreaterThan(0);
    expect(rt.boomBossDmg).toBeGreaterThan(rt.boomDmg);
  });

  it('深潜黑潮与星彩孢子各 4 级：波数/孢子数随等级涨，4 级质变', () => {
    const b = emptyBuild();
    const waveCounts: number[] = [];
    const poisonCounts: number[] = [];
    for (let i = 0; i < 4; i++) {
      expect(applyUpgrade(b, 'wave')).toBe(true);
      expect(applyUpgrade(b, 'poison')).toBe(true);
      const s = computeBuild(b);
      const wr = waveRuntime(b, s);
      const pr = poisonRuntime(b, s);
      waveCounts.push(wr!.count);
      poisonCounts.push(pr!.count);
      expect(wr!.crash).toBe(i === 3);
      expect(pr!.capstone).toBe(i === 3);
    }
    expect(waveCounts).toEqual([1, 2, 3, 5]);
    expect(waveCounts[3]).toBe(WAVE.levels[3].count);
    expect(poisonCounts).toEqual([1, 2, 3, 3]);
    expect(applyUpgrade(b, 'wave')).toBe(false);
    expect(applyUpgrade(b, 'poison')).toBe(false);
  });

  it('被动最高 3 级：磨骨石/急咒/增生/引力按表生效，增生对回旋眼柄巨剪也生效', () => {
    const b = emptyBuild();
    for (let i = 0; i < 3; i++) {
      expect(applyUpgrade(b, 'whetstone')).toBe(true);
      expect(applyUpgrade(b, 'quickhand')).toBe(true);
      expect(applyUpgrade(b, 'wide')).toBe(true);
      expect(applyUpgrade(b, 'magnet')).toBe(true);
    }
    expect(applyUpgrade(b, 'whetstone')).toBe(false);
    expect(applyUpgrade(b, 'quickhand')).toBe(false);
    expect(applyUpgrade(b, 'wide')).toBe(false);
    expect(applyUpgrade(b, 'magnet')).toBe(false);
    const s = computeBuild(b);
    expect(s.dmgMul).toBeCloseTo(1.3);
    expect(s.cdMul).toBeCloseTo(0.92 * 0.92 * 0.92);
    expect(s.areaMul).toBeCloseTo(1.75);
    expect(s.magnetBonus).toBe(90);
    expect(s.xpMul).toBeCloseTo(1.3);
    // 增生同时放大浪宽/射程、孢子池半径、骨锯刃长
    b.wave = 1;
    b.poison = 1;
    expect(waveRuntime(b, s)!.halfW).toBeCloseTo(WAVE.levels[0].halfW * 1.75);
    expect(waveRuntime(b, s)!.reach).toBeCloseTo(WAVE.levels[0].reach * (1 + 0.75 * 0.5));
    expect(poisonRuntime(b, s)!.radius).toBeCloseTo(POISON.levels[0].radius * 1.75);
    expect(scissorRuntime(b, s).len).toBeCloseTo(SCISSOR.levels[0].len * 1.75);
    // 急咒只加快黑潮与孢子冷却
    expect(waveRuntime(b, s)!.cd).toBeCloseTo(WAVE.levels[0].cd * s.cdMul);
    expect(poisonRuntime(b, s)!.cd).toBeCloseTo(POISON.levels[0].cd * s.cdMul);
    expect(scissorRuntime(b, s).throwEvery).toBe(0);

    // 只有增生 1 级时也要有肉眼可见的 +25%
    const one = emptyBuild();
    one.wide = 1;
    one.wave = 1;
    one.poison = 1;
    one.scissor = 3;
    one.evo = 'boomerang';
    const s1 = computeBuild(one);
    expect(s1.areaMul).toBeCloseTo(1.25);
    expect(scissorRuntime(one, s1).len).toBeCloseTo(SCISSOR.levels[2].len * 1.25);
    expect(waveRuntime(one, s1)!.halfW).toBeCloseTo(WAVE.levels[0].halfW * 1.25);
    expect(poisonRuntime(one, s1)!.radius).toBeCloseTo(POISON.levels[0].radius * 1.25);
    const boom = scissorRuntime(one, s1);
    expect(boom.boomRange).toBeCloseTo(SCISSOR.evo.boomerang.range * 1.25);
    expect(boom.boomRadius).toBeCloseTo(SCISSOR.evo.boomerang.radius * 1.25);

    // 磨骨石与增生都作用在回旋眼柄巨剪上
    const bm = emptyBuild();
    bm.scissor = 3;
    bm.evo = 'boomerang';
    bm.whetstone = 1;
    bm.wide = 1;
    const sbm = computeBuild(bm);
    const rtbm = scissorRuntime(bm, sbm);
    expect(rtbm.boomDmg).toBeCloseTo(SCISSOR.evo.boomerang.dmgSmall * 1.1);
    expect(rtbm.boomBossDmg).toBeCloseTo(SCISSOR.evo.boomerang.dmgBoss * 1.1);
    expect(rtbm.boomRange).toBeCloseTo(SCISSOR.evo.boomerang.range * 1.25);
    expect(rtbm.boomRadius).toBeCloseTo(SCISSOR.evo.boomerang.radius * 1.25);
  });

  it('升级二选一：每次 2 张（1 核心 + 1 被动）；骨锯 3 级给两张质变；单类拿满后从另一类抽 2 张', () => {
    const isCore = (id: UpgradeId): boolean => id === 'scissor' || id === 'wave' || id === 'poison';
    const isPassive = (id: UpgradeId): boolean =>
      id === 'whetstone' || id === 'quickhand' || id === 'wide' || id === 'magnet';
    const b = emptyBuild();
    for (let seed = 1; seed <= 24; seed++) {
      const offer = rollOffer(b, mulberry32(seed));
      expect(offer).toHaveLength(2);
      expect(new Set(offer).size).toBe(2);
      expect(offer.filter(isCore)).toHaveLength(1);
      expect(offer.filter(isPassive)).toHaveLength(1);
      for (const id of offer) expect(availableUpgrades(b)).toContain(id);
    }

    // 骨锯 3 级：固定两张质变卡
    const b2 = emptyBuild();
    b2.scissor = 3;
    b2.wave = 1;
    b2.poison = 1;
    for (let seed = 1; seed <= 6; seed++) {
      expect(rollOffer(b2, mulberry32(seed))).toEqual(['evo_spindle', 'evo_boomerang']);
    }

    // 被动拿满：只从核心抽 2 张不重复
    const c = emptyBuild();
    c.whetstone = 3;
    c.quickhand = 3;
    c.wide = 3;
    c.magnet = 3;
    for (let seed = 1; seed <= 8; seed++) {
      const offer = rollOffer(c, mulberry32(seed));
      expect(offer).toHaveLength(2);
      expect(new Set(offer).size).toBe(2);
      for (const id of offer) expect(isCore(id)).toBe(true);
    }

    // 核心拿满：只从被动抽 2 张不重复
    const d = emptyBuild();
    d.scissor = 3;
    d.evo = 'spindle';
    d.wave = 4;
    d.poison = 4;
    for (let seed = 1; seed <= 8; seed++) {
      const offer = rollOffer(d, mulberry32(seed));
      expect(offer).toHaveLength(2);
      expect(new Set(offer).size).toBe(2);
      for (const id of offer) expect(isPassive(id)).toBe(true);
    }

    // 只剩 1 张可选时只给 1 张
    const e = emptyBuild();
    e.scissor = 3;
    e.evo = 'spindle';
    e.wave = 4;
    e.poison = 4;
    e.whetstone = 3;
    e.quickhand = 3;
    e.wide = 3;
    expect(rollOffer(e, mulberry32(3))).toEqual(['magnet']);

    // 全加满后没有可选卡
    const full = emptyBuild();
    for (const id of Object.keys(BUILD_DEFS) as Exclude<UpgradeId, 'evo_spindle' | 'evo_boomerang'>[]) {
      while (applyUpgrade(full, id)) {
        /* 加满 */
      }
    }
    applyUpgrade(full, 'evo_spindle');
    expect(availableUpgrades(full)).toEqual([]);
    expect(rollOffer(full, mulberry32(1))).toEqual([]);
  });

  it('卡片视图：满级/质变标记与等级文案；崩坏/仪式铃让骨锯只数翻倍或 +2', () => {
    const b = emptyBuild();
    b.wave = 3;
    const waveCard = cardView(b, 'wave');
    expect(waveCard.cap).toBe(true);
    expect(waveCard.lvText).toContain('满级');
    expect(cardView(b, 'poison').lvText).toBe('新');
    expect(cardView(b, 'scissor').lvText).toBe('Lv.1 → Lv.2');
    b.scissor = 3;
    const evoCard = cardView(b, 'evo_boomerang');
    expect(evoCard.cap).toBe(true);
    expect(evoCard.kind).toBe('evo');
    expect(evoCard.lvText).toBe('质变');

    const s = computeBuild(b);
    expect(effectiveScissorCount(b, s, { whirl: 0 }, false)).toBe(4);
    expect(effectiveScissorCount(b, s, { whirl: 5 }, false)).toBe(4 + ITEM.whirlExtraScissors);
    expect(effectiveScissorCount(b, s, { whirl: 0 }, true)).toBe(8);
    expect(effectiveScissorCount(b, s, { whirl: 5 }, true)).toBe((4 + ITEM.whirlExtraScissors) * 2);
  });
});
