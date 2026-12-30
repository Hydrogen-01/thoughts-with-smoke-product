import { useState, useEffect, useRef, useCallback } from 'react';
import {
  Flame,
  Check,
  Loader2,
  AlertCircle,
  CircleDot,
  Sparkles,
  RotateCw,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CigaretteBurnBar } from './CigaretteBurnBar';
import { getErrorMessage, type AutosaveStatus } from './utils';
import type { Category, NoteWithRelations } from '@/lib/api/types';
import type { UpdateNoteRequest } from '@/lib/api/dto';

export interface ActiveRitualBannerProps {
  note: NoteWithRelations | null;
  categories: Category[];
  freshLeft: number;
  packCapacity: number;
  isAshing: boolean;
  autosaveDebounceMs?: number;
  onPullNew: () => void;
  onRefillPack: () => void;
  onUpdateNote: (noteId: string, payload: UpdateNoteRequest) => Promise<NoteWithRelations | null>;
  onFinishAndAsh: () => void;
  onBurnChange?: (percent: number) => void;
}

/**
 * Refined, ultra-clean Hero Banner inspired directly by the reference bento dashboard:
 * - Idle state: sleek editorial "Gold Flake Reserve" banner inviting you to pull a fresh cigarette.
 * - Lit state: live horizontal ribbed cigarette that visibly SHRINKS as you type words,
 *   with glowing ember, curling smoke, real autosave, and Finish & Ash -> ashtray animation!
 */
