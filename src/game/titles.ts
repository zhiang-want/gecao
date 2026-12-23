/** 称号：数据、档案、解锁/佩戴判定，以及每个称号的常驻效果。纯逻辑，不碰 DOM。 */

export interface RunSummary {
  time: number;
  areaM2: number;
  kills: number;
  level: number;
  moleKills: number;
  crowKills: number;
  bossKills: number;
  itemsUsed: number;
  hits: number;
}

export interface Profile {
  totalRuns: number;
  totalArea: number;
  totalKills: number;
  totalMoleKills: number;
  totalCrowKills: number;
  totalBossKills: number;
  totalItemsUsed: number;
  bestArea: number;
  bestTime: number;
  bestBossKills: number;
  bestNoHitArea: number;
  bestItemsUsed: number;
  bestLevel: number;
  unlocked: string[];
  equipped: string;
}

/** 戴在头上时的常驻效果（1 为不加成） */
export interface TitleMods {
  xpMul: number;
  cellPickupBonus: number;
  moleSpeedMul: number;
  crowSpeedMul: number;
  bossDmgMul: number;
  bossHpMul: number;
  invulnAdd: number;
  startShields: number;
  itemDurMul: number;
  mowRAdd: number;
  sizeScale: number;
}

export interface TitleDef {
  id: string;
  name: string;
  desc: string;
  cond: string;
  /** 给玩家看的实际效果说明 */
  effect: string;
  goal: number;
  unit: string;
  progress: (p: Profile) => number;
}

export const BASE_TITLE_MODS: TitleMods = {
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
};

const MODS: Record<string, Partial<TitleMods>> = {
  lamb: {},
  grass_newbie: { xpMul: 1.2 },
  grass_king: { cellPickupBonus: 1 },
  mole_bane: { moleSpeedMul: 0.7 },
  crow_scare: { crowSpeedMul: 0.7 },
  boss_challenger: { bossDmgMul: 1.3 },
  boss_tyrant: { bossHpMul: 0.75 },
  stubborn: { invulnAdd: 0.7 },
  flawless: { startShields: 1 },
  gourmet: { itemDurMul: 1.4 },
  binge: { mowRAdd: 10, sizeScale: 1.08 },
};

export const TITLES: TitleDef[] = [
  {
    id: 'lamb',
    name: '刚入职',
    desc: '小羊第一天上班，头上还什么都没戴。',
    cond: '初始称号',
    effect: '没有效果，先戴着。',
    goal: 0,
    unit: '',
    progress: () => 1,
  },
  {
    id: 'grass_newbie',
    name: '摸鱼学徒',
    desc: '二百平桌面清完，刚摸到鱼。',
    cond: '累计吃掉 200 ㎡',
    effect: '捡到的摸鱼币，经验多两成。',
    goal: 200,
    unit: '㎡',
    progress: (p) => p.totalArea,
  },
  {
    id: 'grass_king',
    name: '卷王',
    desc: '一千平工位清干净，工牌都反光了。',
    cond: '累计吃掉 1000 ㎡',
    effect: '每清掉一格新便签，多掉 1 个摸鱼币。',
    goal: 1000,
    unit: '㎡',
    progress: (p) => p.totalArea,
  },
  {
    id: 'mole_bane',
    name: '改稿克星',
    desc: '需求怪刚露头，就先被毙了。',
    cond: '累计卷掉 50 只需求怪',
    effect: '需求怪走得慢三成。',
    goal: 50,
    unit: '只',
    progress: (p) => p.totalMoleKills,
  },
  {
    id: 'crow_scare',
    name: '静音模式',
    desc: '催命鸟扑过来，翅膀沉了一截。',
    cond: '累计卷掉 30 只催命鸟',
    effect: '催命鸟飞得慢三成。',
    goal: 30,
    unit: '只',
    progress: (p) => p.totalCrowKills,
  },
  {
    id: 'boss_challenger',
    name: '敢掀桌',
    desc: '第一次把大魔王掀翻。',
    cond: '打倒 1 只大 Boss',
    effect: '所有攻击打在 Boss 身上伤害高三成。',
    goal: 1,
    unit: '只',
    progress: (p) => p.totalBossKills,
  },
  {
    id: 'boss_tyrant',
    name: '职场老油条',
    desc: '五只了。大魔王来了也见怪不怪。',
    cond: '累计打倒 5 只大 Boss',
    effect: 'Boss 出场时血量少四分之一。',
    goal: 5,
    unit: '只',
    progress: (p) => p.totalBossKills,
  },
  {
    id: 'stubborn',
    name: '赖着不走',
    desc: '九十秒过去，还没被优化。',
    cond: '单局活过 90 秒',
    effect: '每次受伤后的无敌多 0.7 秒。',
    goal: 90,
    unit: '秒',
    progress: (p) => p.bestTime,
  },
  {
    id: 'flawless',
    name: '情绪稳定',
    desc: '一百平清完，一次也没破防。',
    cond: '单局不掉血，吃掉 100 ㎡',
    effect: '每局自带一层心理防线，先替你挡一次撞击。',
    goal: 100,
    unit: '㎡',
    progress: (p) => p.bestNoHitArea,
  },
  {
    id: 'gourmet',
    name: '顺手牵羊',
    desc: '一局五件羊毛，连包装都没剩。',
    cond: '单局吃到 5 个道具',
    effect: '道具效果多留四成时间。',
    goal: 5,
    unit: '个',
    progress: (p) => p.bestItemsUsed,
  },
  {
    id: 'binge',
    name: '膨胀',
    desc: '一局一百八十平，走起来都圆了。',
    cond: '单局吃掉 180 ㎡',
    effect: '清理圈大一圈（+10），身子看起来也圆一圈。',
    goal: 180,
    unit: '㎡',
    progress: (p) => p.bestArea,
  },
];

