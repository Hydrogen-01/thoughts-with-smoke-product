/**
 * Procedural Web Audio API Detective / Noir Ambient BGM Engine.
 * Designed for razor-sharp late-night contemplation — zero external MP3 assets,
 * seamless algorithmic loop, smooth fade-in/out, and automatic sidechain ducking
 * whenever sound effects (lighter, fire, pack slide, pencil, ash) play.
 *
 * Harmony: Slow D-minor Film Noir progression (Dm9 -> Gm9 -> Bbmaj7 -> A7b9)
 * Layers:
 * - Warm muted low-pass velvet pad drone
 * - Soft plucked upright-bass heartbeat (beats 1 & 3)
 * - Sparse felt-piano / muted vibraphone motif notes with echoing delay
 * - Whisper-soft midnight room / vinyl rain floor
 */

const BGM_STORAGE_KEY = 'thoughts-with-smoke:bgm-enabled:v1';
const BASE_VOLUME = 0.22;

interface ChordDef {
  bass: number;
  pad: number[];
  motif: (number | null)[];
}

// D minor film-noir progression (Hz)
const PROGRESSION: ChordDef[] = [
  {
    // Dm9
    bass: 73.42, // D2
    pad: [146.83, 220.0, 261.63, 329.63], // D3 A3 C4 E4
    motif: [587.33, null, 523.25, 440.0, null, 349.23, null, 329.63],
  },
  {
    // Gm9
    bass: 98.0, // G2
    pad: [196.0, 233.08, 293.66, 349.23], // G3 Bb3 D4 F4
    motif: [null, 466.16, 440.0, null, 392.0, null, 349.23, null],
  },
  {
    // Bbmaj7
    bass: 58.27, // Bb1
    pad: [116.54, 174.61, 220.0, 293.66], // Bb2 F3 A3 D4
    motif: [523.25, null, 440.0, 392.0, null, 349.23, 329.63, null],
  },
  {
    // A7b9 (noir tension back to Dm)
    bass: 55.0, // A1
    pad: [110.0, 164.81, 196.0, 277.18], // A2 E3 G3 C#4
    motif: [null, 440.0, null, 392.0, 349.23, null, 329.63, 277.18],
  },
];

// 64 BPM slow smoky midnight groove (~0.9375s per beat, 8 eighth-ish steps per bar)
const STEP_MS = 920;

class DetectiveBgmEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private duckGain: GainNode | null = null;
  private delaySend: GainNode | null = null;
  private noiseSource: AudioBufferSourceNode | null = null;
  private stepTimer: number | null = null;
  private duckTimer: number | null = null;
  private stepIndex = 0;
  private enabled: boolean;
  private playing = false;
  private autoListenerAttached = false;
  private listeners = new Set<() => void>();

  constructor() {
    this.enabled = this.readInitialEnabled();
  }

  private readInitialEnabled(): boolean {
    if (typeof window === 'undefined') return true;
    try {
      const raw = window.localStorage?.getItem(BGM_STORAGE_KEY);
      if (raw === 'false') return false;
      return true;
    } catch {
      return true;
    }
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

  /**
   * Attaches a one-time passive user-gesture listener so BGM starts cleanly
   * the instant the user interacts (respecting browser autoplay policies).
   */
  installAutoStart(): void {
    if (this.autoListenerAttached || typeof window === 'undefined') return;
    this.autoListenerAttached = true;

    const kick = () => {
      if (this.enabled && !this.playing) {
        this.start();
      }
      window.removeEventListener('pointerdown', kick);
      window.removeEventListener('keydown', kick);
    };

    window.addEventListener('pointerdown', kick, { passive: true });
    window.addEventListener('keydown', kick, { passive: true });
  }

  setEnabled(next: boolean): void {
    this.enabled = next;
    if (typeof window !== 'undefined') {
      try {
        window.localStorage?.setItem(BGM_STORAGE_KEY, next ? 'true' : 'false');
      } catch {
        // Ignore storage errors
      }
    }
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

      // Subtle atmospheric delay network for noir piano tails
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
        // Occasional micro vinyl dust speck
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
      // Tiny detune warmth like vintage tape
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
    // Soft felt-piano / muted vibraphone fundamental + delicate overtone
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

    // Warm noir chord pad starts every bar
    if (stepInBar === 0) {
      this.playPadChord(ctx, dest, chord.pad, (STEP_MS * 8) / 1000);
    }

    // Subtle upright bass heartbeat on steps 0 & 4 (with quiet pickup on 6 every other bar)
    if (stepInBar === 0) {
      this.playBassPluck(ctx, dest, chord.bass);
    } else if (stepInBar === 4) {
      this.playBassPluck(ctx, dest, chord.bass * 1.498); // subtle fifth pulse
    } else if (stepInBar === 6 && barIndex % 2 === 1) {
      this.playBassPluck(ctx, dest, chord.bass * 1.189); // noir minor third step
    }

    // Sparse felt-piano motif melody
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
    this.masterGain.gain.linearRampToValueAtTime(BASE_VOLUME, now + 1.6);

    this.startRoomTone(ctx, this.duckGain);

    // Trigger first atmospheric note right away, then steady midnight groove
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
   * Smoothly drops BGM volume while a sound effect plays, then restores it.
   * @param durationMs How long to hold the ducked level before gently fading back up
   * @param ratio Target volume multiplier (e.g., 0.25 = 25% of normal BGM loudness)
   */
  duck(durationMs = 600, ratio = 0.28): void {
    if (!this.playing || !this.ctx || !this.duckGain) return;
    const clampedRatio = Math.max(0.08, Math.min(1, ratio));
    const now = this.ctx.currentTime;

    this.duckGain.gain.cancelScheduledValues(now);
    this.duckGain.gain.setValueAtTime(Math.max(0.08, this.duckGain.gain.value), now);
    // Crisp soft duck attack (55ms)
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
      // Smooth warm swell back up (650ms)
      this.duckGain.gain.linearRampToValueAtTime(1.0, t + 0.65);
    }, durationMs);
  }
}

export const detectiveBgm = new DetectiveBgmEngine();
