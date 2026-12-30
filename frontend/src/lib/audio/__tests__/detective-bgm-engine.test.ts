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

  it('ducks detective BGM when fire, pack, pencil, ash, tap-ash, or ashtray sound effects trigger', () => {
    const duckSpy = vi.spyOn(detectiveBgm, 'duck');

    smokeSound.playPackSlide();
    expect(duckSpy).toHaveBeenCalledWith(560, 0.36);

    smokeSound.playLighterSparkAndFlame();
    expect(duckSpy).toHaveBeenCalledWith(1250, 0.22);

    smokeSound.playAshStub();
    expect(duckSpy).toHaveBeenCalledWith(700, 0.3);

    smokeSound.playPencilScratch('stroke');
    expect(duckSpy).toHaveBeenCalledWith(280, 0.52);

    smokeSound.playAshtrayOpen();
    expect(duckSpy).toHaveBeenCalledWith(460, 0.45);

    smokeSound.playPaperRustle();
    expect(duckSpy).toHaveBeenCalledWith(320, 0.5);

    smokeSound.playTapAsh();
    expect(duckSpy).toHaveBeenCalledWith(440, 0.4);

    duckSpy.mockRestore();
  });

  it('persists rain layer and volume sliders safely', () => {
    expect(detectiveBgm.isRainEnabled()).toBe(false);
    expect(detectiveBgm.toggleRain()).toBe(true);
    expect(detectiveBgm.isRainEnabled()).toBe(true);
    detectiveBgm.toggleRain();

    detectiveBgm.setVolume(0.4);
    expect(detectiveBgm.getVolume()).toBe(0.4);

    smokeSound.setVolume(0.6);
    expect(smokeSound.getVolume()).toBe(0.6);
  });
});
