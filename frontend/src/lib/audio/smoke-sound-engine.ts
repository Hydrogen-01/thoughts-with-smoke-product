/**
 * Procedural Web Audio API sound engine for Thoughts with Smoke.
 * Zero external MP3 assets — works offline, instant latency, respects mute state,
 * and gracefully no-ops in headless/test environments without Web Audio.
 *
 * Sounds:
 * - playPackSlide(): crisp cardboard lid + rolled paper cigarette slide
 * - playLighterSparkAndFlame(): brass cap clink + flint scratch + fire whoosh + crackle
 * - playPencilScratch(variant): organic graphite pencil scratching on ribbed paper
 * - playAshStub(): soft ember press-out sizzle + subtle glass ashtray tap
 */

import { detectiveBgm } from './detective-bgm-engine';

const SOUND_STORAGE_KEY = 'thoughts-with-smoke:sound-enabled:v1';
const SOUND_VOLUME_KEY = 'thoughts-with-smoke:sound-volume:v1';

class SmokeSoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private enabled: boolean;
  private volume: number;
  private lastScratchMs = 0;

  constructor() {
    this.enabled = this.readInitialEnabled();
    this.volume = this.readInitialVolume();
  }

  private readInitialEnabled(): boolean {
    if (typeof window === 'undefined') return true;
    try {
      const raw = window.localStorage?.getItem(SOUND_STORAGE_KEY);
      if (raw === 'false') return false;
      return true;
    } catch {
      return true;
    }
  }

  private readInitialVolume(): number {
    if (typeof window === 'undefined') return 0.85;
    try {
      const raw = window.localStorage?.getItem(SOUND_VOLUME_KEY);
      if (!raw) return 0.85;
      const parsed = Number.parseFloat(raw);
      return Number.isFinite(parsed) ? Math.max(0, Math.min(1, parsed)) : 0.85;
    } catch {
      return 0.85;
    }
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  getVolume(): number {
    return this.volume;
  }

  setVolume(next: number): void {
    const clamped = Math.max(0, Math.min(1, next));
    this.volume = clamped;
    if (typeof window !== 'undefined') {
      try {
        window.localStorage?.setItem(SOUND_VOLUME_KEY, String(clamped));
      } catch {
        // Ignore storage errors
      }
    }
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(clamped, this.ctx.currentTime, 0.04);
    }
  }

  setEnabled(next: boolean): void {
    this.enabled = next;
    if (typeof window !== 'undefined') {
      try {
        window.localStorage?.setItem(SOUND_STORAGE_KEY, next ? 'true' : 'false');
      } catch {
        // Ignore storage errors
      }
    }
  }

  toggle(): boolean {
    const next = !this.enabled;
    this.setEnabled(next);
    return next;
  }

  private getOutput(ctx: AudioContext): AudioNode {
    if (!this.masterGain) {
      const g = ctx.createGain();
      g.gain.value = this.volume;
      g.connect(ctx.destination);
      this.masterGain = g;
    }
    return this.masterGain;
  }

  private ensureContext(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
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
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }

    if (!this.noiseBuffer && this.ctx) {
      const sampleRate = this.ctx.sampleRate;
      const length = Math.floor(sampleRate * 1.5);
      const buffer = this.ctx.createBuffer(1, length, sampleRate);
      const data = buffer.getChannelData(0);
      // Warm pink-tinted noise for realistic fire, paper, and graphite textures
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.95 * b2 + white * 0.048;
        data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.45) * 0.95));
      }
      this.noiseBuffer = buffer;
    }

    return this.ctx;
  }

  /** Soft foil/cardboard lid open & rolled paper cigarette slide */
  playPackSlide(): void {
    if (!this.enabled) return;
    detectiveBgm.duck(560, 0.36);
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;

    const now = ctx.currentTime;

    // Gentle cardboard tap
    const tapOsc = ctx.createOscillator();
    const tapGain = ctx.createGain();
    tapOsc.type = 'triangle';
    tapOsc.frequency.setValueAtTime(190, now);
    tapOsc.frequency.exponentialRampToValueAtTime(92, now + 0.07);
    tapGain.gain.setValueAtTime(0.001, now);
    tapGain.gain.linearRampToValueAtTime(0.11, now + 0.008);
    tapGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.08);
    tapOsc.connect(tapGain).connect(this.getOutput(ctx));
    tapOsc.start(now);
    tapOsc.stop(now + 0.09);

    // Paper cigarette sliding upward out of foil collar
    const slideSrc = ctx.createBufferSource();
    slideSrc.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1400, now + 0.04);
    filter.frequency.exponentialRampToValueAtTime(2400, now + 0.24);
    filter.frequency.exponentialRampToValueAtTime(950, now + 0.46);
    filter.Q.setValueAtTime(1.8, now + 0.04);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0008, now + 0.04);
    gain.gain.linearRampToValueAtTime(0.14, now + 0.14);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.48);

    slideSrc.connect(filter).connect(gain).connect(this.getOutput(ctx));
    slideSrc.start(now + 0.04);
    slideSrc.stop(now + 0.5);
  }

  /** Realistic antique brass flip lighter clink -> flint spark -> fire whoosh -> tobacco crackle */
  playLighterSparkAndFlame(): void {
    if (!this.enabled) return;
    detectiveBgm.duck(1250, 0.22);
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;

    const now = ctx.currentTime;

    // 1. Metallic brass flip-cap clink
    const clinkFreqs = [2650, 4120];
    clinkFreqs.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.94, now + 0.14);
      gain.gain.setValueAtTime(0.0005, now);
      gain.gain.linearRampToValueAtTime(idx === 0 ? 0.075 : 0.04, now + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0005, now + 0.16);
      osc.connect(gain).connect(this.getOutput(ctx));
      osc.start(now);
      osc.stop(now + 0.17);
    });

    // 2. Sharp flint wheel scratch spark
    const flintSrc = ctx.createBufferSource();
    flintSrc.buffer = this.noiseBuffer;
    const flintFilter = ctx.createBiquadFilter();
    flintFilter.type = 'highpass';
    flintFilter.frequency.setValueAtTime(3400, now + 0.09);
    const flintGain = ctx.createGain();
    flintGain.gain.setValueAtTime(0.001, now + 0.09);
    flintGain.gain.linearRampToValueAtTime(0.24, now + 0.115);
    flintGain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
    flintSrc.connect(flintFilter).connect(flintGain).connect(this.getOutput(ctx));
    flintSrc.start(now + 0.09);
    flintSrc.stop(now + 0.2);

    // 3. Warm flame ignition "fwoomph" & gentle burning roar
    const flameSrc = ctx.createBufferSource();
    flameSrc.buffer = this.noiseBuffer;
    const flameFilter = ctx.createBiquadFilter();
    flameFilter.type = 'bandpass';
    flameFilter.frequency.setValueAtTime(220, now + 0.14);
    flameFilter.frequency.exponentialRampToValueAtTime(980, now + 0.28);
    flameFilter.frequency.exponentialRampToValueAtTime(360, now + 0.96);
    flameFilter.Q.setValueAtTime(0.95, now + 0.14);

    const flameGain = ctx.createGain();
    flameGain.gain.setValueAtTime(0.001, now + 0.14);
    flameGain.gain.linearRampToValueAtTime(0.28, now + 0.26);
    flameGain.gain.exponentialRampToValueAtTime(0.08, now + 0.62);
    flameGain.gain.exponentialRampToValueAtTime(0.0008, now + 1.08);

    flameSrc.connect(flameFilter).connect(flameGain).connect(this.getOutput(ctx));
    flameSrc.start(now + 0.14, Math.random() * 0.4);
    flameSrc.stop(now + 1.1);

    // 4. Delicate dry tobacco ember crackle impulses
    const crackleTimes = [0.34, 0.46, 0.58, 0.71, 0.85, 0.97];
    crackleTimes.forEach((offset) => {
      const cSrc = ctx.createBufferSource();
      cSrc.buffer = this.noiseBuffer!;
      const cFilter = ctx.createBiquadFilter();
      cFilter.type = 'bandpass';
      cFilter.frequency.setValueAtTime(2100 + Math.random() * 2400, now + offset);
      cFilter.Q.setValueAtTime(4.2, now + offset);
      const cGain = ctx.createGain();
      const peak = 0.045 + Math.random() * 0.065;
      cGain.gain.setValueAtTime(0.0005, now + offset);
      cGain.gain.linearRampToValueAtTime(peak, now + offset + 0.005);
      cGain.gain.exponentialRampToValueAtTime(0.0005, now + offset + 0.045 + Math.random() * 0.02);
      cSrc.connect(cFilter).connect(cGain).connect(this.getOutput(ctx));
      cSrc.start(now + offset, Math.random() * 0.8);
      cSrc.stop(now + offset + 0.08);
    });
  }

  /** Organic graphite pencil scratching on textured ribbed paper */
  playPencilScratch(variant: 'stroke' | 'erase' = 'stroke'): void {
    const perfNow = typeof performance !== 'undefined' ? performance.now() : Date.now();
    // Rate-limit slightly so rapid typing blends smoothly like a natural hand stroke
    if (perfNow - this.lastScratchMs < 48) return;
    this.lastScratchMs = perfNow;

    if (!this.enabled) return;
    // Gently dip detective BGM while graphite scratches across paper
    detectiveBgm.duck(280, 0.52);

    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;

    const now = ctx.currentTime;
    const duration = variant === 'erase' ? 0.075 : 0.042 + Math.random() * 0.036;
    const offset = Math.random() * Math.max(0.1, this.noiseBuffer.duration - duration - 0.05);

    // High-frequency graphite grit scrape
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const gritFilter = ctx.createBiquadFilter();
    gritFilter.type = 'bandpass';
    const baseFreq = variant === 'erase' ? 1350 : 2650 + Math.random() * 1450;
    gritFilter.frequency.setValueAtTime(baseFreq, now);
    gritFilter.frequency.linearRampToValueAtTime(baseFreq * (0.85 + Math.random() * 0.3), now + duration);
    gritFilter.Q.setValueAtTime(variant === 'erase' ? 1.5 : 2.8, now);

    const gain = ctx.createGain();
    const peak = variant === 'erase' ? 0.075 : 0.06 + Math.random() * 0.038;
    gain.gain.setValueAtTime(0.0005, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0005, now + duration);

    src.connect(gritFilter).connect(gain).connect(this.getOutput(ctx));
    src.start(now, offset);
    src.stop(now + duration + 0.01);

    // Faint low paper-tooth body underneath
    const bodyFilter = ctx.createBiquadFilter();
    bodyFilter.type = 'bandpass';
    bodyFilter.frequency.setValueAtTime(variant === 'erase' ? 420 : 740 + Math.random() * 180, now);
    bodyFilter.Q.setValueAtTime(1.2, now);
    const bodyGain = ctx.createGain();
    bodyGain.gain.setValueAtTime(0.0004, now);
    bodyGain.gain.linearRampToValueAtTime(peak * 0.42, now + 0.009);
    bodyGain.gain.exponentialRampToValueAtTime(0.0004, now + duration);
    src.connect(bodyFilter).connect(bodyGain).connect(this.getOutput(ctx));
  }

  /** Soft ember stub-out hiss & subtle glass ashtray tap */
  playAshStub(): void {
    if (!this.enabled) return;
    detectiveBgm.duck(700, 0.3);
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;

    const now = ctx.currentTime;

    // Gentle glass ashtray rim/basin tap
    const tapOsc = ctx.createOscillator();
    const tapGain = ctx.createGain();
    tapOsc.type = 'sine';
    tapOsc.frequency.setValueAtTime(1180, now);
    tapOsc.frequency.exponentialRampToValueAtTime(920, now + 0.14);
    tapGain.gain.setValueAtTime(0.0005, now);
    tapGain.gain.linearRampToValueAtTime(0.055, now + 0.005);
    tapGain.gain.exponentialRampToValueAtTime(0.0005, now + 0.18);
    tapOsc.connect(tapGain).connect(this.getOutput(ctx));
    tapOsc.start(now);
    tapOsc.stop(now + 0.2);

    // Pressing glowing ember softly into ash bed
    const sizzleSrc = ctx.createBufferSource();
    sizzleSrc.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1900, now + 0.02);
    filter.frequency.exponentialRampToValueAtTime(520, now + 0.56);
    filter.Q.setValueAtTime(1.5, now + 0.02);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0008, now + 0.02);
    gain.gain.linearRampToValueAtTime(0.16, now + 0.09);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.58);

    sizzleSrc.connect(filter).connect(gain).connect(this.getOutput(ctx));
    sizzleSrc.start(now + 0.02);
    sizzleSrc.stop(now + 0.62);
  }

  /** Soft ember draw crackle + airy whisper exhale when taking a drag while writing */
  playEmberDraw(): void {
    if (!this.enabled) return;
    detectiveBgm.duck(750, 0.42);
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;

    const now = ctx.currentTime;

    // Gentle glowing ember inhale sizzle (short airy bandpass)
    const drawSrc = ctx.createBufferSource();
    drawSrc.buffer = this.noiseBuffer;
    const drawFilter = ctx.createBiquadFilter();
    drawFilter.type = 'bandpass';
    drawFilter.frequency.setValueAtTime(1100, now);
    drawFilter.frequency.exponentialRampToValueAtTime(2800, now + 0.28);
    drawFilter.Q.setValueAtTime(2.0, now);
    const drawGain = ctx.createGain();
    drawGain.gain.setValueAtTime(0.0005, now);
    drawGain.gain.linearRampToValueAtTime(0.055, now + 0.08);
    drawGain.gain.exponentialRampToValueAtTime(0.0005, now + 0.34);
    drawSrc.connect(drawFilter).connect(drawGain).connect(this.getOutput(ctx));
    drawSrc.start(now);
    drawSrc.stop(now + 0.36);

    // Subtle soft smoke exhale whoosh
    const exhaleSrc = ctx.createBufferSource();
    exhaleSrc.buffer = this.noiseBuffer;
    const exFilter = ctx.createBiquadFilter();
    exFilter.type = 'lowpass';
    exFilter.frequency.setValueAtTime(920, now + 0.38);
    exFilter.frequency.exponentialRampToValueAtTime(260, now + 1.15);
    const exGain = ctx.createGain();
    exGain.gain.setValueAtTime(0.0004, now + 0.38);
    exGain.gain.linearRampToValueAtTime(0.04, now + 0.56);
    exGain.gain.exponentialRampToValueAtTime(0.0004, now + 1.18);
    exhaleSrc.connect(exFilter).connect(exGain).connect(this.getOutput(ctx));
    exhaleSrc.start(now + 0.38);
    exhaleSrc.stop(now + 1.2);
  }

  /** Soft ceramic/obsidian dish slide when opening the Ashtray view */
  playAshtrayOpen(): void {
    if (!this.enabled) return;
    detectiveBgm.duck(460, 0.45);
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;

    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(620, now);
    bp.frequency.exponentialRampToValueAtTime(1180, now + 0.24);
    bp.Q.setValueAtTime(1.4, now);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0005, now);
    g.gain.linearRampToValueAtTime(0.11, now + 0.06);
    g.gain.exponentialRampToValueAtTime(0.0005, now + 0.34);
    src.connect(bp).connect(g).connect(this.getOutput(ctx));
    src.start(now);
    src.stop(now + 0.36);
  }

  /** Delicate paper rustle when picking a smoked bud from the ashtray */
  playPaperRustle(): void {
    if (!this.enabled) return;
    detectiveBgm.duck(320, 0.5);
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;

    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2100, now);
    bp.frequency.exponentialRampToValueAtTime(1400, now + 0.16);
    bp.Q.setValueAtTime(2.0, now);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0005, now);
    g.gain.linearRampToValueAtTime(0.09, now + 0.025);
    g.gain.exponentialRampToValueAtTime(0.0005, now + 0.19);
    src.connect(bp).connect(g).connect(this.getOutput(ctx));
    src.start(now);
    src.stop(now + 0.2);
  }

  /** Crisp glass rim tap + tiny ash drop when tapping the glowing cigarette tip */
  playTapAsh(): void {
    if (!this.enabled) return;
    detectiveBgm.duck(440, 0.4);
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1520, now);
    osc.frequency.exponentialRampToValueAtTime(1240, now + 0.09);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.0004, now);
    og.gain.linearRampToValueAtTime(0.065, now + 0.004);
    og.gain.exponentialRampToValueAtTime(0.0004, now + 0.12);
    osc.connect(og).connect(this.getOutput(ctx));
    osc.start(now);
    osc.stop(now + 0.13);

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const hp = ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.setValueAtTime(1650, now + 0.02);
    hp.Q.setValueAtTime(2.4, now + 0.02);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0004, now + 0.02);
    g.gain.linearRampToValueAtTime(0.085, now + 0.045);
    g.gain.exponentialRampToValueAtTime(0.0004, now + 0.22);
    src.connect(hp).connect(g).connect(this.getOutput(ctx));
    src.start(now + 0.02);
    src.stop(now + 0.24);
  }
}

export const smokeSound = new SmokeSoundEngine();
