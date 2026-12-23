import {
  AWAKEN,
  BOSS,
  ELITE,
  HIT_PUSH,
  ITEM,
  MAGNET,
  PLAYER,
  POISON,
  SCISSOR,
  SHIELD_INVULN,
  SPAWN,
  WAVE,
  XP,
} from './config';
import { sfx } from './audio';
import type {
  Boomerang,
  Enemy,
  EnemyKind,
  EnemyTier,
  Floater,
  InkWave,
  ItemDrop,
  ItemKind,
  Particle,
  ParticleKind,
  Pickup,
  PoisonFlask,
  PoisonPool,
  Ring,
  Slam,
  Splat,
} from './entities';
import { GrassField, cellCenter, cellOf } from './field';
import {
  drawAmbient,
  drawAwakenAura,
  drawBoomerangs,
  drawBossTelegraph,
  drawCrow,
  drawCrowKing,
  drawEliteBar,
  drawField,
  drawFloater,
  drawFrameMarks,
  drawHedgehog,
  drawInkWaves,
  drawItem,
  drawItemTrackers,
  drawLocust,
  drawMole,
  drawMoleKing,
  drawParticle,
  drawPickup,
  drawPoisonFlasks,
  drawPoisonMarks,
  drawPoisonPools,
  drawRing,
  drawScissors,
  drawSheep,
  drawSlams,
  drawSplat,
  drawTitleHat,
} from './render';
import {
  clamp,
  crowInterval,
  hedgehogInterval,
  hedgehogSpeed,
  locustInterval,
  locustSpeed,
  moleInterval,
  moleSpeed,
  segDist,
  turnToward,
  xpNeeded,
} from './rules';
import type { Sprites } from './sprites';
import {
  BUFF_KINDS,
  emptyBuffs,
  itemDef,
  rollItemKind,
  type BuffState,
  type ItemWeightCtx,
} from './items';
import { titleModifiers, type TitleMods } from './titles';
import {
  applyUpgrade,
  cardDef,
  computeBuild,
  emptyBuild,
  poisonRuntime,
  rollOffer,
  scissorRuntime,
  waveRuntime,
  type Build,
  type BuildStats,
  type ScissorRuntime,
  type UpgradeId,
} from './build';

export type GameState = 'ready' | 'playing' | 'levelup' | 'over';
export type LevelReason = 'level' | 'chest';

export interface RunResult {
  time: number;
  areaM2: number;
  kills: number;
  level: number;
  moleKills: number;
  crowKills: number;
  bossKills: number;
  eliteKills: number;
  itemsUsed: number;
  hits: number;
}

export type ToastTone = 'info' | 'item' | 'boss' | 'title';

export interface GameEvents {
  onLevelUp?: (level: number, choices: UpgradeId[], reason: LevelReason) => void;
  onOver?: (result: RunResult) => void;
  onToast?: (text: string, tone: ToastTone) => void;
}

export interface BossInfo {
  kind: 'moleking' | 'crowking';
  name: string;
  hp: number;
  maxHp: number;
  mode: string;
  phase: 1 | 2;
}

export interface EliteInfo {
  name: string;
  hp: number;
  maxHp: number;
}

export interface Snapshot {
  state: GameState;
  time: number;
  areaM2: number;
  cellsCut: number;
  kills: number;
  hp: number;
  maxHp: number;
  level: number;
  xp: number;
  xpNeed: number;
  enemies: number;
  moles: number;
  crows: number;
  hedgehogs: number;
  locusts: number;
  elite: EliteInfo | null;
  pickups: number;
  particles: number;
  playerX: number;
  playerY: number;
  facing: number;
  build: Build;
  scissorCount: number;
  scissorSpin: number;
  speed: number;
  magnetR: number;
  mowR: number;
  waveCount: number;
  poisonPools: number;
  flasks: number;
  boomerangs: number;
  slams: number;
  buffs: BuffState;
  buffMax: BuffState;
  itemsOnField: number;
  maxOnField: number;
  boss: BossInfo | null;
  bossKills: number;
  bossSpawned: number;
  bossTimer: number;
  eliteKills: number;
  eliteTimer: number;
  moleKills: number;
  crowKills: number;
  itemsUsed: number;
  hits: number;
  shields: number;
  combo: number;
  evolveTier: EnemyTier;
  titleId: string;
  awaken: number;
  awakenActive: number;
  awakenReady: boolean;
}

const GRASS_BITS = ['#141414', '#e11d2e', '#ffffff', '#8a8a8a'];
const DIRT_BITS = ['#8a867c', '#eae5d9', '#141414', '#f7f4ec'];
const FEATHER_BITS = ['#141414', '#5a5a5a', '#e11d2e', '#ffffff'];
const HURT_BITS = ['#e11d2e', '#d8d3c6', '#f7f4ec'];
const FLOWER_BITS = ['#f7f4ec', '#e11d2e', '#141414'];
const WOOL_BITS = ['#ffffff', '#f3f0e7', '#eae5d9'];
const INK_BITS = ['#141414', '#4a4a4a', '#5a5a5a'];
const CONF_BITS = ['#e11d2e', '#141414', '#ffffff', '#f7f4ec', '#8a8a8a'];
const POISON_BITS = ['#e11d2e', '#141414', '#ffffff', '#8a8a8a'];

function fmtSec(n: number): string {
  const r = Math.round(n * 10) / 10;
  return Number.isInteger(r) ? String(r) : r.toFixed(1);
}

function waveOffsets(count: number): number[] {
  if (count <= 1) return [0];
  if (count === 2) return [-0.12, 0.12];
  if (count === 3) return [-0.17, 0, 0.17];
  return [-0.34, -0.17, 0, 0.17, 0.34];
}

export class Game {
  state: GameState = 'ready';
  field = new GrassField();
  build: Build = emptyBuild();
  stats: BuildStats = computeBuild(this.build);
  enemies: Enemy[] = [];
  pickups: Pickup[] = [];
  items: ItemDrop[] = [];
  particles: Particle[] = [];
  floaters: Floater[] = [];
  rings: Ring[] = [];
  splats: Splat[] = [];
  waves: InkWave[] = [];
  boomerangs: Boomerang[] = [];
  flasks: PoisonFlask[] = [];
  pools: PoisonPool[] = [];
  slams: Slam[] = [];
  buffs: BuffState = emptyBuffs();
  buffMax: BuffState = emptyBuffs();
  level = 1;
  xp = 0;
  kills = 0;
  moleKills = 0;
  crowKills = 0;
  bossKills = 0;
  eliteKills = 0;
  bossSpawned = 0;
  eliteSpawned = 0;
  itemsUsed = 0;
  hits = 0;
  time = 0;
  shields = 0;
  combo = 0;
  comboT = 0;
  evolveTier: EnemyTier = 1;
  flash = 0;
  punch = 0;
  shake = 0;
  titleId = 'lamb';
  awaken = 0;
  awakenActive = 0;
  scissorRot = 0;
  player = {
    x: 0,
    y: 0,
    facing: -Math.PI / 2,
    hp: PLAYER.maxHpBase,
    invuln: 0,
    hurtFlash: 0,
  };
  cam = { x: 0, y: 0 };
  moveDir = { x: 0, y: 0 };
  viewW = 390;
  viewH = 844;

  private titleFx: TitleMods = titleModifiers('lamb');
  private pendingReasons: LevelReason[] = [];
  private choices: UpgradeId[] = [];
  private moleTimer = SPAWN.mole.start;
  private crowTimer = SPAWN.crow.start;
  private hedgeTimer = SPAWN.hedgehog.start;
  private locustTimer = SPAWN.locust.start;
  private eliteTimer = ELITE.first;
  private itemTimer = ITEM.firstSpawn;
  private bossTimer = BOSS.first;
  private waveTimer = 0;
  private poisonTimer = 0;
  private boomTimer = 0;
  private nextEnemyId = 1;
  private nextItemId = 1;
  private nextWaveId = 1;
  private nextBoomId = 1;
  private nextFlaskId = 1;
  private nextPoolId = 1;
  private nextSlamId = 1;
  private cutSfxAt = -1;
  private snipSfxAt = -1;
  private toxSfxAt = -1;
  private bossDmgAcc = 0;
  private bossDmgShow = 0;
  private awakenFullNotified = false;
  private readonly events: GameEvents;

  constructor(events: GameEvents = {}) {
    this.events = events;
  }

  setTitle(id: string): void {
    this.titleId = id;
    this.titleFx = titleModifiers(id);
  }

  setView(w: number, h: number): void {
    this.viewW = w;
    this.viewH = h;
  }

  setMove(x: number, y: number): void {
    if (this.state !== 'playing') return;
    this.moveDir.x = x;
    this.moveDir.y = y;
  }

  start(): void {
    this.resetWorld();
    this.state = 'playing';
  }

  private resetWorld(): void {
    this.field = new GrassField();
    this.build = emptyBuild();
    this.stats = computeBuild(this.build);
    this.titleFx = titleModifiers(this.titleId);
    this.enemies = [];
    this.pickups = [];
    this.items = [];
    this.particles = [];
    this.floaters = [];
    this.rings = [];
    this.splats = [];
    this.waves = [];
    this.boomerangs = [];
    this.flasks = [];
    this.pools = [];
    this.slams = [];
    this.buffs = emptyBuffs();
    this.buffMax = emptyBuffs();
    this.level = 1;
    this.xp = 0;
    this.kills = 0;
    this.moleKills = 0;
    this.crowKills = 0;
    this.bossKills = 0;
    this.eliteKills = 0;
    this.bossSpawned = 0;
    this.eliteSpawned = 0;
    this.itemsUsed = 0;
    this.hits = 0;
    this.time = 0;
    this.shields = this.titleFx.startShields;
    this.combo = 0;
    this.comboT = 0;
    this.evolveTier = 1;
    this.flash = 0;
    this.punch = 0;
    this.shake = 0;
    this.awaken = 0;
    this.awakenActive = 0;
    this.scissorRot = 0;
    this.player = {
      x: 0,
      y: 0,
      facing: -Math.PI / 2,
      hp: PLAYER.maxHpBase,
      invuln: 0,
      hurtFlash: 0,
    };
    this.cam = { x: 0, y: 0 };
    this.moveDir = { x: 0, y: 0 };
    this.pendingReasons = [];
    this.choices = [];
    this.moleTimer = SPAWN.mole.start;
    this.crowTimer = SPAWN.crow.start;
    this.hedgeTimer = SPAWN.hedgehog.start;
    this.locustTimer = SPAWN.locust.start;
    this.eliteTimer = ELITE.first;
    this.itemTimer = ITEM.firstSpawn;
    this.bossTimer = BOSS.first;
    this.waveTimer = 0;
    this.poisonTimer = 0;
    this.boomTimer = 0;
    this.nextEnemyId = 1;
    this.nextItemId = 1;
    this.nextWaveId = 1;
    this.nextBoomId = 1;
    this.nextFlaskId = 1;
    this.nextPoolId = 1;
    this.nextSlamId = 1;
    this.cutSfxAt = -1;
    this.snipSfxAt = -1;
    this.toxSfxAt = -1;
    this.bossDmgAcc = 0;
    this.bossDmgShow = 0;
    this.awakenFullNotified = false;
  }

  // ---------- 生效数值 ----------

  private effSpeed(): number {
    return PLAYER.speed * (this.buffs.pinwheel > 0 ? ITEM.pinwheelSpeedMul : 1);
  }

  private effTurn(): number {
    return PLAYER.turnRate * (this.buffs.pinwheel > 0 ? 1.1 : 1);
  }

  private effMagnetR(): number {
    return (
      MAGNET.radiusBase +
      this.stats.magnetBonus +
      (this.buffs.clover > 0 ? ITEM.cloverMagnetAdd : 0)
    );
  }

  private effXpMul(): number {
    return this.stats.xpMul * (this.buffs.clover > 0 ? ITEM.cloverXpMul : 1) * this.titleFx.xpMul;
  }

  private effInvuln(): number {
    return PLAYER.invuln + this.titleFx.invulnAdd;
  }

  private effItemDurMul(): number {
    return this.titleFx.itemDurMul;
  }

