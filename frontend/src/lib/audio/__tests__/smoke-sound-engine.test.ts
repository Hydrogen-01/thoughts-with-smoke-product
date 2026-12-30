import { describe, it, expect, beforeEach } from 'vitest';
import { smokeSound } from '../smoke-sound-engine';

describe('SmokeSoundEngine', () => {
  beforeEach(() => {
    window.localStorage?.clear?.();
    smokeSound.setEnabled(true);
  });

  it('toggles sound enabled state cleanly', () => {
    expect(smokeSound.isEnabled()).toBe(true);
    expect(smokeSound.toggle()).toBe(false);
    expect(smokeSound.isEnabled()).toBe(false);
    expect(smokeSound.toggle()).toBe(true);
    expect(smokeSound.isEnabled()).toBe(true);
  });

  it('safely no-ops procedural sound triggers when Web Audio is unavailable', () => {
    expect(() => smokeSound.playPackSlide()).not.toThrow();
    expect(() => smokeSound.playLighterSparkAndFlame()).not.toThrow();
    expect(() => smokeSound.playPencilScratch('stroke')).not.toThrow();
    expect(() => smokeSound.playPencilScratch('erase')).not.toThrow();
    expect(() => smokeSound.playAshStub()).not.toThrow();
  });
});
