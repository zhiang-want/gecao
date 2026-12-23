export type EnemyKind = 'mole' | 'crow' | 'hedgehog' | 'locust' | 'molelord' | 'moleking' | 'crowking';

/** 小怪三阶进化：1 普通 / 2 硬皮 / 3 变异 */
export type EnemyTier = 1 | 2 | 3;

export type BossMode = 'chase' | 'windup' | 'dash' | 'dive' | 'rest';

export interface Enemy {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  r: number;
  /** 朝向（弧度） */
  angle: number;
  /** >0 时正在从土里/草里钻出来，不能动也不能伤人 */
  emerge: number;
  /** 撞人后被弹开的僵直时间 */
  stun: number;
  /** 动画相位 */
  phase: number;
  dead: boolean;
  /** 小怪进化阶（不填按 1） */
  tier?: EnemyTier;
  /** 小怪生命：T1=1、T2=2、T3=3 */
  hp?: number;
  /** 被武器/技能命中后的冷却 */
  biteCd?: number;
  /** 受击闪白剩余时间 */
  hitFlash?: number;
  /** 存活时间（刺猬/蝗虫到期自动消失） */
  age?: number;
  /** 蝗虫的飞行方向（单位向量） */
  vx?: number;
  vy?: number;
  /** 是否精英怪 */
  elite?: boolean;
  /** 精英是否已召唤过小弟 */
  summoned?: boolean;
  /** 是否大 Boss */
  boss?: boolean;
  /** Boss 阶段：1 普通 / 2 暴怒（鼹鼠王专属） */
  bossPhase?: 1 | 2;
  /** 鼹鼠王二阶段砸地倒计时 */
  slamT?: number;
  maxHp?: number;
  mode?: BossMode;
  modeT?: number;
  cd?: number;
  tx?: number;
  ty?: number;
  orbit?: number;
  summonT?: number;
  /** 紫蓟毒层数（0~5） */
  poison?: number;
}

export interface Pickup {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  phase: number;
  dead: boolean;
}

export type ItemKind = 'apple' | 'whirl' | 'clover' | 'pinwheel' | 'woolbomb';

export interface ItemDrop {
  id: number;
  kind: ItemKind;
  x: number;
  y: number;
  age: number;
  /** 剩余存活时间 */
  ttl: number;
  phase: number;
  dead: boolean;
}

export type ParticleKind = 'clip' | 'dirt' | 'feather' | 'spark' | 'wool' | 'ink' | 'confetti';

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  kind: ParticleKind;
  rot: number;
  vr: number;
}

/** 世界里飘起来的短提示 */
export interface Floater {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  size: number;
}

/** 冲击波圆环 */
export interface Ring {
  x: number;
  y: number;
  r0: number;
  r1: number;
  life: number;
  maxLife: number;
  color: string;
  width: number;
  /** 双色错版（套色印刷感） */
  accent?: string;
}

/** 地面墨渍/草渍，击杀与爆炸留下，快速淡出 */
export interface Splat {
  x: number;
  y: number;
  r: number;
  color: string;
  life: number;
  maxLife: number;
  rot: number;
}

/** 墨浪：向前推进的带状波 */
export interface InkWave {
  id: number;
  x: number;
  y: number;
  angle: number;
  speed: number;
  traveled: number;
  reach: number;
  halfW: number;
  dmg: number;
  bossDmg: number;
  knock: number;
  /** 是否海啸（推出屏幕外触发二次伤害） */
  crash: boolean;
  hitIds: number[];
}

/** 回旋镖剪：飞出去再飞回来 */
export interface Boomerang {
  id: number;
  x: number;
  y: number;
  ox: number;
  oy: number;
  dir: number;
  traveled: number;
  range: number;
  speed: number;
  radius: number;
  dmg: number;
  bossDmg: number;
  phase: 'out' | 'back';
  hitIds: number[];
  dead: boolean;
}

/** 飞在空中的毒瓶 */
export interface PoisonFlask {
  id: number;
  x: number;
  y: number;
  sx: number;
  sy: number;
  tx: number;
  ty: number;
  t: number;
  dur: number;
  dead: boolean;
}

/** 地上的紫蓟毒池 */
export interface PoisonPool {
  id: number;
  x: number;
  y: number;
  r: number;
  life: number;
  maxLife: number;
  tickT: number;
  tick: number;
  dmg: number;
  bossDmg: number;
  capstone: boolean;
  dead: boolean;
}

/** 鼹鼠王二阶段砸地预警圈 */
export interface Slam {
  id: number;
  x: number;
  y: number;
  r: number;
  t: number;
  delay: number;
  dead: boolean;
}
