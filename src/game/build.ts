import { ITEM, PASSIVE_FX, POISON, SCISSOR, WAVE } from './config';

/** 回旋美工刀：Lv1~3 升级，Lv4 在「碎纸机 / 回旋订书机」里二选一 */
export type EvoKind = 'spindle' | 'boomerang';
export type SkillId = 'wave' | 'poison';
export type PassiveId = 'whetstone' | 'quickhand' | 'wide' | 'magnet';
export type UpgradeId = 'scissor' | SkillId | PassiveId | 'evo_spindle' | 'evo_boomerang';
export type CardKind = 'weapon' | 'skill' | 'passive' | 'evo';

export interface Build {
  /** 回旋美工刀等级：1~3；选了质变后为 4 */
  scissor: number;
  evo: EvoKind | null;
  wave: number;
  poison: number;
  whetstone: number;
  quickhand: number;
  wide: number;
  magnet: number;
}

export function emptyBuild(): Build {
  return {
    scissor: 1,
    evo: null,
    wave: 0,
    poison: 0,
    whetstone: 0,
    quickhand: 0,
    wide: 0,
    magnet: 0,
  };
}

const SCISSOR_MAX = 3;
const SKILL_MAX = 4;
const PASSIVE_MAX = 3;

export interface CardDef {
  id: UpgradeId;
  name: string;
  kind: CardKind;
  icon: string;
  max: number;
  /** levels[i] 是升到 i+1 级时的新说明 */
  levels: string[];
}

const EVO_DEFS: Record<'evo_spindle' | 'evo_boomerang', CardDef> = {
  evo_spindle: {
    id: 'evo_spindle',
    name: '碎纸机',
    kind: 'evo',
    icon: 'spindle',
    max: 1,
    levels: ['质变：六把美工刀贴身高转速绞杀，伤害更高、转速翻倍。'],
  },
  evo_boomerang: {
    id: 'evo_boomerang',
    name: '回旋订书机',
    kind: 'evo',
    icon: 'boomerang',
    max: 1,
    levels: ['质变：四把环绕美工刀之外，每 1.2 秒甩出一台巨订书机，飞出去再飞回来，来回都伤怪。'],
  },
};

export const BUILD_DEFS: Record<Exclude<UpgradeId, 'evo_spindle' | 'evo_boomerang'>, CardDef> = {
  scissor: {
    id: 'scissor',
    name: '回旋美工刀',
    kind: 'weapon',
    icon: 'scissor',
    max: SCISSOR_MAX,
    levels: [
      '两把美工刀绕身转，碰到的怪挨一下。',
      '多 1 把美工刀（共 3 把），刃长 +20%。',
      '再多 1 把（共 4 把），伤害涨一点，转得更快。',
    ],
  },
  wave: {
    id: 'wave',
    name: '甩锅巨浪',
    kind: 'skill',
    icon: 'wave',
    max: SKILL_MAX,
    levels: [
      '学会向前甩出一道锅浪：向前推，伤怪并把它往后推。',
      '一次甩两道锅浪，推得更远。',
      '一次甩三道锅浪，更宽、推得更重。',
      '质变·锅从天降：一次甩五道巨锅浪，把怪推出屏幕会摔出二次伤害。',
    ],
  },
  poison: {
    id: 'poison',
    name: '画大饼',
    kind: 'skill',
    icon: 'poison',
    max: SKILL_MAX,
    levels: [
      '学会朝最近的怪画一张饼，地上留一滩画的饼。',
      '一次画两张饼。',
      '一次画三张，饼滩更大、更久。',
      '质变·饼碎了：画的饼叠到 5 层当场炸开，炸到旁边的怪，还传染 2 层。',
    ],
  },
  whetstone: {
    id: 'whetstone',
    name: '打鸡血',
    kind: 'passive',
    icon: 'whet',
    max: PASSIVE_MAX,
    levels: ['所有伤害 +10%。', '所有伤害再 +10%。', '所有伤害再 +10%。'],
  },
  quickhand: {
    id: 'quickhand',
    name: '快捷键',
    kind: 'passive',
    icon: 'quick',
    max: PASSIVE_MAX,
    levels: [
      '甩锅巨浪与画大饼的冷却 -8%。',
      '甩锅巨浪与画大饼的冷却再 -8%。',
      '甩锅巨浪与画大饼的冷却再 -8%。',
    ],
  },
  wide: {
    id: 'wide',
    name: '大喇叭',
    kind: 'passive',
    icon: 'wide',
    max: PASSIVE_MAX,
    levels: [
      '甩锅更宽更远、画的饼更大、美工刀刃更长，回旋订书机也更大更远（+25%）。',
      '甩锅更宽更远、画的饼更大、美工刀刃更长，回旋订书机也更大更远（再 +25%）。',
      '甩锅更宽更远、画的饼更大、美工刀刃更长，回旋订书机也更大更远（再 +25%）。',
    ],
  },
  magnet: {
    id: 'magnet',
    name: '外卖引力',
    kind: 'passive',
    icon: 'magnet',
    max: PASSIVE_MAX,
    levels: ['拾取范围 +30，经验 +10%。', '拾取范围再 +30，经验再 +10%。', '拾取范围再 +30，经验再 +10%。'],
  },
};

