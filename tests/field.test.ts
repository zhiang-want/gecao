import { describe, expect, it } from 'vitest';
import { CELL } from '../src/game/config';
import { GrassField, cellCenter, cellKey, cellOf, isFlowerCell } from '../src/game/field';
import { hash2 } from '../src/game/rng';

describe('GrassField', () => {
  it('cellKey 对不同格子唯一（含负坐标），cellOf 向下取整', () => {
    const keys = new Set([
      cellKey(0, 0),
      cellKey(-1, 0),
      cellKey(0, -1),
      cellKey(-1, -1),
      cellKey(1, 0),
      cellKey(0, 1),
      cellKey(12345, -6789),
      cellKey(-6789, 12345),
    ]);
    expect(keys.size).toBe(8);
    expect(cellOf(CELL + 5, -1)).toEqual({ cx: 1, cy: -1 });
  });

  it('cutCircle 只割圆心落在半径内的格子，面积按格累加', () => {
    const f = new GrassField();
    const r = 40;
    const added = f.cutCircle(0, 0, r);
    expect(added).toBeGreaterThan(0);
    expect(added).toBe(f.cellsCut);
    expect(f.areaM2).toBeCloseTo(f.cellsCut * 0.5);

    let expected = 0;
    for (let cy = -3; cy <= 3; cy++) {
      for (let cx = -3; cx <= 3; cx++) {
        const c = cellCenter(cx, cy);
        if (c.x * c.x + c.y * c.y <= r * r) expected += 1;
      }
    }
    expect(added).toBe(expected);
  });

  it('重复割同一片不会重复计数，也不会重复回调', () => {
    const f = new GrassField();
    f.cutCircle(0, 0, 40);
    const area = f.areaM2;
    let calls = 0;
    const added = f.cutCircle(0, 0, 40, () => {
      calls += 1;
    });
    expect(added).toBe(0);
    expect(calls).toBe(0);
    expect(f.areaM2).toBe(area);
  });

  it('沿直线移动能割出连续的一条，远处的格子保持没割', () => {
    const f = new GrassField();
    for (let x = 0; x <= 320; x += 8) f.cutCircle(x, 0, 44);
    for (let cx = 0; cx <= 10; cx++) expect(f.isCut(cx, 0)).toBe(true);
    expect(f.isCut(50, 10)).toBe(false);
    expect(f.isCut(-5, 0)).toBe(false);
  });

  it('回调带出花丛标记，且与格子坐标确定性一致；hash2 稳定在 [0,1)', () => {
    const f = new GrassField();
    const seen: Array<[number, number, boolean]> = [];
    f.cutCircle(0, 0, 80, (cx, cy, flower) => seen.push([cx, cy, flower]));
    expect(seen.length).toBeGreaterThan(5);
    for (const [cx, cy, flower] of seen) {
      expect(flower).toBe(isFlowerCell(cx, cy));
    }
    expect(hash2(3, -7, 2)).toBe(hash2(3, -7, 2));
    expect(hash2(3, -7, 2)).toBeGreaterThanOrEqual(0);
    expect(hash2(3, -7, 2)).toBeLessThan(1);
  });
});
