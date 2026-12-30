import { useEffect, useState } from 'react';
import { Music, VolumeX } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { detectiveBgm } from '@/lib/audio/detective-bgm-engine';

export interface BgmToggleProps {
  className?: string;
}

/**
 * Dedicated mute/unmute toggle for the detective noir ambient background music.
 * Independent of the SFX SoundToggle (lighter/fire/pencil).
 */
export function BgmToggle({ className = '' }: BgmToggleProps) {
  const [enabled, setEnabled] = useState(() => detectiveBgm.isEnabled());
  const [playing, setPlaying] = useState(() => detectiveBgm.isPlaying());

  useEffect(() => {
    detectiveBgm.installAutoStart();
    const unsub = detectiveBgm.subscribe(() => {
      setEnabled(detectiveBgm.isEnabled());
      setPlaying(detectiveBgm.isPlaying());
    });
    return unsub;
  }, []);

  const handleToggle = () => {
    const next = detectiveBgm.toggle();
    setEnabled(next);
  };

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      onClick={handleToggle}
      data-testid="bgm-toggle-button"
      aria-label={enabled ? 'Mute detective background music' : 'Play detective background music'}
      title={enabled ? 'Detective BGM on (auto-ducks on SFX)' : 'Detective BGM muted'}
      className={`relative h-9 w-9 p-0 text-muted-foreground hover:text-foreground hover:bg-muted ${className}`}
    >
      {enabled ? (
        <>
          <Music className="h-[1.05rem] w-[1.05rem] text-brand-gold-deep dark:text-brand-gold" />
          {playing && (
            <span
              className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-brand-crimson animate-pulse"
              aria-hidden="true"
            />
          )}
        </>
      ) : (
        <VolumeX className="h-[1.05rem] w-[1.05rem] opacity-70" />
      )}
    </Button>
  );
}
