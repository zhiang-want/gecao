import { BOSS, CELL, ELITE, SPAWN } from './config';
import type {
  Boomerang,
  Enemy,
  Floater,
  InkWave,
  ItemDrop,
  Particle,
  Pickup,
  PoisonFlask,
  PoisonPool,
  Ring,
  Slam,
  Splat,
} from './entities';
import { isFlowerCell, stubbleVariant, type GrassField } from './field';
import { itemDef, type BuffState } from './items';
import { clamp } from './rules';
import { hash2 } from './rng';
import type { Sprites } from './sprites';

const TAU = Math.PI * 2;
const FONT = '-apple-system, BlinkMacSystemFont, "PingFang SC", "Noto Sans SC", "Microsoft YaHei", sans-serif';
const SERIF = '"Songti SC", "STSong", "Noto Serif SC", Georgia, serif';

// 日报头版：纸白 + 墨黑 + 单一工牌红；其余收敛到中性灰阶
const C = {
  ink: '#141414',
  paper: '#f7f4ec',
  bone: '#ffffff',
  red: '#e11d2e',
  gold: '#b6b0a2',
  goldLight: '#d8d3c6',
  blue: '#5a5a5a',
  brown: '#8a867c',
  tan: '#eae5d9',
  pink: '#efb9bf',
  oliveLight: '#d7ddcf',
  sage: '#e4e7dc',
  violet: '#c6c1b6',
  glow: '#e11d2e',
  abyss: '#3a3a3a',
};