  private effMaxOnField(): number {
    return ITEM.maxOnField;
  }

  private effMowR(): number {
    return PLAYER.mowR + this.titleFx.mowRAdd;
  }

  private effScissor(): ScissorRuntime {
    const base = scissorRuntime(this.build, this.stats);
    let count = base.count;
    let spin = base.spin;
    if (this.buffs.whirl > 0) {
      count += ITEM.whirlExtraScissors;
      spin *= ITEM.whirlSpinMul;
    }
    if (this.buffs.pinwheel > 0) spin *= ITEM.pinwheelSpinMul;
    if (this.awakenActive > 0) {
      count = Math.max(1, Math.round(count * AWAKEN.scissorMul));
      spin *= AWAKEN.spinMul;
    }
    return { ...base, count, spin };
  }

  private tierSpeedMul(tier: EnemyTier): number {
    return SPAWN.evolve.speedMul[tier - 1];
  }

  private viewBounds(): { left: number; right: number; top: number; bottom: number } {
    return {
      left: this.cam.x - this.viewW / 2,
      right: this.cam.x + this.viewW / 2,
      top: this.cam.y - this.viewH / 2,
      bottom: this.cam.y + this.viewH / 2,
    };
  }

  // ---------- 主循环 ----------

  update(dt: number): void {
    if (this.state !== 'playing') return;
    this.time += dt;
    const p = this.player;

    for (const k of BUFF_KINDS) {
      if (this.buffs[k] > 0) {
        const left = this.buffs[k] - dt;
        if (left <= 0) {
          this.buffs[k] = 0;
          this.buffMax[k] = 0;
          this.addFloater(p.x, p.y - 32, `${itemDef(k).short}没了`, '#f7f4ec', 11);
        } else {
          this.buffs[k] = left;
        }
      }
    }
    if (this.comboT > 0) {
      this.comboT -= dt;
      if (this.comboT <= 0) this.combo = 0;
    }
    this.flash = Math.max(0, this.flash - dt * 1.8);
    this.punch = Math.max(0, this.punch - dt * 4.5);
    this.shake = Math.max(0, this.shake - dt * 38);
    if (this.awakenActive > 0) this.awakenActive = Math.max(0, this.awakenActive - dt);

    const dir = this.moveDir;
    const moving = dir.x !== 0 || dir.y !== 0;
    if (moving) {
      p.facing = turnToward(p.facing, Math.atan2(dir.y, dir.x), this.effTurn() * dt);
      const sp = this.effSpeed();
      p.x += dir.x * sp * dt;
      p.y += dir.y * sp * dt;
    }
    p.invuln = Math.max(0, p.invuln - dt);
    p.hurtFlash = Math.max(0, p.hurtFlash - dt);

    const lookX = p.x + dir.x * 26;
    const lookY = p.y + dir.y * 26;
    const k = 1 - Math.exp(-9 * dt);
    this.cam.x += (lookX - this.cam.x) * k;
    this.cam.y += (lookY - this.cam.y) * k;

    this.updateEvolution();
    this.mow();
    this.spawnTick(dt);
    this.eliteTick(dt);
    this.itemTick(dt);
    this.bossTick(dt);
    this.enemyTick(dt);
    if (this.state !== 'playing') return;
    this.weaponTick(dt);
    if (this.state !== 'playing') return;
    this.skillTick(dt);
    if (this.state !== 'playing') return;
    this.slamTick(dt);
    if (this.state !== 'playing') return;
    this.waveTick(dt);
    if (this.state !== 'playing') return;
    this.poisonTick(dt);
    if (this.state !== 'playing') return;
    this.pickupTick(dt);
    this.fxTick(dt);
    this.checkLevel();
    if (this.state === 'playing' && this.pendingReasons.length > 0) this.openLevelUp();
  }

  /** 吃草：小羊脚下的割草圈负责割草和计分，不负责伤害 */
  private mow(): void {
    const p = this.player;
    const perCell = 1 + this.titleFx.cellPickupBonus;
    this.field.cutCircle(p.x, p.y, this.effMowR(), (cx, cy, flower) => {
      const c = cellCenter(cx, cy);
      for (let i = 0; i < perCell; i++) {
        this.addPickup(c.x + (Math.random() - 0.5) * 14, c.y + (Math.random() - 0.5) * 14);
      }
      if (flower) {
        for (let i = 0; i < XP.flowerBonus; i++) {
          this.addPickup(c.x + (Math.random() - 0.5) * 18, c.y + (Math.random() - 0.5) * 18);
        }
        this.burst(c.x, c.y, 4, 'spark', FLOWER_BITS, 0.7);
      }
      this.burst(c.x, c.y, 2, 'clip', GRASS_BITS, 0.8);
      if (this.cutSfxAt < 0 || this.time - this.cutSfxAt > 0.085) {
        this.cutSfxAt = this.time;
        sfx.cut();
      }
    });
    if (this.particles.length > 420) this.particles.splice(0, this.particles.length - 420);
  }

  // ---------- 进化 ----------

  private updateEvolution(): void {
    const target: EnemyTier =
      this.time >= SPAWN.evolve.tier3At ? 3 : this.time >= SPAWN.evolve.tier2At ? 2 : 1;
    if (target <= this.evolveTier) return;
    if (this.findBoss()) return; // Boss 在场时顺延
    const p = this.player;
    while (this.evolveTier < target) {
      const next = (this.evolveTier + 1) as EnemyTier;
      const oldAdd = SPAWN.evolve.radiusAdd[this.evolveTier - 1];
      const newAdd = SPAWN.evolve.radiusAdd[next - 1];
      this.evolveTier = next;
      for (const e of this.enemies) {
        if (e.boss || e.elite || e.dead) continue;
        if ((e.tier ?? 1) < next) {
          e.tier = next;
          e.hp = Math.max(e.hp ?? 1, next);
          e.r += newAdd - oldAdd;
          this.burst(e.x, e.y, 5, 'ink', INK_BITS, 0.9);
        }
      }
      this.flash = Math.max(this.flash, 0.15);
      this.punch = Math.max(this.punch, 0.6);
      this.shake = Math.max(this.shake, 6);
      this.rings.push({
        x: p.x,
        y: p.y,
        r0: 18,
        r1: 190,
        life: 0.55,
        maxLife: 0.55,
        color: '#b6b0a2',
        width: 6,
        accent: '#e11d2e',
      });
      const msg = next === 2 ? '需求变多了' : '需求全面失控';
      this.events.onToast?.(`第 ${next} 阶：${msg}`, 'boss');
      this.addFloater(p.x, p.y - 50, msg, '#f7f4ec', 14);
      sfx.evolve();
    }
  }

  // ---------- 刷怪 ----------

  private normalCount(): number {
    let n = 0;
    for (const e of this.enemies) if (!e.boss && !e.elite && !e.dead) n += 1;
    return n;
  }

  private findBoss(): Enemy | null {
    for (const e of this.enemies) if (e.boss && !e.dead) return e;
    return null;
  }

  private findElite(): Enemy | null {
    for (const e of this.enemies) if (e.elite && !e.dead) return e;
    return null;
  }

  /** 三阶以后再往后拖，新刷出的怪每 24 秒多 1 血（无尽晚盘只加血，不再加体型/速度） */
  private lateHpBonus(): number {
    if (this.time < SPAWN.evolve.tier3At) return 0;
    return Math.min(6, Math.floor((this.time - SPAWN.evolve.tier3At) / 24));
  }

  private baseEnemy(kind: EnemyKind, x: number, y: number, r: number, tier?: EnemyTier): Enemy {
    const t: EnemyTier = tier ?? this.evolveTier;
    const hp = t + this.lateHpBonus();
    return {
      id: this.nextEnemyId++,
      kind,
      x,
      y,
      r: r + SPAWN.evolve.radiusAdd[t - 1],
      angle: Math.atan2(this.player.y - y, this.player.x - x),
      emerge: 0,
      stun: 0,
      phase: Math.random() * 6.28,
      dead: false,
      tier: t,
      hp,
      biteCd: 0,
      hitFlash: 0,
      age: 0,
    };
  }

  private spawnTick(dt: number): void {
    // 45 秒后进入晚盘：刷怪越来越快，逼玩家在成型后继续走位
    const late = this.time > 45 ? 1 + Math.min(1.5, (this.time - 45) * 0.008) : 1;
    const sdt = dt * late * (this.findBoss() ? 0.55 : 1);
    const cap = (): boolean => this.normalCount() < SPAWN.maxEnemies;
    if (this.time >= SPAWN.mole.start) {
      this.moleTimer -= sdt;
      if (this.moleTimer <= 0) {
        this.moleTimer = moleInterval(this.time) * (0.85 + Math.random() * 0.3);
        if (cap()) this.spawnMole();
      }
    }
    if (this.time >= SPAWN.crow.start) {
      this.crowTimer -= sdt;
      if (this.crowTimer <= 0) {
        this.crowTimer = crowInterval(this.time) * (0.85 + Math.random() * 0.3);
        if (cap()) this.spawnCrow();
      }
    }
    if (this.time >= SPAWN.hedgehog.start) {
      this.hedgeTimer -= sdt;
      if (this.hedgeTimer <= 0) {
        this.hedgeTimer = hedgehogInterval(this.time) * (0.85 + Math.random() * 0.3);
        if (cap()) this.spawnHedgehog();
      }
    }
    if (this.time >= SPAWN.locust.start) {
      this.locustTimer -= sdt;
      if (this.locustTimer <= 0) {
        this.locustTimer = locustInterval(this.time) * (0.85 + Math.random() * 0.3);
        if (cap()) this.spawnLocusts();
      }
    }
  }

  /** 鼹鼠只从没吃过的长草里钻出来；优先屏幕边缘附近 */
  private spawnMole(): void {
    const p = this.player;
    const hw = this.viewW / 2 + 24;
    const hh = this.viewH / 2 + 24;
    let x = 0;
    let y = 0;
    let found = false;
    for (let pass = 0; pass < 2 && !found; pass++) {
      const tries = pass === 0 ? 12 : 16;
      const maxRing = pass === 0 ? SPAWN.mole.ringMax : SPAWN.mole.ringMax + 120;
      for (let i = 0; i < tries; i++) {
        const a = Math.random() * Math.PI * 2;
        const ring =
          (SPAWN.mole.ringMin + Math.random() * (maxRing - SPAWN.mole.ringMin)) *
          (0.9 + Math.random() * 0.2);
        x = p.x + Math.cos(a) * ring;
        y = p.y + Math.sin(a) * ring;
        if (pass === 0 && (Math.abs(x - p.x) > hw || Math.abs(y - p.y) > hh)) continue;
        const { cx, cy } = cellOf(x, y);
        if (!this.field.isCut(cx, cy)) {
          found = true;
          break;
        }
      }
    }
    if (!found) return;
    const e = this.baseEnemy('mole', x, y, SPAWN.mole.radius);
    e.emerge = SPAWN.mole.emerge;
    this.enemies.push(e);
    this.burst(x, y, 5, 'dirt', DIRT_BITS);
  }

  private edgePoint(margin: number): { x: number; y: number } {
    const p = this.player;
    const hw = this.viewW / 2 + margin;
    const hh = this.viewH / 2 + margin;
    const side = Math.floor(Math.random() * 4);
    const u = Math.random() * 2 - 1;
    if (side === 0) return { x: p.x + u * hw, y: p.y - hh };
    if (side === 1) return { x: p.x + hw, y: p.y + u * hh };
    if (side === 2) return { x: p.x + u * hw, y: p.y + hh };
    return { x: p.x - hw, y: p.y + u * hh };
  }

  private spawnCrow(): void {
    const pt = this.edgePoint(SPAWN.crow.margin);
    this.spawnCrowAt(pt.x, pt.y);
  }

  private spawnCrowAt(x: number, y: number, tier?: EnemyTier): void {
    const e = this.baseEnemy('crow', x, y, SPAWN.crow.radius, tier);
    this.enemies.push(e);
  }

