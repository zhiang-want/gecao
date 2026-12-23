/** 合成音效，没有素材文件；尽量短、干脆 */
let ac: AudioContext | null = null;
let noiseBuf: AudioBuffer | null = null;

function ctx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  try {
    if (!ac) {
      const Ctor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      ac = new Ctor();
    }
    if (ac.state === 'suspended') void ac.resume();
    return ac;
  } catch {
    return null;
  }
}

function tone(
  freq: number,
  dur: number,
  type: OscillatorType,
  gain: number,
  slideTo?: number,
  delay = 0,
): void {
  const c = ctx();
  if (!c) return;
  try {
    const t = c.currentTime + delay;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(c.destination);
    osc.start(t);
    osc.stop(t + dur + 0.04);
  } catch {
    /* 忽略 */
  }
}

function noise(dur: number, gain: number, freq: number, delay = 0): void {
  const c = ctx();
  if (!c) return;
  try {
    if (!noiseBuf) {
      noiseBuf = c.createBuffer(1, Math.floor(c.sampleRate * 0.5), c.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    const t = c.currentTime + delay;
    const src = c.createBufferSource();
    src.buffer = noiseBuf;
    const flt = c.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.setValueAtTime(freq, t);
    flt.Q.setValueAtTime(1.1, t);
    const g = c.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(flt);
    flt.connect(g);
    g.connect(c.destination);
    src.start(t);
    src.stop(t + dur + 0.02);
  } catch {
    /* 忽略 */
  }
}

export const sfx = {
  unlock(): void {
    ctx();
  },
  cut(): void {
    tone(140 + Math.random() * 80, 0.04, 'triangle', 0.018, 88);
  },
  snap(combo = 0): void {
    const step = Math.min(12, combo) * 14;
    noise(0.07, 0.05, 620 + step * 20);
    tone(190 + step, 0.06, 'square', 0.03, 90);
  },
  munch(): void {
    tone(240, 0.055, 'square', 0.03, 110);
  },
  hurt(): void {
    tone(160, 0.24, 'sawtooth', 0.06, 55);
    noise(0.14, 0.05, 320);
  },
  levelUp(): void {
    tone(523, 0.08, 'triangle', 0.05, undefined, 0);
    tone(784, 0.14, 'triangle', 0.05, undefined, 0.08);
  },
  start(): void {
    tone(392, 0.07, 'triangle', 0.05, 523);
  },
  over(): void {
    tone(294, 0.36, 'triangle', 0.06, 84);
    tone(147, 0.42, 'sawtooth', 0.03, 62, 0.08);
  },
  item(): void {
    tone(660, 0.065, 'triangle', 0.05, undefined, 0);
    tone(880, 0.1, 'triangle', 0.05, undefined, 0.06);
  },
  bomb(): void {
    noise(0.32, 0.1, 240);
    tone(120, 0.3, 'sawtooth', 0.075, 38);
    tone(68, 0.42, 'square', 0.05, 28, 0.02);
  },
  bossWarn(): void {
    tone(196, 0.14, 'sawtooth', 0.055, 155, 0);
    tone(155, 0.22, 'sawtooth', 0.05, 123, 0.16);
  },
  bossDown(): void {
    noise(0.3, 0.07, 420);
    tone(392, 0.1, 'triangle', 0.06, undefined, 0);
    tone(523, 0.1, 'triangle', 0.06, undefined, 0.1);
    tone(784, 0.26, 'triangle', 0.065, undefined, 0.2);
  },
  title(): void {
    tone(523, 0.08, 'triangle', 0.05, undefined, 0);
    tone(659, 0.08, 'triangle', 0.05, undefined, 0.08);
    tone(988, 0.22, 'triangle', 0.055, undefined, 0.16);
  },
  wave(): void {
    noise(0.18, 0.08, 520);
    tone(210, 0.16, 'sawtooth', 0.06, 70);
    tone(140, 0.22, 'square', 0.035, 60, 0.02);
  },
  shieldBreak(): void {
    noise(0.14, 0.07, 900);
    tone(300, 0.1, 'triangle', 0.05, 140);
    tone(520, 0.08, 'square', 0.03, 260, 0.04);
  },
  bell(): void {
    tone(1046, 0.1, 'triangle', 0.05, undefined, 0);
    tone(1320, 0.16, 'triangle', 0.04, undefined, 0.03);
  },
  blade(): void {
    noise(0.05, 0.035, 1500);
    tone(840, 0.05, 'triangle', 0.03, 500);
  },
  evolve(): void {
    tone(130, 0.24, 'sawtooth', 0.055, 92, 0);
    tone(98, 0.32, 'square', 0.035, 62, 0.1);
    noise(0.22, 0.045, 300);
  },
  capstone(): void {
    tone(440, 0.08, 'triangle', 0.055, undefined, 0);
    tone(660, 0.08, 'triangle', 0.055, undefined, 0.07);
    tone(880, 0.2, 'triangle', 0.06, undefined, 0.14);
    noise(0.16, 0.04, 700);
  },
  snips(): void {
    noise(0.05, 0.04, 2400);
    tone(1180 + Math.random() * 240, 0.05, 'triangle', 0.03, 560);
  },
  poison(): void {
    noise(0.1, 0.04, 520);
    tone(260, 0.14, 'triangle', 0.04, 150);
  },
  toxburst(): void {
    noise(0.22, 0.09, 360);
    tone(150, 0.24, 'sawtooth', 0.06, 52);
    tone(92, 0.3, 'square', 0.04, 42, 0.02);
  },
  awaken(): void {
    noise(0.22, 0.08, 900);
    tone(392, 0.1, 'triangle', 0.055, undefined, 0);
    tone(523, 0.1, 'triangle', 0.055, undefined, 0.07);
    tone(784, 0.12, 'triangle', 0.06, undefined, 0.14);
    tone(1046, 0.26, 'triangle', 0.065, undefined, 0.21);
    tone(98, 0.42, 'sawtooth', 0.045, 46, 0.02);
  },
  chest(): void {
    tone(660, 0.07, 'triangle', 0.05, undefined, 0);
    tone(880, 0.07, 'triangle', 0.05, undefined, 0.07);
    tone(1174, 0.18, 'triangle', 0.055, undefined, 0.14);
  },
  rage(): void {
    tone(110, 0.3, 'sawtooth', 0.075, 64, 0);
    tone(74, 0.42, 'square', 0.055, 42, 0.08);
    noise(0.32, 0.07, 240);
  },
  slam(): void {
    noise(0.2, 0.09, 180);
    tone(86, 0.24, 'square', 0.055, 44);
  },
};
