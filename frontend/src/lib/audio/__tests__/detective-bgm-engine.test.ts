import { describe, it, expect, beforeEach, vi } from 'vitest';
import { detectiveBgm } from '../detective-bgm-engine';
import { smokeSound } from '../smoke-sound-engine';

describe('DetectiveBgmEngine & Sidechain Ducking', () => {
  beforeEach(() => {
    window.localStorage?.clear?.();
    detectiveBgm.setEnabled(true);
    smokeSound.setEnabled(true);
  });

  it('toggles BGM enabled state cleanly', () => {
    expect(detectiveBgm.isEnabled()).toBe(true);
    expect(detectiveBgm.toggle()).toBe(false);
    expect(detectiveBgm.isEnabled()).toBe(false);
    expect(detectiveBgm.toggle()).toBe(true);
    expect(detectiveBgm.isEnabled()).toBe(true);
  });

  it('ducks detective BGM when fire, pack, pencil, or ash sound effects trigger', () => {
    const duckSpy = vi.spyOn(detectiveBgm, 'duck');

    smokeSound.playPackSlide();
    expect(duckSpy).toHaveBeenCalledWith(560, 0.36);

    smokeSound.playLighterSparkAndFlame();
    expect(duckSpy).toHaveBeenCalledWith(1250, 0.22);

    smokeSound.playAshStub();
    expect(duckSpy).toHaveBeenCalledWith(700, 0.3);

    smokeSound.playPencilScratch('stroke');
    expect(duckSpy).toHaveBeenCalledWith(280, 0.52);

    duckSpy.mockRestore();
  });
});