  private spawnHedgehog(): void {
    const pt = this.edgePoint(SPAWN.hedgehog.margin);
    const e = this.baseEnemy('hedgehog', pt.x, pt.y, SPAWN.hedgehog.radius);
    e.angle =
      Math.atan2(this.player.y - pt.y, this.player.x - pt.x) + (Math.random() - 0.5) * 0.18;
    this.enemies.push(e);
    this.burst(pt.x, pt.y, 4, 'ink', INK_BITS, 0.8);
  }

  private spawnLocusts(): void {
    const pt = this.edgePoint(SPAWN.locust.margin);
    const count = Math.min(
      SPAWN.locust.countBase + (this.evolveTier - 1),
      SPAWN.maxEnemies - this.normalCount(),
    );
    const pa = Math.random() * Math.PI * 2;
    for (let i = 0; i < count; i++) {
      const off = (Math.random() - 0.5) * 38;
      const x = pt.x + Math.cos(pa) * off;
      const y = pt.y + Math.sin(pa) * off;
      const ang = Math.atan2(this.player.y - y, this.player.x - x) + (Math.random() - 0.5) * 0.6;
      const e = this.baseEnemy('locust', x, y, SPAWN.locust.radius);
      e.angle = ang;
      e.vx = Math.cos(ang);
      e.vy = Math.sin(ang);
      this.enemies.push(e);
    }
  }

  private spawnMoleAt(x: number, y: number): void {
    const e = this.baseEnemy('mole', x, y, SPAWN.mole.radius);
    e.emerge = 0.25;
    this.enemies.push(e);
    this.burst(x, y, 4, 'dirt', DIRT_BITS);
  }

  // ---------- 精英怪：巨鼹督军 ----------

  private eliteTick(dt: number): void {
    if (this.findElite()) return;
    if (this.findBoss()) return;
    this.eliteTimer -= dt;
    if (this.eliteTimer <= 0) {
      this.spawnElite();
      this.eliteTimer = Math.max(ELITE.minInterval, ELITE.interval);
    }
  }

  private spawnElite(): void {
    const p = this.player;
    const hw = Math.max(40, this.viewW / 2 - 40);
    const hh = Math.max(40, this.viewH / 2 - 40);
    let x = p.x;
    let y = p.y - 170;
    for (let i = 0; i < 16; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 150 + Math.random() * 70;
      const nx = p.x + Math.cos(a) * r;
      const ny = p.y + Math.sin(a) * r;
      if (Math.abs(nx - p.x) <= hw && Math.abs(ny - p.y) <= hh) {
        x = nx;
        y = ny;
        break;
      }
    }
    this.eliteSpawned += 1;
    const maxHp = ELITE.hpBase + (this.eliteSpawned - 1) * ELITE.hpStep + this.lateHpBonus() * 2;
    this.enemies.push({
      id: this.nextEnemyId++,
      kind: 'molelord',
      x,
      y,
      r: ELITE.radius,
      angle: Math.atan2(p.y - y, p.x - x),
      emerge: ELITE.warn,
      stun: 0,
      phase: Math.random() * 6.28,
      dead: false,
      elite: true,
      tier: 1,
      hp: maxHp,
      maxHp,
      biteCd: 0,
      hitFlash: 0,
      age: 0,
      mode: 'chase',
      modeT: 0,
      cd: ELITE.cd,
      summoned: false,
    });
    this.events.onToast?.(`${ELITE.name}来了`, 'boss');
    this.addFloater(p.x, p.y - 58, `${ELITE.name}来了`, '#b6b0a2', 14);
    sfx.bossWarn();
    this.shake = Math.max(this.shake, 5);
  }

  private eliteTickMove(e: Enemy, dt: number): void {
    const p = this.player;
    const mode = e.mode ?? 'chase';
    e.modeT = Math.max(0, (e.modeT ?? 0) - dt);
    if (mode === 'chase') {
      const dx = p.x - e.x;
      const dy = p.y - e.y;
      const dist = Math.hypot(dx, dy) || 1;
      e.angle = Math.atan2(dy, dx);
      if (dist > e.r + PLAYER.radius + 6) {
        e.x += (dx / dist) * ELITE.speed * dt;
        e.y += (dy / dist) * ELITE.speed * dt;
      }
      e.cd = (e.cd ?? 0) - dt;
      if ((e.cd ?? 0) <= 0) {
        e.mode = 'windup';
        e.modeT = ELITE.windup;
        e.cd = ELITE.cd;
        e.tx = p.x;
        e.ty = p.y;
        sfx.munch();
      }
      return;
    }
    if (mode === 'windup') {
      e.angle = Math.atan2((e.ty ?? p.y) - e.y, (e.tx ?? p.x) - e.x);
      if ((e.modeT ?? 0) <= 0) {
        let ux = (e.tx ?? p.x) - e.x;
        let uy = (e.ty ?? p.y) - e.y;
        const dl = Math.hypot(ux, uy) || 1;
        ux /= dl;
        uy /= dl;
        const len = ELITE.dashSpeed * ELITE.dashT;
        e.tx = e.x + ux * len;
        e.ty = e.y + uy * len;
        e.mode = 'dash';
        e.modeT = ELITE.dashT;
        e.angle = Math.atan2(uy, ux);
        sfx.wave();
      }
      return;
    }
    if (mode === 'dash') {
      const tx = e.tx ?? e.x;
      const ty = e.ty ?? e.y;
      const dx = tx - e.x;
      const dy = ty - e.y;
      const dl = Math.hypot(dx, dy) || 1;
      const step = ELITE.dashSpeed * dt;
      if (dl <= step || (e.modeT ?? 0) <= 0) {
        e.x = tx;
        e.y = ty;
        e.mode = 'rest';
        e.modeT = ELITE.rest;
      } else {
        e.x += (dx / dl) * step;
        e.y += (dy / dl) * step;
        e.angle = Math.atan2(dy, dx);
        if (Math.random() < dt * 18) this.burst(e.x, e.y + 5, 1, 'dirt', DIRT_BITS, 0.5);
      }
      return;
    }
    if ((e.modeT ?? 0) <= 0) e.mode = 'chase';
  }

  private eliteEnemyTick(e: Enemy, dt: number): void {
    if (e.emerge > 0) {
      e.emerge -= dt;
      return;
    }
    this.eliteTickMove(e, dt);
    if (e.dead) return;
    if (!e.summoned && (e.hp ?? 0) <= (e.maxHp ?? 1) * ELITE.summonAt) {
      e.summoned = true;
      this.addFloater(e.x, e.y - e.r - 18, '拉群摇人', '#f7f4ec', 12);
      this.rings.push({
        x: e.x,
        y: e.y,
        r0: 12,
        r1: 92,
        life: 0.4,
        maxLife: 0.4,
        color: '#b6b0a2',
        width: 5,
        accent: '#e11d2e',
      });
      sfx.bossWarn();
      for (let i = 0; i < ELITE.summonCount; i++) {
        const a = Math.random() * Math.PI * 2;
        this.spawnMoleAt(e.x + Math.cos(a) * 40, e.y + Math.sin(a) * 40);
      }
    }
    const p = this.player;
    const d = Math.hypot(e.x - p.x, e.y - p.y);
    if (d < PLAYER.radius + e.r - 2 && p.invuln <= 0) this.hurt(e);
  }

  // ---------- 道具 ----------

  private itemWeightCtx(): ItemWeightCtx {
    return {
      hp: this.player.hp,
      maxHp: PLAYER.maxHpBase,
      bossAlive: this.findBoss() !== null,
      whirl: this.buffs.whirl,
      clover: this.buffs.clover,
      pinwheel: this.buffs.pinwheel,
    };
  }

  private pickItemPos(): { x: number; y: number } {
    const p = this.player;
    const hw = Math.max(40, this.viewW / 2 - 22);
    const hh = Math.max(40, this.viewH / 2 - 22);
    for (let i = 0; i < 18; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = ITEM.spawnRingMin + Math.random() * (ITEM.spawnRingMax - ITEM.spawnRingMin);
      const x = p.x + Math.cos(a) * r;
      const y = p.y + Math.sin(a) * r;
      if (Math.abs(x - p.x) > hw || Math.abs(y - p.y) > hh) continue;
      const { cx, cy } = cellOf(x, y);
      if (!this.field.isCut(cx, cy)) return { x, y };
    }
    const a = Math.random() * Math.PI * 2;
    return {
      x: clamp(p.x + Math.cos(a) * 115, p.x - hw, p.x + hw),
      y: clamp(p.y + Math.sin(a) * 115, p.y - hh, p.y + hh),
    };
  }

  private addItemDrop(kind: ItemKind, x: number, y: number, ttl = ITEM.ttl): void {
    this.items.push({
      id: this.nextItemId++,
      kind,
      x,
      y,
      age: 0,
      ttl,
      phase: Math.random() * 6.28,
      dead: false,
    });
  }

  private spawnItem(): void {
    const pos = this.pickItemPos();
    const kind: ItemKind =
      this.player.hp <= 1 ? 'apple' : rollItemKind(() => Math.random(), this.itemWeightCtx());
    this.addItemDrop(kind, pos.x, pos.y);
    this.burst(pos.x, pos.y, 5, 'spark', ['#f7f4ec', '#d8d3c6', '#e4e7dc'], 0.6);
  }

