import { CELL } from './config';
import { mulberry32 } from './rng';

export const TUFT_PAD = 7;
const TUFT_COUNT = 14; // 0..11 普通长草，12 白花，13 黄花
const STUBBLE_COUNT = 4;

export interface Sprites {
  tufts: HTMLCanvasElement[];
  stubble: HTMLCanvasElement[];
  /** 贴图绘制边长（比格子里多一圈，防止草叶被裁） */
  size: number;
}

// 黑线稿草 + 红色点缀（日报头版）
const GREENS = ['#141414', '#141414', '#3a3a3a', '#141414', '#141414', '#e11d2e'];
const INK = '#141414';
const PAPER = '#ffffff';
const GOLD = '#b6b0a2';
const RED = '#e11d2e';

function makeCanvas(px: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = px;
  c.height = px;
  return c;
}

/** 剪纸感草叶：两段折线、粗头，不是自然主义细丝 */
function paintBlade(
  g: CanvasRenderingContext2D,
  rnd: () => number,
  ox: number,
  oy: number,
  lean: number,
  len: number,
  w: number,
): void {
  const color = GREENS[Math.floor(rnd() * GREENS.length)];
  const midX = ox + lean * len * 0.35 + (rnd() - 0.5) * 3;
  const midY = oy - len * 0.55;
  const tipX = ox + lean * len * 0.9 + (rnd() - 0.5) * 4;
  const tipY = oy - len;
  // 淡底影，错开一点
  g.strokeStyle = 'rgba(20, 20, 20, 0.14)';
  g.lineWidth = w + 0.5;
  g.lineCap = 'butt';
  g.lineJoin = 'miter';
  g.beginPath();
  g.moveTo(ox + 1, oy + 1);
  g.lineTo(midX + 1, midY + 1);
  g.lineTo(tipX + 1, tipY + 1);
  g.stroke();
  g.strokeStyle = color;
  g.lineWidth = w;
  g.beginPath();
  g.moveTo(ox, oy);
  g.lineTo(midX, midY);
  g.lineTo(tipX, tipY);
  g.stroke();
  // 纸色亮尖（套色漏白）
  if (rnd() < 0.5) {
    g.strokeStyle = rnd() < 0.5 ? PAPER : '#ffffff';
    g.lineWidth = Math.max(1.2, w * 0.42);
    g.beginPath();
    g.moveTo(midX, midY);
    g.lineTo(tipX, tipY);
    g.stroke();
  }
}

/** 粗几何楔形叶 */
function paintWedge(
  g: CanvasRenderingContext2D,
  rnd: () => number,
  x: number,
  y: number,
  len: number,
): void {
  const a = -Math.PI / 2 + (rnd() - 0.5) * 1.5;
  const w = 2.6 + rnd() * 2.2;
  g.save();
  g.translate(x, y);
  g.rotate(a + Math.PI / 2);
  g.fillStyle = GREENS[Math.floor(rnd() * GREENS.length)];
  g.beginPath();
  g.moveTo(0, 2);
  g.lineTo(w, -len * 0.45);
  g.lineTo(0, -len);
  g.lineTo(-w, -len * 0.45);
  g.closePath();
  g.fill();
  g.strokeStyle = INK;
  g.lineWidth = 1.1;
  g.stroke();
  g.restore();
}

