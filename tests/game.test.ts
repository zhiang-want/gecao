import { describe, expect, it, vi } from 'vitest';
import { PLAYER } from '../src/game/config';
import { Game, type LevelReason, type RunResult } from '../src/game/game';
import type { Build, UpgradeId } from '../src/game/build';

const DT = 1 / 60;

function step(game: Game, seconds: number, dir = { x: 0, y: 0 }): void {
  const n = Math.round(seconds / DT);
  for (let i = 0; i < n; i++) {
    if (game.state === 'levelup') {
      const ch = (game as unknown as { choices: UpgradeId[] }).choices;
      game.chooseUpgrade(ch[0]);
    }
    if (game.state !== 'playing') return;
    game.setMove(dir.x, dir.y);
    game.update(DT);
  }
}

describe('Game 一局（P0）', () => {
  it('开始后脚下就割掉几格，移动会连续割出面积；开局带 2 把回旋剪', () => {
    const g = new Game();
    expect(g.state).toBe('ready');
    expect(g.snapshot().scissorCount).toBe(2);
    g.start();
    expect(g.state).toBe('playing');
    g.update(DT);
    expect(g.field.cellsCut).toBeGreaterThan(0);
    const a0 = g.field.areaM2;
    step(g, 1, { x: 1, y: 0 });
    expect(g.player.x).toBeGreaterThan(100);
    expect(Math.abs(g.player.y)).toBeLessThan(1e-6);
    expect(g.field.areaM2).toBeGreaterThan(a0 + 3);
  });

  it('移动方向决定朝向，相机会跟过去', () => {
    const g = new Game();
    g.start();
    step(g, 0.5, { x: 0, y: 1 });
    expect(g.player.facing).toBeCloseTo(Math.PI / 2, 1);
    expect(g.cam.y).toBeGreaterThan(40);
    step(g, 0.5, { x: -1, y: 0 });
    expect(g.player.facing).toBeCloseTo(Math.PI, 1);
  });

  it('前 1.5 秒站着不动也安全；一直不动迟早被撞死', () => {
    const g = new Game();
    g.start();
    step(g, 1.5);
    expect(g.state).toBe('playing');
    expect(g.player.hp).toBe(PLAYER.maxHpBase);

    let frames = 0;
    while (g.state !== 'over' && frames < 60 * 90) {
      if (g.state === 'levelup') {
        const ch = (g as unknown as { choices: UpgradeId[] }).choices;
        g.chooseUpgrade(ch[0]);
      }
      g.update(DT);
      frames += 1;
    }
    expect(g.state).toBe('over');
    expect(g.player.hp).toBe(0);
  });

  it('撞到怪掉一颗心并进入无敌，无敌期间贴脸不掉血；血掉光触发 onOver 且清掉抖动', () => {
    const onOver = vi.fn<(r: RunResult) => void>();
    const g = new Game({ onOver });
    g.start();
    g.enemies.push({
      id: 1,
      kind: 'mole',
      x: 22,
      y: 0,
      r: 12,
      angle: Math.PI,
      emerge: 0,
      stun: 0,
      phase: 0,
      dead: false,
      hp: 5,
      biteCd: 0,
    });
    const hp0 = g.player.hp;
    g.update(DT);
    expect(g.player.hp).toBe(hp0 - 1);
    expect(g.player.invuln).toBeGreaterThan(0);
    expect(onOver).not.toHaveBeenCalled();

    g.enemies.push({
      id: 2,
      kind: 'mole',
      x: g.player.x + 10,
      y: g.player.y,
      r: 12,
      angle: 0,
      emerge: 0,
      stun: 0,
      phase: 0,
      dead: false,
      hp: 5,
      biteCd: 0,
    });
    g.update(DT);
    expect(g.player.hp).toBe(hp0 - 1);

    g.player.hp = 1;
    g.player.invuln = 0;
    g.update(DT);
    expect(g.state).toBe('over');
    expect(onOver).toHaveBeenCalledTimes(1);
    expect(onOver.mock.calls[0][0].areaM2).toBeGreaterThan(0);
    expect(g.shake).toBe(0);
    expect(g.flash).toBe(0);
    expect(g.punch).toBe(0);
    expect(g.player.hurtFlash).toBe(0);
  });

  it('结算后继续 update / render 也不会再攒抖动', () => {
    const g = new Game();
    g.start();
    g.shake = 12;
    g.flash = 0.2;
    g.punch = 1;
    g.player.hurtFlash = 0.3;
    g.state = 'over';
    const ctx = new Proxy(
      {},
      {
        get: (_t, prop) => {
          if (prop === 'createRadialGradient' || prop === 'createLinearGradient') {
            return () => ({ addColorStop: () => undefined });
          }
          return () => undefined;
        },
        set: () => true,
      },
    ) as unknown as CanvasRenderingContext2D;
    const sprites = {
      tufts: new Array(14).fill(null),
      stubble: new Array(4).fill(null),
      size: 46,
    } as unknown as Parameters<Game['render']>[3];
    for (let i = 0; i < 5; i++) {
      g.update(DT);
      g.render(ctx, 390, 844, sprites);
    }
    expect(g.shake).toBe(0);
    expect(g.flash).toBe(0);
    expect(g.punch).toBe(0);
    expect(g.player.hurtFlash).toBe(0);
  });

  it('草屑攒满进入升级暂停：只出 2 张（1 核心 + 1 被动），挑完恢复并生效', () => {
    let choices: UpgradeId[] | null = null;
    let reason: LevelReason | null = null;
    const levels: number[] = [];
    const g = new Game({
      onLevelUp: (level, c, r) => {
        levels.push(level);
        choices = c;
        reason = r;
      },
    });
    expect(g.chooseUpgrade('wave')).toBe(false);
    expect(g.chooseUpgrade('scissor')).toBe(false);
    g.start();
    g.player.hp = 99;
    let t = 0;
    while (g.state !== 'levelup' && t < 12) {
      g.setMove(1, 0);
      g.update(DT);
      t += DT;
    }
    expect(g.state).toBe('levelup');
    expect(reason).toBe('level');
    expect(levels).toEqual([2]);
    expect(choices).not.toBeNull();
    expect(choices!.length).toBe(2);
    expect(new Set(choices!).size).toBe(2);
    const core = choices!.filter((id) => id === 'scissor' || id === 'wave' || id === 'poison');
    const passive = choices!.filter(
      (id) => id === 'whetstone' || id === 'quickhand' || id === 'wide' || id === 'magnet',
    );
    expect(core).toHaveLength(1);
    expect(passive).toHaveLength(1);
    const notOffered = (['scissor', 'wave', 'poison', 'whetstone', 'quickhand', 'wide', 'magnet'] as UpgradeId[]).find(
      (id) => !choices!.includes(id),
    ) ?? 'evo_spindle';
    expect(g.chooseUpgrade(notOffered)).toBe(false);

    const before = g.snapshot().build;
    const picked: UpgradeId = core[0];
    expect(g.chooseUpgrade(picked)).toBe(true);
    expect(g.state).toBe('playing');
    const after = g.snapshot().build;
    expect(after).not.toEqual(before);
    expect((after[picked as keyof Build] as number) > (before[picked as keyof Build] as number)).toBe(true);
    if (picked === 'wave') expect(g.snapshot().waveCount).toBe(1);
    if (picked === 'poison') expect(g.snapshot().build.poison).toBe(1);
  });

  it('骨锯 3 级后下次升级只给两张质变卡二选一', () => {
    let choices: UpgradeId[] | null = null;
    const g = new Game({
      onLevelUp: (_level, c) => {
        choices = c;
      },
    });
    g.start();
    g.player.hp = 99;
    g.build.scissor = 3;
    let t = 0;
    while (g.state !== 'levelup' && t < 12) {
      g.setMove(1, 0);
      g.update(DT);
      t += DT;
    }
    expect(g.state).toBe('levelup');
    expect(choices).toEqual(['evo_spindle', 'evo_boomerang']);
    expect(g.chooseUpgrade('evo_boomerang')).toBe(true);
    const s = g.snapshot();
    expect(s.build.scissor).toBe(4);
    expect(s.build.evo).toBe('boomerang');
    expect(s.scissorCount).toBe(4);
  });

  it('连续割 20 秒能升到多级并不断选卡，面积过百；重新开局清空构筑与进度', () => {
    let picked = 0;
    const g = new Game({
      onLevelUp: () => {},
    });
    g.start();
    for (let i = 0; i < 60 * 20 && g.state !== 'over'; i++) {
      if (g.state === 'levelup') {
        const ch = (g as unknown as { choices: UpgradeId[] }).choices;
        expect(g.chooseUpgrade(ch[0])).toBe(true);
        picked += 1;
        continue;
      }
      g.player.hp = 99;
      const mod = i % 240;
      g.setMove(mod < 180 ? 1 : 0, mod < 180 ? 0 : 1);
      g.update(DT);
    }
    expect(picked).toBeGreaterThanOrEqual(3);
    const s = g.snapshot();
    expect(s.areaM2).toBeGreaterThan(120);
    expect(s.level).toBeGreaterThanOrEqual(4);

    g.start();
    const fresh = g.snapshot();
    expect(fresh.areaM2).toBe(0);
    expect(fresh.time).toBe(0);
    expect(fresh.kills).toBe(0);
    expect(fresh.level).toBe(1);
    expect(fresh.hp).toBe(PLAYER.maxHpBase);
    expect(fresh.build.scissor).toBe(1);
    expect(fresh.build.wave).toBe(0);
    expect(fresh.build.poison).toBe(0);
    expect(fresh.build.evo).toBeNull();
    expect(fresh.awaken).toBe(0);
    expect(fresh.awakenActive).toBe(0);
  });
});