  private itemTick(dt: number): void {
    const p = this.player;
    this.itemTimer -= dt;
    if (this.itemTimer <= 0) {
      if (this.items.length < this.effMaxOnField()) this.spawnItem();
      const base = Math.max(ITEM.intervalMin, ITEM.interval - this.time * ITEM.intervalRamp);
      this.itemTimer = base * (0.8 + Math.random() * 0.4);
    }
    let changed = false;
    for (const it of this.items) {
      if (it.dead) continue;
      it.age += dt;
      it.ttl -= dt;
      if (it.ttl <= 0) {
        it.dead = true;
        changed = true;
        continue;
      }
      const dx = p.x - it.x;
      const dy = p.y - it.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d < ITEM.pickR) {
        it.dead = true;
        changed = true;
        this.applyItem(it);
        if (this.state !== 'playing') break;
      } else if (d < ITEM.magnetR) {
        const step = Math.min(d, ITEM.magnetSpeed * dt);
        it.x += (dx / d) * step;
        it.y += (dy / d) * step;
      }
    }
    if (changed || this.items.some((it) => it.dead)) {
      this.items = this.items.filter((it) => !it.dead);
    }
  }

  private applyItem(it: ItemDrop): void {
    const p = this.player;
    const durMul = this.effItemDurMul();
    this.itemsUsed += 1;
    this.burst(p.x, p.y - 4, 10, 'confetti', CONF_BITS, 1);
    switch (it.kind) {
      case 'apple':
        if (p.hp < PLAYER.maxHpBase) {
          p.hp = Math.min(PLAYER.maxHpBase, p.hp + 1);
          this.addFloater(p.x, p.y - 30, '+1 心', '#d8d3c6');
          this.events.onToast?.('奶茶：补了一颗心', 'item');
        } else {
          const gain = ITEM.appleXpFallback * this.effXpMul();
          this.xp += gain;
          this.addFloater(p.x, p.y - 30, `满心 +${ITEM.appleXpFallback} 摸鱼币`, '#f7f4ec');
          this.events.onToast?.(`奶茶：心是满的，换 ${ITEM.appleXpFallback} 个摸鱼币`, 'item');
        }
        sfx.item();
        break;
      case 'whirl': {
        const d = ITEM.durations.whirl * durMul;
        this.buffs.whirl = d;
        this.buffMax.whirl = d;
        this.addFloater(p.x, p.y - 30, `浓缩咖啡 ${fmtSec(d)} 秒`, '#d8d3c6');
        this.events.onToast?.(`浓缩咖啡：${fmtSec(d)} 秒，美工刀多转两把`, 'item');
        sfx.item();
        break;
      }
      case 'clover': {
        const d = ITEM.durations.clover * durMul;
        this.buffs.clover = d;
        this.buffMax.clover = d;
        this.addFloater(p.x, p.y - 30, `外卖红包 ${fmtSec(d)} 秒`, '#e4e7dc');
        this.events.onToast?.(`外卖红包：${fmtSec(d)} 秒，吸得远、摸鱼币双份`, 'item');
        sfx.item();
        break;
      }
      case 'pinwheel': {
        const d = ITEM.durations.pinwheel * durMul;
        this.buffs.pinwheel = d;
        this.buffMax.pinwheel = d;
        this.addFloater(p.x, p.y - 30, `电驴 ${fmtSec(d)} 秒`, '#f7f4ec');
        this.events.onToast?.(`小电驴：${fmtSec(d)} 秒，跑得快、美工刀转得快`, 'item');
        sfx.item();
        break;
      }
      case 'woolbomb':
        this.detonateWool();
        break;
    }
  }

  private detonateWool(): void {
    const p = this.player;
    this.hitEnemiesInCircle(p.x, p.y, ITEM.bombRadius, 99, ITEM.bombBossDamage);
    this.rings.push({
      x: p.x,
      y: p.y,
      r0: 18,
      r1: ITEM.bombRadius,
      life: 0.42,
      maxLife: 0.42,
      color: '#f7f4ec',
      width: 7,
      accent: '#e11d2e',
    });
    this.rings.push({
      x: p.x,
      y: p.y,
      r0: 10,
      r1: ITEM.bombRadius * 0.7,
      life: 0.32,
      maxLife: 0.32,
      color: '#b6b0a2',
      width: 4,
    });
    this.addSplat(p.x, p.y, 42, '#141414');
    this.shake = Math.max(this.shake, 10);
    this.flash = Math.max(this.flash, 0.16);
    this.punch = Math.max(this.punch, 0.85);
    this.addFloater(p.x, p.y - 36, '离职信炸了', '#f7f4ec', 14);
    this.events.onToast?.('离职信：清掉周围小怪，Boss 掉 45 血', 'item');
    sfx.bomb();
    this.burst(p.x, p.y, 22, 'wool', WOOL_BITS, 1.6);
    this.burst(p.x, p.y, 14, 'confetti', CONF_BITS, 1.4);
  }

  // ---------- Boss ----------

  private bossTick(dt: number): void {
    if (this.findBoss()) return;
    this.bossTimer -= dt;
    if (this.bossTimer <= 0) {
      this.spawnBoss();
      this.bossTimer = Math.max(BOSS.intervalMin, BOSS.interval - this.time * BOSS.intervalRamp);
    }
  }

  private spawnBoss(): void {
    const p = this.player;
    this.bossSpawned += 1;
    const kind: 'moleking' | 'crowking' = this.bossSpawned % 2 === 1 ? 'moleking' : 'crowking';
    const cfg = kind === 'moleking' ? BOSS.moleking : BOSS.crowking;
    const maxHp = Math.max(
      12,
      Math.round((BOSS.baseHp + (this.bossSpawned - 1) * BOSS.hpStep) * this.titleFx.bossHpMul),
    );
    let x = p.x;
    let y = p.y;
    let angle = 0;
    if (kind === 'moleking') {
      const mk = BOSS.moleking;
      const hw = Math.max(40, this.viewW / 2 - 30);
      const hh = Math.max(40, this.viewH / 2 - 30);
      let ok = false;
      for (let i = 0; i < 14; i++) {
        const a = Math.random() * Math.PI * 2;
        const r = mk.ringMin + Math.random() * (mk.ringMax - mk.ringMin);
        const nx = p.x + Math.cos(a) * r;
        const ny = p.y + Math.sin(a) * r;
        if (Math.abs(nx - p.x) <= hw && Math.abs(ny - p.y) <= hh) {
          x = nx;
          y = ny;
          ok = true;
          break;
        }
      }
      if (!ok) {
        x = p.x;
        y = p.y - Math.min(hh, 170);
      }
      angle = Math.atan2(p.y - y, p.x - x);
    } else {
      const ck = BOSS.crowking;
      const pt = this.edgePoint(ck.margin);
      x = pt.x;
      y = pt.y;
      angle = Math.atan2(p.y - y, p.x - x);
    }
    this.enemies.push({
      id: this.nextEnemyId++,
      kind,
      x,
      y,
      r: cfg.radius,
      angle,
      emerge: cfg.warn,
      stun: 0,
      phase: Math.random() * 6.28,
      dead: false,
      boss: true,
      bossPhase: 1,
      slamT: 0,
      hp: maxHp,
      maxHp,
      biteCd: 0,
      hitFlash: 0,
      mode: 'chase',
      modeT: 0,
      cd: kind === 'moleking' ? 1.8 : 2.2,
      orbit: Math.random() < 0.5 ? 1 : -1,
      summonT: BOSS.crowking.summonEvery,
    });
    this.events.onToast?.(`${cfg.name}来了`, 'boss');
    this.addFloater(p.x, p.y - 58, `${cfg.name}来了`, '#e11d2e', 15);
    sfx.bossWarn();
    this.shake = Math.max(this.shake, 6);
    this.flash = Math.max(this.flash, 0.08);
  }

  private bossEnemyTick(e: Enemy, dt: number): void {
    const p = this.player;
    if (this.bossDmgShow > 0) {
      this.bossDmgShow -= dt;
      if (this.bossDmgShow <= 0 && this.bossDmgAcc >= 1) {
        this.addFloater(e.x, e.y - e.r - 14, `-${Math.round(this.bossDmgAcc)}`, '#d8d3c6', 13);
        this.bossDmgAcc = 0;
      }
    }
    if (e.emerge > 0) {
      e.emerge -= dt;
      return;
    }
    if (e.kind === 'moleking') {
      this.moleKingMove(e, dt);
      if (e.dead) return;
      if (e.bossPhase === 2) {
        e.slamT = (e.slamT ?? 0) - dt;
        if ((e.slamT ?? 0) <= 0) {
          e.slamT = BOSS.moleking.p2.slamEvery;
          this.spawnBossSlams();
        }
      }
    } else {
      this.crowKingMove(e, dt);
      if (e.dead) return;
    }
    const d = Math.hypot(e.x - p.x, e.y - p.y);
    if (d < PLAYER.radius + e.r - 2 && p.invuln <= 0) this.hurt(e);
  }

  private moleKingMove(e: Enemy, dt: number): void {
    const p = this.player;
    const m = BOSS.moleking;
    const p2 = m.p2;
    const rage = e.bossPhase === 2;
    const speed = rage ? p2.speed : m.speed;
    const windup = rage ? p2.windup : m.windup;
    const dashSpeed = rage ? p2.dashSpeed : m.dashSpeed;
    const rest = rage ? p2.rest : m.rest;
    const cd = rage ? p2.cd : m.cd;
    const dx = p.x - e.x;
    const dy = p.y - e.y;
    const dist = Math.hypot(dx, dy) || 1;
    const mode = e.mode ?? 'chase';
    e.modeT = Math.max(0, (e.modeT ?? 0) - dt);
    if (mode === 'chase') {
      e.angle = Math.atan2(dy, dx);
      if (dist > e.r + PLAYER.radius + 8) {
        e.x += (dx / dist) * speed * dt;
        e.y += (dy / dist) * speed * dt;
      }
      e.cd = (e.cd ?? 0) - dt;
      if ((e.cd ?? 0) <= 0) {
        e.mode = 'windup';
        e.modeT = windup;
        e.cd = cd;
        e.tx = p.x;
        e.ty = p.y;
        sfx.munch();
      }
      return;
    }
    if (mode === 'windup') {
      e.angle = Math.atan2((e.ty ?? p.y) - e.y, (e.tx ?? p.x) - e.x);
      if ((e.modeT ?? 0) <= 0) {
        let ux = (e.tx ?? p.x) - e.x;
        let uy = (e.ty ?? p.y) - e.y;
        const dl = Math.hypot(ux, uy) || 1;
        ux /= dl;
        uy /= dl;
        const len = dashSpeed * m.dashT;
        e.tx = e.x + ux * len;
        e.ty = e.y + uy * len;
        e.mode = 'dash';
        e.modeT = m.dashT;
        e.angle = Math.atan2(uy, ux);
        sfx.wave();
      }
      return;
    }
    if (mode === 'dash') {
      const tx = e.tx ?? e.x;
      const ty = e.ty ?? e.y;
      const dx2 = tx - e.x;
      const dy2 = ty - e.y;
      const dl = Math.hypot(dx2, dy2) || 1;
      const step = dashSpeed * dt;
      if (dl <= step || (e.modeT ?? 0) <= 0) {
        e.x = tx;
        e.y = ty;
        e.mode = 'rest';
        e.modeT = rest;
      } else {
        e.x += (dx2 / dl) * step;
        e.y += (dy2 / dl) * step;
        e.angle = Math.atan2(dy2, dx2);
        if (Math.random() < dt * 22) this.burst(e.x, e.y + 5, 1, 'dirt', DIRT_BITS, 0.5);
      }
      return;
    }
    if ((e.modeT ?? 0) <= 0) e.mode = 'chase';
  }

  private spawnBossSlams(): void {
    const p = this.player;
    const p2 = BOSS.moleking.p2;
    const offsets: ReadonlyArray<readonly [number, number]> = [
      [0, 0],
      [56, -32],
      [-56, 32],
    ];
    for (let i = 0; i < p2.slamCount; i++) {
      const [ox, oy] = offsets[i % offsets.length];
      this.slams.push({
        id: this.nextSlamId++,
        x: p.x + ox,
        y: p.y + oy,
        r: p2.slamRadius,
        t: p2.slamDelay,
        delay: p2.slamDelay,
        dead: false,
      });
    }
    this.addFloater(p.x, p.y - 46, 'DDL！', '#e11d2e', 13);
  }

  private slamTick(dt: number): void {
    if (this.slams.length === 0) return;
    const p = this.player;
    for (const s of this.slams) {
      if (s.dead) continue;
      s.t -= dt;
      if (s.t <= 0) {
        s.dead = true;
        this.rings.push({
          x: s.x,
          y: s.y,
          r0: 12,
          r1: s.r,
          life: 0.28,
          maxLife: 0.28,
          color: '#e11d2e',
          width: 5,
          accent: '#f7f4ec',
        });
        this.addSplat(s.x, s.y, s.r * 0.6, '#8a867c');
        this.burst(s.x, s.y, 9, 'dirt', DIRT_BITS, 1.1);
        this.shake = Math.max(this.shake, 5);
        sfx.slam();
        if (Math.hypot(p.x - s.x, p.y - s.y) <= s.r && p.invuln <= 0) {
          this.hurt(null);
          if (this.state !== 'playing') return;
        }
      }
    }
    this.slams = this.slams.filter((s) => !s.dead);
  }

  private crowKingMove(e: Enemy, dt: number): void {
    const p = this.player;
    const c = BOSS.crowking;
    const mode = e.mode ?? 'chase';
    e.modeT = Math.max(0, (e.modeT ?? 0) - dt);
    if (mode === 'chase') {
      const dist = Math.hypot(e.x - p.x, e.y - p.y) || 1;
      const ang =
        Math.atan2(e.y - p.y, e.x - p.x) + ((e.orbit ?? 1) * c.orbitSpeed * dt * c.orbitR) / dist;
      const nr = dist + (c.orbitR - dist) * Math.min(1, dt * 2.4);
      e.x = p.x + Math.cos(ang) * nr;
      e.y = p.y + Math.sin(ang) * nr;
      e.angle = Math.atan2(p.y - e.y, p.x - e.x);
      e.summonT = (e.summonT ?? c.summonEvery) - dt;
      if ((e.summonT ?? 0) <= 0) {
        e.summonT = c.summonEvery;
        if (this.normalCount() + c.summonCount <= SPAWN.maxEnemies) {
          for (let i = 0; i < c.summonCount; i++) {
            const a = Math.random() * Math.PI * 2;
            this.spawnCrowAt(e.x + Math.cos(a) * 28, e.y + Math.sin(a) * 28);
          }
          this.addFloater(e.x, e.y - 28, '摇来催命鸟', '#f7f4ec', 12);
        }
      }
      e.cd = (e.cd ?? 0) - dt;
      if ((e.cd ?? 0) <= 0) {
        e.mode = 'windup';
        e.modeT = c.windup;
        e.cd = c.cd;
        e.tx = p.x;
        e.ty = p.y;
      }
      return;
    }
    if (mode === 'windup') {
      e.angle = Math.atan2((e.ty ?? p.y) - e.y, (e.tx ?? p.x) - e.x);
      if ((e.modeT ?? 0) <= 0) {
        e.mode = 'dive';
        e.modeT = c.diveT;
        sfx.wave();
      }
      return;
    }
    if (mode === 'dive') {
      const tx = e.tx ?? e.x;
      const ty = e.ty ?? e.y;
      const dx = tx - e.x;
      const dy = ty - e.y;
      const dl = Math.hypot(dx, dy) || 1;
      const step = c.diveSpeed * dt;
      if (dl <= 16 || (e.modeT ?? 0) <= 0) {
        e.x += (dx / dl) * Math.min(step, 18);
        e.y += (dy / dl) * Math.min(step, 18);
        e.mode = 'rest';
        e.modeT = c.rest;
      } else {
        e.x += (dx / dl) * step;
        e.y += (dy / dl) * step;
        e.angle = Math.atan2(dy, dx);
      }
      return;
    }
    const dist = Math.hypot(e.x - p.x, e.y - p.y) || 1;
    e.angle = Math.atan2(p.y - e.y, p.x - e.x);
    if (dist > c.orbitR + 20) {
      e.x += ((p.x - e.x) / dist) * c.speed * 0.6 * dt;
      e.y += ((p.y - e.y) / dist) * c.speed * 0.6 * dt;
    }
    if ((e.modeT ?? 0) <= 0) e.mode = 'chase';
  }

  private damageBoss(e: Enemy, dmg: number): void {
    if (e.dead || !e.boss) return;
    const final = dmg * this.titleFx.bossDmgMul;
    const hp = Math.max(0, (e.hp ?? 0) - final);
    e.hp = hp;
    e.hitFlash = 0.12;
    this.bossDmgAcc += final;
    if (this.bossDmgShow <= 0) this.bossDmgShow = 0.34;
    if (hp <= 0) {
      this.killBoss(e);
      return;
    }
    if (
      e.kind === 'moleking' &&
      e.bossPhase !== 2 &&
      hp <= (e.maxHp ?? 1) * BOSS.moleking.phase2At
    ) {
      this.enterBossPhase2(e);
    }
  }

  private enterBossPhase2(e: Enemy): void {
    e.bossPhase = 2;
    e.slamT = BOSS.moleking.p2.slamFirst;
    e.mode = 'rest';
    e.modeT = 0.7;
    e.cd = Math.max(e.cd ?? 0, 1.2);
    this.flash = Math.max(this.flash, 0.22);
    this.punch = Math.max(this.punch, 0.9);
    this.shake = Math.max(this.shake, 12);
    this.rings.push({
      x: e.x,
      y: e.y,
      r0: 20,
      r1: 170,
      life: 0.5,
      maxLife: 0.5,
      color: '#e11d2e',
      width: 7,
      accent: '#d8d3c6',
    });
    this.burst(e.x, e.y, 18, 'ink', INK_BITS, 1.5);
    this.events.onToast?.('KPI 大魔王暴走了', 'boss');
    this.addFloater(e.x, e.y - 42, '暴走', '#e11d2e', 16);
    sfx.rage();
  }

  private killBoss(e: Enemy): void {
    if (e.dead) return;
    e.dead = true;
    this.bossKills += 1;
    this.addAwaken(AWAKEN.bossGain);
    const isMole = e.kind === 'moleking';
    const cfg = isMole ? BOSS.moleking : BOSS.crowking;
    this.shake = Math.max(this.shake, 14);
    this.flash = Math.max(this.flash, 0.28);
    this.punch = Math.max(this.punch, 1);
    this.rings.push({
      x: e.x,
      y: e.y,
      r0: 14,
      r1: 135,
      life: 0.55,
      maxLife: 0.55,
      color: '#d8d3c6',
      width: 6,
      accent: '#e11d2e',
    });
    this.rings.push({
      x: e.x,
      y: e.y,
      r0: 8,
      r1: 80,
      life: 0.4,
      maxLife: 0.4,
      color: '#f7f4ec',
      width: 4,
    });
    this.addSplat(e.x, e.y, 46, isMole ? '#8a867c' : '#141414');
    this.burst(e.x, e.y, 30, isMole ? 'dirt' : 'feather', isMole ? DIRT_BITS : FEATHER_BITS, 1.8);
    this.burst(e.x, e.y, 20, 'confetti', CONF_BITS, 1.6);
    sfx.bossDown();
    this.events.onToast?.(`打倒${cfg.name}`, 'boss');
    this.addFloater(e.x, e.y - 36, `打倒${cfg.name}`, '#d8d3c6', 15);
    for (let i = 0; i < BOSS.dropPickups; i++) {
      this.addPickup(e.x + (Math.random() - 0.5) * 52, e.y + (Math.random() - 0.5) * 52);
    }
    this.addItemDrop('apple', e.x - 22 + (Math.random() - 0.5) * 10, e.y + 12, ITEM.ttl + 12);
    const others: ItemKind[] = ['whirl', 'clover', 'pinwheel', 'woolbomb'];
    this.addItemDrop(
      others[Math.floor(Math.random() * others.length)],
      e.x + 22 + (Math.random() - 0.5) * 10,
      e.y - 10,
      ITEM.ttl + 12,
    );
    // 打倒 Boss 给一次战利品升级选择
    this.pendingReasons.push('chest');
    this.addFloater(this.player.x, this.player.y - 54, '年终奖！', '#d8d3c6', 14);
    sfx.chest();
  }

  // ---------- 每帧敌人 ----------

  private applyEnemyHit(e: Enemy, dmgSmall: number, dmgBoss = dmgSmall): void {
    if (e.dead) return;
    if (e.boss) {
      this.damageBoss(e, dmgBoss);
      return;
    }
    const hp = (e.hp ?? 1) - dmgSmall;
    e.hp = hp;
    e.hitFlash = 0.1;
    if (hp <= 0) this.killEnemy(e);
  }

  private enemyTick(dt: number): void {
    const p = this.player;
    for (const e of this.enemies) {
      if (e.dead) continue;
      e.biteCd = Math.max(0, (e.biteCd ?? 0) - dt);
      e.hitFlash = Math.max(0, (e.hitFlash ?? 0) - dt);
      if (e.boss) {
        this.bossEnemyTick(e, dt);
        if (this.state !== 'playing') return;
        continue;
      }
      if (e.elite) {
        this.eliteEnemyTick(e, dt);
        if (this.state !== 'playing') return;
        continue;
      }
      e.age = (e.age ?? 0) + dt;
      const tier = e.tier ?? 1;
      const smul = this.tierSpeedMul(tier);

      if (e.emerge > 0) {
        e.emerge -= dt;
      } else if (e.stun > 0) {
        e.stun -= dt;
      } else if (e.kind === 'mole') {
        const dx = p.x - e.x;
        const dy = p.y - e.y;
        const d = Math.hypot(dx, dy) || 1;
        e.angle = Math.atan2(dy, dx);
        const sp = moleSpeed(this.time) * smul * this.titleFx.moleSpeedMul;
        e.x += (dx / d) * sp * dt;
        e.y += (dy / d) * sp * dt;
      } else if (e.kind === 'crow') {
        const want = Math.atan2(p.y - e.y, p.x - e.x);
        e.angle = turnToward(e.angle, want, SPAWN.crow.turnRate * (1 + 0.06 * (tier - 1)) * dt);
        const sp = SPAWN.crow.speed * smul * this.titleFx.crowSpeedMul;
        e.x += Math.cos(e.angle) * sp * dt;
        e.y += Math.sin(e.angle) * sp * dt;
      } else if (e.kind === 'hedgehog') {
        const sp = hedgehogSpeed(this.time) * smul;
        e.x += Math.cos(e.angle) * sp * dt;
        e.y += Math.sin(e.angle) * sp * dt;
        const d = Math.hypot(e.x - p.x, e.y - p.y);
        if ((e.age ?? 0) > SPAWN.hedgehog.ttl || d > 980) {
          e.dead = true;
          continue;
        }
      } else if (e.kind === 'locust') {
        const sp = locustSpeed(this.time) * smul;
        const vx = e.vx ?? Math.cos(e.angle);
        const vy = e.vy ?? Math.sin(e.angle);
        const perp = Math.cos(this.time * 15 + e.phase) * SPAWN.locust.wiggle;
        const vlx = vx * sp - vy * perp;
        const vly = vy * sp + vx * perp;
        e.x += vlx * dt;
        e.y += vly * dt;
        e.angle = Math.atan2(vly, vlx);
        const d = Math.hypot(e.x - p.x, e.y - p.y);
        if ((e.age ?? 0) > SPAWN.locust.ttl || d > 900) {
          e.dead = true;
          continue;
        }
      }

      if (e.emerge <= 0) {
        const d = Math.hypot(e.x - p.x, e.y - p.y);
        if (d < PLAYER.radius + e.r - 2 && p.invuln <= 0) {
          this.hurt(e);
          if (this.state !== 'playing') return;
        }
      }
    }
    this.cleanupDeadEnemies();
  }

  private cleanupDeadEnemies(): void {
    if (this.enemies.some((e) => e.dead)) this.enemies = this.enemies.filter((e) => !e.dead);
  }

  private killEnemy(e: Enemy): void {
    if (e.dead) return;
    e.dead = true;
    this.kills += 1;
    if (e.kind === 'mole') this.moleKills += 1;
    else if (e.kind === 'crow') this.crowKills += 1;
    const tier = e.tier ?? 1;
    this.combo += 1;
    this.comboT = 2.4;
    const isElite = !!e.elite;
    let drops: number;
    if (isElite) {
      this.eliteKills += 1;
      this.addAwaken(AWAKEN.eliteGain);
      drops = ELITE.dropPickups;
      this.pendingReasons.push('chest');
      this.addItemDrop('apple', e.x - 14 + (Math.random() - 0.5) * 8, e.y + 8, ITEM.ttl + 10);
      this.events.onToast?.(`工单：${ELITE.name}倒了，挑一个`, 'title');
      this.addFloater(e.x, e.y - 34, '工单！', '#d8d3c6', 15);
      sfx.chest();
    } else {
      this.addAwaken(AWAKEN.killGain);
      drops = XP.killPickups + (tier - 1);
    }
    for (let i = 0; i < drops; i++) {
      this.addPickup(e.x + (Math.random() - 0.5) * 18, e.y + (Math.random() - 0.5) * 18);
    }
    let bits: string[] = CONF_BITS;
    let splatColor = '#d7ddcf';
    if (e.kind === 'mole' || e.kind === 'molelord') {
      bits = DIRT_BITS;
      splatColor = '#8a867c';
    } else if (e.kind === 'crow') {
      bits = FEATHER_BITS;
      splatColor = '#141414';
    } else if (e.kind === 'hedgehog') {
      bits = ['#5a5a5a', '#141414', '#f7f4ec'];
      splatColor = '#5a5a5a';
    } else if (e.kind === 'locust') {
      bits = ['#b6b0a2', '#141414', '#e11d2e'];
      splatColor = '#b6b0a2';
    }
    const power = isElite ? 1.7 : 1 + tier * 0.12;
    this.burst(e.x, e.y, isElite ? 24 : 8 + tier * 2, 'confetti', bits, power);
    this.burst(e.x, e.y, isElite ? 12 : 3 + tier, 'ink', INK_BITS, power);
    this.addSplat(e.x, e.y, isElite ? 32 : 11 + tier * 3, splatColor);
    this.rings.push({
      x: e.x,
      y: e.y,
      r0: 4,
      r1: isElite ? 95 : 22 + tier * 5 + Math.min(10, this.combo),
      life: isElite ? 0.42 : 0.22,
      maxLife: isElite ? 0.42 : 0.22,
      color: '#f7f4ec',
      width: isElite ? 5 : 2.5,
      accent: isElite ? '#e11d2e' : undefined,
    });
    this.shake = Math.max(this.shake, isElite ? 10 : Math.min(5, 2.2 + this.combo * 0.18));
    this.punch = Math.max(this.punch, isElite ? 0.65 : Math.min(0.3, 0.08 + this.combo * 0.015));
    sfx.snap(this.combo);
    if (this.combo > 0 && this.combo % 10 === 0) {
      this.addFloater(this.player.x, this.player.y - 42, `连卷 ×${this.combo}`, '#d8d3c6', 13);
      this.punch = Math.max(this.punch, 0.5);
    }
  }

  private hitEnemiesInCircle(
    x: number,
    y: number,
    radius: number,
    enemyDmg: number,
    bossDmg: number,
  ): void {
    const targets = this.enemies.filter(
      (e) => !e.dead && e.emerge <= 0 && Math.hypot(e.x - x, e.y - y) <= radius + e.r,
    );
    for (const e of targets) {
      if (e.dead) continue;
      this.applyEnemyHit(e, enemyDmg, bossDmg);
    }
    this.cleanupDeadEnemies();
  }

  // ---------- 回旋剪 ----------

  private weaponTick(dt: number): void {
    const p = this.player;
    const eff = this.effScissor();
    this.scissorRot = (this.scissorRot + eff.spin * dt) % (Math.PI * 2);
    const count = Math.max(1, eff.count);
    const half = eff.len / 2;
    for (let i = 0; i < count; i++) {
      const a = this.scissorRot + (i / count) * Math.PI * 2;
      const cx = p.x + Math.cos(a) * eff.orbit;
      const cy = p.y + Math.sin(a) * eff.orbit;
      const ta = a + Math.PI / 2;
      const ax = cx - Math.cos(ta) * half;
      const ay = cy - Math.sin(ta) * half;
      const bx = cx + Math.cos(ta) * half;
      const by = cy + Math.sin(ta) * half;
      for (const e of this.enemies) {
        if (e.dead || e.emerge > 0 || (e.biteCd ?? 0) > 0) continue;
        if (segDist(ax, ay, bx, by, e.x, e.y) <= e.r + SCISSOR.bladeHalfW) {
          e.biteCd = eff.hitCd;
          this.applyEnemyHit(e, eff.dmg, eff.dmg * SCISSOR.bossMul);
          this.burst(e.x, e.y, 2, 'spark', ['#d8d3c6', '#f7f4ec'], 0.8);
          if (this.snipSfxAt < 0 || this.time - this.snipSfxAt > 0.055) {
            this.snipSfxAt = this.time;
            sfx.snips();
          }
        }
      }
    }
    this.cleanupDeadEnemies();
    this.boomerangTick(dt, eff);
  }

  private boomerangTick(dt: number, eff: ScissorRuntime): void {
    const p = this.player;
    if (eff.evo === 'boomerang') {
      const spd = this.awakenActive > 0 ? 1 / AWAKEN.cdMul : 1;
      this.boomTimer -= dt * spd;
      if (this.boomTimer <= 0) {
        this.boomTimer = eff.throwEvery;
        let ang = p.facing;
        let bestD = Infinity;
        for (const e of this.enemies) {
          if (e.dead || e.emerge > 0) continue;
          const d = Math.hypot(e.x - p.x, e.y - p.y);
          if (d < bestD && d <= 520) {
            bestD = d;
            ang = Math.atan2(e.y - p.y, e.x - p.x);
          }
        }
        this.boomerangs.push({
          id: this.nextBoomId++,
          x: p.x + Math.cos(ang) * 18,
          y: p.y + Math.sin(ang) * 18,
          ox: p.x,
          oy: p.y,
          dir: ang,
          traveled: 0,
          range: eff.boomRange,
          speed: eff.boomSpeed,
          radius: eff.boomRadius,
          dmg: eff.boomDmg,
          bossDmg: eff.boomBossDmg,
          phase: 'out',
          hitIds: [],
          dead: false,
        });
        sfx.blade();
      }
    }
    if (this.boomerangs.length === 0) return;
    for (const b of this.boomerangs) {
      if (b.dead) continue;
      const step = b.speed * dt;
      if (b.phase === 'out') {
        b.x += Math.cos(b.dir) * step;
        b.y += Math.sin(b.dir) * step;
        b.traveled += step;
        if (b.traveled >= b.range) b.phase = 'back';
      } else {
        const dx = p.x - b.x;
        const dy = p.y - b.y;
        const d = Math.hypot(dx, dy) || 1;
        if (d <= step + 18) {
          b.dead = true;
          continue;
        }
        b.x += (dx / d) * step;
        b.y += (dy / d) * step;
      }
      for (const e of this.enemies) {
        if (e.dead || e.emerge > 0 || b.hitIds.includes(e.id)) continue;
        if (Math.hypot(e.x - b.x, e.y - b.y) <= e.r + b.radius) {
          b.hitIds.push(e.id);
          this.applyEnemyHit(e, b.dmg, b.bossDmg);
          this.burst(b.x, b.y, 4, 'spark', ['#d8d3c6', '#e11d2e', '#f7f4ec'], 1);
          if (this.snipSfxAt < 0 || this.time - this.snipSfxAt > 0.055) {
            this.snipSfxAt = this.time;
            sfx.snips();
          }
        }
      }
    }
    this.boomerangs = this.boomerangs.filter((b) => !b.dead);
    this.cleanupDeadEnemies();
  }

  // ---------- 技能：墨浪 + 紫蓟毒 ----------

  private skillTick(dt: number): void {
    const speedUp = this.awakenActive > 0 ? 1 / AWAKEN.cdMul : 1;
    const tick = dt * speedUp;
    const wr = waveRuntime(this.build, this.stats);
    if (wr) {
      this.waveTimer -= tick;
      if (this.waveTimer <= 0) {
        this.waveTimer = wr.cd;
        this.fireWaves(wr);
      }
    }
    const pr = poisonRuntime(this.build, this.stats);
    if (pr) {
      this.poisonTimer -= tick;
      if (this.poisonTimer <= 0) {
        this.poisonTimer = pr.cd;
        this.throwFlasks(pr);
      }
    }
    // 飞行的毒瓶
    if (this.flasks.length > 0) {
      for (const f of this.flasks) {
        if (f.dead) continue;
        f.t += dt;
        if (f.t >= f.dur) {
          f.dead = true;
          this.landFlask(f);
        } else {
          const k = f.t / f.dur;
          const arc = Math.sin(k * Math.PI) * 22;
          f.x = f.sx + (f.tx - f.sx) * k;
          f.y = f.sy + (f.ty - f.sy) * k - arc;
        }
      }
      this.flasks = this.flasks.filter((f) => !f.dead);
    }
  }

  private fireWaves(wr: NonNullable<ReturnType<typeof waveRuntime>>): void {
    const p = this.player;
    const offs = waveOffsets(wr.count);
    for (const off of offs) {
      const angle = p.facing + off;
      this.waves.push({
        id: this.nextWaveId++,
        x: p.x + Math.cos(angle) * 18,
        y: p.y + Math.sin(angle) * 18,
        angle,
        speed: wr.speed,
        traveled: 0,
        reach: wr.reach,
        halfW: wr.halfW,
        dmg: wr.dmg,
        bossDmg: wr.bossDmg,
        knock: wr.knock,
        crash: wr.crash,
        hitIds: [],
      });
    }
    this.punch = Math.max(this.punch, 0.3);
    this.shake = Math.max(this.shake, 3);
    sfx.wave();
    this.burst(p.x + Math.cos(p.facing) * 26, p.y + Math.sin(p.facing) * 26, 5, 'confetti', CONF_BITS, 0.9);
  }

  private waveTick(dt: number): void {
    if (this.waves.length === 0) return;
    for (const w of this.waves) {
      const step = w.speed * dt;
      w.x += Math.cos(w.angle) * step;
      w.y += Math.sin(w.angle) * step;
      w.traveled += step;
      const cos = Math.cos(w.angle);
      const sin = Math.sin(w.angle);
      for (const e of this.enemies) {
        if (e.dead || e.emerge > 0 || w.hitIds.includes(e.id)) continue;
        const dx = e.x - w.x;
        const dy = e.y - w.y;
        const along = dx * cos + dy * sin;
        const perp = Math.abs(-dx * sin + dy * cos);
        if (Math.abs(along) <= 18 + e.r && perp <= w.halfW + e.r) {
          w.hitIds.push(e.id);
          this.applyEnemyHit(e, w.dmg, w.bossDmg);
          if (e.dead || e.boss || e.emerge > 0) continue;
          const push = w.knock * (e.elite ? 0.25 : 1);
          e.x += cos * push;
          e.y += sin * push;
          if (e.elite) {
            e.stun = Math.max(e.stun, 0.15);
            continue;
          }
          const b = this.viewBounds();
          const margin = WAVE.edgeCrash.margin;
          const out =
            e.x < b.left - margin ||
            e.x > b.right + margin ||
            e.y < b.top - margin ||
            e.y > b.bottom + margin;
          if (w.crash && out) {
            const crashDmg = WAVE.edgeCrash.dmg * this.stats.dmgMul;
            this.applyEnemyHit(e, crashDmg, 0);
            if (!e.dead) e.stun = Math.max(e.stun, WAVE.edgeCrash.stun);
            this.addSplat(e.x, e.y, 20, '#141414');
            this.rings.push({
              x: e.x,
              y: e.y,
              r0: 6,
              r1: 34,
              life: 0.22,
              maxLife: 0.22,
              color: '#e11d2e',
              width: 3,
            });
            e.x = clamp(e.x, b.left - 28, b.right + 28);
            e.y = clamp(e.y, b.top - 28, b.bottom + 28);
          }
        }
      }
    }
    this.waves = this.waves.filter((w) => w.traveled < w.reach);
    this.cleanupDeadEnemies();
  }

  private throwFlasks(pr: NonNullable<ReturnType<typeof poisonRuntime>>): void {
    const p = this.player;
    const candidates = this.enemies
      .filter((e) => !e.dead && e.emerge <= 0)
      .map((e) => ({ e, d: Math.hypot(e.x - p.x, e.y - p.y) }))
      .filter((x) => x.d <= POISON.flaskRange)
      .sort((a, b) => a.d - b.d);
    const chosen: Enemy[] = [];
    for (const c of candidates) {
      if (chosen.length >= pr.count) break;
      chosen.push(c.e);
    }
    const spots: { x: number; y: number }[] = chosen.map((e) => ({ x: e.x, y: e.y }));
    let extra = 0;
    while (spots.length < pr.count) {
      const ang = p.facing + (extra === 0 ? 0 : extra % 2 === 1 ? 0.5 : -0.5);
      spots.push({ x: p.x + Math.cos(ang) * 120, y: p.y + Math.sin(ang) * 120 });
      extra += 1;
    }
    for (let i = 0; i < spots.length; i++) {
      const s = spots[i];
      this.flasks.push({
        id: this.nextFlaskId++,
        x: p.x,
        y: p.y - 8,
        sx: p.x,
        sy: p.y - 8,
        tx: s.x,
        ty: s.y,
        t: 0,
        dur: POISON.flaskDur + i * 0.05,
        dead: false,
      });
    }
  }

  private landFlask(f: PoisonFlask): void {
    const pr = poisonRuntime(this.build, this.stats);
    if (!pr) return;
    this.pools.push({
      id: this.nextPoolId++,
      x: f.tx,
      y: f.ty,
      r: pr.radius,
      life: pr.life,
      maxLife: pr.life,
      tickT: 0.12,
      tick: pr.tick,
      dmg: pr.dmg,
      bossDmg: pr.bossDmg,
      capstone: pr.capstone,
      dead: false,
    });
    // 落地一炸：立刻给周围一点伤害，不用等毒池跳第一下
    this.hitEnemiesInCircle(f.tx, f.ty, pr.radius * 0.9, pr.dmg, Math.max(2, pr.bossDmg));
    this.rings.push({
      x: f.tx,
      y: f.ty,
      r0: 6,
      r1: pr.radius * 0.9,
      life: 0.22,
      maxLife: 0.22,
      color: '#e4e7dc',
      width: 3,
      accent: '#5a5a5a',
    });
    this.addSplat(f.tx, f.ty, pr.radius * 0.55, '#e9e4d8');
    this.burst(f.tx, f.ty, 7, 'ink', POISON_BITS, 0.9);
    sfx.poison();
  }

  private poisonTick(dt: number): void {
    if (this.pools.length === 0) return;
    for (const pool of this.pools) {
      if (pool.dead) continue;
      pool.life -= dt;
      if (pool.life <= 0) {
        pool.dead = true;
        continue;
      }
      pool.tickT -= dt;
      if (pool.tickT <= 0) {
        pool.tickT = pool.tick;
        const hits = this.enemies.filter(
          (e) => !e.dead && e.emerge <= 0 && Math.hypot(e.x - pool.x, e.y - pool.y) <= pool.r + e.r * 0.5,
        );
        for (const e of hits) {
          if (e.dead) continue;
          this.applyEnemyHit(e, pool.dmg, pool.bossDmg);
          if (e.dead) continue;
          const next = Math.min(POISON.maxStacks, (e.poison ?? 0) + 1);
          e.poison = next;
          if (pool.capstone && next >= POISON.maxStacks) {
            this.detonatePoison(e);
          }
        }
        if (hits.length > 0 && Math.random() < 0.7) {
          const h = hits[Math.floor(Math.random() * hits.length)];
          this.burst(h.x, h.y, 2, 'ink', POISON_BITS, 0.6);
        }
      }
    }
    this.pools = this.pools.filter((p) => !p.dead);
    this.cleanupDeadEnemies();
  }

  private detonatePoison(holder: Enemy): void {
    holder.poison = 0;
    const d = POISON.detonate;
    const cx = holder.x;
    const cy = holder.y;
    const targets = this.enemies.filter(
      (e) => !e.dead && e.emerge <= 0 && Math.hypot(e.x - cx, e.y - cy) <= d.radius + e.r,
    );
    this.rings.push({
      x: cx,
      y: cy,
      r0: 10,
      r1: d.radius,
      life: 0.34,
      maxLife: 0.34,
      color: '#e4e7dc',
      width: 5,
      accent: '#b6b0a2',
    });
    this.addSplat(cx, cy, 26, '#e9e4d8');
    this.burst(cx, cy, 9, 'confetti', POISON_BITS, 1.1);
    this.shake = Math.max(this.shake, 4);
    this.punch = Math.max(this.punch, 0.22);
    if (this.toxSfxAt < 0 || this.time - this.toxSfxAt > 0.07) {
      this.toxSfxAt = this.time;
      sfx.toxburst();
    }
    for (const t of targets) {
      if (t.dead) continue;
      const isHolder = t === holder;
      this.applyEnemyHit(
        t,
        d.dmg * this.stats.dmgMul,
        d.bossDmg * this.stats.dmgMul,
      );
      if (!isHolder && !t.boss && !t.dead) {
        t.poison = Math.min(POISON.maxStacks, (t.poison ?? 0) + d.spreadStacks);
      }
    }
  }

  // ---------- 觉醒：剪爆 ----------

  private addAwaken(amount: number): void {
    if (this.awakenActive > 0 || amount <= 0) return;
    this.awaken = Math.min(AWAKEN.max, this.awaken + amount);
    if (this.awaken >= AWAKEN.max && !this.awakenFullNotified) {
      this.awakenFullNotified = true;
      this.events.onToast?.('发疯满了：点右下角「发疯」', 'title');
      this.addFloater(this.player.x, this.player.y - 42, '发疯就绪！', '#d8d3c6', 14);
      sfx.levelUp();
    }
  }

  /** 手动大招：需要觉醒条满；三秒疯剪 + 冲击波清场 */
  triggerAwaken(): boolean {
    if (this.state !== 'playing') return false;
    if (this.awaken < AWAKEN.max || this.awakenActive > 0) return false;
    const p = this.player;
    this.awaken = 0;
    this.awakenActive = AWAKEN.duration;
    this.awakenFullNotified = false;
    p.invuln = Math.max(p.invuln, 0.6);
    this.flash = Math.max(this.flash, 0.24);
    this.punch = Math.max(this.punch, 1);
    this.shake = Math.max(this.shake, 12);
    this.rings.push({
      x: p.x,
      y: p.y,
      r0: 16,
      r1: AWAKEN.shockRadius,
      life: 0.5,
      maxLife: 0.5,
      color: '#d8d3c6',
      width: 8,
      accent: '#e11d2e',
    });
    this.rings.push({
      x: p.x,
      y: p.y,
      r0: 8,
      r1: AWAKEN.shockRadius * 0.72,
      life: 0.36,
      maxLife: 0.36,
      color: '#e11d2e',
      width: 4,
    });
    this.addFloater(p.x, p.y - 46, '发疯！', '#d8d3c6', 18);
    this.events.onToast?.('发疯三秒：掀桌！', 'title');
    sfx.awaken();
    this.burst(p.x, p.y, 22, 'confetti', CONF_BITS, 1.7);
    this.burst(p.x, p.y, 12, 'ink', INK_BITS, 1.4);
    // 冲击波伤害 + 推开
    const targets = this.enemies.filter(
      (e) => !e.dead && e.emerge <= 0 && Math.hypot(e.x - p.x, e.y - p.y) <= AWAKEN.shockRadius + e.r,
    );
    for (const e of targets) {
      if (e.dead) continue;
      this.applyEnemyHit(e, AWAKEN.shockDmg, AWAKEN.shockBossDmg);
      if (e.dead || e.boss) continue;
      const dx = e.x - p.x;
      const dy = e.y - p.y;
      const d = Math.hypot(dx, dy) || 1;
      const push = AWAKEN.shockKnock * (e.elite ? 0.25 : 1);
      e.x += (dx / d) * push;
      e.y += (dy / d) * push;
      if (!e.elite) e.stun = Math.max(e.stun, 0.5);
    }
    this.cleanupDeadEnemies();
    return true;
  }

  // ---------- 受伤 ----------

  private hurt(e: Enemy | null): void {
    const p = this.player;
    if (p.invuln > 0) return;

    if (this.shields > 0) {
      this.shields -= 1;
      this.guardBurst();
      p.invuln = SHIELD_INVULN;
      this.burst(p.x, p.y, 12, 'wool', WOOL_BITS, 1.3);
      this.addFloater(p.x, p.y - 32, '心理防线碎了', '#f7f4ec');
      this.events.onToast?.('心理防线替你挡了一下，炸了一圈', 'info');
      sfx.shieldBreak();
      return;
    }

    p.hp -= 1;
    p.invuln = this.effInvuln();
    p.hurtFlash = 0.32;
    this.hits += 1;
    this.combo = 0;
    this.comboT = 0;
    this.shake = Math.max(this.shake, 10);
    this.flash = Math.max(this.flash, 0.14);
    if (e) {
      const dx = e.x - p.x;
      const dy = e.y - p.y;
      const d = Math.hypot(dx, dy) || 1;
      if (e.boss) {
        e.x += (dx / d) * 14;
        e.y += (dy / d) * 14;
        e.cd = Math.max(e.cd ?? 0, 1.1);
        if (e.mode === 'dash' || e.mode === 'dive') {
          e.mode = 'rest';
          e.modeT = 1.1;
        }
      } else if (e.elite) {
        e.x += (dx / d) * 20;
        e.y += (dy / d) * 20;
        e.cd = Math.max(e.cd ?? 0, 0.9);
        if (e.mode === 'dash' || e.mode === 'windup') {
          e.mode = 'rest';
          e.modeT = 0.8;
        }
      } else {
        e.x += (dx / d) * 36;
        e.y += (dy / d) * 36;
        e.stun = 0.55;
      }
    }
    this.burst(p.x, p.y, 10, 'confetti', HURT_BITS);
    this.burst(p.x, p.y, 7, 'wool', WOOL_BITS, 0.9);
    this.hitPushRing();
    sfx.hurt();
    if (p.hp <= 0) {
      p.hp = 0;
      p.hurtFlash = 0;
      this.state = 'over';
      this.shake = 0;
      this.flash = 0;
      this.punch = 0;
      sfx.over();
      this.events.onOver?.({
        time: this.time,
        areaM2: this.field.areaM2,
        kills: this.kills,
        level: this.level,
        moleKills: this.moleKills,
        crowKills: this.crowKills,
        bossKills: this.bossKills,
        eliteKills: this.eliteKills,
        itemsUsed: this.itemsUsed,
        hits: this.hits,
      });
    }
  }

  /** 受伤后把身边小怪推开一圈，避免连续撞心 */
  private hitPushRing(): void {
    const p = this.player;
    for (const e of this.enemies) {
      if (e.dead || e.boss || e.elite || e.emerge > 0) continue;
      const dx = e.x - p.x;
      const dy = e.y - p.y;
      const d = Math.hypot(dx, dy);
      if (d > HIT_PUSH.radius) continue;
      const ang = d > 0.001 ? Math.atan2(dy, dx) : Math.random() * Math.PI * 2;
      e.x += Math.cos(ang) * HIT_PUSH.dist;
      e.y += Math.sin(ang) * HIT_PUSH.dist;
      e.stun = Math.max(e.stun, HIT_PUSH.stun);
    }
    this.rings.push({
      x: p.x,
      y: p.y,
      r0: 10,
      r1: HIT_PUSH.radius,
      life: 0.3,
      maxLife: 0.3,
      color: '#f7f4ec',
      width: 4,
      accent: '#b6b0a2',
    });
  }

  /** 「毛没掉」称号的毛盾碎盾炸圈 */
  private guardBurst(): void {
    const p = this.player;
    const r = 138;
    this.hitEnemiesInCircle(p.x, p.y, r, 2, 30);
    this.rings.push({
      x: p.x,
      y: p.y,
      r0: 12,
      r1: r,
      life: 0.45,
      maxLife: 0.45,
      color: '#f7f4ec',
      width: 6,
      accent: '#e11d2e',
    });
    this.addSplat(p.x, p.y, 44, '#f7f4ec');
    this.burst(p.x, p.y, 20, 'wool', WOOL_BITS, 1.4);
    this.flash = Math.max(this.flash, 0.2);
    this.punch = Math.max(this.punch, 0.8);
    this.shake = Math.max(this.shake, 11);
  }

  // ---------- 草屑 / 升级 ----------

  private pickupTick(dt: number): void {
    const p = this.player;
    const magnetR = this.effMagnetR();
    let collected = 0;
    for (const pk of this.pickups) {
      pk.age += dt;
      pk.x += pk.vx * dt;
      pk.y += pk.vy * dt;
      const drag = Math.exp(-7 * dt);
      pk.vx *= drag;
      pk.vy *= drag;
      const dx = p.x - pk.x;
      const dy = p.y - pk.y;
      const dist = Math.hypot(dx, dy) || 1;
      if (pk.age > 0.16 && dist < magnetR) {
        const sp = MAGNET.seekSpeed * (0.4 + 0.6 * Math.min(1, pk.age));
        pk.x += (dx / dist) * sp * dt;
        pk.y += (dy / dist) * sp * dt;
        if (dist < MAGNET.collectDist) {
          pk.dead = true;
          collected += 1;
        }
      }
    }
    if (collected > 0) {
      this.xp += collected * this.effXpMul();
    }
    if (this.pickups.some((pk) => pk.dead)) this.pickups = this.pickups.filter((pk) => !pk.dead);
  }

  private fxTick(dt: number): void {
    if (this.particles.length > 0) {
      const drag = Math.exp(-3.2 * dt);
      for (const pt of this.particles) {
        pt.life -= dt;
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vx *= drag;
        pt.vy *= drag;
        pt.rot += pt.vr * dt;
      }
      this.particles = this.particles.filter((pt) => pt.life > 0);
    }
    if (this.floaters.length > 0) {
      for (const f of this.floaters) {
        f.life -= dt;
        f.y -= 28 * dt;
      }
      this.floaters = this.floaters.filter((f) => f.life > 0);
    }
    if (this.rings.length > 0) {
      for (const r of this.rings) r.life -= dt;
      this.rings = this.rings.filter((r) => r.life > 0);
    }
    if (this.splats.length > 0) {
      for (const s of this.splats) s.life -= dt;
      this.splats = this.splats.filter((s) => s.life > 0);
    }
  }

  private addFloater(x: number, y: number, text: string, color = '#f7f4ec', size = 13): void {
    let fy = y;
    for (let guard = 0; guard < 6; guard++) {
      const clash = this.floaters.some(
        (f) => f.life > 0.3 && Math.abs(f.x - x) < 84 && Math.abs(f.y - fy) < 15,
      );
      if (!clash) break;
      fy -= 17;
    }
    this.floaters.push({ x, y: fy, text, color, life: 0.95, maxLife: 0.95, size });
    if (this.floaters.length > 26) this.floaters.splice(0, this.floaters.length - 26);
  }

  private addSplat(x: number, y: number, r: number, color: string): void {
    this.splats.push({
      x,
      y,
      r,
      color,
      life: 0.9,
      maxLife: 0.9,
      rot: Math.random() * Math.PI * 2,
    });
    if (this.splats.length > 50) this.splats.splice(0, this.splats.length - 50);
  }

  private addPickup(x: number, y: number): void {
    const a = Math.random() * Math.PI * 2;
    const sp = 20 + Math.random() * 50;
    this.pickups.push({
      x,
      y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp,
      age: 0,
      phase: Math.random() * 6.28,
      dead: false,
    });
    if (this.pickups.length > 280) this.pickups.splice(0, this.pickups.length - 280);
  }

  private burst(
    x: number,
    y: number,
    n: number,
    kind: ParticleKind,
    colors: string[],
    power = 1,
  ): void {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = (60 + Math.random() * 160) * power;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: 0.24 + Math.random() * 0.32,
        maxLife: 0.56,
        size:
          (kind === 'spark' ? 2 + Math.random() * 1.8 : kind === 'ink' ? 1.6 + Math.random() * 2 : 2.8 + Math.random() * 2.4) *
          (power > 1.3 ? 1.2 : 1),
        color: colors[Math.floor(Math.random() * colors.length)],
        kind,
        rot: Math.random() * 6.28,
        vr: (Math.random() - 0.5) * 18,
      });
    }
  }

  private checkLevel(): void {
    let gained = false;
    while (this.xp >= xpNeeded(this.level)) {
      this.xp -= xpNeeded(this.level);
      this.level += 1;
      this.pendingReasons.push('level');
      gained = true;
    }
    if (gained) sfx.levelUp();
  }

  private openLevelUp(): void {
    while (this.pendingReasons.length > 0) {
      // 二选一：1 核心 + 1 被动；骨锯 3 级时给两张质变卡
      const choices = rollOffer(this.build, Math.random);
      if (choices.length === 0) {
        this.pendingReasons = [];
        break;
      }
      this.choices = choices;
      this.state = 'levelup';
      this.events.onLevelUp?.(this.level, choices, this.pendingReasons[0]);
      return;
    }
    this.choices = [];
    this.state = 'playing';
  }

  chooseUpgrade(id: UpgradeId): boolean {
    if (this.state !== 'levelup' || !this.choices.includes(id)) return false;
    if (!applyUpgrade(this.build, id)) return false;
    this.stats = computeBuild(this.build);
    this.choices = [];
    const p = this.player;
    const isCap = id === 'evo_spindle' || id === 'evo_boomerang' || this.build.wave === 4 || this.build.poison === 4;
    if (id === 'wave' && this.build.wave === 1) this.waveTimer = 0.2;
    if (id === 'wave' && this.build.wave === 4) this.waveTimer = 0.15;
    if (id === 'poison' && this.build.poison === 1) this.poisonTimer = 0.3;
    if (id === 'poison' && this.build.poison === 4) this.poisonTimer = 0.2;
    if (id === 'evo_boomerang') this.boomTimer = 0.25;
    if (id === 'evo_spindle') this.boomTimer = 0;
    if (isCap) {
      this.flash = Math.max(this.flash, 0.2);
      this.punch = Math.max(this.punch, 0.85);
      this.rings.push({
        x: p.x,
        y: p.y,
        r0: 14,
        r1: 135,
        life: 0.5,
        maxLife: 0.5,
        color: '#b6b0a2',
        width: 6,
        accent: '#e11d2e',
      });
      this.addFloater(p.x, p.y - 42, `${cardDef(id).name}！`, '#d8d3c6', 15);
      sfx.capstone();
    } else if (id === 'wave' || id === 'poison') {
      sfx.levelUp();
    }
    this.pendingReasons.shift();
    if (this.pendingReasons.length > 0) {
      this.openLevelUp();
    } else {
      this.state = 'playing';
    }
    return true;
  }

  // ---------- 快照 ----------

  snapshot(): Snapshot {
    let moles = 0;
    let crows = 0;
    let hedgehogs = 0;
    let locusts = 0;
    for (const e of this.enemies) {
      if (e.dead) continue;
      if (e.kind === 'mole') moles += 1;
      else if (e.kind === 'crow') crows += 1;
      else if (e.kind === 'hedgehog') hedgehogs += 1;
      else if (e.kind === 'locust') locusts += 1;
    }
    const boss = this.findBoss();
    const elite = this.findElite();
    const eff = this.effScissor();
    const wr = waveRuntime(this.build, this.stats);
    return {
      state: this.state,
      time: this.time,
      areaM2: this.field.areaM2,
      cellsCut: this.field.cellsCut,
      kills: this.kills,
      hp: this.player.hp,
      maxHp: PLAYER.maxHpBase,
      level: this.level,
      xp: this.xp,
      xpNeed: xpNeeded(this.level),
      enemies: this.enemies.length,
      moles,
      crows,
      hedgehogs,
      locusts,
      elite: elite
        ? { name: ELITE.name, hp: Math.max(0, elite.hp ?? 0), maxHp: elite.maxHp ?? 1 }
        : null,
      pickups: this.pickups.length,
      particles: this.particles.length,
      playerX: this.player.x,
      playerY: this.player.y,
      facing: this.player.facing,
      build: { ...this.build },
      scissorCount: eff.count,
      scissorSpin: eff.spin,
      speed: this.effSpeed(),
      magnetR: this.effMagnetR(),
      mowR: this.effMowR(),
      waveCount: wr?.count ?? 0,
      poisonPools: this.pools.length,
      flasks: this.flasks.length,
      boomerangs: this.boomerangs.length,
      slams: this.slams.length,
      buffs: { ...this.buffs },
      buffMax: { ...this.buffMax },
      itemsOnField: this.items.length,
      maxOnField: this.effMaxOnField(),
      boss: boss
        ? {
            kind: boss.kind === 'moleking' ? 'moleking' : 'crowking',
            name: boss.kind === 'moleking' ? BOSS.moleking.name : BOSS.crowking.name,
            hp: boss.hp ?? 0,
            maxHp: boss.maxHp ?? 1,
            mode: boss.mode ?? 'chase',
            phase: boss.bossPhase ?? 1,
          }
        : null,
      bossKills: this.bossKills,
      bossSpawned: this.bossSpawned,
      bossTimer: this.bossTimer,
      eliteKills: this.eliteKills,
      eliteTimer: this.eliteTimer,
      moleKills: this.moleKills,
      crowKills: this.crowKills,
      itemsUsed: this.itemsUsed,
      hits: this.hits,
      shields: this.shields,
      combo: this.combo,
      evolveTier: this.evolveTier,
      titleId: this.titleId,
      awaken: this.awaken,
      awakenActive: this.awakenActive,
      awakenReady: this.awaken >= AWAKEN.max && this.awakenActive <= 0,
    };
  }

  // ---------- 渲染 ----------

  render(ctx: CanvasRenderingContext2D, w: number, h: number, sprites: Sprites): void {
    if (this.state === 'over') {
      this.shake = 0;
      this.flash = 0;
      this.punch = 0;
      this.player.hurtFlash = 0;
    }
    ctx.save();
    ctx.fillStyle = '#f7f4ec';
    ctx.fillRect(0, 0, w, h);

    let shakeX = 0;
    let shakeY = 0;
    if (this.shake > 0.1 && this.state !== 'over') {
      shakeX = (Math.random() - 0.5) * this.shake;
      shakeY = (Math.random() - 0.5) * this.shake;
    }
    const camX = this.cam.x + shakeX;
    const camY = this.cam.y + shakeY;
    const left = camX - w / 2;
    const top = camY - h / 2;
    const zoom = this.state === 'over' ? 1 : 1 + 0.032 * this.punch;

    ctx.save();
    if (zoom !== 1) {
      ctx.translate(w / 2, h / 2);
      ctx.scale(zoom, zoom);
      ctx.translate(-w / 2, -h / 2);
    }
    ctx.translate(w / 2 - camX, h / 2 - camY);

    drawField(ctx, this.field, left - 2, top - 2, left + w + 2, top + h + 2, sprites, this.time);
    for (const s of this.splats) drawSplat(ctx, s);
    drawPoisonPools(ctx, this.pools, this.time);
    for (const ring of this.rings) drawRing(ctx, ring);
    for (const pk of this.pickups) drawPickup(ctx, pk, this.time);
    for (const it of this.items) drawItem(ctx, it, this.time);
    drawSlams(ctx, this.slams, this.time);
    for (const e of this.enemies) {
      if (e.boss || e.elite) drawBossTelegraph(ctx, e, this.time);
    }

    const p = this.player;
    const moving = this.moveDir.x !== 0 || this.moveDir.y !== 0;
    const blink = p.invuln > 0 && this.state === 'playing' && Math.floor(this.time * 14) % 2 === 0;
    drawAwakenAura(ctx, p.x, p.y, this.time, this.awakenActive, this.awaken >= AWAKEN.max);
    drawSheep(
      ctx,
      p.x,
      p.y,
      p.facing,
      this.effMowR(),
      this.time,
      blink,
      this.state === 'ready',
      moving,
      this.buffs,
      this.titleFx.sizeScale,
    );
    drawTitleHat(
      ctx,
      this.titleId,
      p.x + Math.cos(p.facing) * 9,
      p.y + Math.sin(p.facing) * 9 - 35 - (this.titleFx.sizeScale - 1) * 30,
      this.time,
    );
    const eff = this.effScissor();
    drawScissors(
      ctx,
      p.x,
      p.y,
      this.scissorRot,
      eff.count,
      eff.orbit,
      eff.len,
      this.time,
      this.buffs.whirl > 0,
      this.awakenActive > 0,
    );
    drawBoomerangs(ctx, this.boomerangs, this.time);
    for (const e of this.enemies) {
      if (e.dead) continue;
      if (e.kind === 'mole' || e.kind === 'molelord') drawMole(ctx, e, this.time);
      else if (e.kind === 'crow') drawCrow(ctx, e, this.time);
      else if (e.kind === 'hedgehog') drawHedgehog(ctx, e, this.time);
      else if (e.kind === 'locust') drawLocust(ctx, e, this.time);
      else if (e.kind === 'moleking') drawMoleKing(ctx, e, this.time);
      else drawCrowKing(ctx, e, this.time);
      if ((e.poison ?? 0) > 0) drawPoisonMarks(ctx, e, this.time);
      if (e.elite) drawEliteBar(ctx, e, this.time);
    }
    drawInkWaves(ctx, this.waves, this.time);
    drawPoisonFlasks(ctx, this.flasks, this.time);
    for (const pt of this.particles) drawParticle(ctx, pt);
    for (const f of this.floaters) drawFloater(ctx, f);
    ctx.restore();

    if (this.flash > 0 && this.state !== 'over') {
      ctx.fillStyle = `rgba(242, 234, 212, ${Math.min(0.42, this.flash * 1.5)})`;
      ctx.fillRect(0, 0, w, h);
    }
    if (p.hurtFlash > 0 && this.state === 'playing') {
      const a = Math.min(1, p.hurtFlash / 0.32);
      const g = ctx.createRadialGradient(
        w / 2,
        h / 2,
        Math.min(w, h) * 0.3,
        w / 2,
        h / 2,
        Math.max(w, h) * 0.72,
      );
      g.addColorStop(0, 'rgba(225, 29, 46, 0)');
      g.addColorStop(1, `rgba(225, 29, 46, ${0.46 * a})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }
    if (this.awakenActive > 0 && this.state === 'playing') {
      const a = Math.min(0.08, this.awakenActive * 0.08);
      ctx.fillStyle = `rgba(225, 29, 46, ${a})`;
      ctx.fillRect(0, 0, w, h);
    }
    drawAmbient(ctx, w, h, this.time);
    drawItemTrackers(ctx, w, h, this.items, camX, camY, this.time);
    drawFrameMarks(ctx, w, h);
    ctx.restore();
  }
}