function rr(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function blob(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  pts: ReadonlyArray<readonly number[]>,
): void {
  ctx.beginPath();
  ctx.moveTo(x + pts[0][0], y + pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(x + pts[i][0], y + pts[i][1]);
  ctx.closePath();
}

function flatShadow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  a = 0.25,
): void {
  ctx.fillStyle = `rgba(20, 20, 20, ${a})`;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
  ctx.fill();
}

// ============ 草地 ============

/** 没吃过的地：暗橄榄底 + 剪纸草贴图；吃过的地：纸色地块 + 短茬墨排线 + 压边墨影 */
export function drawField(
  ctx: CanvasRenderingContext2D,
  field: GrassField,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  sprites: Sprites,
  time: number,
): void {
  ctx.fillStyle = '#f7f4ec';
  ctx.fillRect(x0, y0, x1 - x0, y1 - y0);

  const minCx = Math.floor(x0 / CELL);
  const maxCx = Math.floor(x1 / CELL);
  const minCy = Math.floor(y0 / CELL);
  const maxCy = Math.floor(y1 / CELL);
  const size = sprites.size;
  const pad = (size - CELL) / 2;

  for (let cy = minCy; cy <= maxCy; cy++) {
    for (let cx = minCx; cx <= maxCx; cx++) {
      const wx = cx * CELL;
      const wy = cy * CELL;
      if (field.isCut(cx, cy)) {
        const tile = hash2(cx, cy, 41);
        ctx.fillStyle =
          tile < 0.22 ? '#f3f0e7' : tile > 0.82 ? '#edeade' : (cx + cy) % 3 === 0 ? '#efecdf' : '#e9e6d9';
        ctx.fillRect(wx, wy, CELL, CELL);
        if (tile > 0.55) {
          ctx.fillStyle = 'rgba(20, 20, 20, 0.05)';
          ctx.fillRect(wx + 4 + hash2(cx, cy, 43) * 12, wy + 5 + hash2(cx, cy, 47) * 10, 10, 7);
        }
        const st = sprites.stubble[stubbleVariant(cx, cy, sprites.stubble.length)];
        ctx.drawImage(st, wx - pad, wy - pad, size, size);
        if (!field.isCut(cx, cy - 1)) {
          ctx.fillStyle = 'rgba(20, 20, 20, 0.4)';
          ctx.fillRect(wx, wy, CELL, 4);
        }
        if (!field.isCut(cx - 1, cy)) {
          ctx.fillStyle = 'rgba(20, 20, 20, 0.26)';
          ctx.fillRect(wx, wy, 4, CELL);
        }
        if (!field.isCut(cx + 1, cy)) {
          ctx.fillStyle = 'rgba(20, 20, 20, 0.16)';
          ctx.fillRect(wx + CELL - 2, wy, 2, CELL);
        }
      } else {
        const flower = isFlowerCell(cx, cy);
        let v: number;
        if (flower) v = hash2(cx, cy, 5) < 0.5 ? 12 : 13;
        else v = Math.floor(hash2(cx, cy, 13) * 12) % 12;
        const wave = Math.sin(time * 1.7 - (cx * 0.34 + cy * 0.27));
        const swayX = wave * 1.6 + Math.sin(time * 2.3 + hash2(cx, cy, 3) * TAU) * 0.4;
        const swayY = Math.cos(time * 1.25 - (cx * 0.2 + cy * 0.3)) * 0.9;
        ctx.drawImage(sprites.tufts[v], wx - pad + swayX, wy - pad + swayY, size, size);
      }
    }
  }
}

// ============ 小羊 ============

/** 小羊：奶白羊毛团（粗墨边）、炭色脸、金色卷角、朱红围巾与小方印。 */
export function drawSheep(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  facing: number,
  mowR: number,
  time: number,
  blink: boolean,
  dim = false,
  moving = true,
  buffs: BuffState = { whirl: 0, clover: 0, pinwheel: 0 },
  sizeScale = 1,
): void {
  ctx.save();
  ctx.translate(x, y);
  // 脚下淡淡的割草圈：只表示吃草/计分范围，不是攻击
  ctx.save();
  ctx.globalAlpha = dim ? 0.3 : 0.5;
  ctx.strokeStyle = 'rgba(225, 29, 46, 0.5)';
  ctx.lineWidth = 1.8;
  ctx.setLineDash([6, 8]);
  ctx.lineDashOffset = -time * 12;
  ctx.beginPath();
  ctx.arc(0, 0, mowR, 0, TAU);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  if (buffs.clover > 0) {
    const puls = 0.5 + 0.5 * Math.sin(time * 5);
    ctx.strokeStyle = `rgba(20, 20, 20, ${0.6 + 0.25 * puls})`;
    ctx.lineWidth = 3;
    ctx.setLineDash([5, 7]);
    ctx.lineDashOffset = time * 22;
    ctx.beginPath();
    ctx.arc(0, 0, 35 + puls * 3, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  if (buffs.pinwheel > 0) {
    for (let i = 0; i < 4; i++) {
      const a = time * 6 + (i / 4) * TAU;
      const r = 29 + Math.sin(time * 9 + i) * 2;
      ctx.save();
      ctx.translate(Math.cos(a) * r, Math.sin(a) * r);
      ctx.rotate(a);
      ctx.fillStyle = [C.red, C.ink, C.red, C.paper][i];
      ctx.strokeStyle = C.ink;
      ctx.lineWidth = 1.6;
      blob(ctx, 0, 0, [
        [5, 0],
        [0, -4],
        [-5, 0],
        [0, 4],
      ]);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  if (buffs.whirl > 0) {
    const pul = 0.5 + 0.5 * Math.sin(time * 8);
    ctx.save();
    ctx.strokeStyle = `rgba(225, 29, 46, ${0.55 + 0.25 * pul})`;
    ctx.lineWidth = 3;
    ctx.setLineDash([9, 6]);
    ctx.lineDashOffset = -time * 46;
    ctx.beginPath();
    ctx.arc(0, 0, 32 + pul * 2.5, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  // ---- 身体 ----
  ctx.save();
  if (blink) ctx.globalAlpha = 0.45;
  flatShadow(ctx, 1, 8, 22 * sizeScale, 8 * sizeScale, 0.3);
  ctx.rotate(facing);
  ctx.scale(sizeScale, sizeScale);
  const wag = moving ? Math.sin(time * 14) : Math.sin(time * 2.1) * 0.2;
  const bob = moving ? Math.abs(Math.sin(time * 14)) * 1.3 : Math.sin(time * 2.4) * 0.5;

  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 3.4;
  ctx.lineCap = 'square';
  for (const [lx, ly, dir] of [
    [-7, -9, 1],
    [-7, 9, -1],
    [8, -9, -1],
    [8, 9, 1],
  ] as const) {
    const sw = wag * dir * 3.4;
    ctx.beginPath();
    ctx.moveTo(lx, ly);
    ctx.lineTo(lx + sw + 1, ly + Math.sign(ly) * 3);
    ctx.stroke();
  }

  ctx.translate(0, -bob * 0.5);

  // 圆滚滚的羊毛尾巴
  const tailWag = Math.sin(time * (moving ? 12 : 2)) * 1.6;
  ctx.fillStyle = C.ink;
  ctx.beginPath();
  ctx.arc(-18, tailWag * 0.6, 6.2, 0, TAU);
  ctx.fill();
  ctx.fillStyle = C.bone;
  ctx.beginPath();
  ctx.arc(-18, tailWag * 0.6, 4.2, 0, TAU);
  ctx.fill();

  // 羊毛团：整团墨边 + 骨白填充
  const puffs: ReadonlyArray<readonly [number, number, number]> = [
    [-8, -6, 8.4],
    [-8, 6, 8.4],
    [-1, -9, 8.8],
    [-1, 9, 8.8],
    [6, -5.5, 8],
    [6, 5.5, 8],
    [-1, -0.5, 10],
  ];
  ctx.fillStyle = C.ink;
  for (const [px, py, pr] of puffs) {
    ctx.beginPath();
    ctx.arc(px, py, pr + 2.6, 0, TAU);
    ctx.fill();
  }
  ctx.fillStyle = C.bone;
  for (const [px, py, pr] of puffs) {
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, TAU);
    ctx.fill();
  }
  // 工牌：红挂绳 + 蓝抬头证件
  ctx.strokeStyle = C.red;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(0, -5);
  ctx.lineTo(-6, 7.6);
  ctx.stroke();
  ctx.fillStyle = C.paper;
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 1.6;
  rr(ctx, -9.4, 3.6, 7.8, 9.4, 1.4);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = C.red;
  ctx.fillRect(-8.2, 4.8, 5.4, 2.6);
  ctx.fillStyle = C.ink;
  ctx.fillRect(-7.6, 9, 4.2, 1.2);
  // 赭金错版底块 + 墨色卷毛
  ctx.fillStyle = 'rgba(20, 20, 20, 0)';
  ctx.beginPath();
  ctx.ellipse(-4, 6.2, 10, 3.6, 0.15, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 1.8;
  ctx.lineCap = 'round';
  for (const [sx, sy] of [
    [-8, -1.5],
    [-3, 4.5],
    [2.5, -2],
  ] as const) {
    ctx.beginPath();
    ctx.arc(sx, sy, 2.7, 0.4, Math.PI * 1.45);
    ctx.stroke();
  }
  // 朱红围巾带
  ctx.fillStyle = C.red;
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 1.6;
  rr(ctx, 3.5, -8.5, 5.4, 17, 1);
  ctx.fill();
  ctx.stroke();

  // ---- 头 ----
  const headBob = Math.sin(time * (moving ? 14 : 2.4) + 0.6) * (moving ? 0.9 : 0.4);
  ctx.save();
  ctx.translate(11, headBob * 0.6);

  const earFlap = moving ? Math.sin(time * 14 + 0.8) * 0.28 : Math.sin(time * 2.2) * 0.08;
  for (const side of [-1, 1] as const) {
    ctx.save();
    ctx.translate(-2, side * 8.2);
    ctx.rotate(side * (-0.6 + earFlap));
    ctx.fillStyle = C.ink;
    blob(ctx, 0, 0, [
      [3, 0],
      [-10, -side * 6],
      [-3, side * 2],
    ]);
    ctx.fill();
    ctx.fillStyle = C.tan;
    blob(ctx, -1, 0, [
      [-1, 0],
      [-7, -side * 3.6],
      [-3.4, side * 0.6],
    ]);
    ctx.fill();
    ctx.restore();
  }
  for (const side of [-1, 1] as const) {
    ctx.save();
    ctx.translate(-3, side * 6.6);
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 6.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, side * 1.4, 4.4, Math.PI * 0.1, Math.PI * 1.62);
    ctx.stroke();
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.arc(0, side * 1.4, 4.4, Math.PI * 0.1, Math.PI * 1.55);
    ctx.stroke();
    ctx.restore();
  }
  // 脸
  ctx.fillStyle = C.ink;
  ctx.beginPath();
  ctx.ellipse(4, 0, 10.8, 10.4, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#141414';
  ctx.beginPath();
  ctx.ellipse(4, 0, 8.4, 8, 0, 0, TAU);
  ctx.fill();
  for (const [px, py, pr] of [
    [1.4, -1.6, 3.6],
    [3.4, -3, 2.6],
    [1.8, 1.6, 3],
  ] as const) {
    ctx.fillStyle = C.ink;
    ctx.beginPath();
    ctx.arc(px, py, pr + 1.5, 0, TAU);
    ctx.fill();
    ctx.fillStyle = C.bone;
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, TAU);
    ctx.fill();
  }
  const eyeOpen = Math.sin(time * 0.9 + 1.1) > 0.985 ? 0.2 : 1;
  for (const side of [-1, 1] as const) {
    ctx.fillStyle = C.bone;
    rr(ctx, 4.6, side * 3.6 - 1.9 * eyeOpen, 4.6, 3.8 * eyeOpen, 1.2);
    ctx.fill();
    if (eyeOpen > 0.5) {
      ctx.fillStyle = C.ink;
      ctx.fillRect(7, side * 3.6 - 1.4, 1.8, 2.8);
    }
  }
  // 打工人圆框眼镜
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(6.9, -3.9, 4.3, 0, TAU);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(6.9, 3.9, 4.3, 0, TAU);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(6.9, -1.1);
  ctx.lineTo(6.9, 1.1);
  ctx.stroke();
  ctx.fillStyle = C.red;
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 1.4;
  rr(ctx, 8.4, -2.4, 3.6, 4.8, 1);
  ctx.fill();
  ctx.stroke();
  const chew = moving ? Math.sin(time * 15) : Math.sin(time * 3.2) * 0.4;
  ctx.save();
  ctx.translate(11.2, 0.5);
  ctx.rotate(0.3 + chew * 0.4);
  ctx.fillStyle = C.goldLight;
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 1.3;
  blob(ctx, 0, 0, [
    [0, -2.2],
    [7, -1.2],
    [8.5, 0.4],
    [0, 2.2],
  ]);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  ctx.restore(); // head
  ctx.restore(); // body
  ctx.restore();
}

/** 头顶称号：每个称号是一顶不同的抽象套色纸帽 */
export function drawTitleHat(
  ctx: CanvasRenderingContext2D,
  titleId: string,
  x: number,
  y: number,
  time: number,
): void {
  const bob = Math.sin(time * 3.2) * 1.6;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.scale(1.35, 1.35);
  flatShadow(ctx, 2, 10, 10, 3, 0.18);
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(0, 9);
  ctx.lineTo(0, 14);
  ctx.stroke();
  ctx.lineJoin = 'miter';
  ctx.lineCap = 'butt';

  switch (titleId) {
    case 'lamb': {
      ctx.fillStyle = C.gold;
      ctx.strokeStyle = C.ink;
      ctx.lineWidth = 2;
      blob(ctx, 0, 2, [
        [-1, 2],
        [-9, -3],
        [-2, -5],
      ]);
      ctx.fill();
      ctx.stroke();
      blob(ctx, 0, 2, [
        [1, 2],
        [8, -6],
        [9, 1],
      ]);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'grass_newbie': {
      ctx.strokeStyle = C.ink;
      ctx.lineWidth = 2.6;
      ctx.fillStyle = C.oliveLight;
      for (const [px, py] of [
        [-6, -2],
        [6, -2],
        [0, -8],
      ] as const) {
        ctx.beginPath();
        ctx.arc(px, py, 5.2, 0, TAU);
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = C.sage;
      ctx.beginPath();
      ctx.arc(0, -6, 2, 0, TAU);
      ctx.fill();
      break;
    }
    case 'grass_king': {
      ctx.fillStyle = C.gold;
      ctx.strokeStyle = C.ink;
      ctx.lineWidth = 2.2;
      blob(ctx, 0, 0, [
        [-10, 4],
        [-12, -6],
        [-5, -1],
        [0, -9],
        [5, -1],
        [12, -6],
        [10, 4],
      ]);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = C.red;
      ctx.fillRect(-2, -2, 4, 4);
      break;
    }
    case 'mole_bane': {
      ctx.fillStyle = C.brown;
      ctx.strokeStyle = C.ink;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 3, 9.5, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = C.tan;
      ctx.fillRect(-9.5, 2, 19, 4.4);
      ctx.strokeRect(-9.5, 2, 19, 4.4);
      ctx.fillStyle = C.pink;
      ctx.beginPath();
      ctx.arc(0, -4, 2.6, 0, TAU);
      ctx.fill();
      break;
    }
    case 'crow_scare': {
      ctx.fillStyle = C.ink;
      blob(ctx, 0, 0, [
        [-9, 0],
        [0, -7],
        [7, 0],
        [0, 6],
      ]);
      ctx.fill();
      ctx.fillStyle = C.gold;
      blob(ctx, 0, 0, [
        [6, -1],
        [14, 0],
        [6, 3],
      ]);
      ctx.fill();
      ctx.fillStyle = C.red;
      ctx.beginPath();
      ctx.arc(1, -1, 2, 0, TAU);
      ctx.fill();
      break;
    }
    case 'boss_challenger': {
      ctx.strokeStyle = C.ink;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-7, 9);
      ctx.lineTo(-7, -9);
      ctx.stroke();
      ctx.fillStyle = C.red;
      ctx.strokeStyle = C.ink;
      ctx.lineWidth = 2.2;
      blob(ctx, 0, 0, [
        [-6, -8],
        [10, -3],
        [-6, 2],
      ]);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = C.paper;
      ctx.fillRect(-3.4, -4.2, 2.6, 2.6);
      break;
    }
    case 'boss_tyrant': {
      ctx.fillStyle = C.gold;
      ctx.strokeStyle = C.ink;
      ctx.lineWidth = 2.4;
      blob(ctx, 0, 0, [
        [-13, 5],
        [-15, -7],
        [-7, -1],
        [-2, -10],
        [3, -2],
        [8, -10],
        [13, -2],
        [15, -7],
        [13, 5],
      ]);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = C.red;
      ctx.fillRect(-9, 0, 18, 4.4);
      ctx.strokeStyle = C.ink;
      ctx.lineWidth = 1.4;
      ctx.strokeRect(-9, 0, 18, 4.4);
      ctx.fillStyle = C.paper;
      ctx.beginPath();
      ctx.arc(0, 2.2, 1.8, 0, TAU);
      ctx.fill();
      break;
    }
    case 'stubborn': {
      ctx.fillStyle = C.paper;
      ctx.strokeStyle = C.ink;
      ctx.lineWidth = 2.4;
      blob(ctx, 0, 0, [
        [-9, -5],
        [0, -9],
        [10, -4],
        [9, 6],
        [0, 9],
        [-9, 5],
      ]);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = C.blue;
      ctx.fillRect(-5, -2, 10, 4);
      ctx.fillStyle = C.red;
      ctx.beginPath();
      ctx.arc(7, 3, 2.2, 0, TAU);
      ctx.fill();
      break;
    }
    case 'flawless': {
      ctx.strokeStyle = C.ink;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.ellipse(0, -3, 13, 6.5, 0, 0, TAU);
      ctx.stroke();
      ctx.strokeStyle = C.paper;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, -3, 13, 6.5, 0, 0, TAU);
      ctx.stroke();
      ctx.fillStyle = C.gold;
      ctx.strokeStyle = C.ink;
      ctx.lineWidth = 1.4;
      ctx.fillRect(-2.6, -10.6, 5.2, 5.2);
      ctx.strokeRect(-2.6, -10.6, 5.2, 5.2);
      break;
    }
    case 'gourmet': {
      ctx.fillStyle = C.ink;
      ctx.beginPath();
      ctx.arc(0, 0, 10.4, 0, TAU);
      ctx.fill();
      ctx.fillStyle = C.red;
      ctx.beginPath();
      ctx.arc(0, 0, 8.2, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#3a3a3a';
      ctx.beginPath();
      ctx.arc(8.8, -2.2, 4.2, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = C.ink;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -8);
      ctx.lineTo(2, -13);
      ctx.stroke();
      ctx.fillStyle = C.gold;
      ctx.beginPath();
      ctx.ellipse(6, -11, 3.4, 1.7, -0.5, 0, TAU);
      ctx.fill();
      break;
    }
    case 'binge':
    default: {
      ctx.fillStyle = C.bone;
      ctx.strokeStyle = C.ink;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, -1, 10.4, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = C.ink;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(-3, -3, 2.4, 0.2, Math.PI * 1.3);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(3.6, 0.5, 2, 0.2, Math.PI * 1.3);
      ctx.stroke();
      ctx.fillStyle = C.red;
      ctx.beginPath();
      ctx.arc(0, 3.5, 2.2, 0, TAU);
      ctx.fill();
      break;
    }
  }
  ctx.restore();
}

// ============ 普通怪 ============

function drawTierMark(
  ctx: CanvasRenderingContext2D,
  tier: number,
  time: number,
  x: number,
  y: number,
): void {
  if (tier <= 1) return;
  const n = tier === 2 ? 1 : 2;
  for (let i = 0; i < n; i++) {
    ctx.save();
    ctx.translate(x, y + i * 5);
    ctx.rotate(Math.sin(time * 4 + i) * 0.2);
    ctx.fillStyle = tier === 2 ? C.gold : C.red;
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 1.3;
    blob(ctx, 0, 0, [
      [0, -4],
      [4, 0],
      [0, 4],
      [-4, 0],
    ]);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

export function drawMole(ctx: CanvasRenderingContext2D, e: Enemy, time: number): void {
  const tier = e.tier ?? 1;
  const emerge = e.emerge > 0;
  const s = emerge ? clamp(1 - e.emerge / SPAWN.mole.emerge, 0.3, 1) : 1;
  const k = e.r / 12;
  const jitter = e.stun > 0 ? Math.sin(time * 60) * 1.6 : 0;
  ctx.save();
  ctx.translate(e.x + jitter, e.y);
  if (emerge) {
    ctx.fillStyle = C.ink;
    ctx.beginPath();
    ctx.ellipse(0, 2, 19 * s + 4, 13 * s + 3, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = C.brown;
    ctx.beginPath();
    ctx.ellipse(0, 1, 17 * s, 11 * s, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = C.gold;
    ctx.lineWidth = 2;
    ctx.setLineDash([3, 4]);
    ctx.beginPath();
    ctx.ellipse(0, 1, 22 * s + 3, 15 * s + 2, 0, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.rotate(e.angle);
  flatShadow(ctx, 1, 3, 13 * k, 10 * k, 0.26);
  ctx.scale(s * k, s * k);
  const body = e.elite ? '#5a5a5a' : tier === 1 ? '#d8d3c6' : tier === 2 ? '#b6b0a2' : '#e11d2e';
  ctx.fillStyle = C.ink;
  ctx.beginPath();
  ctx.ellipse(-1, 0, 15.8, 12.8, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.ellipse(-1, 0, 13.5, 10.5, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = tier === 3 ? C.gold : C.tan;
  ctx.beginPath();
  ctx.ellipse(-3.5, 0, 7, 5.8, 0, 0, TAU);
  ctx.fill();
  if (tier >= 2) {
    ctx.fillStyle = C.ink;
    for (const sy of [-7, 0, 7]) {
      blob(ctx, 0, 0, [
        [-6, sy - 3],
        [-15, sy],
        [-6, sy + 3],
      ]);
      ctx.fill();
    }
  }
  ctx.fillStyle = C.ink;
  rr(ctx, 2, -12, 7, 5, 2);
  ctx.fill();
  rr(ctx, 2, 7, 7, 5, 2);
  ctx.fill();
  ctx.fillStyle = C.paper;
  ctx.fillRect(7, -11, 2.2, 3);
  ctx.fillRect(7, 8, 2.2, 3);
  ctx.fillStyle = C.ink;
  ctx.beginPath();
  ctx.arc(11.6, 0, 4.6, 0, TAU);
  ctx.fill();
  ctx.fillStyle = C.pink;
  ctx.beginPath();
  ctx.arc(11.6, 0, 3.1, 0, TAU);
  ctx.fill();
  for (const sy of [-4.6, 4.6]) {
    ctx.fillStyle = C.ink;
    ctx.beginPath();
    ctx.arc(6.4, sy, 3, 0, TAU);
    ctx.fill();
    ctx.fillStyle = C.bone;
    ctx.beginPath();
    ctx.arc(6.4, sy, 2.1, 0, TAU);
    ctx.fill();
    ctx.fillStyle = tier === 3 || e.elite ? C.red : C.ink;
    ctx.beginPath();
    ctx.arc(7.1, sy, 1, 0, TAU);
    ctx.fill();
  }
  if (e.elite) {
    // 巨鼹督军：金背甲 + 红披风 + 小钢冠
    ctx.fillStyle = C.ink;
    blob(ctx, 0, 0, [
      [-10, -12],
      [-18, -13],
      [-15, -5],
      [-20, 0],
      [-15, 5],
      [-18, 13],
      [-10, 12],
    ]);
    ctx.fill();
    ctx.fillStyle = C.red;
    blob(ctx, 0, 0, [
      [-9, -10],
      [-15, -11],
      [-13, -5],
      [-17, 0],
      [-13, 5],
      [-15, 11],
      [-9, 10],
    ]);
    ctx.fill();
    ctx.fillStyle = C.gold;
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 1.8;
    for (const sy of [-8, 0, 8]) {
      blob(ctx, 0, 0, [
        [-8, sy - 2.6],
        [4, sy],
        [-8, sy + 2.6],
      ]);
      ctx.fill();
      ctx.stroke();
    }
    // 甲方总监：胸前盖着一枚大红章
    ctx.fillStyle = C.red;
    ctx.beginPath();
    ctx.arc(3.6, 0, 8.4, 0, TAU);
    ctx.fill();
    ctx.fillStyle = C.paper;
    ctx.beginPath();
    ctx.arc(3.6, 0, 6.3, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = C.red;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(3.6, 0, 5, 0, TAU);
    ctx.stroke();
    ctx.fillStyle = C.red;
    ctx.font = `900 7.6px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('章', 3.6, 0.6);
    drawCrown(ctx, 3, 0, 1.2, 0);
  } else {
    drawTierMark(ctx, tier, time, -11, -6);
  }
  if (e.hitFlash && e.hitFlash > 0) {
    ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(0.7, e.hitFlash * 7)})`;
    ctx.beginPath();
    ctx.ellipse(-1, 0, 15, 12, 0, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

export function drawCrow(ctx: CanvasRenderingContext2D, e: Enemy, time: number): void {
  const tier = e.tier ?? 1;
  const k = e.r / 10;
  const flap = Math.sin(time * 24 + e.phase);
  ctx.save();
  ctx.translate(e.x, e.y);
  flatShadow(ctx, 9, 14, 11 * k, 5 * k, 0.22);
  ctx.rotate(e.angle);
  ctx.scale(k, k);
  if (tier >= 2) {
    ctx.fillStyle = 'rgba(225, 29, 46, 0.6)';
    blob(ctx, 2.5, 2.5, [
      [3, -4],
      [-8, -17],
      [-12, -2],
      [-24, 0],
      [-12, 2],
      [-8, 17],
      [3, 4],
    ]);
    ctx.fill();
  }
  ctx.fillStyle = C.ink;
  blob(ctx, 0, 0, [
    [-7, -3.5],
    [-19, -6],
    [-15, 0],
    [-19, 6],
    [-7, 3.5],
  ]);
  ctx.fill();
  for (const side of [-1, 1] as const) {
    ctx.save();
    ctx.translate(-1, side * 4.5);
    ctx.rotate(side * flap * 0.5);
    ctx.fillStyle = tier === 3 ? C.blue : C.paper;
    blob(ctx, 0, 0, [
      [4, 0],
      [-2, side * 15],
      [-12, side * 19],
      [-7, side * 7],
      [-8, side * 1.2],
    ]);
    ctx.fill();
    ctx.strokeStyle = C.paper;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-2, side * 3);
    ctx.lineTo(-8, side * 14);
    ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = C.ink;
  ctx.beginPath();
  ctx.ellipse(0, 0, 12, 8.2, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = C.blue;
  ctx.beginPath();
  ctx.ellipse(-0.6, 0, 9.6, 6.2, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = C.ink;
  ctx.beginPath();
  ctx.arc(7.8, 0, 6.2, 0, TAU);
  ctx.fill();
  ctx.fillStyle = C.gold;
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 1.5;
  blob(ctx, 0, 0, [
    [11.4, -2.7],
    [11.4, 2.7],
    [19.5, 0],
  ]);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = C.bone;
  ctx.beginPath();
  ctx.arc(9, -2, 1.8, 0, TAU);
  ctx.fill();
  ctx.fillStyle = tier === 3 ? C.red : C.ink;
  ctx.beginPath();
  ctx.arc(9.5, -2, 0.9, 0, TAU);
  ctx.fill();
  // 催命鸟：身上挂着一颗未读红点
  ctx.fillStyle = C.red;
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(-2, 0, tier >= 3 ? 4.4 : 3.3, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = C.paper;
  ctx.font = `900 ${tier >= 3 ? 6.6 : 5.2}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('!', -2, 0.4);
  drawTierMark(ctx, tier, time, -8, -8);
  if (e.hitFlash && e.hitFlash > 0) {
    ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(0.7, e.hitFlash * 7)})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, 13, 9, 0, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

export function drawHedgehog(ctx: CanvasRenderingContext2D, e: Enemy, time: number): void {
  const tier = e.tier ?? 1;
  const k = e.r / 15;
  ctx.save();
  ctx.translate(e.x, e.y);
  flatShadow(ctx, 2, 6, 18 * k, 10 * k, 0.26);
  ctx.rotate(e.angle);
  ctx.scale(k, k);
  const roll = (e.x + e.y) * 0.045 + time * 2.4;
  ctx.save();
  ctx.rotate(roll);
  const spikes = 10 + (tier - 1) * 2;
  for (let i = 0; i < spikes; i++) {
    const a = (i / spikes) * TAU;
    ctx.save();
    ctx.rotate(a);
    ctx.fillStyle = C.ink;
    blob(ctx, 0, 0, [
      [12, -4.6],
      [23 + (tier - 1) * 2.5, 0],
      [12, 4.6],
    ]);
    ctx.fill();
    if (tier === 3 && i % 3 === 0) {
      ctx.fillStyle = C.red;
      blob(ctx, 0, 0, [
        [17, -1.7],
        [22, 0],
        [17, 1.7],
      ]);
      ctx.fill();
    }
    ctx.restore();
  }
  ctx.restore();
  ctx.fillStyle = C.ink;
  ctx.beginPath();
  ctx.arc(0, 0, 16, 0, TAU);
  ctx.fill();
  ctx.fillStyle = C.gold;
  ctx.beginPath();
  ctx.arc(0, 0, 13.4, 0, TAU);
  ctx.fill();
  ctx.fillStyle = C.paper;
  ctx.beginPath();
  ctx.arc(4, 0, 7.6, 0, TAU);
  ctx.fill();
  ctx.fillStyle = C.ink;
  ctx.beginPath();
  ctx.arc(8, 0, 2.8, 0, TAU);
  ctx.fill();
  ctx.fillStyle = C.pink;
  ctx.beginPath();
  ctx.arc(9.4, 0, 1.5, 0, TAU);
  ctx.fill();
  ctx.fillStyle = C.ink;
  ctx.beginPath();
  ctx.arc(4.6, -3.2, 1.3, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(4.6, 3.2, 1.3, 0, TAU);
  ctx.fill();
  if (tier >= 2) {
    ctx.fillStyle = tier === 3 ? C.red : C.gold;
    ctx.beginPath();
    ctx.arc(-5, 0, 3, 0, TAU);
    ctx.fill();
  }
  if (e.hitFlash && e.hitFlash > 0) {
    ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(0.7, e.hitFlash * 7)})`;
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

export function drawLocust(ctx: CanvasRenderingContext2D, e: Enemy, time: number): void {
  const tier = e.tier ?? 1;
  const k = e.r / 6;
  const flap = Math.sin(time * 42 + e.phase);
  ctx.save();
  ctx.translate(e.x, e.y);
  flatShadow(ctx, 3, 6, 7 * k, 3 * k, 0.2);
  ctx.rotate(e.angle);
  ctx.scale(k, k);
  for (const side of [-1, 1] as const) {
    ctx.save();
    ctx.translate(0, side * 2);
    ctx.rotate(side * (0.75 + flap * 0.45));
    ctx.fillStyle = side < 0 ? C.paper : C.pink;
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 1.3;
    blob(ctx, 0, 0, [
      [2, 0],
      [-4, side * 10],
      [-10, side * 6],
      [-4, side * 1],
    ]);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = tier === 3 ? C.red : tier === 2 ? C.gold : C.blue;
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 1.6;
  blob(ctx, 0, 0, [
    [10, 0],
    [0, -4.6],
    [-9, 0],
    [0, 4.6],
  ]);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = C.glow;
  ctx.beginPath();
  ctx.arc(4.6, 0, 2, 0, TAU);
  ctx.fill();
  ctx.fillStyle = C.ink;
  ctx.beginPath();
  ctx.arc(5, 0, 0.9, 0, TAU);
  ctx.fill();
  ctx.restore();
}

// ============ 大 Boss ============

function drawCrown(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, rot = 0): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(s, s);
  ctx.fillStyle = C.gold;
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 2.2;
  ctx.lineJoin = 'miter';
  blob(ctx, 0, 0, [
    [-9, 5.5],
    [-10.5, -5.5],
    [-4.6, -1],
    [0, -8],
    [4.6, -1],
    [10.5, -5.5],
    [9, 5.5],
  ]);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = C.red;
  ctx.fillRect(-2, -1, 4, 4);
  ctx.fillStyle = C.paper;
  ctx.fillRect(-7, 1, 2.4, 2.4);
  ctx.fillRect(4.6, 1, 2.4, 2.4);
  ctx.restore();
}

/** Boss 地面预警：出土圈、鼹鼠王冲刺带、鸦王锁定线 */
export function drawBossTelegraph(ctx: CanvasRenderingContext2D, e: Enemy, time: number): void {
  if ((!e.boss && !e.elite) || e.dead) return;
  const pulse = 0.5 + 0.5 * Math.sin(time * 16);
  ctx.save();
  if (e.emerge > 0) {
    const cfg = e.kind === 'moleking' ? BOSS.moleking : e.kind === 'molelord' ? ELITE : BOSS.crowking;
    const k = 1 - clamp(e.emerge / cfg.warn, 0, 1);
    ctx.fillStyle = `rgba(20, 20, 20, ${0.18 + 0.12 * k})`;
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.r + 12 + (1 - k) * 28, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.r + 12 + (1 - k) * 28, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = C.goldLight;
    ctx.lineWidth = 2;
    ctx.setLineDash([7, 7]);
    ctx.lineDashOffset = -time * 40;
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.r + 4, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = C.paper;
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 2.2;
    ctx.font = `900 ${Math.round(e.r * 1.15)}px ${SERIF}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeText('!', e.x, e.y + 1);
    ctx.fillText('!', e.x, e.y + 1);
    ctx.restore();
    return;
  }
  if (e.kind === 'moleking' && e.mode === 'windup') {
    const m = BOSS.moleking;
    const rage = e.bossPhase === 2;
    const tx = e.tx ?? e.x;
    const ty = e.ty ?? e.y;
    const dx = tx - e.x;
    const dy = ty - e.y;
    const dl = Math.hypot(dx, dy) || 1;
    const ux = dx / dl;
    const uy = dy / dl;
    const len = (rage ? m.p2.dashSpeed : m.dashSpeed) * m.dashT;
    const ex = e.x + ux * len;
    const ey = e.y + uy * len;
    ctx.lineCap = 'butt';
    ctx.strokeStyle = `rgba(20, 20, 20, ${0.26 + 0.1 * pulse})`;
    ctx.lineWidth = e.r * 2.3;
    ctx.beginPath();
    ctx.moveTo(e.x, e.y);
    ctx.lineTo(ex, ey);
    ctx.stroke();
    ctx.strokeStyle = `rgba(20, 20, 20, ${0.34 + 0.14 * pulse})`;
    ctx.lineWidth = e.r * 1.7;
    ctx.beginPath();
    ctx.moveTo(e.x, e.y);
    ctx.lineTo(ex, ey);
    ctx.stroke();
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 9]);
    ctx.lineDashOffset = -time * 55;
    ctx.beginPath();
    ctx.moveTo(e.x + ux * e.r, e.y + uy * e.r);
    ctx.lineTo(ex, ey);
    ctx.stroke();
    ctx.setLineDash([]);
    const ax = ex + ux * 12;
    const ay = ey + uy * 12;
    ctx.fillStyle = C.red;
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 3;
    blob(ctx, 0, 0, [
      [ax + ux * 22, ay + uy * 22],
      [ax - uy * 15, ay + ux * 15],
      [ax + uy * 15, ay - ux * 15],
    ]);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(tx, ty, 24 + pulse * 5, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = C.red;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(tx, ty, 24 + pulse * 5, 0, TAU);
    ctx.stroke();
  } else if (e.kind === 'molelord' && e.mode === 'windup') {
    const tx = e.tx ?? e.x;
    const ty = e.ty ?? e.y;
    const dx = tx - e.x;
    const dy = ty - e.y;
    const dl = Math.hypot(dx, dy) || 1;
    const ux = dx / dl;
    const uy = dy / dl;
    const len = ELITE.dashSpeed * ELITE.dashT;
    const ex = e.x + ux * len;
    const ey = e.y + uy * len;
    ctx.lineCap = 'butt';
    ctx.strokeStyle = `rgba(20, 20, 20, ${0.24 + 0.08 * pulse})`;
    ctx.lineWidth = e.r * 1.8;
    ctx.beginPath();
    ctx.moveTo(e.x, e.y);
    ctx.lineTo(ex, ey);
    ctx.stroke();
    ctx.strokeStyle = `rgba(225, 29, 46, ${0.32 + 0.14 * pulse})`;
    ctx.lineWidth = e.r * 1.25;
    ctx.beginPath();
    ctx.moveTo(e.x, e.y);
    ctx.lineTo(ex, ey);
    ctx.stroke();
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 3;
    ctx.setLineDash([9, 8]);
    ctx.lineDashOffset = -time * 55;
    ctx.beginPath();
    ctx.moveTo(e.x + ux * e.r, e.y + uy * e.r);
    ctx.lineTo(ex, ey);
    ctx.stroke();
    ctx.setLineDash([]);
    const ax = ex + ux * 10;
    const ay = ey + uy * 10;
    ctx.fillStyle = C.gold;
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 2.6;
    blob(ctx, 0, 0, [
      [ax + ux * 18, ay + uy * 18],
      [ax - uy * 12, ay + ux * 12],
      [ax + uy * 12, ay - ux * 12],
    ]);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.arc(tx, ty, 20 + pulse * 4, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = C.red;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(tx, ty, 20 + pulse * 4, 0, TAU);
    ctx.stroke();
  } else if (e.kind === 'crowking' && e.mode === 'windup') {
    const tx = e.tx ?? e.x;
    const ty = e.ty ?? e.y;
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 4.5;
    ctx.setLineDash([9, 8]);
    ctx.lineDashOffset = -time * 50;
    ctx.beginPath();
    ctx.moveTo(e.x, e.y);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    ctx.strokeStyle = C.goldLight;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(e.x, e.y);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(tx, ty, 23 + pulse * 5, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = C.red;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(tx, ty, 23 + pulse * 5, 0, TAU);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(tx - 9, ty);
    ctx.lineTo(tx + 9, ty);
    ctx.moveTo(tx, ty - 9);
    ctx.lineTo(tx, ty + 9);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawMoleKing(ctx: CanvasRenderingContext2D, e: Enemy, time: number): void {
  const cfg = BOSS.moleking;
  const emerge = e.emerge > 0;
  const s = emerge ? clamp(1 - e.emerge / cfg.warn, 0.25, 1) : 1;
  const mode = e.mode ?? 'chase';
  const tremble = mode === 'windup' ? Math.sin(time * 70) * 1.8 : 0;
  const flash = e.hitFlash ?? 0;
  const K = 1.95;
  ctx.save();
  ctx.translate(e.x + tremble, e.y + tremble * 0.6);
  if (emerge) {
    ctx.fillStyle = C.ink;
    ctx.beginPath();
    ctx.ellipse(0, 5, 40 * s + 12, 28 * s + 8, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = C.brown;
    ctx.beginPath();
    ctx.ellipse(0, 4, 37 * s + 6, 25 * s + 4, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = C.gold;
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * TAU + time * 0.5;
      const r = (26 * s + 3) * (i % 2 === 0 ? 1 : 0.62);
      ctx.save();
      ctx.translate(Math.cos(a) * r, 4 + Math.sin(a) * r * 0.62);
      ctx.rotate(a);
      ctx.fillRect(-3.4, -3.4, 6.8, 6.8);
      ctx.restore();
    }
  }
  if (e.bossPhase === 2) {
    const pul = 0.5 + 0.5 * Math.sin(time * 9);
    ctx.save();
    ctx.strokeStyle = `rgba(225, 29, 46, ${0.42 + 0.3 * pul})`;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 0, 36 + pul * 4, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(225, 29, 46, 0.95)';
    ctx.lineWidth = 2;
    ctx.setLineDash([7, 6]);
    ctx.lineDashOffset = time * 40;
    ctx.beginPath();
    ctx.arc(0, 0, 42 + pul * 2, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }
  ctx.rotate(e.angle);
  flatShadow(ctx, 2, 5, 31, 15, 0.28);
  ctx.scale(s, s);
  if (mode === 'dash') {
    for (const oy of [-17, 0, 17]) {
      ctx.strokeStyle = C.ink;
      ctx.lineWidth = 4.5;
      ctx.lineCap = 'butt';
      ctx.beginPath();
      ctx.moveTo(-36, oy);
      ctx.lineTo(-66 - Math.abs(oy) * 0.4, oy);
      ctx.stroke();
      ctx.strokeStyle = C.gold;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-40, oy);
      ctx.lineTo(-60 - Math.abs(oy) * 0.4, oy);
      ctx.stroke();
    }
  }
  ctx.save();
  ctx.scale(K, K);
  // KPI 大魔王：身后甩动的红触手
  ctx.lineCap = 'round';
  for (let pass = 0; pass < 2; pass++) {
    ctx.strokeStyle = pass === 0 ? C.ink : C.red;
    ctx.lineWidth = pass === 0 ? 5 : 2.6;
    for (let i = 0; i < 5; i++) {
      const a = Math.PI * 0.68 + (i / 4) * Math.PI * 1.64;
      const wob = Math.sin(time * 4 + i * 1.3) * 2;
      ctx.beginPath();
      ctx.moveTo(-1, 0);
      ctx.quadraticCurveTo(Math.cos(a) * 9, Math.sin(a) * 7 + wob, Math.cos(a) * 21, Math.sin(a) * 14 + wob * 2);
      ctx.stroke();
    }
  }
  ctx.fillStyle = C.ink;
  ctx.beginPath();
  ctx.ellipse(-1, 0, 16.8, 13.8, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = C.paper;
  ctx.beginPath();
  ctx.ellipse(-1, 0, 15, 12, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = C.ink;
  ctx.beginPath();
  ctx.ellipse(-3.4, 0, 8, 6.8, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(20, 20, 20, 0.55)';
  ctx.beginPath();
  ctx.ellipse(-6, 4, 4, 2.6, 0.3, 0, TAU);
  ctx.fill();
  ctx.fillStyle = C.ink;
  for (const sy of [-8, 0, 8]) {
    blob(ctx, 0, 0, [
      [-7, sy - 3.4],
      [-18, sy],
      [-7, sy + 3.4],
    ]);
    ctx.fill();
  }
  for (const side of [-1, 1] as const) {
    ctx.fillStyle = C.ink;
    rr(ctx, 2.4, side * 10.2 - 3.4, 8.4, 6.8, 1.8);
    ctx.fill();
    ctx.fillStyle = C.paper;
    ctx.fillRect(8, side * 10.2 - 2.4, 3, 4.8);
  }
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'butt';
  ctx.beginPath();
  ctx.moveTo(1.8, -8);
  ctx.lineTo(7.6, -4.8);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(1.8, 8);
  ctx.lineTo(7.6, 4.8);
  ctx.stroke();
  for (const sy of [-4.6, 4.6]) {
    ctx.fillStyle = C.ink;
    ctx.beginPath();
    ctx.arc(6.8, sy, 3.1, 0, TAU);
    ctx.fill();
    ctx.fillStyle = C.bone;
    ctx.beginPath();
    ctx.arc(6.8, sy, 2.2, 0, TAU);
    ctx.fill();
    ctx.fillStyle = C.red;
    ctx.beginPath();
    ctx.arc(7.6, sy, 1.15, 0, TAU);
    ctx.fill();
  }
  ctx.fillStyle = C.ink;
  ctx.beginPath();
  ctx.arc(12.8, 0, 5, 0, TAU);
  ctx.fill();
  ctx.fillStyle = C.red;
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(12.8, 0, 5.2, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = C.bone;
  ctx.font = `900 7.4px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('¥', 12.8, 0.6);
  if (flash > 0) {
    ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(0.72, flash * 5)})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, 17, 13.5, 0, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
  drawCrown(ctx, 4, -19, 1.55, -0.3 + Math.sin(time * 3) * 0.05);
  if (mode === 'rest') {
    for (let i = 0; i < 3; i++) {
      const a = time * 4 + (i / 3) * TAU;
      ctx.save();
      ctx.translate(Math.cos(a) * 31, Math.sin(a) * 18);
      ctx.rotate(a);
      ctx.fillStyle = C.gold;
      ctx.strokeStyle = C.ink;
      ctx.lineWidth = 1.4;
      ctx.fillRect(-3.2, -3.2, 6.4, 6.4);
      ctx.strokeRect(-3.2, -3.2, 6.4, 6.4);
      ctx.restore();
    }
  }
  ctx.restore();
}

export function drawCrowKing(ctx: CanvasRenderingContext2D, e: Enemy, time: number): void {
  const cfg = BOSS.crowking;
  const emerge = e.emerge > 0;
  const s = emerge ? clamp(1 - e.emerge / cfg.warn, 0.3, 1) : 1;
  const mode = e.mode ?? 'chase';
  const flap = Math.sin(time * 17 + e.phase);
  const flash = e.hitFlash ?? 0;
  ctx.save();
  ctx.translate(e.x, e.y);
  flatShadow(ctx, 10, 24, 25, 11, 0.24);
  if (emerge) {
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 3.4;
    ctx.setLineDash([6, 7]);
    ctx.beginPath();
    ctx.arc(0, 0, 30 * s + 8, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.rotate(e.angle);
  ctx.scale(s, s);
  if (mode === 'dive') {
    for (const oy of [-13, 0, 13]) {
      ctx.strokeStyle = C.ink;
      ctx.lineWidth = 4.4;
      ctx.beginPath();
      ctx.moveTo(-30, oy);
      ctx.lineTo(-58, oy);
      ctx.stroke();
      ctx.strokeStyle = C.gold;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-34, oy);
      ctx.lineTo(-54, oy);
      ctx.stroke();
    }
  }
  for (const side of [-1, 1] as const) {
    ctx.save();
    ctx.translate(-2, side * 8);
    ctx.rotate(side * flap * 0.5);
    ctx.fillStyle = C.blue;
    blob(ctx, 2, side * 3, [
      [7, 0],
      [-2, side * 27],
      [-19, side * 34],
      [-9, side * 15],
      [-12, side * 3],
    ]);
    ctx.fill();
    ctx.fillStyle = C.ink;
    blob(ctx, 0, 0, [
      [7, 0],
      [-2, side * 26],
      [-17, side * 33],
      [-8, side * 15],
      [-11, side * 3],
    ]);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-8, side * 5);
    ctx.lineTo(-14, side * 27);
    ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = C.ink;
  blob(ctx, 0, 0, [
    [-11, -6],
    [-33, -11],
    [-27, 0],
    [-33, 11],
    [-11, 6],
  ]);
  ctx.fill();
  ctx.fillStyle = C.ink;
  ctx.beginPath();
  ctx.ellipse(0, 0, 19.5, 13.6, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#141414';
  ctx.beginPath();
  ctx.ellipse(0, 0, 17, 11.4, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = C.ink;
  ctx.beginPath();
  ctx.arc(14, 0, 10.2, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#141414';
  ctx.beginPath();
  ctx.arc(14, 0, 8.2, 0, TAU);
  ctx.fill();
  ctx.fillStyle = C.gold;
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 2;
  blob(ctx, 0, 0, [
    [20, -4.4],
    [20, 4.4],
    [33, 0],
  ]);
  ctx.fill();
  ctx.stroke();
  for (const side of [-1, 1] as const) {
    ctx.fillStyle = C.red;
    ctx.beginPath();
    ctx.arc(15.4, side * 3.4, 2.4, 0, TAU);
    ctx.fill();
    ctx.fillStyle = C.ink;
    ctx.beginPath();
    ctx.arc(16.2, side * 3.4, 1.1, 0, TAU);
    ctx.fill();
  }
  // 周一综合症：胸口挂着一只大闹钟
  ctx.fillStyle = C.paper;
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(-1, 0, 10.5, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = C.red;
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU;
    ctx.beginPath();
    ctx.arc(-1 + Math.cos(a) * 7.4, Math.sin(a) * 7.4, 1.1, 0, TAU);
    ctx.fill();
  }
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-1, 0);
  ctx.lineTo(-1 + Math.cos(-Math.PI / 2 + time * 0.6) * 5.2, Math.sin(-Math.PI / 2 + time * 0.6) * 5.2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-1, 0);
  ctx.lineTo(-1 + Math.cos(time * 2.2) * 6.8, Math.sin(time * 2.2) * 6.8);
  ctx.stroke();
  ctx.fillStyle = C.red;
  ctx.beginPath();
  ctx.arc(-1, 0, 1.8, 0, TAU);
  ctx.fill();
  drawCrown(ctx, 11, 0, 1.3, (Math.PI / 2) * Math.sign(e.orbit ?? 1) * 0.35);
  if (flash > 0) {
    ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(0.68, flash * 5)})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, 30, 21, 0, 0, TAU);
    ctx.fill();
  }
  if (mode === 'rest') {
    for (let i = 0; i < 3; i++) {
      const a = time * 4 + (i / 3) * TAU;
      ctx.save();
      ctx.translate(Math.cos(a) * 25, Math.sin(a) * 13);
      ctx.rotate(a);
      ctx.fillStyle = C.gold;
      ctx.strokeStyle = C.ink;
      ctx.lineWidth = 1.4;
      ctx.fillRect(-3.2, -3.2, 6.4, 6.4);
      ctx.strokeRect(-3.2, -3.2, 6.4, 6.4);
      ctx.restore();
    }
  }
  ctx.restore();
}

// ============ 掉落物 / 道具 ============

export function drawPickup(ctx: CanvasRenderingContext2D, p: Pickup, time: number): void {
  const s = 1 + Math.sin(time * 7 + p.phase) * 0.12;
  ctx.save();
  ctx.translate(p.x, p.y + Math.sin(time * 5 + p.phase) * 1.2);
  ctx.rotate(p.phase * 0.5 + Math.sin(time * 3 + p.phase) * 0.3);
  ctx.scale(s, s);
  ctx.fillStyle = C.ink;
  blob(ctx, 0, 0, [
    [-5.6, 0],
    [-2, -4],
    [5.8, 0],
    [0, 3.2],
  ]);
  ctx.fill();
  ctx.fillStyle = C.goldLight;
  blob(ctx, -0.4, -0.4, [
    [-4.4, 0],
    [-1.6, -3],
    [4.4, 0],
    [0, 2.4],
  ]);
  ctx.fill();
  ctx.restore();
}

/** 地上道具：光柱 + 地面双环 + 名牌，比上一版大一圈 */
export function drawItem(ctx: CanvasRenderingContext2D, it: ItemDrop, time: number): void {
  const def = itemDef(it.kind);
  const bob = Math.sin(time * 3 + it.phase) * 2.4;
  const pulse = 0.5 + 0.5 * Math.sin(time * 5 + it.phase);
  let alpha = 1;
  if (it.ttl < 4) alpha = 0.55 + 0.45 * Math.abs(Math.sin(time * 10 + it.phase));
  ctx.save();
  ctx.translate(it.x, it.y);
  ctx.globalAlpha = alpha;

  ctx.save();
  ctx.rotate(time * 1.2 + it.phase);
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 3.2;
  ctx.setLineDash([9, 6]);
  ctx.beginPath();
  ctx.ellipse(0, 14, 21, 9, 0, 0, TAU);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = C.goldLight;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(0, 14, 16, 6.5, 0, 0, TAU);
  ctx.stroke();
  ctx.restore();

  // 向上光柱
  ctx.save();
  ctx.globalAlpha = alpha * (0.3 + 0.16 * pulse);
  ctx.fillStyle = def.color === '#f3f0e7' ? C.goldLight : def.color;
  blob(ctx, 0, 0, [
    [-9, -4],
    [-15, -66],
    [15, -66],
    [9, -4],
  ]);
  ctx.fill();
  ctx.globalAlpha = alpha * 0.85;
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 6]);
  ctx.lineDashOffset = -time * 30;
  ctx.beginPath();
  ctx.moveTo(-8, -8);
  ctx.lineTo(-13, -58);
  ctx.moveTo(8, -8);
  ctx.lineTo(13, -58);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  ctx.save();
  ctx.translate(0, bob - 3);
  ctx.save();
  ctx.rotate(Math.PI / 4 + time * 0.5);
  ctx.fillStyle = `rgba(225, 29, 46, ${0.16 + 0.1 * pulse})`;
  ctx.fillRect(-17, -17, 34, 34);
  ctx.restore();
  flatShadow(ctx, 1, 17 - bob, 13, 5, 0.28);
  ctx.scale(1.18, 1.18);

  switch (it.kind) {
    case 'apple': {
      ctx.fillStyle = C.ink;
      ctx.beginPath();
      ctx.arc(0, 1, 11.6, 0, TAU);
      ctx.fill();
      ctx.fillStyle = C.red;
      ctx.beginPath();
      ctx.arc(0, 1, 9.2, 0, TAU);
      ctx.fill();
      ctx.fillStyle = C.paper;
      ctx.beginPath();
      ctx.arc(-3.4, -2.2, 2.6, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = C.ink;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(0, -8);
      ctx.lineTo(1.4, -14);
      ctx.stroke();
      ctx.fillStyle = C.gold;
      ctx.strokeStyle = C.ink;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(6, -12, 4.6, 2.4, -0.5, 0, TAU);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'whirl': {
      ctx.strokeStyle = C.ink;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, -1, 14 + pulse * 2, 0.2, 2.1);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, -1, 14 + pulse * 2, 3.3, 5.2);
      ctx.stroke();
      ctx.fillStyle = C.ink;
      ctx.beginPath();
      ctx.arc(0, 0, 11.4, 0, TAU);
      ctx.fill();
      ctx.fillStyle = C.gold;
      ctx.beginPath();
      ctx.arc(0, 0, 9, 0, TAU);
      ctx.fill();
      ctx.fillStyle = C.goldLight;
      ctx.beginPath();
      ctx.arc(-2.6, -2.6, 2.8, 0, TAU);
      ctx.fill();
      ctx.fillStyle = C.red;
      rr(ctx, -10.4, -1.6, 20.8, 4, 0.8);
      ctx.fill();
      ctx.strokeStyle = C.ink;
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.fillStyle = C.ink;
      ctx.beginPath();
      ctx.arc(0, 10.6, 2.4, 0, TAU);
      ctx.fill();
      break;
    }
    case 'clover': {
      ctx.strokeStyle = C.ink;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, 3);
      ctx.lineTo(3, 13);
      ctx.stroke();
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * TAU + Math.PI / 4;
        ctx.save();
        ctx.translate(Math.cos(a) * 7, Math.sin(a) * 7 - 1);
        ctx.rotate(a + Math.PI / 2);
        ctx.fillStyle = i % 2 === 0 ? C.oliveLight : C.sage;
        ctx.strokeStyle = C.ink;
        ctx.lineWidth = 2;
        blob(ctx, 0, 0, [
          [0, 5.2],
          [-5.4, -2.2],
          [0, -0.6],
          [5.4, -2.2],
        ]);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      ctx.fillStyle = C.gold;
      ctx.beginPath();
      ctx.arc(0, -1, 2.2, 0, TAU);
      ctx.fill();
      break;
    }
    case 'pinwheel': {
      ctx.strokeStyle = C.ink;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, 2);
      ctx.lineTo(0, 16);
      ctx.stroke();
      ctx.save();
      ctx.translate(0, -2);
      ctx.rotate(time * 4 + it.phase);
      const cols = [C.red, C.ink, C.red, C.paper];
      for (let i = 0; i < 4; i++) {
        ctx.save();
        ctx.rotate((i / 4) * TAU);
        ctx.fillStyle = cols[i];
        ctx.strokeStyle = C.ink;
        ctx.lineWidth = 2;
        blob(ctx, 0, 0, [
          [0, 0],
          [4.4, -9.6],
          [-1.6, -12.4],
          [-2.6, -3.4],
        ]);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      ctx.fillStyle = C.ink;
      ctx.beginPath();
      ctx.arc(0, 0, 2.8, 0, TAU);
      ctx.fill();
      ctx.fillStyle = C.paper;
      ctx.beginPath();
      ctx.arc(0, 0, 1.2, 0, TAU);
      ctx.fill();
      ctx.restore();
      break;
    }
    case 'woolbomb':
    default: {
      ctx.fillStyle = C.ink;
      for (const [px, py, pr] of [
        [-5, 2, 6.2],
        [5, 2, 6.2],
        [0, -5, 6.6],
        [0, 5, 5.8],
        [0, 0, 8.4],
      ] as const) {
        ctx.beginPath();
        ctx.arc(px, py, pr + 2.3, 0, TAU);
        ctx.fill();
      }
      ctx.fillStyle = C.bone;
      for (const [px, py, pr] of [
        [-5, 2, 6.2],
        [5, 2, 6.2],
        [0, -5, 6.6],
        [0, 5, 5.8],
        [0, 0, 8.4],
      ] as const) {
        ctx.beginPath();
        ctx.arc(px, py, pr, 0, TAU);
        ctx.fill();
      }
      ctx.fillStyle = C.red;
      ctx.beginPath();
      ctx.arc(0, 0, 3.4 + pulse * 1.4, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = C.ink;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(0, -10);
      ctx.quadraticCurveTo(3, -15, 7, -14);
      ctx.stroke();
      ctx.fillStyle = C.goldLight;
      ctx.beginPath();
      ctx.arc(8, -15, 2.6 + pulse * 1.6, 0, TAU);
      ctx.fill();
      break;
    }
  }
  ctx.restore();

  // 名牌
  const tag = def.short;
  ctx.font = `900 10px ${FONT}`;
  const tw = Math.max(30, ctx.measureText(tag).width + 14);
  ctx.fillStyle = C.ink;
  rr(ctx, -tw / 2 + 2, 24, tw, 15, 2);
  ctx.fill();
  ctx.fillStyle = C.paper;
  rr(ctx, -tw / 2, 22, tw, 15, 2);
  ctx.fill();
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.fillStyle = C.ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(tag, 0, 30);
  ctx.restore();
}

/** 屏幕边缘的道具方向牌：道具出画时指着它，写名字和米数（64px = 1 米） */
export function drawItemTrackers(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  items: ItemDrop[],
  camX: number,
  camY: number,
  time: number,
): void {
  const safeL = 24;
  const safeR = w - 24;
  const safeT = 92;
  const safeB = h - 26;
  for (const it of items) {
    if (it.dead) continue;
    const sx = it.x - (camX - w / 2);
    const sy = it.y - (camY - h / 2);
    if (sx >= 4 && sx <= w - 4 && sy >= 4 && sy <= h - 4) continue;
    const cx = w / 2;
    const cy = h / 2;
    const dx = sx - cx;
    const dy = sy - cy;
    let t = Infinity;
    if (dx > 0.001) t = Math.min(t, (safeR - cx) / dx);
    else if (dx < -0.001) t = Math.min(t, (safeL - cx) / dx);
    if (dy > 0.001) t = Math.min(t, (safeB - cy) / dy);
    else if (dy < -0.001) t = Math.min(t, (safeT - cy) / dy);
    if (!Number.isFinite(t) || t <= 0) continue;
    let px = clamp(cx + dx * t, safeL, safeR);
    let py = clamp(cy + dy * t, safeT, safeB);
    // 右下角留给「剪爆」按钮：箭头落在这里时往上让一让
    if (px > w - 112 && py > h - 132) py = h - 136;
    const ang = Math.atan2(dy, dx);
    const def = itemDef(it.kind);
    const pulse = 0.5 + 0.5 * Math.sin(time * 7 + it.phase);
    const distM = Math.max(1, Math.round(Math.hypot(dx, dy) / 64));

    ctx.save();
    ctx.translate(px, py);
    ctx.save();
    ctx.rotate(ang);
    ctx.fillStyle = C.ink;
    blob(ctx, 2, 2, [
      [31, 0],
      [17, -10],
      [20, 0],
      [17, 10],
    ]);
    ctx.fill();
    ctx.fillStyle = C.red;
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 2.4;
    blob(ctx, 0, 0, [
      [29, 0],
      [15, -9],
      [18, 0],
      [15, 9],
    ]);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    const R = 15 + pulse * 1.6;
    ctx.fillStyle = C.ink;
    ctx.beginPath();
    ctx.arc(2.4, 2.4, R, 0, TAU);
    ctx.fill();
    ctx.fillStyle = C.paper;
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(0, 0, R, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = def.color === '#f3f0e7' ? C.goldLight : def.color;
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 1.6;
    ctx.save();
    ctx.rotate(Math.PI / 4);
    ctx.fillRect(-5.4, -5.4, 10.8, 10.8);
    ctx.strokeRect(-5.4, -5.4, 10.8, 10.8);
    ctx.restore();

    const label = `${def.short} ${distM}m`;
    ctx.font = `900 11px ${FONT}`;
    const tw = ctx.measureText(label).width + 14;
    let lx = -Math.cos(ang) * (tw / 2 + 22);
    let ly = -Math.sin(ang) * 30;
    lx = clamp(lx, -px + tw / 2 + 5, w - px - tw / 2 - 5);
    ly = clamp(ly, -py + 80, h - py - 20);
    ctx.fillStyle = C.ink;
    rr(ctx, lx - tw / 2 + 2, ly - 8 + 2, tw, 17, 2);
    ctx.fill();
    ctx.fillStyle = C.goldLight;
    rr(ctx, lx - tw / 2, ly - 8, tw, 17, 2);
    ctx.fill();
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.fillStyle = C.ink;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, lx, ly + 1);
    ctx.restore();
  }
}

// ============ 特效 ============

export function drawParticle(ctx: CanvasRenderingContext2D, p: Particle): void {
  const k = p.life / p.maxLife;
  ctx.save();
  ctx.globalAlpha = Math.min(1, k * 1.7);
  ctx.translate(p.x, p.y);
  ctx.rotate(p.rot);
  ctx.fillStyle = p.color;
  if (p.kind === 'clip' || p.kind === 'feather' || p.kind === 'confetti') {
    ctx.fillRect(-p.size, -p.size * 0.42, p.size * 2, p.size * 0.84);
  } else if (p.kind === 'dirt') {
    ctx.beginPath();
    ctx.moveTo(0, -p.size);
    ctx.lineTo(p.size * 0.9, p.size * 0.8);
    ctx.lineTo(-p.size * 0.9, p.size * 0.7);
    ctx.closePath();
    ctx.fill();
  } else if (p.kind === 'spark') {
    const s = p.size * (0.45 + 0.55 * k);
    ctx.fillRect(-s, -s, s * 2, s * 2);
  } else if (p.kind === 'ink') {
    ctx.beginPath();
    ctx.arc(0, 0, p.size * (0.5 + 0.6 * k), 0, TAU);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.arc(0, 0, p.size * (0.6 + 0.45 * k), 0, TAU);
    ctx.fill();
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.restore();
}

export function drawFloater(ctx: CanvasRenderingContext2D, f: Floater): void {
  const a = Math.min(1, (f.life / f.maxLife) * 1.9);
  ctx.save();
  ctx.globalAlpha = a;
  ctx.font = `900 ${f.size}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = C.ink;
  ctx.fillText(f.text, f.x + 1.8, f.y + 1.8);
  ctx.fillStyle = f.color;
  ctx.fillText(f.text, f.x, f.y);
  ctx.restore();
}

export function drawRing(ctx: CanvasRenderingContext2D, ring: Ring): void {
  const k = 1 - ring.life / ring.maxLife;
  const ease = 1 - (1 - k) * (1 - k);
  const r = ring.r0 + (ring.r1 - ring.r0) * ease;
  ctx.save();
  ctx.globalAlpha = Math.max(0, 1 - k);
  if (ring.accent) {
    ctx.strokeStyle = ring.accent;
    ctx.lineWidth = Math.max(1.5, ring.width * (1 - k * 0.5));
    ctx.beginPath();
    ctx.arc(ring.x + 3, ring.y + 3, r, 0, TAU);
    ctx.stroke();
  }
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = Math.max(2, ring.width * (1 - k * 0.4) + 2.4);
  ctx.beginPath();
  ctx.arc(ring.x, ring.y, r, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = ring.color;
  ctx.lineWidth = Math.max(1.4, ring.width * (1 - k * 0.55));
  ctx.beginPath();
  ctx.arc(ring.x, ring.y, r, 0, TAU);
  ctx.stroke();
  ctx.restore();
}

export function drawSplat(ctx: CanvasRenderingContext2D, s: Splat): void {
  const k = s.life / s.maxLife;
  ctx.save();
  ctx.globalAlpha = Math.min(0.55, k * 0.6);
  ctx.translate(s.x, s.y);
  ctx.rotate(s.rot);
  ctx.fillStyle = s.color;
  ctx.beginPath();
  ctx.ellipse(0, 0, s.r, s.r * 0.62, 0, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(s.r * 0.7, -s.r * 0.35, s.r * 0.3, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(-s.r * 0.62, s.r * 0.22, s.r * 0.22, 0, TAU);
  ctx.fill();
  ctx.restore();
}


// ============ P0：回旋剪 / 墨浪 / 紫蓟毒 / 精英 / 砸地 / 觉醒 ============

function drawOneScissor(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rot: number,
  len: number,
  hot: boolean,
  big = false,
): void {
  const L = len / 2;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  if (big) ctx.scale(1.35, 1.35);
  // 两片交叉剪刃
  ctx.lineJoin = 'miter';
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 1.9;
  ctx.fillStyle = hot ? C.goldLight : C.bone;
  blob(ctx, 0, 0, [
    [-L * 0.55, 2.6],
    [L, -2.6],
    [L * 0.8, 3.6],
    [-L * 0.4, 6.6],
  ]);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = hot ? C.gold : C.paper;
  blob(ctx, 0, 0, [
    [-L * 0.55, -2.6],
    [L, 2.6],
    [L * 0.8, -3.6],
    [-L * 0.4, -6.6],
  ]);
  ctx.fill();
  ctx.stroke();
  // 朱红指环
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 4.2;
  ctx.beginPath();
  ctx.arc(-L * 0.86, -4.2, 3.5, 0, TAU);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(-L * 0.86, 4.2, 3.5, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = C.red;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(-L * 0.86, -4.2, 3.5, 0, TAU);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(-L * 0.86, 4.2, 3.5, 0, TAU);
  ctx.stroke();
  // 轴心：美工刀的红色推钮
  ctx.fillStyle = C.red;
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(-L * 0.08, 0, 3.4, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = C.bone;
  ctx.fillRect(-L * 0.08 - 1.3, -1.1, 2.6, 2.2);
  ctx.restore();
}

/** 环绕回旋剪：拖尾弧 + 每把剪刀 */
export function drawScissors(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  rot: number,
  count: number,
  orbitR: number,
  len: number,
  time: number,
  hot: boolean,
  frenzy: boolean,
): void {
  if (count <= 0) return;
  const hotAll = hot || frenzy;
  ctx.save();
  for (let i = 0; i < count; i++) {
    const a = rot + (i / count) * TAU;
    const x = px + Math.cos(a) * orbitR;
    const y = py + Math.sin(a) * orbitR;
    // 背后的旋转拖尾
    ctx.strokeStyle = hotAll ? 'rgba(225, 29, 46, 0.5)' : 'rgba(225, 29, 46, 0.34)';
    ctx.lineWidth = frenzy ? 7 : 5;
    ctx.beginPath();
    ctx.arc(px, py, orbitR, a - (frenzy ? 0.52 : 0.36), a);
    ctx.stroke();
    ctx.strokeStyle = hotAll ? 'rgba(225, 29, 46, 0.85)' : 'rgba(255, 255, 255, 0.58)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(px, py, orbitR, a - (frenzy ? 0.4 : 0.26), a);
    ctx.stroke();
    if (frenzy) {
      ctx.fillStyle = 'rgba(225, 29, 46, 0.3)';
      ctx.beginPath();
      ctx.arc(px, py, 15 + Math.sin(time * 18 + i) * 2.5, 0, TAU);
      ctx.fill();
    }
    drawOneScissor(ctx, x, y, a + Math.PI / 2, len, hotAll, false);
  }
  ctx.restore();
}

/** 回旋订书机：一只带小眼睛的大订书机 */
function drawStapler(ctx: CanvasRenderingContext2D, x: number, y: number, rot: number, scale: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(scale, scale);
  // 底座
  ctx.fillStyle = C.ink;
  rr(ctx, -18, 6, 36, 9, 3);
  ctx.fill();
  ctx.fillStyle = C.red;
  rr(ctx, -16, 7.6, 32, 5.4, 2);
  ctx.fill();
  // 上臂
  ctx.fillStyle = C.ink;
  rr(ctx, -18, -14, 36, 13, 4);
  ctx.fill();
  ctx.fillStyle = C.paper;
  rr(ctx, -16, -12.2, 32, 9.4, 3);
  ctx.fill();
  // 小眼睛
  ctx.fillStyle = C.ink;
  ctx.beginPath();
  ctx.arc(-3, -7.4, 1.5, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(5, -7.4, 1.5, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(1, -4.4, 2.6, 0.15, Math.PI - 0.15);
  ctx.stroke();
  // 转轴
  ctx.fillStyle = C.gold;
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(-12, -1, 3.4, 0, TAU);
  ctx.fill();
  ctx.stroke();
  // 出钉口
  ctx.fillStyle = C.ink;
  ctx.fillRect(11, -4, 6, 10);
  ctx.fillStyle = C.gold;
  ctx.fillRect(12, -1.6, 6, 2.6);
  ctx.restore();
}

export function drawBoomerangs(ctx: CanvasRenderingContext2D, bs: Boomerang[], time: number): void {
  for (const b of bs) {
    if (b.dead) continue;
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.strokeStyle = C.blue;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.radius + 8, time * 10, time * 10 + 2.4);
    ctx.stroke();
    ctx.globalAlpha = 1;
    // 速度拖线
    ctx.strokeStyle = 'rgba(225, 29, 46,0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(b.x - Math.cos(b.dir) * 22, b.y - Math.sin(b.dir) * 22);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.restore();
    drawStapler(ctx, b.x, b.y, time * 12, b.radius / 17);
  }
}

/** 墨浪：向前推进的粗墨带 + 纸/金浪芯 + 朱红浪尖 */
export function drawInkWaves(ctx: CanvasRenderingContext2D, waves: InkWave[], time: number): void {
  for (const w of waves) {
    const k = w.traveled / w.reach;
    const alpha = Math.max(0, Math.min(1, (1 - k) * 2.6));
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(w.x, w.y);
    ctx.rotate(w.angle);
    const hw = w.halfW;
    // 身后拖尾虚线
    ctx.strokeStyle = 'rgba(20, 20, 20,0.5)';
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 7]);
    ctx.lineDashOffset = time * 40;
    for (const oy of [-hw * 0.55, 0, hw * 0.55]) {
      ctx.beginPath();
      ctx.moveTo(-30 - Math.abs(oy) * 0.2, oy);
      ctx.lineTo(-62 - Math.abs(oy) * 0.2, oy);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    // 墨底大浪
    ctx.fillStyle = C.ink;
    ctx.beginPath();
    ctx.moveTo(14, 0);
    ctx.quadraticCurveTo(2, -hw, -16, -hw);
    ctx.quadraticCurveTo(-6, -hw * 0.5, -24, 0);
    ctx.quadraticCurveTo(-6, hw * 0.5, -16, hw);
    ctx.quadraticCurveTo(2, hw, 14, 0);
    ctx.closePath();
    ctx.fill();
    // 深潜浪芯
    ctx.fillStyle = C.blue;
    ctx.beginPath();
    ctx.moveTo(6, 0);
    ctx.quadraticCurveTo(-2, -hw * 0.74, -14, -hw * 0.74);
    ctx.quadraticCurveTo(-7, -hw * 0.36, -18, 0);
    ctx.quadraticCurveTo(-7, hw * 0.36, -14, hw * 0.74);
    ctx.quadraticCurveTo(-2, hw * 0.74, 6, 0);
    ctx.closePath();
    ctx.fill();
    // 金带
    ctx.fillStyle = C.gold;
    ctx.beginPath();
    ctx.moveTo(1, 0);
    ctx.quadraticCurveTo(-4, -hw * 0.42, -11, -hw * 0.42);
    ctx.quadraticCurveTo(-7, -hw * 0.2, -13, 0);
    ctx.quadraticCurveTo(-7, hw * 0.2, -11, hw * 0.42);
    ctx.quadraticCurveTo(-4, hw * 0.42, 1, 0);
    ctx.closePath();
    ctx.fill();
    // 朱红浪尖三角齿
    const teeth = Math.max(3, Math.round(hw / 10));
    for (let i = 0; i < teeth; i++) {
      const ty = -hw * 0.86 + (i / (teeth - 1)) * hw * 1.72;
      ctx.fillStyle = i % 2 === 0 ? C.red : C.goldLight;
      ctx.strokeStyle = C.ink;
      ctx.lineWidth = 1.4;
      blob(ctx, 0, 0, [
        [14, ty],
        [3, ty - 5],
        [3, ty + 5],
      ]);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }
}

/** 画大饼：一张张摊在地上的大饼 + 芝麻泡 */
export function drawPoisonPools(ctx: CanvasRenderingContext2D, pools: PoisonPool[], time: number): void {
  for (const pool of pools) {
    if (pool.dead) continue;
    const k = pool.life / pool.maxLife;
    const fade = Math.min(1, (1 - k) * 7, k * 6);
    ctx.save();
    ctx.globalAlpha = Math.max(0, fade);
    ctx.translate(pool.x, pool.y);
    // 外圈墨边
    ctx.fillStyle = C.ink;
    ctx.beginPath();
    ctx.ellipse(0, 0, pool.r + 3, pool.r * 0.66 + 3, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#e9e4d8';
    ctx.beginPath();
    ctx.ellipse(0, 0, pool.r, pool.r * 0.66, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
    ctx.beginPath();
    ctx.ellipse(-pool.r * 0.18, -pool.r * 0.12, pool.r * 0.58, pool.r * 0.34, 0, 0, TAU);
    ctx.fill();
    // 饼纹：交叉的焦痕
    ctx.strokeStyle = 'rgba(20, 20, 20, 0.42)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-pool.r * 0.52, 0);
    ctx.lineTo(pool.r * 0.52, 0);
    ctx.moveTo(0, -pool.r * 0.34);
    ctx.lineTo(0, pool.r * 0.34);
    ctx.moveTo(-pool.r * 0.36, -pool.r * 0.24);
    ctx.lineTo(pool.r * 0.36, pool.r * 0.24);
    ctx.stroke();
    // 冒泡
    for (let i = 0; i < 4; i++) {
      const a = time * 1.6 + i * 1.7 + pool.id;
      const bx = Math.cos(a) * pool.r * 0.56;
      const by = Math.sin(a * 1.3) * pool.r * 0.32;
      const br = 3 + (0.5 + 0.5 * Math.sin(time * 6 + i)) * 2.4;
      ctx.fillStyle = i % 2 === 0 ? C.red : C.goldLight;
      ctx.strokeStyle = C.ink;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, TAU);
      ctx.fill();
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(20, 20, 20, 0.6)';
    ctx.lineWidth = 1.8;
    ctx.setLineDash([6, 7]);
    ctx.lineDashOffset = time * 20;
    ctx.beginPath();
    ctx.ellipse(0, 0, pool.r - 2, pool.r * 0.62, 0, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }
}

/** 空中的毒瓶 */
export function drawPoisonFlasks(ctx: CanvasRenderingContext2D, flasks: PoisonFlask[], time: number): void {
  for (const f of flasks) {
    if (f.dead) continue;
    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.rotate(time * 9 + f.id);
    ctx.fillStyle = C.ink;
    ctx.beginPath();
    ctx.arc(0, 0, 9, 0, TAU);
    ctx.fill();
    ctx.fillStyle = C.goldLight;
    ctx.beginPath();
    ctx.arc(0, 0, 6.6, 0, TAU);
    ctx.fill();
    ctx.fillStyle = C.goldLight;
    ctx.fillRect(-2.4, -11, 4.8, 5);
    ctx.fillStyle = C.ink;
    ctx.fillRect(-1.2, -6, 2.4, 4);
    ctx.fillStyle = C.red;
    ctx.beginPath();
    ctx.arc(-2, -1, 2.2, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
}

/** 敌人头顶的毒层小菱形 */
export function drawPoisonMarks(ctx: CanvasRenderingContext2D, e: Enemy, time: number): void {
  const n = Math.min(5, e.poison ?? 0);
  if (n <= 0) return;
  const y = e.y - e.r - 9 - (e.boss || e.elite ? 10 : 0);
  ctx.save();
  for (let i = 0; i < n; i++) {
    const x = e.x + (i - (n - 1) / 2) * 7;
    const wob = Math.sin(time * 7 + i * 1.3) * 1.2;
    ctx.fillStyle = i === n - 1 && n >= 5 ? C.red : C.blue;
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 1.2;
    blob(ctx, x, y + wob, [
      [0, -3.3],
      [3.3, 0],
      [0, 3.3],
      [-3.3, 0],
    ]);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

/** 巨鼹督军的名字 + 血条 */
export function drawEliteBar(ctx: CanvasRenderingContext2D, e: Enemy, _time: number): void {
  if (!e.elite || e.dead) return;
  const w = 76;
  const h = 9;
  const x = e.x - w / 2;
  const y = e.y - e.r - 30;
  const pct = Math.max(0, Math.min(1, (e.hp ?? 0) / (e.maxHp ?? 1)));
  ctx.save();
  ctx.font = `900 11px ${SERIF}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 3;
  ctx.strokeStyle = C.ink;
  ctx.strokeText(ELITE.name, e.x, y - 9);
  ctx.fillStyle = C.goldLight;
  ctx.fillText(ELITE.name, e.x, y - 9);
  ctx.fillStyle = C.ink;
  rr(ctx, x - 2, y - 2, w + 4, h + 4, 3);
  ctx.fill();
  ctx.fillStyle = C.paper;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = C.gold;
  ctx.fillRect(x, y, w * pct, h);
  ctx.fillStyle = C.red;
  ctx.fillRect(x, y + h - 2, w * pct, 2);
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 1.6;
  ctx.strokeRect(x, y, w, h);
  ctx.restore();
}

/** 鼹鼠王二阶段砸地预警圈 */
export function drawSlams(ctx: CanvasRenderingContext2D, slams: Slam[], time: number): void {
  for (const s of slams) {
    if (s.dead) continue;
    const k = 1 - Math.max(0, s.t) / s.delay;
    const pul = 0.5 + 0.5 * Math.sin(time * 22);
    ctx.save();
    ctx.fillStyle = `rgba(225, 29, 46, ${0.1 + 0.16 * k})`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = C.red;
    ctx.lineWidth = 2.2;
    ctx.setLineDash([7, 6]);
    ctx.lineDashOffset = time * 50;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r - 5, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 3.4;
    const rr2 = s.r * (1 - k * 0.72);
    ctx.beginPath();
    ctx.arc(s.x, s.y, rr2, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = `rgba(225, 29, 46, ${0.6 + 0.3 * pul})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(s.x, s.y, rr2, 0, TAU);
    ctx.stroke();
    ctx.fillStyle = C.red;
    blob(ctx, s.x, s.y, [
      [0, -9],
      [9, 7],
      [-9, 7],
    ]);
    ctx.fill();
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }
}

/** 觉醒光环：满了脚下金圈；剪爆中金红双环旋转 */
export function drawAwakenAura(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  time: number,
  active: number,
  ready: boolean,
): void {
  if (active <= 0 && !ready) return;
  ctx.save();
  ctx.translate(x, y);
  if (active > 0) {
    const pul = 0.5 + 0.5 * Math.sin(time * 18);
    ctx.strokeStyle = 'rgba(225, 29, 46, 0.85)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 0, 38 + pul * 5, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(225, 29, 46, 0.85)';
    ctx.lineWidth = 3;
    ctx.setLineDash([12, 8]);
    ctx.lineDashOffset = -time * 80;
    ctx.beginPath();
    ctx.arc(0, 0, 47 + pul * 3, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
  } else if (ready) {
    const pul = 0.5 + 0.5 * Math.sin(time * 5);
    ctx.strokeStyle = `rgba(20, 20, 20, ${0.45 + 0.3 * pul})`;
    ctx.lineWidth = 2.4;
    ctx.setLineDash([6, 8]);
    ctx.lineDashOffset = time * 24;
    ctx.beginPath();
    ctx.arc(0, 0, 31 + pul * 2, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();
}

export function drawAmbient(ctx: CanvasRenderingContext2D, w: number, h: number, time: number): void {
  ctx.save();
  for (let i = 0; i < 8; i++) {
    const seed = (i + 1) * 1.618;
    const px = ((seed * 137.5 + time * (9 + (i % 3) * 5)) % (w + 50)) - 25;
    const py =
      ((((seed * 73.1 - time * (5 + (i % 3) * 3)) % (h + 50)) + (h + 50)) % (h + 50)) - 25;
    const wob = Math.sin(time * 1.3 + i * 1.7) * 12;
    ctx.globalAlpha = 0.22 + 0.12 * Math.sin(time * 2 + i);
    ctx.fillStyle = i % 3 === 0 ? C.blue : i % 3 === 1 ? C.red : C.goldLight;
    ctx.save();
    ctx.translate(px + wob, py);
    ctx.rotate(time * 0.8 + i);
    if (i % 2 === 0) ctx.fillRect(-3, -1.4, 6, 2.8);
    else {
      ctx.beginPath();
      ctx.moveTo(0, -3.4);
      ctx.lineTo(3.2, 2.6);
      ctx.lineTo(-3.2, 2.6);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
  ctx.restore();
}

/** 四角裁切线 + 纸边压暗，给画面海报感 */
export function drawFrameMarks(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  ctx.save();
  // 今日不宜上班：四周柔和的暖色压边
  const vg = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.42, w / 2, h / 2, Math.max(w, h) * 0.78);
  vg.addColorStop(0, 'rgba(20, 20, 20, 0)');
  vg.addColorStop(1, 'rgba(20, 20, 20, 0.16)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(20, 20, 20, 0.42)';
  ctx.lineWidth = 2.4;
  const m = 10;
  const len = 13;
  for (const [x, y, sx, sy] of [
    [m, m, 1, 1],
    [w - m, m, -1, 1],
    [m, h - m, 1, -1],
    [w - m, h - m, -1, -1],
  ] as const) {
    ctx.beginPath();
    ctx.moveTo(x + sx * len, y);
    ctx.lineTo(x, y);
    ctx.lineTo(x, y + sy * len);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(20, 20, 20, 0.1)';
  ctx.fillRect(0, 0, w, 5);
  ctx.fillRect(0, h - 5, w, 5);
  ctx.fillRect(0, 0, 5, h);
  ctx.fillRect(w - 5, 0, 5, h);
  ctx.restore();
}

/** 屏幕坐标虚拟摇杆（墨圈 + 纸色方块钮） */
export function drawJoystick(
  ctx: CanvasRenderingContext2D,
  bx: number,
  by: number,
  kx: number,
  ky: number,
): void {
  const dx = kx - bx;
  const dy = ky - by;
  const d = Math.hypot(dx, dy);
  const m = Math.min(1, d / 44);
  const nx = d > 0 ? bx + (dx / d) * m * 30 : bx;
  const ny = d > 0 ? by + (dy / d) * m * 30 : by;
  ctx.save();
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 4.4;
  ctx.beginPath();
  ctx.arc(bx, by, 45, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 7]);
  ctx.lineDashOffset = -d * 0.2;
  ctx.beginPath();
  ctx.arc(bx, by, 41, 0, TAU);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
  ctx.beginPath();
  ctx.arc(bx, by, 40, 0, TAU);
  ctx.fill();
  ctx.save();
  ctx.translate(nx, ny);
  ctx.rotate(Math.PI / 4 + m * 0.4);
  ctx.fillStyle = C.ink;
  ctx.fillRect(-15.5, -15.5, 31, 31);
  ctx.fillStyle = C.paper;
  ctx.fillRect(-13, -13, 26, 26);
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 2.4;
  ctx.strokeRect(-13, -13, 26, 26);
  ctx.fillStyle = C.red;
  ctx.fillRect(-4, -4, 8, 8);
  ctx.restore();
  ctx.restore();
}
