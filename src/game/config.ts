/** 草地格子边长（世界像素） */
export const CELL = 32;
/** 吃掉一格算多少平米 */
export const AREA_PER_CELL = 0.5;

export const PLAYER = {
  radius: 14,
  speed: 155,
  maxHpBase: 3,
  /** 受伤后基础无敌时间（称号可加） */
  invuln: 1.2,
  /** 小羊吃草的半径（只负责割草/计分，不负责咬怪） */
  mowR: 44,
  /** 转向速度（弧度/秒） */
  turnRate: 16,
};

export const MAGNET = {
  radiusBase: 95,
  seekSpeed: 320,
  collectDist: 16,
};

export const XP = {
  needBase: 40,
  needStep: 24,
  killPickups: 1,
  flowerBonus: 1,
};

/** 小怪与进化：时间单位秒，速度像素/秒 */
export const SPAWN = {
  maxEnemies: 64,
  mole: {
    start: 0.8,
    baseInterval: 1.25,
    minInterval: 0.45,
    ramp: 0.022,
    speedBase: 48,
    speedMax: 96,
    speedRamp: 0.45,
    emerge: 0.35,
    radius: 12,
    ringMin: 145,
    ringMax: 280,
  },
  crow: {
    start: 4,
    baseInterval: 2.2,
    minInterval: 0.7,
    ramp: 0.032,
    speed: 112,
    turnRate: 1.7,
    radius: 10,
    margin: 40,
  },
  /** 刺猬：从屏幕边直线滚过来，不追人，速度快；撞到就掉心 */
  hedgehog: {
    start: 16,
    baseInterval: 6.5,
    minInterval: 3.0,
    ramp: 0.04,
    speedBase: 138,
    speedMax: 200,
    speedRamp: 0.45,
    radius: 15,
    margin: 26,
    ttl: 6.5,
  },
  /** 蝗虫：成小群从边上扑过来，又快又小，左右摆着飞 */
  locust: {
    start: 34,
    baseInterval: 9,
    minInterval: 5,
    ramp: 0.04,
    countBase: 3,
    speedBase: 120,
    speedMax: 170,
    speedRamp: 0.42,
    wiggle: 22,
    radius: 6,
    margin: 28,
    ttl: 6,
  },
  /** 三阶进化：到点全体小怪升一阶（Boss 在场时顺延） */
  evolve: {
    tier2At: 42,
    tier3At: 76,
    speedMul: [1, 1.12, 1.26],
    radiusAdd: [0, 1.5, 3],
  },
};

/** 起始武器：回旋剪 */
export const SCISSOR = {
  bladeHalfW: 7,
  /** 剪刀打 Boss 的伤害倍率 */
  bossMul: 3,
  /** Lv1~Lv3（Lv4 是质变二选一） */
  levels: [
    { count: 2, dmg: 1, len: 24, orbit: 52, spin: 4.0, hitCd: 0.28 },
    { count: 3, dmg: 1, len: 28, orbit: 52, spin: 4.2, hitCd: 0.26 },
    { count: 4, dmg: 2, len: 34, orbit: 55, spin: 4.4, hitCd: 0.24 },
  ],
  evo: {
    spindle: {
      name: '碎纸机',
      count: 6,
      dmg: 2,
      len: 36,
      orbit: 46,
      spin: 7.6,
      hitCd: 0.22,
    },
    boomerang: {
      name: '回旋订书机',
      count: 4,
      dmg: 2,
      len: 34,
      orbit: 56,
      spin: 4.2,
      hitCd: 0.26,
      throwEvery: 1.2,
      speed: 430,
      range: 250,
      radius: 22,
      dmgSmall: 4,
      dmgBoss: 14,
    },
  },
};

/** 技能：墨浪（推波） */
export const WAVE = {
  levels: [
    { count: 1, dmg: 2, bossDmg: 6, halfW: 46, reach: 320, speed: 430, cd: 1.8, knock: 52 },
    { count: 2, dmg: 2, bossDmg: 6, halfW: 48, reach: 340, speed: 430, cd: 1.7, knock: 56 },
    { count: 3, dmg: 3, bossDmg: 8, halfW: 52, reach: 370, speed: 440, cd: 1.9, knock: 60 },
    { count: 5, dmg: 3, bossDmg: 10, halfW: 60, reach: 470, speed: 470, cd: 2.0, knock: 84 },
  ],
  /** 海啸把怪推出屏幕外时的二次伤害 */
  edgeCrash: { margin: 16, dmg: 3, bossDmg: 10, stun: 0.7 },
};

