import './style.css';
import { sfx } from './game/audio';
import { Game, type LevelReason, type RunResult, type Snapshot, type ToastTone } from './game/game';
import { activeBuffs, buffDuration } from './game/items';
import { drawJoystick } from './game/render';
import { formatArea, formatTime, joystickDir } from './game/rules';
import { buildSprites, type Sprites } from './game/sprites';
import {
  TITLES,
  emptyProfile,
  equipTitle,
  mergeRun,
  newlyUnlocked,
  sanitizeProfile,
  titleById,
  titleProgress,
  type Profile,
  type TitleDef,
} from './game/titles';
import { applyUpgrade, cardView, computeBuild, type UpgradeId } from './game/build';
import { AWAKEN } from './game/config';

const app = document.getElementById('app') as HTMLDivElement;
const canvas = document.getElementById('game') as HTMLCanvasElement;
const ctx = canvas.getContext('2d', { alpha: false }) as CanvasRenderingContext2D;
const hud = document.getElementById('hud') as HTMLDivElement;
const heartsEl = document.getElementById('hearts') as HTMLDivElement;
const comboEl = document.getElementById('combo') as HTMLDivElement;
const timeEl = document.getElementById('time') as HTMLDivElement;
const areaEl = document.getElementById('area') as HTMLDivElement;
const xpFill = document.getElementById('xp-fill') as HTMLDivElement;
const xpText = document.getElementById('xp-text') as HTMLDivElement;
const buffsEl = document.getElementById('buffs') as HTMLDivElement;
const bossBar = document.getElementById('boss-bar') as HTMLDivElement;
const bossName = document.getElementById('boss-name') as HTMLDivElement;
const bossFill = document.getElementById('boss-fill') as HTMLDivElement;
const toastEl = document.getElementById('toast') as HTMLDivElement;
const overlay = document.getElementById('overlay') as HTMLDivElement;
const awakenBtn = document.getElementById('awaken-btn') as HTMLButtonElement;
const awakenWord = document.getElementById('awaken-word') as HTMLSpanElement;
const awakenSub = document.getElementById('awaken-sub') as HTMLSpanElement;
const buildBar = document.getElementById('build-bar') as HTMLDivElement;

const BUILD_LABELS: Record<string, string> = {
  scissor: '美工刀',
  evo_spindle: '碎纸机',
  evo_boomerang: '订书机',
  wave: '甩锅',
  poison: '画饼',
  whetstone: '鸡血',
  quickhand: '快键',
  wide: '喇叭',
  magnet: '引力',
};

const BEST_KEY = 'gecao_best_v1';
const PROFILE_KEY = 'gecao_profile_v1';

function readBest(): number {
  try {
    const v = Number(localStorage.getItem(BEST_KEY));
    return Number.isFinite(v) && v > 0 ? v : 0;
  } catch {
    return 0;
  }
}

function writeBest(v: number): void {
  try {
    localStorage.setItem(BEST_KEY, String(v));
  } catch {
    /* 忽略 */
  }
}

function loadProfile(): Profile {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    return raw ? sanitizeProfile(JSON.parse(raw)) : emptyProfile();
  } catch {
    return emptyProfile();
  }
}

function saveProfile(p: Profile): void {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(p));
  } catch {
    /* 忽略 */
  }
}

let profile = loadProfile();
{
  const legacyBest = readBest();
  if (legacyBest > profile.bestArea) {
    profile = { ...profile, bestArea: legacyBest };
    saveProfile(profile);
  }
}

// ---------- 图标 ----------