function paintTuft(g: CanvasRenderingContext2D, rnd: () => number, flower: 0 | 1 | 2): void {
  // 每格一块很淡的套色底，避免整片死板
  g.fillStyle =
    rnd() < 0.5
      ? `rgba(20, 20, 20, ${0.04 + rnd() * 0.05})`
      : `rgba(20, 20, 20, ${0.03 + rnd() * 0.04})`;
  g.fillRect(0, 0, CELL, CELL);

  // 几颗油墨小点
  for (let i = 0; i < 2; i++) {
    g.fillStyle = rnd() < 0.5 ? 'rgba(255, 255, 255, 0.7)' : 'rgba(20, 20, 20, 0.2)';
    const s = 1 + rnd() * 1.6;
    g.fillRect(3 + rnd() * (CELL - 6), 4 + rnd() * (CELL - 6), s, s);
  }

  // 2 组细线稿草：折线草叶 + 楔形叶
  for (let c = 0; c < 2; c++) {
    const bx = 5 + rnd() * (CELL - 10);
    const by = 19 + rnd() * (CELL - 25);
    const n = 2 + Math.floor(rnd() * 3);
    for (let i = 0; i < n; i++) {
      const ox = bx + (rnd() - 0.5) * 8;
      const oy = by + (rnd() - 0.5) * 3;
      if (rnd() < 0.25) paintWedge(g, rnd, ox, oy, 8 + rnd() * 7);
      else
        paintBlade(
          g,
          rnd,
          ox,
          oy,
          (rnd() - 0.5) * 1.1,
          10 + rnd() * 9,
          2.1 + rnd() * 1.5,
        );
    }
  }

  // 今日不宜上班：少数草格上画着一张沙雕表情小脸
  if (flower === 0 && rnd() < 0.26) {
    const ex = 7 + rnd() * (CELL - 14);
    const ey = 7 + rnd() * (CELL - 14);
    g.fillStyle = INK;
    g.beginPath();
    g.arc(ex, ey, 6.2, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = PAPER;
    g.beginPath();
    g.arc(ex, ey, 4.8, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = INK;
    g.beginPath();
    g.arc(ex - 1.7, ey - 0.9, 0.95, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.arc(ex + 1.7, ey - 0.9, 0.95, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = INK;
    g.lineWidth = 1.2;
    g.lineCap = 'round';
    g.beginPath();
    if (rnd() < 0.5) g.arc(ex, ey + 0.6, 2, 0.15, Math.PI - 0.15);
    else g.moveTo(ex - 1.9, ey + 1.5), g.lineTo(ex + 1.9, ey + 1.5);
    g.stroke();
  }

  if (flower === 0) return;

  // 花格：涂鸦小花（吃掉多掉摸鱼币）
  const fx = 9 + rnd() * (CELL - 18);
  const fy = 9 + rnd() * (CELL - 18);
  if (flower === 1) {
    // 白花：纸色方块花瓣 + 金心红点
    g.fillStyle = INK;
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.45;
      const px = fx + Math.cos(a) * 5;
      const py = fy + Math.sin(a) * 5;
      g.save();
      g.translate(px, py);
      g.rotate(a);
      g.fillRect(-3.6, -2.2, 7.2, 4.4);
      g.restore();
    }
    g.fillStyle = PAPER;
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.45;
      const px = fx + Math.cos(a) * 5;
      const py = fy + Math.sin(a) * 5;
      g.save();
      g.translate(px, py);
      g.rotate(a);
      g.fillRect(-2.7, -1.4, 5.4, 2.8);
      g.restore();
    }
    g.fillStyle = RED;
    g.strokeStyle = INK;
    g.lineWidth = 1.2;
    g.beginPath();
    g.arc(fx, fy, 3.1, 0, Math.PI * 2);
    g.fill();
    g.stroke();
  } else {
    // 黄花：金圆盘 + 油墨环 + 红芯
    g.fillStyle = INK;
    g.beginPath();
    g.arc(fx, fy, 8, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = GOLD;
    g.beginPath();
    g.arc(fx, fy, 6.6, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = PAPER;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.2;
      g.fillRect(fx + Math.cos(a) * 4.2 - 1.1, fy + Math.sin(a) * 4.2 - 1.1, 2.2, 2.2);
    }
    g.fillStyle = RED;
    g.beginPath();
    g.arc(fx, fy, 2.4, 0, Math.PI * 2);
    g.fill();
  }
}

function paintStubble(g: CanvasRenderingContext2D, rnd: () => number): void {
  // 啃光后的地：粗短斜茬 + 纸屑 + 墨点，版画排线感
  for (let i = 0; i < 9; i++) {
    const x = 3 + rnd() * (CELL - 8);
    const y = 4 + rnd() * (CELL - 8);
    const len = 3 + rnd() * 3.4;
    const a = -Math.PI / 2 + (rnd() - 0.5) * 1.6;
    g.strokeStyle =
      rnd() < 0.4 ? 'rgba(20, 20, 20, 0.45)' : rnd() < 0.5 ? 'rgba(20, 20, 20, 0.8)' : 'rgba(255, 255, 255, 0.92)';
    g.lineWidth = 1.6 + rnd() * 0.8;
    g.lineCap = 'butt';
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
    g.stroke();
  }
  // 小断叶/纸块
  for (let i = 0; i < 3; i++) {
    g.fillStyle = rnd() < 0.5 ? 'rgba(255, 255, 255, 0.85)' : 'rgba(255, 143, 171, 0.85)';
    g.save();
    g.translate(4 + rnd() * (CELL - 8), 4 + rnd() * (CELL - 8));
    g.rotate(rnd() * Math.PI);
    g.fillRect(-2, -1, 4, 2);
    g.restore();
  }
  for (let i = 0; i < 4; i++) {
    g.fillStyle = 'rgba(20, 20, 20, 0.35)';
    g.beginPath();
    g.arc(4 + rnd() * (CELL - 8), 4 + rnd() * (CELL - 8), 0.9 + rnd() * 0.7, 0, Math.PI * 2);
    g.fill();
  }
}

/** 预渲染草地贴图（按设备像素比缩放），每帧只需要 drawImage */
export function buildSprites(scale: number): Sprites {
  const size = CELL + TUFT_PAD * 2;
  const px = Math.max(1, Math.round(size * scale));
  const tufts: HTMLCanvasElement[] = [];
  for (let v = 0; v < TUFT_COUNT; v++) {
    const c = makeCanvas(px);
    const g = c.getContext('2d') as CanvasRenderingContext2D;
    g.scale(px / size, px / size);
    g.translate(TUFT_PAD, TUFT_PAD);
    const flower: 0 | 1 | 2 = v === 12 ? 1 : v === 13 ? 2 : 0;
    paintTuft(g, mulberry32(7919 + v * 131), flower);
    tufts.push(c);
  }
  const stubble: HTMLCanvasElement[] = [];
  for (let v = 0; v < STUBBLE_COUNT; v++) {
    const c = makeCanvas(px);
    const g = c.getContext('2d') as CanvasRenderingContext2D;
    g.scale(px / size, px / size);
    g.translate(TUFT_PAD, TUFT_PAD);
    paintStubble(g, mulberry32(104729 + v * 53));
    stubble.push(c);
  }
  return { tufts, stubble, size };
}