/** 技能：紫蓟毒（甩毒） */
export const POISON = {
  levels: [
    { count: 1, cd: 2.0, radius: 52, life: 4.5, tick: 0.45, dmg: 1, bossDmg: 3 },
    { count: 2, cd: 1.9, radius: 54, life: 4.8, tick: 0.45, dmg: 1, bossDmg: 3 },
    { count: 3, cd: 1.8, radius: 60, life: 5.2, tick: 0.42, dmg: 1, bossDmg: 4 },
    { count: 3, cd: 1.8, radius: 66, life: 5.5, tick: 0.42, dmg: 2, bossDmg: 5, capstone: true },
  ],
  maxStacks: 5,
  /** 毒爆：叠满 5 层引爆 */
  detonate: { radius: 74, dmg: 5, bossDmg: 14, spreadStacks: 2 },
  flaskDur: 0.28,
  flaskRange: 340,
};

/** 被动数值 */
export const PASSIVE_FX = {
  whetstoneDmg: 0.1,
  quickhandCd: 0.08,
  wideArea: 0.25,
  magnetRadius: 30,
  magnetXp: 0.1,
};

/** 精英怪：甲方总监（每 24 秒一只，必掉工单） */
export const ELITE = {
  name: '甲方总监',
  first: 20,
  interval: 24,
  minInterval: 18,
  radius: 22,
  speed: 76,
  hpBase: 12,
  hpStep: 5,
  warn: 0.55,
  windup: 0.6,
  dashSpeed: 340,
  dashT: 0.35,
  rest: 0.95,
  cd: 3.2,
  dropPickups: 8,
  summonAt: 0.5,
  summonCount: 2,
};

/** 发疯槽与手动大招「发疯」 */
export const AWAKEN = {
  max: 100,
  killGain: 1.25,
  eliteGain: 18,
  bossGain: 30,
  duration: 3.0,
  cdMul: 0.45,
  spinMul: 1.7,
  scissorMul: 2,
  shockRadius: 170,
  shockDmg: 6,
  shockBossDmg: 40,
  shockKnock: 70,
};

/** 小羊在草原上捡到的道具 */
export const ITEM = {
  firstSpawn: 5,
  interval: 9.5,
  intervalMin: 6.5,
  intervalRamp: 0.06,
  ttl: 24,
  maxOnField: 2,
  pickR: 32,
  magnetR: 52,
  magnetSpeed: 300,
  spawnRingMin: 80,
  spawnRingMax: 185,
  appleXpFallback: 12,
  durations: { whirl: 6, clover: 8, pinwheel: 8 },
  cloverMagnetAdd: 180,
  cloverXpMul: 2,
  pinwheelSpeedMul: 1.45,
  pinwheelSpinMul: 1.25,
  whirlExtraScissors: 2,
  whirlSpinMul: 1.6,
  bombRadius: 155,
  bombBossDamage: 45,
};

/** 周期性大 Boss：鼹鼠王（二阶段）/ 鸦王 */
export const BOSS = {
  first: 30,
  interval: 32,
  intervalMin: 20,
  intervalRamp: 0.04,
  baseHp: 64,
  hpStep: 32,
  dropPickups: 12,
  moleking: {
    name: 'KPI 大魔王',
    radius: 23,
    warn: 0.85,
    speed: 62,
    dashSpeed: 440,
    windup: 0.8,
    dashT: 0.5,
    rest: 1.25,
    cd: 2.8,
    ringMin: 140,
    ringMax: 200,
    phase2At: 0.5,
    p2: {
      speed: 88,
      dashSpeed: 520,
      windup: 0.55,
      rest: 1.0,
      cd: 1.9,
      slamFirst: 0.8,
      slamEvery: 4.4,
      slamCount: 3,
      slamRadius: 46,
      slamDelay: 0.8,
      slamDmg: 1,
    },
  },
  crowking: {
    name: '周一综合症',
    radius: 20,
    warn: 0.6,
    speed: 112,
    orbitR: 165,
    orbitSpeed: 1.65,
    windup: 0.8,
    diveSpeed: 410,
    diveT: 0.5,
    rest: 1.3,
    cd: 3.1,
    summonEvery: 7.5,
    summonCount: 1,
    margin: 46,
  },
};

/** 护盾（毛没掉称号）碎裂时的无敌时间 */
export const SHIELD_INVULN = 0.7;
/** 受伤后保护环：推开附近小怪，防止连续撞心 */
export const HIT_PUSH = { radius: 74, dist: 48, stun: 0.6 };