const MASCOT = `<svg class="mascot" viewBox="0 0 108 72" aria-hidden="true">
  <path d="M22 38c-9-2-14 5-10 11 3 4 8 3 10-1Z" fill="#141414"/>
  <path d="M86 38c9-2 14 5 10 11-3 4-8 3-10-1Z" fill="#141414"/>
  <g fill="#f7f4ec" stroke="#141414" stroke-width="3.4">
    <circle cx="33" cy="32" r="15"/><circle cx="75" cy="32" r="15"/><circle cx="54" cy="22" r="17"/><circle cx="29" cy="45" r="11"/><circle cx="79" cy="45" r="11"/>
  </g>
  <rect x="34" y="37" width="40" height="19" fill="#f7f4ec" stroke="#141414" stroke-width="3.4"/>
  <g fill="none" stroke="#141414" stroke-width="3">
    <circle cx="45" cy="24" r="6.4"/><circle cx="63" cy="24" r="6.4"/><path d="M51 24h6"/>
  </g>
  <circle cx="45" cy="24" r="2.2" fill="#141414"/><circle cx="63" cy="24" r="2.2" fill="#141414"/>
  <path d="M54 38 48 56h12Z" fill="#e11d2e" stroke="#141414" stroke-width="2.6" stroke-linejoin="round"/>
  <rect x="39" y="47" width="9" height="12" fill="#f7f4ec" stroke="#141414" stroke-width="2"/>
  <rect x="39" y="47" width="9" height="3" fill="#e11d2e"/>
  <rect x="60" y="47" width="9" height="12" fill="#f7f4ec" stroke="#141414" stroke-width="2"/>
  <rect x="60" y="47" width="9" height="3" fill="#e11d2e"/>
  <path d="M54 34v4" stroke="#141414" stroke-width="2"/>
</svg>`;

const CARD_ICONS: Record<string, string> = {
  scissor:
    '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M10 30 26 10l6 4-16 20z"/><path d="M10 30l5-3 4 4z"/><rect x="22" y="12" width="6" height="4"/></svg>',
  wave:
    '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M6 14h20v6a8 8 0 0 1-8 8h-4a8 8 0 0 1-8-8v-6Z"/><path d="M6 14h28"/><path d="M15 5c3-3 6 0 9-3"/></svg>',
  poison:
    '<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="21" r="12"/><circle cx="20" cy="21" r="4.5"/><path d="M8 21h24M20 9v24"/><circle cx="14" cy="15" r="1.4" fill="currentColor" stroke="none"/></svg>',
  whet:
    '<svg viewBox="0 0 40 40" aria-hidden="true"><rect x="19" y="5" width="4" height="11"/><path d="M21 16l7 14"/><path d="M17 30h12"/></svg>',
  quick:
    '<svg viewBox="0 0 40 40" aria-hidden="true"><rect x="5" y="12" width="30" height="17"/><path d="M10 17h4M17 17h4M24 17h4M12 23h11M27 23h3"/></svg>',
  wide:
    '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M6 16v8h6l12 7V9l-12 7H6Z"/><path d="M27 14c4 2 4 8 0 10"/></svg>',
  magnet:
    '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M12 9v13a8 8 0 0 0 16 0V9h-5v13a3 3 0 0 1-6 0V9h-5Z"/><path d="M9 9h22"/><path d="M12 14h5M23 14h5"/></svg>',
  spindle:
    '<svg viewBox="0 0 40 40" aria-hidden="true"><rect x="7" y="7" width="26" height="13"/><path d="M11 13h18"/><path d="M13 20l1 11M19 20l1 11M25 20l-1 11"/></svg>',
  boomerang:
    '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M7 29h26v5H7z"/><path d="M9 13h22v10H9z"/><circle cx="14" cy="20" r="2.2"/><path d="M25 23h6v6h-6z"/></svg>',
};

// ---------- Toast / 状态 ----------

let toastTimer: ReturnType<typeof setTimeout> | undefined;

function updateToastPos(): void {
  const base = window.innerHeight <= 660 ? 82 : 92;
  let top = base;
  if (!bossBar.classList.contains('hidden')) top += 44;
  if (buffsEl.classList.contains('show')) top += 28;
  toastEl.style.top = `calc(${top}px + env(safe-area-inset-top))`;
}

function showToast(text: string, tone: ToastTone = 'info', ms = 1700): void {
  updateToastPos();
  toastEl.textContent = text;
  toastEl.className = `toast ${tone}`;
  if (toastTimer != null) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastEl.className = 'toast hidden';
  }, ms);
}

function hideToast(): void {
  if (toastTimer != null) clearTimeout(toastTimer);
  toastEl.className = 'toast hidden';
}

const game = new Game({
  onLevelUp: (level, choices, reason) => showLevelUp(level, choices, reason),
  onOver: (result) => showOver(result, false),
  onToast: (text, tone) => showToast(text, tone, tone === 'boss' ? 1900 : 1600),
});
game.setTitle(profile.equipped);

let view = { w: 390, h: 844, dpr: 2 };
let sprites: Sprites = buildSprites(2);

