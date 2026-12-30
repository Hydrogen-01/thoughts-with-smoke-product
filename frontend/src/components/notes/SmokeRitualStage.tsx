import { useState, useEffect, useRef, useCallback } from 'react';
import {
  Check,
  Loader2,
  AlertCircle,
  CircleDot,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CigaretteBurnBar } from './CigaretteBurnBar';
import { FirstPersonHandCigarette } from './FirstPersonHandCigarette';
import { SmokeRitualShowcase, type RitualPhase } from './SmokeRitualShowcase';
import { getErrorMessage, type AutosaveStatus } from './utils';
import { smokeSound } from '@/lib/audio/smoke-sound-engine';
import type { Category, NoteWithRelations } from '@/lib/api/types';
import type { UpdateNoteRequest } from '@/lib/api/dto';

export interface ActiveRitualBannerProps {
  note: NoteWithRelations | null;
  phase: RitualPhase;
  categories: Category[];
  savedNotes: NoteWithRelations[];
  totalSavedCount: number;
  freshLeft: number;
  packCapacity: number;
  autosaveDebounceMs?: number;
  onPullNew: () => void;
  onRefillPack: () => void;
  onOpenNote: (note: NoteWithRelations) => void;
  onBrowseAshtray: () => void;
  onUpdateNote: (noteId: string, payload: UpdateNoteRequest) => Promise<NoteWithRelations | null>;
  onFinishAndAsh: () => void;
  onBurnChange?: (percent: number) => void;
}

/**
 * Full Single-Screen Smoke Ritual Stage:
 * - idle / pulling / lighting / ashing: displays the unified Gold Flake Reserve
 *   Cigarette Box AND Crystal Ashtray side-by-side with full animations.
 * - lit: displays the active writing composer with a live shrinking horizontal
 *   ribbed cigarette, glowing ember, curling smoke, real autosave, and Finish & Ash.
 */