export function cardDef(id: UpgradeId): CardDef {
  if (id === 'evo_spindle' || id === 'evo_boomerang') return EVO_DEFS[id];
  return BUILD_DEFS[id];
}

export function cardLevel(b: Build, id: UpgradeId): number {
  if (id === 'evo_spindle' || id === 'evo_boomerang') {
    return b.evo === (id === 'evo_spindle' ? 'spindle' : 'boomerang') ? 1 : 0;
  }
  return b[id];
}

export function cardMaxed(b: Build, id: UpgradeId): boolean {
  if (id === 'evo_spindle' || id === 'evo_boomerang') {
    return b.scissor >= 4;
  }
  return b[id] >= BUILD_DEFS[id].max;
}

export function availableUpgrades(b: Build): UpgradeId[] {
  const out: UpgradeId[] = [];
  if (b.scissor < SCISSOR_MAX) out.push('scissor');
  else if (b.scissor === SCISSOR_MAX && b.evo === null) out.push('evo_spindle', 'evo_boomerang');
  const ids: Exclude<UpgradeId, 'evo_spindle' | 'evo_boomerang'>[] = [
    'wave',
    'poison',
    'whetstone',
    'quickhand',
    'wide',
    'magnet',
  ];
  for (const id of ids) {
    if (b[id] < BUILD_DEFS[id].max) out.push(id);
  }
  return out;
}

export function applyUpgrade(b: Build, id: UpgradeId): boolean {
  if (id === 'evo_spindle' || id === 'evo_boomerang') {
    if (b.scissor !== SCISSOR_MAX || b.evo !== null) return false;
    b.scissor = 4;
    b.evo = id === 'evo_spindle' ? 'spindle' : 'boomerang';
    return true;
  }
  const def = BUILD_DEFS[id];
  if (b[id] >= def.max) return false;
  b[id] += 1;
  return true;
}

/** 升级卡片上显示的文案/等级 */
export interface CardView {
  id: UpgradeId;
  name: string;
  kind: CardKind;
  icon: string;
  desc: string;
  lvText: string;
  pips: number;
  pipsOn: number;
  cap: boolean;
}

export function cardView(b: Build, id: UpgradeId): CardView {
  if (id === 'evo_spindle' || id === 'evo_boomerang') {
    const def = EVO_DEFS[id];
    return {
      id,
      name: def.name,
      kind: 'evo',
      icon: def.icon,
      desc: def.levels[0],
      lvText: '质变',
      pips: 4,
      pipsOn: 4,
      cap: true,
    };
  }
  const def = BUILD_DEFS[id];
  const cur = b[id];
  const cap = id !== 'scissor' && cur + 1 >= def.max;
  const lvText =
    def.kind === 'weapon'
      ? `Lv.${cur} → Lv.${cur + 1}`
      : cur === 0
        ? '新'
        : cap
          ? `Lv.${cur + 1} · 满级`
          : `Lv.${cur} → Lv.${cur + 1}`;
  return {
    id,
    name: def.name,
    kind: def.kind,
    icon: def.icon,
    desc: def.levels[Math.min(def.max - 1, cur)],
    lvText,
    pips: def.max,
    pipsOn: cur,
    cap,
  };
}

/**
 * 升级二选一（A 方案）：
 * - 美工刀 3 级时直接给两张质变卡（碎纸机 / 回旋订书机）二选一；
 * - 其余时候每次只出 2 张：1 张核心（美工刀 / 甩锅 / 画饼）+ 1 张被动；
 * - 某一类已经拿满时，从另一类里抽 2 张不重复的；全满返回空。
 */