function resize(): void {
  const rect = app.getBoundingClientRect();
  view.w = Math.max(280, Math.round(rect.width));
  view.h = Math.max(360, Math.round(rect.height));
  view.dpr = Math.min(2.5, Math.max(1, window.devicePixelRatio || 1));
  canvas.width = Math.round(view.w * view.dpr);
  canvas.height = Math.round(view.h * view.dpr);
  sprites = buildSprites(view.dpr);
  game.setView(view.w, view.h);
}
window.addEventListener('resize', resize);
resize();

// ---------- 输入 ----------

interface JoyState {
  id: number;
  bx: number;
  by: number;
  x: number;
  y: number;
}

let joy: JoyState | null = null;
let debugDir: { x: number; y: number } | null = null;
const keys = new Set<string>();
const KEY_DIRS: Record<string, readonly [number, number]> = {
  ArrowUp: [0, -1],
  KeyW: [0, -1],
  ArrowDown: [0, 1],
  KeyS: [0, 1],
  ArrowLeft: [-1, 0],
  KeyA: [-1, 0],
  ArrowRight: [1, 0],
  KeyD: [1, 0],
};

function canvasPos(e: PointerEvent): { x: number; y: number } {
  const r = canvas.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
}

canvas.addEventListener('pointerdown', (e) => {
  if (game.state !== 'playing' || joy) return;
  const pos = canvasPos(e);
  joy = { id: e.pointerId, bx: pos.x, by: pos.y, x: pos.x, y: pos.y };
  try {
    canvas.setPointerCapture(e.pointerId);
  } catch {
    /* 忽略 */
  }
  if (e.cancelable) e.preventDefault();
});

canvas.addEventListener('pointermove', (e) => {
  if (!joy || e.pointerId !== joy.id) return;
  const pos = canvasPos(e);
  joy.x = pos.x;
  joy.y = pos.y;
  if (e.cancelable) e.preventDefault();
});

function endJoy(e: PointerEvent): void {
  if (joy && e.pointerId === joy.id) joy = null;
}
canvas.addEventListener('pointerup', endJoy);
canvas.addEventListener('pointercancel', endJoy);

window.addEventListener('blur', () => {
  joy = null;
  keys.clear();
});

window.addEventListener('keydown', (e) => {
  if (e.code in KEY_DIRS) {
    keys.add(e.code);
    if (game.state === 'playing' && e.cancelable) e.preventDefault();
    return;
  }
  if (e.code === 'KeyQ' && !e.repeat) {
    if (game.state === 'playing') {
      game.triggerAwaken();
      if (e.cancelable) e.preventDefault();
    }
    return;
  }
  if ((e.code === 'Space' || e.code === 'Enter') && !e.repeat) {
    if (game.state === 'ready' || game.state === 'over') {
      if (e.cancelable) e.preventDefault();
      startGame();
    }
  }
});
window.addEventListener('keyup', (e) => {
  keys.delete(e.code);
});

awakenBtn.addEventListener('click', (e) => {
  e.preventDefault();
  game.triggerAwaken();
});

function currentMove(): { x: number; y: number } {
  if (debugDir) return debugDir;
  if (joy) {
    const d = joystickDir(joy.x - joy.bx, joy.y - joy.by, 10);
    if (d.x !== 0 || d.y !== 0) return d;
  }
  let x = 0;
  let y = 0;
  for (const code of keys) {
    const d = KEY_DIRS[code];
    if (d) {
      x += d[0];
      y += d[1];
    }
  }
  const len = Math.hypot(x, y);
  return len > 0 ? { x: x / len, y: y / len } : { x: 0, y: 0 };
}

// ---------- 界面 ----------

function setOverlay(html: string, mode: string): void {
  overlay.innerHTML = html;
  overlay.dataset.mode = mode;
  overlay.classList.remove('hidden');
}

function hideOverlay(): void {
  overlay.classList.add('hidden');
  overlay.innerHTML = '';
  delete overlay.dataset.mode;
}

function currentTitle(): TitleDef {
  return titleById(profile.equipped);
}

