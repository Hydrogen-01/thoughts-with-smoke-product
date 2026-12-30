import { useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { smokeSound } from '@/lib/audio/smoke-sound-engine';

export interface SoundToggleProps {
  className?: string;
}

/**
 * Clean mute/unmute toggle for procedural lighter, fire, and pencil-on-paper sound effects.
 */
export function SoundToggle({ className = '' }: SoundToggleProps) {
  const [enabled, setEnabled] = useState(() => smokeSound.isEnabled());

  const handleToggle = () => {
    const next = smokeSound.toggle();
    setEnabled(next);
    if (next) {
      smokeSound.playPencilScratch('stroke');
    }
  };

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      onClick={handleToggle}
      data-testid="sound-toggle-button"
      aria-label={enabled ? 'Mute sound effects' : 'Enable sound effects'}
      title={enabled ? 'Sound effects on (fire & pencil)' : 'Sound effects muted'}
      className={`h-9 w-9 p-0 text-muted-foreground hover:text-foreground hover:bg-muted ${className}`}
    >
      {enabled ? (
        <Volume2 className="h-[1.1rem] w-[1.1rem] text-primary" />
      ) : (
        <VolumeX className="h-[1.1rem] w-[1.1rem]" />
      )}
    </Button>
  );
}
