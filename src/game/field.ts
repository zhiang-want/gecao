import { AREA_PER_CELL, CELL } from './config';
import { hash2 } from './rng';

export function cellKey(cx: number, cy: number): number {
  return (cx + 32768) * 65536 + (cy + 32768);
}

export function cellOf(x: number, y: number): { cx: number; cy: number } {
  return { cx: Math.floor(x / CELL), cy: Math.floor(y / CELL) };
}

export function cellCenter(cx: number, cy: number): { x: number; y: number } {
  return { x: cx * CELL + CELL / 2, y: cy * CELL + CELL / 2 };
}

/** 某一格是不是花丛（割掉多爆一撮草屑） */
export function isFlowerCell(cx: number, cy: number): boolean {
  return hash2(cx, cy, 71) < 0.11;
}

/** 某个已割格用哪张短茬贴图 */
export function stubbleVariant(cx: number, cy: number, count: number): number {
  return Math.floor(hash2(cx, cy, 13) * count) % count;
}

/**
 * 无限草地：只记录“已被割掉”的格子（Set），没记录的格子默认是没割的长草。
 * 不依赖 DOM，可在 Node 中单测。
 */
export class GrassField {
  private cut = new Set<number>();
  cellsCut = 0;

  /** 把圆心 (x, y)、半径 r 覆盖到的未割格子割掉，返回本次新割的格数 */
  cutCircle(x: number, y: number, r: number, onCut?: (cx: number, cy: number, flower: boolean) => void): number {
    const r2 = r * r;
    const minCx = Math.floor((x - r) / CELL);
    const maxCx = Math.floor((x + r) / CELL);
    const minCy = Math.floor((y - r) / CELL);
    const maxCy = Math.floor((y + r) / CELL);
    let added = 0;
    for (let cy = minCy; cy <= maxCy; cy++) {
      const py = cy * CELL + CELL / 2;
      for (let cx = minCx; cx <= maxCx; cx++) {
        const px = cx * CELL + CELL / 2;
        const dx = px - x;
        const dy = py - y;
        if (dx * dx + dy * dy > r2) continue;
        const k = cellKey(cx, cy);
        if (this.cut.has(k)) continue;
        this.cut.add(k);
        this.cellsCut += 1;
        added += 1;
        onCut?.(cx, cy, isFlowerCell(cx, cy));
      }
    }
    return added;
  }

  isCut(cx: number, cy: number): boolean {
    return this.cut.has(cellKey(cx, cy));
  }

  get areaM2(): number {
    return this.cellsCut * AREA_PER_CELL;
  }
}