function showReady(): void {
  const best = Math.max(readBest(), profile.bestArea);
  const title = currentTitle();
  setOverlay(
    `<div class="panel ready">
      ${MASCOT}
      <h1 class="title">小羊吃草</h1>
      <p class="sub">今日不宜上班</p>
      <div class="equipped">头上顶着 <b>${title.name}</b></div>
      <div class="title-fx">${title.effect}</div>
      <ul class="rules">
        <li><b>按住拖</b>。小羊往哪走，身边的回旋美工刀就往哪转。</li>
        <li><b>别蹭到怪</b>。撞一下掉一颗心，桌上的奶茶能补。</li>
        <li><b>升级二选一</b>：1 张核心 + 1 张被动；美工刀升满出两张质变。</li>
        <li><b>攒满发疯</b>点右下角「发疯」；甲方总监和 Boss 掉工单。</li>
      </ul>
      ${best > 0 ? `<div class="best">最多的一次 <strong>${formatArea(best)} ㎡</strong></div>` : ''}
      <button class="btn" id="start-btn" type="button">开始</button>
      <button class="btn-ghost" id="titles-btn" type="button">称号 <span>${profile.unlocked.length}/${TITLES.length}</span></button>
      <p class="hint">键盘：WASD / 方向键 · Q 发疯</p>
    </div>`,
    'ready',
  );
  document.getElementById('start-btn')?.addEventListener('click', startGame);
  document.getElementById('titles-btn')?.addEventListener('click', () => showTitles('ready'));
}

type TitleReturn = 'ready' | 'over';

function showTitles(returnTo: TitleReturn): void {
  const rows = TITLES.map((def) => {
    const unlocked = profile.unlocked.includes(def.id);
    const equipped = profile.equipped === def.id;
    const pr = titleProgress(def, profile);
    const unit = def.unit ? ` ${def.unit}` : '';
    const stateText = equipped ? '戴着' : unlocked ? '换上' : '没拿到';
    const cur = Math.round(pr.cur * 10) / 10;
    return `<button class="title-item${unlocked ? '' : ' locked'}${equipped ? ' equipped' : ''}" type="button" data-title="${def.id}" ${unlocked ? '' : 'disabled'}>
      <span class="title-item-top">
        <span class="title-name">${def.name}</span>
        <span class="title-state">${stateText}</span>
      </span>
      <span class="title-desc">${def.desc}</span>
      <span class="title-effect">效果：${def.effect}</span>
      ${unlocked ? '' : `<span class="title-cond">${def.cond} · ${cur}/${pr.goal}${unit}</span><span class="title-bar"><i style="width:${pr.pct.toFixed(1)}%"></i></span>`}
    </button>`;
  }).join('');
  setOverlay(
    `<div class="panel titles-panel">
      <div class="titles-head">
        <h2 class="panel-title">称号</h2>
        <span class="titles-count">${profile.unlocked.length}/${TITLES.length}</span>
      </div>
      <div class="title-list">${rows}</div>
      <button class="btn btn-small" id="titles-back" type="button">返回</button>
    </div>`,
    'titles',
  );
  overlay.querySelectorAll<HTMLButtonElement>('.title-item').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.title ?? '';
      const next = equipTitle(profile, id);
      if (next === profile) return;
      profile = next;
      saveProfile(profile);
      game.setTitle(profile.equipped);
      showTitles(returnTo);
    });
  });
  document.getElementById('titles-back')?.addEventListener('click', () => {
    if (returnTo === 'over' && lastOver) showOver(lastOver.result, true);
    else showReady();
  });
}

function showLevelUp(level: number, choices: UpgradeId[], reason: LevelReason): void {
  const cards = choices
    .map((id) => {
      const cv = cardView(game.build, id);
      const pips = Array.from({ length: cv.pips }, (_, i) => `<i class="${i < cv.pipsOn ? 'on' : ''}"></i>`).join('');
      return `<button class="route ${cv.kind}${cv.cap ? ' cap' : ''}" type="button" data-id="${id}">
        <span class="route-icon">${CARD_ICONS[cv.icon] ?? ''}</span>
        <span class="route-body">
          <span class="route-top">
            <span class="route-name">${cv.name}</span>
            <span class="route-lv">${cv.lvText}</span>
          </span>
          <span class="route-desc">${cv.desc}</span>
          <span class="route-pips">${pips}</span>
        </span>
      </button>`;
    })
    .join('');
  setOverlay(
    `<div class="panel levelup">
      <div class="lv-tag">${reason === 'chest' ? '工单' : `Lv.${level}`}</div>
      <h2 class="panel-title">${reason === 'chest' ? '接个工单，挑一张' : '升一级，二选一'}</h2>
      <div class="routes">${cards}</div>
    </div>`,
    'levelup',
  );
  overlay.querySelectorAll<HTMLButtonElement>('.route').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.id as UpgradeId;
      const ok = game.chooseUpgrade(id);
      if (ok && game.state === 'playing') hideOverlay();
    });
  });
}