const TITLE_IDS = new Set(TITLES.map((t) => t.id));

export function titleById(id: string): TitleDef {
  return TITLES.find((t) => t.id === id) ?? TITLES[0];
}

/** 佩戴这个称号时每局生效的常驻加成（未知 id 回退到初始称号） */
export function titleModifiers(id: string): TitleMods {
  const def = titleById(id);
  return { ...BASE_TITLE_MODS, ...(MODS[def.id] ?? {}) };
}

export function emptyProfile(): Profile {
  return {
    totalRuns: 0,
    totalArea: 0,
    totalKills: 0,
    totalMoleKills: 0,
    totalCrowKills: 0,
    totalBossKills: 0,
    totalItemsUsed: 0,
    bestArea: 0,
    bestTime: 0,
    bestBossKills: 0,
    bestNoHitArea: 0,
    bestItemsUsed: 0,
    bestLevel: 0,
    unlocked: ['lamb'],
    equipped: 'lamb',
  };
}

function num(v: unknown, fallback = 0): number {
  return typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : fallback;
}

/** 清洗 localStorage 里读出来的档案 */
export function sanitizeProfile(raw: unknown): Profile {
  const base = emptyProfile();
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Record<string, unknown>;
  const unlockedRaw = Array.isArray(r.unlocked)
    ? r.unlocked.filter((id): id is string => typeof id === 'string' && TITLE_IDS.has(id))
    : [];
  const unlocked = Array.from(new Set(['lamb', ...unlockedRaw]));
  const equipped =
    typeof r.equipped === 'string' && unlocked.includes(r.equipped) ? r.equipped : 'lamb';
  return {
    totalRuns: Math.floor(num(r.totalRuns)),
    totalArea: num(r.totalArea),
    totalKills: Math.floor(num(r.totalKills)),
    totalMoleKills: Math.floor(num(r.totalMoleKills)),
    totalCrowKills: Math.floor(num(r.totalCrowKills)),
    totalBossKills: Math.floor(num(r.totalBossKills)),
    totalItemsUsed: Math.floor(num(r.totalItemsUsed)),
    bestArea: num(r.bestArea),
    bestTime: num(r.bestTime),
    bestBossKills: Math.floor(num(r.bestBossKills)),
    bestNoHitArea: num(r.bestNoHitArea),
    bestItemsUsed: Math.floor(num(r.bestItemsUsed)),
    bestLevel: Math.floor(num(r.bestLevel)),
    unlocked,
    equipped,
  };
}

/** 把一局并进档案（累计值 + 单局最佳） */
export function mergeRun(p: Profile, run: RunSummary): Profile {
  return {
    ...p,
    totalRuns: p.totalRuns + 1,
    totalArea: p.totalArea + Math.max(0, run.areaM2),
    totalKills: p.totalKills + Math.max(0, run.kills),
    totalMoleKills: p.totalMoleKills + Math.max(0, run.moleKills),
    totalCrowKills: p.totalCrowKills + Math.max(0, run.crowKills),
    totalBossKills: p.totalBossKills + Math.max(0, run.bossKills),
    totalItemsUsed: p.totalItemsUsed + Math.max(0, run.itemsUsed),
    bestArea: Math.max(p.bestArea, run.areaM2),
    bestTime: Math.max(p.bestTime, run.time),
    bestBossKills: Math.max(p.bestBossKills, run.bossKills),
    bestNoHitArea: run.hits <= 0 ? Math.max(p.bestNoHitArea, run.areaM2) : p.bestNoHitArea,
    bestItemsUsed: Math.max(p.bestItemsUsed, run.itemsUsed),
    bestLevel: Math.max(p.bestLevel, run.level),
    unlocked: [...p.unlocked],
  };
}

export function titleAcquired(def: TitleDef, p: Profile): boolean {
  return def.progress(p) >= def.goal;
}

/** 档案里已达到条件、但 unlocked 还没记的称号 */
export function newlyUnlocked(unlocked: string[], p: Profile): TitleDef[] {
  const have = new Set(unlocked);
  return TITLES.filter((def) => !have.has(def.id) && titleAcquired(def, p));
}

/** 只允许佩戴已解锁称号 */
export function equipTitle(p: Profile, id: string): Profile {
  if (!p.unlocked.includes(id) || p.equipped === id) return p;
  return { ...p, equipped: id };
}

export function titleProgress(def: TitleDef, p: Profile): { cur: number; goal: number; pct: number } {
  const raw = Math.max(0, def.progress(p));
  const goal = def.goal;
  if (goal <= 0) return { cur: 1, goal: 0, pct: 100 };
  const cur = Math.min(goal, raw);
  return { cur, goal, pct: Math.max(0, Math.min(100, (raw / goal) * 100)) };
}
