import { describe, expect, it } from 'vitest';
import { SPAWN, XP } from '../src/game/config';
import {
  bladeHits,
  clamp,
  crowInterval,
  formatArea,
  formatTime,
  joystickDir,
  moleInterval,
  moleSpeed,
  segDist,
  turnToward,
  xpNeeded,
} from '../src/game/rules';

describe('joystickDir', () => {
  it('死区内返回零向量，死区外归一化', () => {
    expect(joystickDir(0, 0)).toEqual({ x: 0, y: 0 });
    expect(joystickDir(6, 6, 10)).toEqual({ x: 0, y: 0 });
    const d = joystickDir(30, 40);
    expect(d.x).toBeCloseTo(0.6);
    expect(d.y).toBeCloseTo(0.8);
    const diag = joystickDir(-100, 100);
    expect(Math.hypot(diag.x, diag.y)).toBeCloseTo(1);
  });
});

describe('bladeHits', () => {
  const R = 44;
  const half = (78 * Math.PI) / 180;

  it('正前方命中，正后方不中，超出半径不中', () => {
    expect(bladeHits(0, 0, 0, half, R, 30, 0, 10)).toBe(true);
    expect(bladeHits(0, 0, 0, half, R, -30, 0, 10)).toBe(false);
    expect(bladeHits(0, 0, 0, half, R, 60, 0, 10)).toBe(false);
    expect(bladeHits(0, 0, 0, half, R, 54, 0, 10)).toBe(true);
  });

  it('扇形边界按半角判断', () => {
    const d = 30;
    const inside = half - 0.02;
    const outside = half + 0.02;
    expect(bladeHits(0, 0, 0, half, R, d * Math.cos(inside), d * Math.sin(inside), 0)).toBe(true);
    expect(bladeHits(0, 0, 0, half, R, d * Math.cos(outside), d * Math.sin(outside), 0)).toBe(false);
  });

  it('朝向任意角度都按扇形判定，半角为 π 时四面八方都能卷', () => {
    const face = Math.PI / 2;
    expect(bladeHits(0, 0, face, half, R, 0, 30, 5)).toBe(true);
    expect(bladeHits(0, 0, face, half, R, 0, -30, 5)).toBe(false);
    expect(bladeHits(0, 0, 0, Math.PI, R, 0, 30, 5)).toBe(true);
    expect(bladeHits(0, 0, 0, Math.PI, R, -30, 0, 5)).toBe(true);
  });
});

describe('turnToward', () => {
  it('按最短方向旋转，跨 ±π 也不会绕远路', () => {
    expect(turnToward(0, Math.PI / 2, 0.5)).toBeCloseTo(0.5);
    expect(turnToward(0, Math.PI / 2, 10)).toBeCloseTo(Math.PI / 2);
    expect(turnToward(3, -3, 0.5)).toBeCloseTo(-3);
    expect(turnToward(3, -3, 0.1)).toBeGreaterThan(3);
  });
});

describe('数值曲线与格式化', () => {
  it('升级所需草屑逐级增加', () => {
    expect(xpNeeded(1)).toBe(XP.needBase);
    expect(xpNeeded(2)).toBe(XP.needBase + XP.needStep);
    expect(xpNeeded(3) - xpNeeded(2)).toBe(XP.needStep);
  });

  it('鼹鼠、乌鸦的间隔随时间的推移不增且有下限，鼹鼠速度不降且有上限', () => {
    expect(moleInterval(0)).toBeGreaterThan(moleInterval(30));
    expect(moleInterval(30)).toBeGreaterThanOrEqual(moleInterval(60));
    expect(moleInterval(9999)).toBe(SPAWN.mole.minInterval);
    expect(moleSpeed(0)).toBeLessThan(moleSpeed(40));
    expect(moleSpeed(9999)).toBe(SPAWN.mole.speedMax);
    expect(crowInterval(0)).toBeGreaterThan(crowInterval(40));
    expect(crowInterval(9999)).toBe(SPAWN.crow.minInterval);
  });

  it('clamp / formatTime / formatArea', () => {
    expect(clamp(-3, 0, 5)).toBe(0);
    expect(clamp(9, 0, 5)).toBe(5);
    expect(clamp(2, 0, 5)).toBe(2);
    expect(formatTime(0)).toBe('0:00');
    expect(formatTime(5.9)).toBe('0:05');
    expect(formatTime(65)).toBe('1:05');
    expect(formatTime(3599)).toBe('59:59');
    expect(formatArea(0)).toBe('0');
    expect(formatArea(1250.5)).toBe('1251');
    expect(formatArea(3.4)).toBe('3');
  });
});

describe('segDist', () => {
  it('点到线段的最短距离（剪刀刃命中判定）', () => {
    expect(segDist(0, 0, 10, 0, 5, 3)).toBeCloseTo(3);
    expect(segDist(0, 0, 10, 0, 15, 0)).toBeCloseTo(5);
    expect(segDist(0, 0, 10, 0, -4, 3)).toBeCloseTo(5);
    expect(segDist(0, 0, 10, 0, 5, 0)).toBeCloseTo(0);
  });
});