export function ActiveRitualBanner({
  note,
  categories,
  freshLeft,
  packCapacity,
  isAshing,
  autosaveDebounceMs = 450,
  onPullNew,
  onRefillPack,
  onUpdateNote,
  onFinishAndAsh,
  onBurnChange,
}: ActiveRitualBannerProps) {
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [autosaveStatus, setAutosaveStatus] = useState<AutosaveStatus>('idle');
  const [autosaveError, setAutosaveError] = useState<string | null>(null);

  const noteIdRef = useRef<string | null>(null);
  const debounceRef = useRef<number | null>(null);
  const pendingRef = useRef<{ title: string; content: string } | null>(null);
  const savedRef = useRef<{ title: string; content: string }>({ title: '', content: '' });
  const inFlightRef = useRef(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (debounceRef.current !== null) window.clearTimeout(debounceRef.current);
    };
  }, []);

  useEffect(() => {
    if (!note) {
      noteIdRef.current = null;
      return;
    }
    noteIdRef.current = note.id;
    setTitle(note.title === 'Untitled Thought' ? '' : note.title);
    setContent(note.content);
    setCategoryId(note.category_id);
    savedRef.current = { title: note.title, content: note.content };
    pendingRef.current = null;
    setAutosaveStatus('idle');
    setAutosaveError(null);
  }, [note?.id]);

  // Compute realistic burn % from words written (starts gently at 12% once lit, reaches 95% around 160 words)
  const wordCount = content.trim().length > 0 ? content.trim().split(/\s+/).length : 0;
  const burnPercent = note ? (isAshing ? 100 : Math.min(96, 12 + Math.round((wordCount / 160) * 84))) : 0;

  useEffect(() => {
    onBurnChange?.(burnPercent);
  }, [burnPercent, onBurnChange]);

  const flushSave = useCallback(async () => {
    const id = noteIdRef.current;
    if (!id || !pendingRef.current || inFlightRef.current) return;
    if (debounceRef.current !== null) {
      window.clearTimeout(debounceRef.current);
      debounceRef.current = null;
    }
    const draft = pendingRef.current;
    if (draft.title === savedRef.current.title && draft.content === savedRef.current.content) {
      pendingRef.current = null;
      return;
    }

    inFlightRef.current = true;
    pendingRef.current = null;
    let didError = false;
    setAutosaveStatus('saving');
    setAutosaveError(null);

    try {
      await onUpdateNote(id, { title: draft.title, content: draft.content });
      if (!mountedRef.current) return;
      savedRef.current = draft;
      if (!pendingRef.current) setAutosaveStatus('saved');
    } catch (err) {
      didError = true;
      if (!mountedRef.current) return;
      pendingRef.current = draft;
      setAutosaveStatus('error');
      setAutosaveError(getErrorMessage(err, 'Failed to save.'));
    } finally {
      inFlightRef.current = false;
      if (!didError && mountedRef.current && pendingRef.current) {
        void flushSave();
      }
    }
  }, [onUpdateNote]);

  const scheduleSave = useCallback(
    (nextTitle: string, nextContent: string) => {
      pendingRef.current = { title: nextTitle, content: nextContent };
      setAutosaveStatus('unsaved');
      if (debounceRef.current !== null) window.clearTimeout(debounceRef.current);
      debounceRef.current = window.setTimeout(() => {
        debounceRef.current = null;
        void flushSave();
      }, autosaveDebounceMs);
    },
    [autosaveDebounceMs, flushSave]
  );

  const handleFinish = async () => {
    if (pendingRef.current) {
      await flushSave();
    }
    onFinishAndAsh();
  };

  // Resting Hero Card — clean, atmospheric, zero cartoonish clutter
  if (!note) {
    return (
      <section
        data-testid="ritual-hero-banner"
        className="relative overflow-hidden rounded-3xl border border-brand-gold/20 bg-card/85 backdrop-blur-xl p-6 sm:p-7 shadow-[0_24px_56px_-26px_rgba(0,0,0,0.65)] min-h-[250px] flex flex-col justify-between"
      >
        {/* Dramatic warm Gold Flake sunset-ember atmospheric backdrop (light/dark calibrated) */}
        <div
          className="pointer-events-none absolute inset-0 dark:hidden"
          style={{
            background:
              'radial-gradient(ellipse 68% 85% at 90% 35%, rgba(216, 145, 36, 0.24), rgba(166, 36, 34, 0.08) 50%, transparent 76%)',
          }}
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute inset-0 hidden dark:block"
          style={{
            background:
              'radial-gradient(ellipse 68% 85% at 88% 38%, rgba(224, 155, 56, 0.34), rgba(166, 36, 34, 0.16) 46%, transparent 74%), linear-gradient(115deg, rgba(24, 16, 12, 0.45) 0%, transparent 65%)',
          }}
          aria-hidden="true"
        />

        {/* Delicate rising smoke plume right side */}
        <div
          className="pointer-events-none absolute right-14 bottom-0 w-44 h-64 rounded-full bg-gradient-to-t from-brand-gold-light/20 via-white/10 to-transparent blur-3xl animate-smoke-rise"
          aria-hidden="true"
        />

        <div className="relative z-10 flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold crimson-ribbon text-brand-ivory shadow-sm">
            <Sparkles className="w-3 h-3 text-brand-gold-light" />
            <span>Gold Reserve</span>
          </span>
          <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-mono bg-brand-gold/15 border border-brand-gold/35 text-brand-gold-deep dark:bg-background/55 dark:border-brand-gold/25 dark:text-brand-gold-light font-semibold">
            {freshLeft}/{packCapacity} fresh in pack
          </span>
        </div>

        <div className="relative z-10 my-4 max-w-lg space-y-2">
          <h2 className="font-serif font-bold text-3xl sm:text-4xl tracking-wide text-foreground leading-[1.08]">
            New thoughts, <span className="italic text-brand-gold-deep dark:text-brand-gold">new cigarette.</span>
          </h2>
          <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
            Old thoughts rest as smoked butts in the ashtray. Draw a fresh cigarette to begin writing — watch it burn shorter as your words take shape.
          </p>
        </div>

        {/* Resting realistic horizontal cigarette visual + primary CTA */}
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center gap-4">
          {freshLeft > 0 ? (
            <Button
              type="button"
              onClick={onPullNew}
              data-testid="pull-and-light-button"
              className="h-10 px-5 rounded-xl gold-foil-surface hover:brightness-105 text-[#241607] border border-brand-gold-light/50 font-bold text-xs gap-2 shrink-0 shadow-md"
            >
              <Flame className="w-4 h-4 text-brand-crimson fill-brand-crimson/70" />
              <span>Pull &amp; Light</span>
            </Button>
          ) : (
            <Button
              type="button"
              onClick={onRefillPack}
              data-testid="refill-pack-button"
              className="h-10 px-5 rounded-xl gold-foil-surface hover:brightness-105 text-[#241607] border border-brand-gold-light/50 font-bold text-xs gap-2 shrink-0 shadow-md"
            >
              <RotateCw className="w-4 h-4" />
              <span>Open Fresh Pack</span>
            </Button>
          )}

          <div className="flex-1 max-w-md pt-1">
            <CigaretteBurnBar burnPercent={0} isLit={false} compact={false} />
          </div>
        </div>
      </section>
    );
  }

  // Active Lit & Burning Hero Composer — cigarette physically shrinks as you type!
  return (
    <section
      data-testid="lit-note-composer"
      className={`relative overflow-hidden rounded-3xl border border-brand-gold/40 bg-card/90 ribbed-paper backdrop-blur-xl shadow-[0_24px_56px_-22px_rgba(0,0,0,0.7)] transition-all ${
        isAshing ? 'animate-stub-to-ash opacity-90' : ''
      }`}
    >
      <div className="h-2 w-full cork-tip-band" aria-hidden="true" />
      <div className="h-[2px] w-full crimson-ribbon" aria-hidden="true" />

      <div className="p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="relative flex h-2.5 w-2.5">
              {!isAshing && (
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-orange-400 opacity-75" />
              )}
              <span
                className={`relative inline-flex rounded-full h-2.5 w-2.5 ${
                  isAshing ? 'bg-[#7a736c]' : 'bg-orange-500'
                }`}
              />
            </span>
            <span className="text-[11px] font-mono uppercase tracking-[0.16em] text-brand-gold-deep dark:text-brand-gold font-semibold">
              {isAshing ? 'Stubbing out into ashtray...' : `Lit & Burning · ${wordCount} words`}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <select
              value={categoryId ?? ''}
              disabled={isAshing}
              onChange={(e) => {
                const next = e.target.value === '' ? null : e.target.value;
                setCategoryId(next);
                if (noteIdRef.current) {
                  void onUpdateNote(noteIdRef.current, { category_id: next });
                }
              }}
              aria-label="Note category"
              className="h-8 px-2.5 rounded-lg bg-background/60 border border-brand-gold/25 text-xs font-mono text-foreground focus:outline-hidden"
            >
              <option value="">Uncategorized</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>

            <Button
              type="button"
              size="sm"
              disabled={isAshing}
              onClick={() => void handleFinish()}
              data-testid="finish-and-ash-button"
              className="h-8 px-3.5 rounded-xl crimson-ribbon hover:brightness-110 text-brand-ivory font-semibold text-xs gap-1.5"
            >
              <CircleDot className="w-3.5 h-3.5 text-brand-gold-light" />
              <span>{isAshing ? 'Ashed' : 'Finish & Ash'}</span>
            </Button>
          </div>
        </div>

        {/* Live Shrinking Cigarette Burn Visualization */}
        <CigaretteBurnBar burnPercent={burnPercent} isLit={!isAshing} isAshing={isAshing} />

        <input
          type="text"
          value={title}
          readOnly={isAshing}
          onChange={(e) => {
            setTitle(e.target.value);
            scheduleSave(e.target.value, content);
          }}
          placeholder="Give this thought a title..."
          aria-label="Lit note title"
          data-testid="lit-note-title-input"
          autoFocus
          className="w-full bg-transparent font-serif font-bold text-2xl sm:text-3xl tracking-wide text-foreground placeholder:text-muted-foreground/50 focus:outline-hidden"
        />

        <textarea
          value={content}
          readOnly={isAshing}
          onChange={(e) => {
            setContent(e.target.value);
            scheduleSave(title, e.target.value);
          }}
          rows={4}
          placeholder="Write while it burns — the cigarette grows shorter with every thought..."
          aria-label="Lit note content"
          data-testid="lit-note-content-input"
          className="w-full bg-transparent text-[15px] leading-relaxed text-foreground placeholder:text-muted-foreground/50 resize-y focus:outline-hidden"
        />

        <div className="pt-2.5 border-t border-brand-gold/20 flex items-center justify-between text-xs font-mono text-muted-foreground">
          <div>
            {autosaveStatus === 'saving' && (
              <span className="inline-flex items-center gap-1.5 text-brand-gold-deep dark:text-brand-gold font-semibold">
                <Loader2 className="w-3 h-3 animate-spin" /> Saving...
              </span>
            )}
            {autosaveStatus === 'saved' && (
              <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-semibold">
                <Check className="w-3 h-3" /> Saved
              </span>
            )}
            {autosaveStatus === 'unsaved' && <span>Unsaved...</span>}
            {autosaveStatus === 'error' && (
              <span className="inline-flex items-center gap-1.5 text-destructive">
                <AlertCircle className="w-3.5 h-3.5" />
                <span>{autosaveError}</span>
                <button type="button" onClick={() => void flushSave()} className="underline font-semibold">
                  Retry
                </button>
              </span>
            )}
            {autosaveStatus === 'idle' && <span>Autosave ready</span>}
          </div>
          <span className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground/75">
            {burnPercent}% smoked
          </span>
        </div>
      </div>
    </section>
  );
}