interface OverState {
  result: RunResult;
  newTitles: TitleDef[];
  isBest: boolean;
  best: number;
}

let lastOver: OverState | null = null;
let runUnlocked: TitleDef[] = [];

function showOver(result: RunResult, replay: boolean): void {
  let state: OverState;
  if (!replay || !lastOver) {
    const prevBest = readBest();
    const isBest = result.areaM2 > prevBest + 1e-6;
    if (isBest) writeBest(result.areaM2);
    const base = profile;
    let merged = mergeRun(base, result);
    merged = { ...merged, bestArea: Math.max(merged.bestArea, prevBest) };
    const newlyAtEnd = newlyUnlocked(base.unlocked, merged);
    const combined = [...runUnlocked];
    for (const t of newlyAtEnd) {
      if (!combined.some((x) => x.id === t.id)) combined.push(t);
    }
    if (newlyAtEnd.length) {
      merged = { ...merged, unlocked: [...base.unlocked, ...newlyAtEnd.map((t) => t.id)] };
    }
    if (newlyAtEnd.length > 0 && runUnlocked.length === 0) sfx.title();
    profile = merged;
    saveProfile(profile);
    const bestNow = Math.max(readBest(), prevBest, result.areaM2);
    state = { result, newTitles: combined, isBest, best: bestNow };
  } else {
    state = lastOver;
  }
  lastOver = state;
  const title = currentTitle();
  const r = state.result;
  setOverlay(
    `<div class="panel over">
      ${state.isBest ? '<div class="record">新纪录</div>' : ''}
      <div class="over-title">小杨 · ${title.name}</div>
      <div class="over-kicker">这一局清了</div>
      <div class="over-area"><span>${formatArea(r.areaM2)}</span><small>㎡</small></div>
      <div class="over-stats">活了 ${formatTime(r.time)}，卷飞 ${r.kills} 只，升到 Lv.${r.level}</div>
      ${r.bossKills > 0 ? `<div class="over-stats over-boss">掀翻 Boss ${r.bossKills} 只</div>` : ''}
      ${r.eliteKills > 0 ? `<div class="over-stats over-boss">劝退甲方 ${r.eliteKills} 只</div>` : ''}
      ${r.hits === 0 && r.areaM2 > 20 ? '<div class="over-nohit">这局零破防</div>' : ''}
      ${
        state.newTitles.length > 0
          ? `<div class="unlocks">
              <div class="unlocks-k">这局拿到</div>
              <div class="unlock-chips">${state.newTitles.map((t) => `<span class="unlock-chip">${t.name}</span>`).join('')}</div>
            </div>`
          : ''
      }
      ${!state.isBest && state.best > 0 ? `<div class="best">最多的一次 <strong>${formatArea(state.best)} ㎡</strong></div>` : ''}
      <button class="btn" id="again-btn" type="button">再来</button>
      <button class="btn-ghost" id="over-titles-btn" type="button">称号 <span>${profile.unlocked.length}/${TITLES.length}</span></button>
    </div>`,
    'over',
  );
  document.getElementById('again-btn')?.addEventListener('click', startGame);
  document.getElementById('over-titles-btn')?.addEventListener('click', () => showTitles('over'));
}

function startGame(): void {
  sfx.unlock();
  hideOverlay();
  hideToast();
  hud.classList.remove('hidden');
  awakenBtn.classList.remove('hidden');
  // 状态缓存清零，避免上一局结算态（hidden）把按钮显隐锁住
  lastAwakenKey = '';
  lastBuildKey = '';
  debugDir = null;
  joy = null;
  runUnlocked = [];
  game.setTitle(profile.equipped);
  game.start();
  sfx.start();
}

function snapshotToRun(s: Snapshot): RunResult {
  return {
    time: s.time,
    areaM2: s.areaM2,
    kills: s.kills,
    level: s.level,
    moleKills: s.moleKills,
    crowKills: s.crowKills,
    bossKills: s.bossKills,
    eliteKills: s.eliteKills,
    itemsUsed: s.itemsUsed,
    hits: s.hits,
  };
}

