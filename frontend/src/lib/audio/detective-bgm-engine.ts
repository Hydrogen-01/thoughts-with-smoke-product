/**
 * Procedural Web Audio API Detective / Noir Ambient BGM Engine + Midnight Rain Layer.
 * Designed for razor-sharp late-night contemplation — zero external MP3 assets,
 * seamless algorithmic loop, smooth fade-in/out, per-channel volume persistence,
 * and automatic sidechain ducking whenever sound effects play.
 */

const BGM_STORAGE_KEY = 'thoughts-with-smoke:bgm-enabled:v1';
const BGM_VOLUME_KEY = 'thoughts-with-smoke:bgm-volume:v1';
const RAIN_STORAGE_KEY = 'thoughts-with-smoke:rain-enabled:v1';
const RAIN_VOLUME_KEY = 'thoughts-with-smoke:rain-volume:v1';
const MAX_MASTER_GAIN = 0.32;

interface ChordDef {
  bass: number;
  pad: number[];
  motif: (number | null)[];
}

// D minor film-noir progression (Hz)
const PROGRESSION: ChordDef[] = [
  {
    // Dm9
    bass: 73.42,
    pad: [146.83, 220.0, 261.63, 329.63],
    motif: [587.33, null, 523.25, 440.0, null, 349.23, null, 329.63],
  },
  {
    // Gm9
    bass: 98.0,
    pad: [196.0, 233.08, 293.66, 349.23],
    motif: [null, 466.16, 440.0, null, 392.0, null, 349.23, null],
  },
  {
    // Bbmaj7
    bass: 58.27,
    pad: [116.54, 174.61, 220.0, 293.66],
    motif: [523.25, null, 440.0, 392.0, null, 349.23, 329.63, null],
  },
  {
    // A7b9
    bass: 55.0,
    pad: [110.0, 164.81, 196.0, 277.18],
    motif: [null, 440.0, null, 392.0, 349.23, null, 329.63, 277.18],
  },
];

const STEP_MS = 920;

function readBool(key: string, fallback: boolean): boolean {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage?.getItem(key);
    if (raw === 'false') return false;
    if (raw === 'true') return true;
    return fallback;
  } catch {
    return fallback;
  }
}

function readNum(key: string, fallback: number): number {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage?.getItem(key);
    if (!raw) return fallback;
    const n = Number.parseFloat(raw);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(0, Math.min(1, n));
  } catch {
    return fallback;
  }
}

function writeStorage(key: string, value: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage?.setItem(key, value);
  } catch {
    // Ignore storage quota errors
  }
}

class DetectiveBgmEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private duckGain: GainNode | null = null;
  private delaySend: GainNode | null = null;
  private noiseSource: AudioBufferSourceNode | null = null;
  private rainSource: AudioBufferSourceNode | null = null;
  private rainGain: GainNode | null = null;
  private rainDropTimer: number | null = null;
  private stepTimer: number | null = null;
  private duckTimer: number | null = null;
  private stepIndex = 0;

  private enabled: boolean;
  private volume: number;
  private rainEnabled: boolean;
  private rainVolume: number;
  private playing = false;
  private autoListenerAttached = false;
  private listeners = new Set<() => void>();

  constructor() {
    this.enabled = readBool(BGM_STORAGE_KEY, true);
    this.volume = readNum(BGM_VOLUME_KEY, 0.72);
    this.rainEnabled = readBool(RAIN_STORAGE_KEY, false);
    this.rainVolume = readNum(RAIN_VOLUME_KEY, 0.5);
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify(): void {
    this.listeners.forEach((fn) => fn());
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  isPlaying(): boolean {
    return this.playing;
  }

  getVolume(): number {
    return this.volume;
  }

  isRainEnabled(): boolean {
    return this.rainEnabled;
  }

  getRainVolume(): number {
    return this.rainVolume;
  }

  installAutoStart(): void {
    if (this.autoListenerAttached || typeof window === 'undefined') return;
    this.autoListenerAttached = true;

    const kick = () => {
      if (this.enabled && !this.playing) {
        this.start();
      }
      if (this.rainEnabled && !this.rainSource) {
        this.startRainLayer();
      }
      window.removeEventListener('pointerdown', kick);
      window.removeEventListener('keydown', kick);
    };

    window.addEventListener('pointerdown', kick, { passive: true });
    window.addEventListener('keydown', kick, { passive: true });
  }

  setEnabled(next: boolean): void {
    this.enabled = next;
    writeStorage(BGM_STORAGE_KEY, next ? 'true' : 'false');
    if (next) {
      this.start();
    } else {
      this.stop();
    }
    this.notify();
  }

  toggle(): boolean {
    const next = !this.enabled;
    this.setEnabled(next);
    return next;
  }

  setVolume(next: number): void {
    const clamped = Math.max(0, Math.min(1, next));
    this.volume = clamped;
    writeStorage(BGM_VOLUME_KEY, String(clamped));
    if (this.ctx && this.masterGain && this.playing) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(Math.max(0.0001, clamped * MAX_MASTER_GAIN), now, 0.06);
    }
    this.notify();
  }

  setRainEnabled(next: boolean): void {
    this.rainEnabled = next;
    writeStorage(RAIN_STORAGE_KEY, next ? 'true' : 'false');
    if (next) {
      this.startRainLayer();
    } else {
      this.stopRainLayer();
    }
    this.notify();
  }

  toggleRain(): boolean {
    const next = !this.rainEnabled;
    this.setRainEnabled(next);
    return next;
  }

  setRainVolume(next: number): void {
    const clamped = Math.max(0, Math.min(1, next));
    this.rainVolume = clamped;
    writeStorage(RAIN_VOLUME_KEY, String(clamped));
    if (this.ctx && this.rainGain && this.rainEnabled) {
      this.rainGain.gain.setTargetAtTime(Math.max(0.0001, clamped * 0.24), this.ctx.currentTime, 0.08);
    }
    this.notify();
  }

  private ensureGraph(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      try {
        this.ctx = new AudioCtx();
      } catch {
        return null;
      }

      const master = this.ctx.createGain();
      master.gain.value = 0.0001;

      const duck = this.ctx.createGain();
      duck.gain.value = 1.0;

      const delay = this.ctx.createDelay(1.2);
      delay.delayTime.value = 0.44;
      const delayFilter = this.ctx.createBiquadFilter();
      delayFilter.type = 'lowpass';
      delayFilter.frequency.value = 1450;
      const delayFeedback = this.ctx.createGain();
      delayFeedback.gain.value = 0.34;
      const delayWet = this.ctx.createGain();
      delayWet.gain.value = 0.28;

      const delayIn = this.ctx.createGain();
      delayIn.gain.value = 1.0;

      delayIn.connect(delay);
      delay.connect(delayFilter);
      delayFilter.connect(delayFeedback);
      delayFeedback.connect(delay);
      delayFilter.connect(delayWet);
      delayWet.connect(duck);

      duck.connect(master);
      master.connect(this.ctx.destination);

      this.masterGain = master;
      this.duckGain = duck;
      this.delaySend = delayIn;
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }

    return this.ctx;
  }

  private startRainLayer(): void {
    if (!this.rainEnabled || this.rainSource) return;
    const ctx = this.ensureGraph();
    if (!ctx) return;

    try {
      const length = ctx.sampleRate * 4;
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99 * b0 + white * 0.05;
        b1 = 0.96 * b1 + white * 0.07;
        b2 = 0.89 * b2 + white * 0.1;
        data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2) * 1.4));
      }

      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;

      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 520;

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 2600;

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, ctx.currentTime);
      g.gain.linearRampToValueAtTime(Math.max(0.0001, this.rainVolume * 0.24), ctx.currentTime + 1.1);

      src.connect(hp).connect(lp).connect(g).connect(ctx.destination);
      src.start();
      this.rainSource = src;
      this.rainGain = g;

      // Occasional soft window raindrop tap
      if (this.rainDropTimer !== null) window.clearInterval(this.rainDropTimer);
      this.rainDropTimer = window.setInterval(() => {
        if (!this.rainEnabled || !this.ctx || !this.rainGain || Math.random() > 0.45) return;
        const t = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        osc.type = 'sine';
        const freq = 950 + Math.random() * 750;
        osc.frequency.setValueAtTime(freq, t);
        osc.frequency.exponentialRampToValueAtTime(freq * 0.55, t + 0.06);
        const dg = this.ctx.createGain();
        dg.gain.setValueAtTime(0.0002, t);
        dg.gain.linearRampToValueAtTime(0.025 * this.rainVolume, t + 0.005);
        dg.gain.exponentialRampToValueAtTime(0.0002, t + 0.065);
        osc.connect(dg).connect(this.ctx.destination);
        osc.start(t);
        osc.stop(t + 0.08);
      }, 950);
    } catch {
      // Ignore audio errors
    }
  }

  private stopRainLayer(): void {
    if (this.rainDropTimer !== null) {
      window.clearInterval(this.rainDropTimer);
      this.rainDropTimer = null;
    }
    if (this.rainSource) {
      try {
        this.rainSource.stop();
        this.rainSource.disconnect();
      } catch {
        // Ignore already stopped
      }
      this.rainSource = null;
    }
    this.rainGain = null;
  }

  private startRoomTone(ctx: AudioContext, dest: AudioNode): void {
    if (this.noiseSource) return;
    try {
      const length = ctx.sampleRate * 3;
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let last = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        last = (last + 0.025 * white) / 1.025;
        const speck = Math.random() > 0.99975 ? (Math.random() - 0.5) * 0.22 : 0;
        data[i] = Math.max(-1, Math.min(1, last * 2.2 + speck));
      }

      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 620;

      const g = ctx.createGain();
      g.gain.value = 0.06;

      src.connect(lp).connect(g).connect(dest);
      src.start();
      this.noiseSource = src;
    } catch {
      // Ignore audio errors
    }
  }

  private stopRoomTone(): void {
    if (!this.noiseSource) return;
    try {
      this.noiseSource.stop();
      this.noiseSource.disconnect();
    } catch {
      // Ignore already stopped
    }
    this.noiseSource = null;
  }

  private playPadChord(ctx: AudioContext, dest: AudioNode, notes: number[], durSec: number): void {
    const now = ctx.currentTime;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(340, now);
    filter.frequency.linearRampToValueAtTime(640, now + durSec * 0.42);
    filter.frequency.linearRampToValueAtTime(300, now + durSec);

    const chordGain = ctx.createGain();
    chordGain.gain.setValueAtTime(0.0005, now);
    chordGain.gain.linearRampToValueAtTime(0.11, now + 1.4);
    chordGain.gain.setValueAtTime(0.095, now + durSec - 1.5);
    chordGain.gain.exponentialRampToValueAtTime(0.0005, now + durSec + 0.3);

    filter.connect(chordGain).connect(dest);

    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = i % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now);
      osc.detune.setValueAtTime((i - 1.5) * 4.5, now);
      osc.connect(filter);
      osc.start(now);
      osc.stop(now + durSec + 0.4);
    });
  }

  private playBassPluck(ctx: AudioContext, dest: AudioNode, freq: number): void {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(360, now);
    lp.frequency.exponentialRampToValueAtTime(120, now + 0.65);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0008, now);
    g.gain.linearRampToValueAtTime(0.28, now + 0.025);
    g.gain.exponentialRampToValueAtTime(0.0008, now + 1.15);

    osc.connect(lp).connect(g).connect(dest);
    osc.start(now);
    osc.stop(now + 1.2);
  }

  private playNoirKey(ctx: AudioContext, dryDest: AudioNode, freq: number): void {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);

    const overtone = ctx.createOscillator();
    overtone.type = 'triangle';
    overtone.frequency.setValueAtTime(freq * 2, now);

    const ovGain = ctx.createGain();
    ovGain.gain.setValueAtTime(0.08, now);
    ovGain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0005, now);
    env.gain.linearRampToValueAtTime(0.095, now + 0.018);
    env.gain.exponentialRampToValueAtTime(0.0006, now + 2.35);

    osc.connect(env);
    overtone.connect(ovGain).connect(env);
    env.connect(dryDest);
    if (this.delaySend) {
      env.connect(this.delaySend);
    }

    osc.start(now);
    overtone.start(now);
    osc.stop(now + 2.45);
    overtone.stop(now + 0.45);
  }

  private tickStep(): void {
    if (!this.playing || !this.enabled) return;
    const ctx = this.ctx;
    const dest = this.duckGain;
    if (!ctx || !dest) return;

    const barIndex = Math.floor(this.stepIndex / 8) % PROGRESSION.length;
    const stepInBar = this.stepIndex % 8;
    const chord = PROGRESSION[barIndex];

    if (stepInBar === 0) {
      this.playPadChord(ctx, dest, chord.pad, (STEP_MS * 8) / 1000);
    }

    if (stepInBar === 0) {
      this.playBassPluck(ctx, dest, chord.bass);
    } else if (stepInBar === 4) {
      this.playBassPluck(ctx, dest, chord.bass * 1.498);
    } else if (stepInBar === 6 && barIndex % 2 === 1) {
      this.playBassPluck(ctx, dest, chord.bass * 1.189);
    }

    const note = chord.motif[stepInBar];
    if (note !== null) {
      this.playNoirKey(ctx, dest, note);
    }

    this.stepIndex += 1;
  }

  start(): void {
    if (this.playing || !this.enabled) return;
    const ctx = this.ensureGraph();
    if (!ctx || !this.masterGain || !this.duckGain) return;

    this.playing = true;
    const now = ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setValueAtTime(Math.max(0.0001, this.masterGain.gain.value), now);
    this.masterGain.gain.linearRampToValueAtTime(Math.max(0.0001, this.volume * MAX_MASTER_GAIN), now + 1.6);

    this.startRoomTone(ctx, this.duckGain);

    this.tickStep();
    if (this.stepTimer !== null) window.clearInterval(this.stepTimer);
    this.stepTimer = window.setInterval(() => this.tickStep(), STEP_MS);

    this.notify();
  }

  stop(): void {
    if (!this.playing && this.stepTimer === null) return;
    this.playing = false;

    if (this.stepTimer !== null) {
      window.clearInterval(this.stepTimer);
      this.stepTimer = null;
    }
    if (this.duckTimer !== null) {
      window.clearTimeout(this.duckTimer);
      this.duckTimer = null;
    }

    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setValueAtTime(Math.max(0.0001, this.masterGain.gain.value), now);
      this.masterGain.gain.linearRampToValueAtTime(0.0001, now + 0.55);
    }

    this.stopRoomTone();
    this.notify();
  }

  /**
   * Smoothly drops BGM volume while a sound effect plays, then swells it back up.
   */
  duck(durationMs = 600, ratio = 0.28): void {
    if (!this.playing || !this.ctx || !this.duckGain) return;
    const clampedRatio = Math.max(0.08, Math.min(1, ratio));
    const now = this.ctx.currentTime;

    this.duckGain.gain.cancelScheduledValues(now);
    this.duckGain.gain.setValueAtTime(Math.max(0.08, this.duckGain.gain.value), now);
    this.duckGain.gain.linearRampToValueAtTime(clampedRatio, now + 0.055);

    if (this.duckTimer !== null) {
      window.clearTimeout(this.duckTimer);
    }

    this.duckTimer = window.setTimeout(() => {
      this.duckTimer = null;
      if (!this.ctx || !this.duckGain) return;
      const t = this.ctx.currentTime;
      this.duckGain.gain.cancelScheduledValues(t);
      this.duckGain.gain.setValueAtTime(Math.max(0.08, this.duckGain.gain.value), t);
      this.duckGain.gain.linearRampToValueAtTime(1.0, t + 0.65);
    }, durationMs);
  }
}

export const detectiveBgm = new DetectiveBgmEngine();
