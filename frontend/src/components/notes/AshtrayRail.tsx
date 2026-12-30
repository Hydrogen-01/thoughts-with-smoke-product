import { Flame, CircleDot } from 'lucide-react';
import type { NoteWithRelations } from '@/lib/api/types';

export interface AshtrayRailProps {
  notes: NoteWithRelations[];
  freshLeft: number;
  onSelectNote: (note: NoteWithRelations) => void;
  onPullNew: () => void;
}

/**
 * Right vertical rail inspired by the reference dashboard's sleek avatar rail:
 * displays circular smoked-butt medallions for saved notes in the ashtray.
 */
export function AshtrayRail({ notes, freshLeft, onSelectNote, onPullNew }: AshtrayRailProps) {
  const recentButts = notes.slice(0, 6);

  return (
    <aside
      aria-label="Ashtray saved thoughts"
      className="hidden desktop:flex flex-col items-center gap-4 w-[72px] shrink-0 py-4 rounded-3xl border border-brand-gold/15 bg-card/65 backdrop-blur-xl h-fit sticky top-24 shadow-[0_20px_44px_-24px_rgba(0,0,0,0.65)]"
    >
      {/* Top: Fresh Pack Quick Button */}
      <button
        type="button"
        onClick={onPullNew}
        title={`New Cigarette (${freshLeft} left)`}
        aria-label="Pull a new cigarette"
        className="w-11 h-11 rounded-2xl gold-foil-surface hover:brightness-105 flex items-center justify-center shadow-md border border-brand-gold-light/50 transition-transform hover:scale-105"
      >
        <Flame className="w-5 h-5 text-brand-crimson fill-brand-crimson/70" />
      </button>

      <div className="w-7 h-[1px] bg-brand-gold/20" aria-hidden="true" />

      {/* Ashtray Saved Butt Medallions */}
      <div className="flex flex-col items-center gap-3">
        <span className="text-[9px] font-mono uppercase tracking-[0.16em] text-muted-foreground">
          Ash
        </span>
        {recentButts.length === 0 ? (
          <div className="w-10 h-10 rounded-full border border-dashed border-brand-gold/30 flex items-center justify-center text-muted-foreground/60">
            <CircleDot className="w-4 h-4" />
          </div>
        ) : (
          recentButts.map((note) => {
            const label = note.title || 'Untitled Note';
            const initials = label.slice(0, 2).toUpperCase();
            return (
              <button
                key={note.id}
                type="button"
                onClick={() => onSelectNote(note)}
                title={label}
                aria-label={`Open saved note: ${label}`}
                className="group relative w-11 h-11 rounded-full border-2 border-brand-gold/35 hover:border-brand-gold bg-background/80 flex flex-col items-center justify-center overflow-hidden shadow-md transition-all hover:scale-110"
              >
                {/* Mini cork tip top arc inside the medallion */}
                <span className="absolute top-0 inset-x-0 h-2.5 cork-tip-band opacity-90" aria-hidden="true" />
                <span className="relative z-10 mt-1.5 font-serif font-bold text-[13px] text-foreground tracking-wide">
                  {initials}
                </span>
                {/* Subtle ash indicator dot */}
                <span
                  className={`absolute bottom-1 right-1 w-2 h-2 rounded-full border border-background ${
                    note.is_pinned ? 'bg-brand-crimson' : 'bg-[#8f877f]'
                  }`}
                  aria-hidden="true"
                />
              </button>
            );
          })
        )}
      </div>
    </aside>
  );
}