function checkLiveTitles(s: Snapshot): void {
  const live = mergeRun(profile, snapshotToRun(s));
  const newly = newlyUnlocked(profile.unlocked, live);
  if (newly.length === 0) return;
  profile = { ...profile, unlocked: [...profile.unlocked, ...newly.map((t) => t.id)] };
  saveProfile(profile);
  runUnlocked.push(...newly);
  showToast(`拿到称号：${newly.map((t) => t.name).join('、')}`, 'title', 2400);
  sfx.title();
}

// ---------- HUD ----------

let lastHpKey = '';
let lastBuffKey = '';
let lastBossKey = '';
let lastComboKey = '';
let lastAwakenKey = '';
let lastBuildKey = '';

function updateHud(): void {
  const s = game.snapshot();
  const ended = game.state === 'over' || game.state === 'ready';
  let layoutChanged = false;

  const hpKey = `${s.hp}/${s.maxHp}/${s.shields}`;
  if (hpKey !== lastHpKey) {
    lastHpKey = hpKey;
    let html = '';
    for (let i = 0; i < s.maxHp; i++) html += `<span class="heart${i < s.hp ? '' : ' off'}"></span>`;
    for (let i = 0; i < s.shields; i++) html += '<span class="shield"></span>';
    heartsEl.innerHTML = html;
  }
  const comboKey = s.combo >= 2 ? String(s.combo) : '';
  if (comboKey !== lastComboKey) {
    lastComboKey = comboKey;
    if (s.combo >= 2) {
      comboEl.textContent = `连卷 ×${s.combo}`;
      comboEl.classList.remove('hidden');
    } else {
      comboEl.classList.add('hidden');
    }
  }
  timeEl.textContent = formatTime(s.time);
  areaEl.textContent = `${formatArea(s.areaM2)} ㎡`;
  const ratio = Math.max(0, Math.min(1, s.xp / s.xpNeed));
  xpFill.style.width = `${(ratio * 100).toFixed(1)}%`;
  xpText.textContent = `Lv.${s.level} · ${Math.floor(s.xp)}/${s.xpNeed}`;

  const act = ended ? [] : activeBuffs(s.buffs);
  const buffKey = act.map((b) => `${b.kind}:${b.left.toFixed(1)}`).join('|');
  if (buffKey !== lastBuffKey) {
    const wasShown = buffsEl.classList.contains('show');
    lastBuffKey = buffKey;
    buffsEl.innerHTML = act
      .map((b) => {
        const total = s.buffMax[b.kind] || buffDuration(b.kind);
        const pct = Math.max(0, Math.min(100, (b.left / total) * 100));
        return `<span class="buff buff-${b.kind}"><i style="width:${pct.toFixed(0)}%"></i><span><b>${b.def.short}</b> ${b.left.toFixed(1)}s</span></span>`;
      })
      .join('');
    buffsEl.classList.toggle('show', act.length > 0);
    if (wasShown !== (act.length > 0)) layoutChanged = true;
  }

  const bossKey = s.boss && !ended ? `${s.boss.kind}:${s.boss.phase}` : '';
  if (bossKey !== lastBossKey) {
    lastBossKey = bossKey;
    if (bossKey !== '') {
      bossName.textContent = s.boss ? `${s.boss.name}${s.boss.phase === 2 ? ' · 暴走' : ''}` : '';
      bossBar.classList.toggle('enraged', s.boss?.phase === 2);
      bossBar.classList.remove('hidden');
    } else {
      bossBar.classList.add('hidden');
      bossBar.classList.remove('enraged');
    }
    layoutChanged = true;
  }
  if (s.boss) {
    const pct = Math.max(0, Math.min(100, (s.boss.hp / s.boss.maxHp) * 100));
    bossFill.style.width = `${pct.toFixed(1)}%`;
    bossBar.dataset.mode = s.boss.mode;
  }

  // 构筑条：显示当前已拥有的核心与被动等级（只在游玩中出现）
  const buildShown = game.state === 'playing';
  const buildKey = `${buildShown ? '1' : '0'}|${JSON.stringify(s.build)}`;
  if (buildKey !== lastBuildKey) {
    lastBuildKey = buildKey;
    buildBar.classList.toggle('hidden', !buildShown);
    if (buildShown) {
      const owned: UpgradeId[] = [];
      owned.push(s.build.evo === 'spindle' ? 'evo_spindle' : s.build.evo === 'boomerang' ? 'evo_boomerang' : 'scissor');
      if (s.build.wave > 0) owned.push('wave');
      if (s.build.poison > 0) owned.push('poison');
      for (const pid of ['whetstone', 'quickhand', 'wide', 'magnet'] as const) {
        if (s.build[pid] > 0) owned.push(pid);
      }
      buildBar.innerHTML = owned
        .map((id) => {
          const cv = cardView(s.build, id);
          const label = BUILD_LABELS[id] ?? cv.name;
          const lv = cv.kind === 'evo' ? '质变' : `Lv${cv.pipsOn}`;
          return `<span class="build-chip ${cv.kind}" data-id="${id}"><span class="build-chip-ico">${CARD_ICONS[cv.icon] ?? ''}</span><span class="build-chip-name">${label}</span><b>${lv}</b></span>`;
        })
        .join('');
    }
  }

  // 觉醒按钮：只在真正游玩时出现，开始页 / 升级选卡 / 结算页都收起
  const awakenShown = game.state === 'playing';
  const aKey = !awakenShown
    ? 'hidden'
    : s.awakenActive > 0
      ? `active:${Math.ceil(s.awakenActive * 10)}`
      : s.awakenReady
        ? 'ready'
        : `fill:${Math.floor(s.awaken)}`;
  if (aKey !== lastAwakenKey) {
    lastAwakenKey = aKey;
    awakenBtn.classList.toggle('hidden', !awakenShown);
    awakenBtn.classList.toggle('ready', awakenShown && s.awakenReady);
    awakenBtn.classList.toggle('active', awakenShown && s.awakenActive > 0);
    if (s.awakenActive > 0) {
      awakenBtn.style.setProperty('--p', '100');
      awakenWord.textContent = '发疯中';
      awakenSub.textContent = `${s.awakenActive.toFixed(1)}s`;
    } else if (s.awakenReady) {
      awakenBtn.style.setProperty('--p', '100');
      awakenWord.textContent = '发疯';
      awakenSub.textContent = '点我';
    } else {
      awakenBtn.style.setProperty('--p', String(Math.floor(s.awaken)));
      awakenWord.textContent = '发疯';
      awakenSub.textContent = `${Math.floor((s.awaken / AWAKEN.max) * 100)}%`;
    }
  }
  if (layoutChanged) updateToastPos();
}

