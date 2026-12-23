import { ITEM } from './config';
import type { ItemKind } from './entities';

export type { ItemKind };

export const ITEM_KINDS: ItemKind[] = ['apple', 'whirl', 'clover', 'pinwheel', 'woolbomb'];

export interface ItemDef {
  id: ItemKind;
  name: string;
  short: string;
  desc: string;
  color: string;
}

export const ITEM_DEFS: Record<ItemKind, ItemDef> = {
  apple: {
    id: 'apple',
    name: '奶茶',
    short: '奶茶',
    desc: '补一颗心。心是满的，就换 12 个摸鱼币。',
    color: '#d9a45b',
  },
  whirl: {
    id: 'whirl',
    name: '浓缩咖啡',
    short: '咖啡',
    desc: '6 秒内美工刀多转两把，也转得更快。',
    color: '#b06a3b',
  },
  clover: {
    id: 'clover',
    name: '外卖红包',
    short: '红包',
    desc: '8 秒。吸摸鱼币范围变大，摸鱼币算双份。',
    color: '#e5533d',
  },
  pinwheel: {
    id: 'pinwheel',
    name: '小电驴',
    short: '电驴',
    desc: '8 秒。跑得快一点，美工刀也转得快一点。',
    color: '#3b82c4',
  },
  woolbomb: {
    id: 'woolbomb',
    name: '离职信',
    short: '离职信',
    desc: '拿起来就炸。周围小怪清掉，Boss 掉 45 血。',
    color: '#efe5cc',
  },
};

export function itemDef(id: ItemKind): ItemDef {
  return ITEM_DEFS[id];
}

export const BUFF_KINDS = ['whirl', 'clover', 'pinwheel'] as const;
export type BuffKind = (typeof BUFF_KINDS)[number];

export interface BuffState {
  whirl: number;
  clover: number;
  pinwheel: number;
}

export function emptyBuffs(): BuffState {
  return { whirl: 0, clover: 0, pinwheel: 0 };
}

export function activeBuffs(b: BuffState): { kind: BuffKind; left: number; def: ItemDef }[] {
  const out: { kind: BuffKind; left: number; def: ItemDef }[] = [];
  for (const kind of BUFF_KINDS) {
    if (b[kind] > 0) out.push({ kind, left: b[kind], def: ITEM_DEFS[kind] });
  }
  return out;
}

export interface ItemWeightCtx {
  hp: number;
  maxHp: number;
  bossAlive: boolean;
  whirl: number;
  clover: number;
  pinwheel: number;
}

/**
 * 掉落权重：残血多苹果，Boss 在场多毛球，同名增益还在身上就少刷。
 */
export function itemWeights(c: ItemWeightCtx): Record<ItemKind, number> {
  return {
    apple: c.hp < c.maxHp ? 3.2 : 0.5,
    whirl: c.whirl > 0 ? 0.25 : 1.4,
    clover: c.clover > 0 ? 0.3 : 2.2,
    pinwheel: c.pinwheel > 0 ? 0.3 : 2.2,
    woolbomb: c.bossAlive ? 3.4 : 1.1,
  };
}

export function rollItemKind(rnd: () => number, c: ItemWeightCtx): ItemKind {
  const w = itemWeights(c);
  const total = ITEM_KINDS.reduce((s, k) => s + w[k], 0);
  let r = rnd() * total;
  if (r < 0) r = 0;
  for (const k of ITEM_KINDS) {
    r -= w[k];
    if (r <= 0) return k;
  }
  return ITEM_KINDS[ITEM_KINDS.length - 1];
}

/** 基础持续时间（秒）；实际时长还会乘称号倍率 */
export function buffDuration(kind: BuffKind): number {
  return ITEM.durations[kind];
}