export function ActiveRitualBanner({
  note,
  phase,
  categories,
  savedNotes,
  totalSavedCount,
  freshLeft,
  packCapacity,
  autosaveDebounceMs = 450,
  onPullNew,
  onRefillPack,
  onOpenNote,
  onBrowseAshtray,
  onUpdateNote,
  onFinishAndAsh,
  onBurnChange,
}: ActiveRitualBannerProps) {
  const isAshing = phase === 'ashing';
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [autosaveStatus, setAutosaveStatus] = useState<AutosaveStatus>('idle');
  const [autosaveError, setAutosaveError] = useState<string | null>(null);
  const [idleBurn, setIdleBurn] = useState(0);
  const [isInhaling, setIsInhaling] = useState(false);
  const [exhaleKey, setExhaleKey] = useState(0);

  const noteIdRef = useRef<string | null>(null);
  const debounceRef = useRef<number | null>(null);
  const inhaleTimerRef = useRef<number | null>(null);
  const lastPuffMsRef = useRef(0);
  const lastDrawSoundMsRef = useRef(0);
  const pendingRef = useRef<{ title: string; content: string } | null>(null);
  const savedRef = useRef<{ title: string; content: string }>({ title: '', content: '' });
  const inFlightRef = useRef(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (debounceRef.current !== null) window.clearTimeout(debounceRef.current);
      if (inhaleTimerRef.current !== null) window.clearTimeout(inhaleTimerRef.current);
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
    setIdleBurn(0);
    setIsInhaling(false);
    setExhaleKey(0);
    savedRef.current = { title: note.title, content: note.content };
    pendingRef.current = null;
    setAutosaveStatus('idle');
    setAutosaveError(null);
  }, [note?.id]);

  // Subtle slow smoldering burn while lit (even when pausing to think)
  useEffect(() => {
    if (!note || phase !== 'lit') return;
    const id = window.setInterval(() => {
      setIdleBurn((prev) => (prev >= 32 ? prev : Number((prev + 0.5).toFixed(1))));
    }, 2400);
    return () => window.clearInterval(id);
  }, [note?.id, phase]);

  // Responsive burn % driven by characters typed + subtle idle smolder
  // Even 1 short sentence visibly shrinks the paper shorter!
  const wordCount = content.trim().length > 0 ? content.trim().split(/\s+/).length : 0;
  const charCount = (title.trim() + ' ' + content.trim()).trim().length;
  const typingBurn = Math.min(88, Math.round((1 - Math.exp(-charCount / 110)) * 90));
  const burnPercent = note
    ? isAshing
      ? 100
      : Math.min(94, Math.max(6, Math.round(typingBurn + idleBurn)))
    : 0;

  const triggerSmokeDrag = useCallback(() => {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    // Natural breath cadence (~1.35s between inhale->exhale plumes)
    if (now - lastPuffMsRef.current < 1350) return;
    lastPuffMsRef.current = now;

    setIsInhaling(true);
    if (now - lastDrawSoundMsRef.current > 3600) {
      lastDrawSoundMsRef.current = now;
      smokeSound.playEmberDraw();
    }

    if (inhaleTimerRef.current !== null) window.clearTimeout(inhaleTimerRef.current);
    inhaleTimerRef.current = window.setTimeout(() => {
      if (!mountedRef.current) return;
      setIsInhaling(false);
      // Release soft billowing exhale smoke cloud & falling ash flake right after inhaling
      setExhaleKey((k) => k + 1);
    }, 420);
  }, []);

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

  const handleTapAsh = useCallback(() => {
    smokeSound.playTapAsh();
    setIsInhaling(true);
    setIdleBurn((prev) => Math.min(40, Number((prev + 1.5).toFixed(1))));
    if (inhaleTimerRef.current !== null) window.clearTimeout(inhaleTimerRef.current);
    inhaleTimerRef.current = window.setTimeout(() => {
      if (!mountedRef.current) return;
      setIsInhaling(false);
      setExhaleKey((k) => k + 1);
    }, 360);
  }, []);

  // Single-Screen Pack + Ashtray + Pull / Lighter / Ash Choreography
  if (!note || phase !== 'lit') {
    return (
      <SmokeRitualShowcase
        phase={phase}
        freshLeft={freshLeft}
        packCapacity={packCapacity}
        savedNotes={savedNotes}
        totalSavedCount={totalSavedCount}
        onPullNew={onPullNew}
        onRefillPack={onRefillPack}
        onOpenNote={onOpenNote}
        onBrowseAshtray={onBrowseAshtray}
      />
    );
  }

  // Active First-Person Writer Perspective: Antique Manuscript Page + Hand Holding Lit Cigarette!
  return (
    <section
      data-testid="lit-note-composer"
      className={`relative overflow-visible rounded-3xl p-3 sm:p-5 detective-desk-surface-light dark:detective-desk-surface-dark border border-[#7c5328]/45 dark:border-[#c99242]/28 transition-all ${
        isAshing ? 'animate-stub-to-ash opacity-90' : ''
      }`}
    >
      {/* Top Bar Floating Above the Antique Page */}
      <div className="relative z-20 flex flex-wrap items-center justify-between gap-3 px-2 pb-3">
        <div className="flex items-center gap-2.5">
          <span className="relative flex h-2.5 w-2.5">
            {!isAshing && (
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-orange-400 opacity-75" />
            )}
            <span
              className={`relative inline-flex rounded-full h-2.5 w-2.5 ${
                isAshing ? 'bg-[#7a736c]' : isInhaling ? 'bg-[#ffb703]' : 'bg-orange-500'
              }`}
            />
          </span>
          <span className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#3a220d] dark:text-brand-gold-light font-semibold">
            {isAshing
              ? 'Stubbing out into ashtray...'
              : isInhaling
                ? 'Inhaling · ember glowing...'
                : `Smoking · ${wordCount} words · ${burnPercent}% burned`}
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
            className="h-8 px-2.5 rounded-lg bg-[#f4e8ce]/85 dark:bg-[#1a1009]/80 border border-[#7c5328]/40 dark:border-brand-gold/30 text-xs font-mono text-[#2b1e12] dark:text-[#f0e6d2] focus:outline-hidden"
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
            className="h-8 px-3.5 rounded-xl crimson-ribbon hover:brightness-110 text-brand-ivory font-semibold text-xs gap-1.5 shadow-md"
          >
            <CircleDot className="w-3.5 h-3.5 text-brand-gold-light" />
            <span>{isAshing ? 'Ashed' : 'Finish & Ash'}</span>
          </Button>
        </div>
      </div>

      {/* Desk Composition: Antique Manuscript Page + Foreground First-Person Hand Holding Lit Cigarette */}
      <div className="relative flex items-end justify-center pt-1 pb-2">
        {/* Authentic Antique Book / Manuscript Page (inspired by uploaded PREFACE image) */}
        <article className="relative z-10 w-full max-w-[660px] manuscript-parchment rounded-[4px] sm:rounded-[6px] px-7 sm:px-14 pt-9 sm:pt-12 pb-8 sm:pb-10 text-[#2b1e12] border border-[#8e6638]/50">
          {/* Subtle top & bottom vintage hairline ornaments */}
          <div className="pointer-events-none flex items-center justify-center gap-3 mb-3 opacity-55" aria-hidden="true">
            <span className="h-px w-10 bg-[#4e3419]" />
            <span className="w-1 h-1 rounded-full bg-[#4e3419]" />
            <span className="h-px w-10 bg-[#4e3419]" />
          </div>

          {/* Centered Wide-Tracked Antique Header Title (like P R E F A C E .) */}
          <input
            type="text"
            value={title}
            readOnly={isAshing}
            onKeyDown={(e) => {
              if (e.key === 'Backspace' || e.key === 'Delete') {
                smokeSound.playPencilScratch('erase');
              } else if (e.key.length === 1 || e.key === 'Enter') {
                smokeSound.playPencilScratch('stroke');
              }
            }}
            onChange={(e) => {
              setTitle(e.target.value);
              scheduleSave(e.target.value, content);
              triggerSmokeDrag();
            }}
            placeholder="P R E F A C E ."
            aria-label="Lit note title"
            data-testid="lit-note-title-input"
            autoFocus
            className="w-full text-center bg-transparent font-manuscript font-semibold text-2xl sm:text-[28px] uppercase tracking-[0.26em] text-[#281a0e] placeholder:text-[#6f5232]/45 caret-[#8b211d] focus:outline-hidden mb-5"
          />

          {/* Compact Burn Gauge Strip tucked subtly along the page margin */}
          <div className="mb-6 opacity-90">
            <CigaretteBurnBar
              burnPercent={burnPercent}
              isLit={!isAshing}
              isInhaling={isInhaling}
              isAshing={isAshing}
              exhaleKey={exhaleKey}
              compact={true}
              onTapAsh={handleTapAsh}
            />
          </div>

          {/* Antique Sepia-Ink Serif Manuscript Body */}
          <textarea
            value={content}
            readOnly={isAshing}
            onKeyDown={(e) => {
              if (e.key === 'Backspace' || e.key === 'Delete') {
                smokeSound.playPencilScratch('erase');
              } else if (e.key.length === 1 || e.key === 'Enter') {
                smokeSound.playPencilScratch('stroke');
              }
            }}
            onChange={(e) => {
              setContent(e.target.value);
              scheduleSave(title, e.target.value);
              triggerSmokeDrag();
            }}
            rows={7}
            placeholder="Begin writing here in ink… the smoke curls upward, and the cigarette grows shorter with every thought that takes shape on this page."
            aria-label="Lit note content"
            data-testid="lit-note-content-input"
            className="w-full min-h-[200px] bg-transparent font-manuscript text-[18px] sm:text-[19px] leading-[1.72] tracking-[0.01em] text-[#2a1d11] placeholder:italic placeholder:text-[#6c4f31]/55 caret-[#8b211d] resize-y focus:outline-hidden pr-0 laptop:pr-14"
          />

          {/* Page Folio Footer (just like the bottom catchword "a 3 / As" in vintage books!) */}
          <div className="mt-5 pt-3 border-t border-[#6e4b26]/25 flex flex-wrap items-center justify-between gap-2 text-xs font-manuscript italic text-[#543b22]">
            <div>
              {autosaveStatus === 'saving' && (
                <span className="inline-flex items-center gap-1.5 text-[#7a4b12] font-semibold">
                  <Loader2 className="w-3 h-3 animate-spin" /> Inscribing...
                </span>
              )}
              {autosaveStatus === 'saved' && (
                <span className="inline-flex items-center gap-1 text-[#2c5e34] font-semibold">
                  <Check className="w-3 h-3" /> Saved on page
                </span>
              )}
              {autosaveStatus === 'unsaved' && <span>Ink drying...</span>}
              {autosaveStatus === 'error' && (
                <span className="inline-flex items-center gap-1.5 text-[#8f1d1b] font-sans not-italic">
                  <AlertCircle className="w-3.5 h-3.5" />
                  <span>{autosaveError}</span>
                  <button type="button" onClick={() => void flushSave()} className="underline font-semibold">
                    Retry
                  </button>
                </span>
              )}
              {autosaveStatus === 'idle' && <span>Ready for ink · tap ember to ash</span>}
            </div>
            <span className="tracking-[0.14em] uppercase not-italic font-mono text-[10px] text-[#5e4326]/85">
              f. 1 · {burnPercent}% smoked
            </span>
          </div>
        </article>

        {/* Foreground First-Person Hand Holding Lit Cigarette (angled bottom-right) */}
        <div className="hidden md:block absolute -right-4 sm:-right-6 -bottom-6 sm:-bottom-8 z-30 pointer-events-none">
          <FirstPersonHandCigarette
            burnPercent={burnPercent}
            isInhaling={isInhaling}
            isAshing={isAshing}
            exhaleKey={exhaleKey}
            onTapAsh={handleTapAsh}
          />
        </div>
      </div>
    </section>
  );
}