export function rollOffer(b: Build, rnd: () => number): UpgradeId[] {
  const avail = availableUpgrades(b);
  if (avail.length === 0) return [];
  if (b.scissor === SCISSOR_MAX && b.evo === null) return ['evo_spindle', 'evo_boomerang'];
  const pick = (list: UpgradeId[]): UpgradeId =>
    list[Math.min(list.length - 1, Math.max(0, Math.floor(rnd() * list.length)))];
  const core = avail.filter((id) => id === 'scissor' || id === 'wave' || id === 'poison');
  const passive = avail.filter(
    (id) => id === 'whetstone' || id === 'quickhand' || id === 'wide' || id === 'magnet',
  );
  if (core.length > 0 && passive.length > 0) return [pick(core), pick(passive)];
  const pool = [...avail];
  const out: UpgradeId[] = [];
  while (out.length < 2 && pool.length > 0) {
    const i = Math.min(pool.length - 1, Math.max(0, Math.floor(rnd() * pool.length)));
    out.push(pool.splice(i, 1)[0]);
  }
  return out;
}

/** 当前构筑算出的成长倍率 */
export interface BuildStats {
  dmgMul: number;
  cdMul: number;
  areaMul: number;
  magnetBonus: number;
  xpMul: number;
}

export function computeBuild(b: Build): BuildStats {
  return {
    dmgMul: 1 + PASSIVE_FX.whetstoneDmg * b.whetstone,
    cdMul: Math.pow(1 - PASSIVE_FX.quickhandCd, b.quickhand),
    areaMul: 1 + PASSIVE_FX.wideArea * b.wide,
    magnetBonus: PASSIVE_FX.magnetRadius * b.magnet,
    xpMul: 1 + PASSIVE_FX.magnetXp * b.magnet,
  };
}

/** 回旋美工刀运行时参数（不含增益/觉醒） */
export interface ScissorRuntime {
  evo: EvoKind | null;
  count: number;
  dmg: number;
  len: number;
  orbit: number;
  spin: number;
  hitCd: number;
  throwEvery: number;
  boomSpeed: number;
  boomRange: number;
  boomRadius: number;
  boomDmg: number;
  boomBossDmg: number;
}

export function scissorRuntime(b: Build, stats: BuildStats): ScissorRuntime {
  const base =
    b.evo === 'spindle'
      ? SCISSOR.evo.spindle
      : b.evo === 'boomerang'
        ? SCISSOR.evo.boomerang
        : SCISSOR.levels[Math.max(0, Math.min(SCISSOR.levels.length - 1, b.scissor - 1))];
  const boom =
    b.evo === 'boomerang'
      ? (SCISSOR.evo.boomerang as typeof SCISSOR.evo.boomerang)
      : null;
  return {
    evo: b.evo,
    count: base.count,
    dmg: base.dmg * stats.dmgMul,
    len: base.len * stats.areaMul,
    orbit: base.orbit,
    spin: base.spin,
    hitCd: base.hitCd,
    throwEvery: boom ? boom.throwEvery : 0,
    boomSpeed: boom ? boom.speed : 0,
    boomRange: boom ? boom.range * stats.areaMul : 0,
    boomRadius: boom ? boom.radius * stats.areaMul : 0,
    boomDmg: boom ? boom.dmgSmall * stats.dmgMul : 0,
    boomBossDmg: boom ? boom.dmgBoss * stats.dmgMul : 0,
  };
}

export function waveRuntime(b: Build, stats: BuildStats) {
  if (b.wave < 1) return null;
  const lv = Math.min(WAVE.levels.length, b.wave) - 1;
  const cfg = WAVE.levels[lv];
  return {
    lv: b.wave,
    count: cfg.count,
    dmg: cfg.dmg * stats.dmgMul,
    bossDmg: cfg.bossDmg * stats.dmgMul,
    halfW: cfg.halfW * stats.areaMul,
    reach: cfg.reach * (1 + (stats.areaMul - 1) * 0.5),
    speed: cfg.speed,
    cd: cfg.cd * stats.cdMul,
    knock: cfg.knock,
    crash: b.wave >= 4,
  };
}

export function poisonRuntime(b: Build, stats: BuildStats) {
  if (b.poison < 1) return null;
  const lv = Math.min(POISON.levels.length, b.poison) - 1;
  const cfg = POISON.levels[lv];
  return {
    lv: b.poison,
    count: cfg.count,
    cd: cfg.cd * stats.cdMul,
    radius: cfg.radius * stats.areaMul,
    life: cfg.life,
    tick: cfg.tick,
    dmg: cfg.dmg * stats.dmgMul,
    bossDmg: cfg.bossDmg * stats.dmgMul,
    capstone: b.poison >= 4,
  };
}

/** 觉醒/增益生效后的美工刀最终只数（用于展示/测试） */
export function effectiveScissorCount(
  b: Build,
  stats: BuildStats,
  buffs: { whirl: number },
  awakenActive: boolean,
): number {
  let n = scissorRuntime(b, stats).count;
  if (buffs.whirl > 0) n += ITEM.whirlExtraScissors;
  if (awakenActive) n = Math.round(n * 2);
  return n;
}
