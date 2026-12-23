import { SPAWN, XP } from './config';

export interface Vec {
  x: number;
  y: number;
}

/** 摇杆位移 → 单位方向；小于死区返回零向量 */
export function joystickDir(dx: number, dy: number, deadzone = 10): Vec {
  const len = Math.hypot(dx, dy);
  if (len < deadzone) return { x: 0, y: 0 };
  return { x: dx / len, y: dy / len };
}

/** 目标是否落在车前刀盘的扇形（半径 bladeR + 目标半径，朝向 facing ± arcHalf） */
export function bladeHits(
  px: number,
  py: number,
  facing: number,
  arcHalf: number,
  bladeR: number,
  tx: number,
  ty: number,
  targetR = 0,
): boolean {
  const dx = tx - px;
  const dy = ty - py;
  const dist = Math.hypot(dx, dy);
  if (dist > bladeR + targetR) return false;
  if (dist < 1e-6) return true;
  let diff = Math.atan2(dy, dx) - facing;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return Math.abs(diff) <= arcHalf;
}

/** 当前朝向往目标方向转，最多转 maxStep 弧度（用于机身朝向、乌鸦转向） */
export function turnToward(from: number, to: number, maxStep: number): number {
  let d = to - from;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  if (Math.abs(d) <= maxStep) return to;
  return from + Math.sign(d) * maxStep;
}

/** 升到下一级需要的草屑数 */
export function xpNeeded(level: number): number {
  return XP.needBase + Math.max(0, level - 1) * XP.needStep;
}

export function moleInterval(t: number): number {
  return Math.max(SPAWN.mole.minInterval, SPAWN.mole.baseInterval - t * SPAWN.mole.ramp);
}

export function moleSpeed(t: number): number {
  return Math.min(SPAWN.mole.speedMax, SPAWN.mole.speedBase + t * SPAWN.mole.speedRamp);
}

export function crowInterval(t: number): number {
  return Math.max(SPAWN.crow.minInterval, SPAWN.crow.baseInterval - t * SPAWN.crow.ramp);
}

export function hedgehogInterval(t: number): number {
  return Math.max(SPAWN.hedgehog.minInterval, SPAWN.hedgehog.baseInterval - t * SPAWN.hedgehog.ramp);
}

export function hedgehogSpeed(t: number): number {
  return Math.min(SPAWN.hedgehog.speedMax, SPAWN.hedgehog.speedBase + t * SPAWN.hedgehog.speedRamp);
}

export function locustInterval(t: number): number {
  return Math.max(SPAWN.locust.minInterval, SPAWN.locust.baseInterval - t * SPAWN.locust.ramp);
}

export function locustSpeed(t: number): number {
  return Math.min(SPAWN.locust.speedMax, SPAWN.locust.speedBase + t * SPAWN.locust.speedRamp);
}

export function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

export function formatTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, '0')}`;
}

export function formatArea(areaM2: number): string {
  return String(Math.round(areaM2));
}

/** 点 (px,py) 到线段 (ax,ay)-(bx,by) 的最短距离（回旋剪命中判定） */
export function segDist(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  px: number,
  py: number,
): number {
  const vx = bx - ax;
  const vy = by - ay;
  const len2 = vx * vx + vy * vy;
  let t = len2 > 1e-9 ? ((px - ax) * vx + (py - ay) * vy) / len2 : 0;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (ax + vx * t), py - (ay + vy * t));
}