// ---------- 主循环 ----------

let lastTs = performance.now();
let lastLiveCheck = 0;
function frame(now: number): void {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, Math.max(0, (now - lastTs) / 1000));
  lastTs = now;

  if (game.state === 'playing') {
    const mv = currentMove();
    game.setMove(mv.x, mv.y);
  }
  game.update(dt);

  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  game.render(ctx, view.w, view.h, sprites);
  if (joy && game.state === 'playing') {
    drawJoystick(ctx, joy.bx, joy.by, joy.x, joy.y);
  }
  updateHud();
  if (game.state === 'playing' && now - lastLiveCheck > 280) {
    lastLiveCheck = now;
    checkLiveTitles(game.snapshot());
  }
}

document.addEventListener('visibilitychange', () => {
  lastTs = performance.now();
});

showReady();
updateHud();
requestAnimationFrame(frame);

if (import.meta.env.DEV || new URLSearchParams(location.search).has('qa')) {
  (window as unknown as { __lawn?: unknown }).__lawn = {
    game,
    start: () => startGame(),
    choose: (id: UpgradeId) => {
      const btn = overlay.querySelector<HTMLButtonElement>(`.route[data-id="${id}"]`);
      if (btn) btn.click();
      return game.state;
    },
    awaken: () => game.triggerAwaken(),
    grant: (id: UpgradeId) => {
      const ok = applyUpgrade(game.build, id);
      if (ok) game.stats = computeBuild(game.build);
      return ok;
    },
    steer: (x: number, y: number) => {
      debugDir = x === 0 && y === 0 ? null : { x, y };
    },
    snapshot: () => game.snapshot(),
    overlayMode: () => overlay.dataset.mode ?? 'none',
    profile: () => profile,
  };
}
