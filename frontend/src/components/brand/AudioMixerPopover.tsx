import { useEffect, useRef, useState } from 'react';
import { SlidersHorizontal, Music, Flame, CloudRain, Volume2, VolumeX } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { detectiveBgm } from '@/lib/audio/detective-bgm-engine';
import { smokeSound } from '@/lib/audio/smoke-sound-engine';

export interface AudioMixerPopoverProps {
  className?: string;
}

/**
 * Sleek Gold-Flake Audio Mixer Popover giving independent volume & mute control for:
 * - Master Mute All / Unmute All (BGM + SFX + Midnight Rain together in one click!)
 * - Detective Noir BGM (with auto-duck indicator)
 * - Sound Effects (lighter, fire, pack slide, pencil, tap-ash)
 * - Optional Midnight Rain ambience layer
 */
export function AudioMixerPopover({ className = '' }: AudioMixerPopoverProps) {
  const [open, setOpen] = useState(false);
  const [bgmOn, setBgmOn] = useState(() => detectiveBgm.isEnabled());
  const [bgmPlaying, setBgmPlaying] = useState(() => detectiveBgm.isPlaying());
  const [bgmVol, setBgmVol] = useState(() => detectiveBgm.getVolume());
  const [rainOn, setRainOn] = useState(() => detectiveBgm.isRainEnabled());
  const [rainVol, setRainVol] = useState(() => detectiveBgm.getRainVolume());
  const [sfxOn, setSfxOn] = useState(() => smokeSound.isEnabled());
  const [sfxVol, setSfxVol] = useState(() => smokeSound.getVolume());
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    detectiveBgm.installAutoStart();
    const unsub = detectiveBgm.subscribe(() => {
      setBgmOn(detectiveBgm.isEnabled());
      setBgmPlaying(detectiveBgm.isPlaying());
      setBgmVol(detectiveBgm.getVolume());
      setRainOn(detectiveBgm.isRainEnabled());
      setRainVol(detectiveBgm.getRainVolume());
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const anyEnabled = bgmOn || sfxOn || rainOn;
  const anyActive = (bgmOn && bgmPlaying) || rainOn;

  const handleToggleAll = () => {
    if (anyEnabled) {
      // One click silences every channel (BGM, Rain & all SFX)
      detectiveBgm.setEnabled(false);
      detectiveBgm.setRainEnabled(false);
      smokeSound.setEnabled(false);
      setSfxOn(false);
    } else {
      // One click restores BGM, SFX & Rain cleanly
      detectiveBgm.setEnabled(true);
      detectiveBgm.setRainEnabled(true);
      smokeSound.setEnabled(true);
      setSfxOn(true);
    }
  };

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={() => setOpen((o) => !o)}
        data-testid="audio-mixer-trigger"
        aria-expanded={open}
        aria-label="Open audio mixer"
        title="Audio mixer (Master mute, Detective BGM, SFX & Rain)"
        className="relative h-9 w-9 p-0 text-muted-foreground hover:text-foreground hover:bg-muted"
      >
        {anyEnabled ? (
          <SlidersHorizontal className="h-[1.05rem] w-[1.05rem] text-brand-gold-deep dark:text-brand-gold" />
        ) : (
          <VolumeX className="h-[1.05rem] w-[1.05rem] opacity-70" />
        )}
        {anyActive && (
          <span
            className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-brand-crimson animate-pulse"
            aria-hidden="true"
          />
        )}
      </Button>

      {open && (
        <div
          role="dialog"
          aria-label="Atmosphere mixer"
          data-testid="audio-mixer-popover"
          className="absolute right-0 top-11 z-50 w-72 rounded-2xl border border-brand-gold/35 bg-popover/95 backdrop-blur-xl p-4 shadow-2xl space-y-4 animate-scale-in origin-top-right"
        >
          <div className="flex items-center justify-between border-b border-border/60 pb-2.5 gap-2">
            <div>
              <p className="font-serif font-bold text-base text-foreground leading-none">
                Atmosphere Mixer
              </p>
              <p className="text-[10px] font-mono text-muted-foreground mt-1">
                BGM ducks smoothly during SFX
              </p>
            </div>
            <button
              type="button"
              onClick={handleToggleAll}
              data-testid="master-mute-all-button"
              aria-label={anyEnabled ? 'Mute all sounds' : 'Unmute all sounds'}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-mono font-semibold border transition-colors shrink-0 ${
                anyEnabled
                  ? 'border-brand-gold/35 bg-card text-foreground hover:border-destructive/50 hover:text-destructive'
                  : 'border-brand-gold/45 bg-brand-gold/15 text-brand-gold-deep dark:text-brand-gold-light'
              }`}
            >
              {anyEnabled ? (
                <>
                  <VolumeX className="w-3 h-3" />
                  <span>Mute all</span>
                </>
              ) : (
                <>
                  <Volume2 className="w-3 h-3" />
                  <span>Unmute all</span>
                </>
              )}
            </button>
          </div>

          {/* Detective BGM Row */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => detectiveBgm.toggle()}
                data-testid="bgm-toggle-button"
                className="inline-flex items-center gap-2 text-xs font-medium text-foreground hover:text-brand-gold-deep dark:hover:text-brand-gold transition-colors"
              >
                <Music className="w-3.5 h-3.5 text-brand-gold-deep dark:text-brand-gold" />
                <span>Detective BGM</span>
              </button>
              <button
                type="button"
                onClick={() => detectiveBgm.toggle()}
                aria-label={bgmOn ? 'Mute BGM' : 'Unmute BGM'}
                className="p-1 rounded-md text-muted-foreground hover:text-foreground"
              >
                {bgmOn ? <Volume2 className="w-3.5 h-3.5 text-primary" /> : <VolumeX className="w-3.5 h-3.5" />}
              </button>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.02}
              value={bgmVol}
              disabled={!bgmOn}
              onChange={(e) => detectiveBgm.setVolume(Number(e.target.value))}
              aria-label="Detective BGM volume"
              className="w-full h-1.5 accent-[#D89124] cursor-pointer disabled:opacity-40"
            />
          </div>

          {/* Sound Effects Row */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => {
                  const next = smokeSound.toggle();
                  setSfxOn(next);
                  if (next) smokeSound.playTapAsh();
                }}
                data-testid="sound-toggle-button"
                className="inline-flex items-center gap-2 text-xs font-medium text-foreground hover:text-brand-gold-deep dark:hover:text-brand-gold transition-colors"
              >
                <Flame className="w-3.5 h-3.5 text-brand-crimson" />
                <span>Fire &amp; Pencil SFX</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const next = smokeSound.toggle();
                  setSfxOn(next);
                }}
                aria-label={sfxOn ? 'Mute SFX' : 'Unmute SFX'}
                className="p-1 rounded-md text-muted-foreground hover:text-foreground"
              >
                {sfxOn ? <Volume2 className="w-3.5 h-3.5 text-primary" /> : <VolumeX className="w-3.5 h-3.5" />}
              </button>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.02}
              value={sfxVol}
              disabled={!sfxOn}
              onChange={(e) => {
                const v = Number(e.target.value);
                setSfxVol(v);
                smokeSound.setVolume(v);
              }}
              aria-label="Sound effects volume"
              className="w-full h-1.5 accent-[#A62422] cursor-pointer disabled:opacity-40"
            />
          </div>

          {/* Midnight Rain Layer */}
          <div className="space-y-1.5 pt-1 border-t border-border/50">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => detectiveBgm.toggleRain()}
                data-testid="rain-toggle-button"
                className="inline-flex items-center gap-2 text-xs font-medium text-foreground hover:text-brand-gold-deep dark:hover:text-brand-gold transition-colors"
              >
                <CloudRain className="w-3.5 h-3.5 text-brand-gold-deep dark:text-brand-gold-light" />
                <span>Midnight Rain</span>
              </button>
              <span
                className={`text-[10px] font-mono px-1.5 py-0.5 rounded-md ${
                  rainOn
                    ? 'bg-brand-gold/20 text-brand-gold-deep dark:text-brand-gold font-semibold'
                    : 'text-muted-foreground'
                }`}
              >
                {rainOn ? 'On' : 'Off'}
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.02}
              value={rainVol}
              disabled={!rainOn}
              onChange={(e) => detectiveBgm.setRainVolume(Number(e.target.value))}
              aria-label="Midnight rain volume"
              className="w-full h-1.5 accent-[#D89124] cursor-pointer disabled:opacity-40"
            />
          </div>
        </div>
      )}
    </div>
  );
}
