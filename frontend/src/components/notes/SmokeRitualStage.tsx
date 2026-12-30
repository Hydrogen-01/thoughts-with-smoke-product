import { useState, useEffect, useRef, useCallback } from 'react';
import {
  Check,
  Loader2,
  AlertCircle,
  CircleDot,
  Download,
  FileText,
  Image as ImageIcon,
  Maximize2,
  Minimize2,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { CigaretteBurnBar } from './CigaretteBurnBar';
import { FirstPersonHandCigarette } from './FirstPersonHandCigarette';
import { SmokeRitualShowcase, type RitualPhase } from './SmokeRitualShowcase';
import { getErrorMessage, type AutosaveStatus } from './utils';
import { smokeSound } from '@/lib/audio/smoke-sound-engine';
import { exportThoughtCardPng, exportSimpleWhiteDoc } from '@/lib/notes/export-thought-card';
import type { Category, NoteWithRelations } from '@/lib/api/types';
import type { UpdateNoteRequest } from '@/lib/api/dto';

const PAGE_CHAR_LIMIT = 1100;

function splitContentIntoPages(text: string): string[] {
  if (!text) return [''];
  const pages: string[] = [];
  let remaining = text;
  while (remaining.length > PAGE_CHAR_LIMIT) {
    // Prefer breaking at a paragraph or word boundary
    let breakIdx = remaining.lastIndexOf('\n', PAGE_CHAR_LIMIT);
    if (breakIdx < PAGE_CHAR_LIMIT * 0.5) {
      breakIdx = remaining.lastIndexOf(' ', PAGE_CHAR_LIMIT);
    }
    if (breakIdx < PAGE_CHAR_LIMIT * 0.4) {
      breakIdx = PAGE_CHAR_LIMIT;
    } else {
      breakIdx += 1;
    }
    pages.push(remaining.slice(0, breakIdx));
    remaining = remaining.slice(breakIdx);
  }
  pages.push(remaining);
  return pages;
}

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
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [currentPage, setCurrentPage] = useState(0);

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
    setIsFullscreen(false);
    setCurrentPage(0);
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

  // Escape exits pure fullscreen page mode + locks background scroll cleanly
  useEffect(() => {
    if (!isFullscreen) return;
    if (phase !== 'lit') {
      setIsFullscreen(false);
      return;
    }
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsFullscreen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isFullscreen, phase]);

  // Responsive burn % driven by words & characters typed + subtle idle smolder
  // Starts at 0% full-length cigarette and smoothly shrinks word-by-word in lockstep with hand & bar!
  const wordCount = content.trim().length > 0 ? content.trim().split(/\s+/).length : 0;
  const charCount = (title.trim() + ' ' + content.trim()).trim().length;
  const typingBurn =
    charCount === 0 ? 0 : Math.min(88, Math.round((1 - Math.exp(-charCount / 110)) * 90));
  const burnPercent = note
    ? isAshing
      ? 100
      : Math.min(94, Math.max(0, Math.round(typingBurn + idleBurn)))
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

  // Pure fullscreen mode: ONLY the torn antique manuscript page + multi-page flipbook nav
  const pages = splitContentIntoPages(content);
  const totalPages = pages.length;
  const safePageIndex = Math.min(currentPage, totalPages - 1);
  const activePageText = pages[safePageIndex] ?? '';

  const handlePageTextChange = (nextPageText: string) => {
    const updatedPages = [...pages];
    updatedPages[safePageIndex] = nextPageText;
    const merged = updatedPages.join('');
    setContent(merged);
    scheduleSave(title, merged);
    triggerSmokeDrag();
    // Auto-flip forward gently if user types past the end of the final page
    const newPages = splitContentIntoPages(merged);
    if (safePageIndex === totalPages - 1 && newPages.length > totalPages) {
      smokeSound.playPaperRustle();
      setCurrentPage(newPages.length - 1);
    }
  };

  if (isFullscreen) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Fullscreen manuscript page"
        data-testid="fullscreen-manuscript-overlay"
        className="fixed inset-0 z-[100] overflow-y-auto flex items-center justify-center p-4 sm:p-8 detective-desk-surface-light dark:detective-desk-surface-dark"
      >
        {/* Whisper-quiet floating exit button in top-right corner */}
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={() => setIsFullscreen(false)}
          data-testid="exit-page-fullscreen-button"
          title="Exit fullscreen (Esc)"
          aria-label="Exit fullscreen"
          className="fixed top-4 right-4 z-[110] h-9 w-9 rounded-full bg-background/60 backdrop-blur-md border border-brand-gold/30 text-foreground hover:bg-background/85"
        >
          <Minimize2 className="w-4 h-4" />
        </Button>

        {/* Only the torn antique manuscript page and its page number */}
        <div className="relative w-full max-w-[780px] my-auto manuscript-shadow-wrap">
          <article className="relative w-full min-h-[82vh] flex flex-col justify-between manuscript-parchment px-8 sm:px-16 pt-12 sm:pt-16 pb-10 sm:pb-12 text-[#2b1e12]">
            <div className="flex-1 flex flex-col">
              {/* Subtle top vintage hairline ornament */}
              <div className="pointer-events-none flex items-center justify-center gap-3 mb-4 opacity-55" aria-hidden="true">
                <span className="h-px w-12 bg-[#4e3419]" />
                <span className="w-1 h-1 rounded-full bg-[#4e3419]" />
                <span className="h-px w-12 bg-[#4e3419]" />
              </div>

              {safePageIndex === 0 ? (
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
                  placeholder="T I T L E"
                  aria-label="Fullscreen note title"
                  data-testid="fullscreen-note-title-input"
                  className="w-full text-center bg-transparent font-manuscript font-semibold text-2xl sm:text-4xl uppercase tracking-[0.26em] text-[#281a0e] placeholder:text-[#6f5232]/50 caret-[#8b211d] focus:outline-hidden mb-8"
                />
              ) : (
                <p className="text-center font-manuscript italic text-sm tracking-[0.18em] text-[#5e4326]/75 uppercase mb-6 select-none">
                  {title || 'Untitled Thought'} · cont.
                </p>
              )}

              <textarea
                value={activePageText}
                readOnly={isAshing}
                autoFocus
                onKeyDown={(e) => {
                  if (e.key === 'Backspace' || e.key === 'Delete') {
                    smokeSound.playPencilScratch('erase');
                  } else if (e.key.length === 1 || e.key === 'Enter') {
                    smokeSound.playPencilScratch('stroke');
                  }
                }}
                onChange={(e) => handlePageTextChange(e.target.value)}
                placeholder={
                  safePageIndex === 0
                    ? "Don't Let your Cigarette Burn into Ashes... Build your Thoughts from those ashes"
                    : 'Continue your thought on this page...'
                }
                aria-label="Fullscreen note content"
                data-testid="fullscreen-note-content-input"
                className="w-full flex-1 min-h-[54vh] bg-transparent font-manuscript text-[19px] sm:text-[21px] leading-[1.82] tracking-[0.01em] text-[#2a1d11] placeholder:italic placeholder:text-[#5c4024]/65 caret-[#8b211d] resize-none focus:outline-hidden"
              />
            </div>

            {/* Centered vintage page number with subtle flipbook Prev / Next controls */}
            <footer className="pt-6 flex items-center justify-center gap-6 select-none">
              {totalPages > 1 && (
                <button
                  type="button"
                  disabled={safePageIndex === 0}
                  onClick={() => {
                    smokeSound.playPaperRustle();
                    setCurrentPage((p) => Math.max(0, p - 1));
                  }}
                  data-testid="fullscreen-prev-page"
                  aria-label="Previous page"
                  className="p-1.5 rounded-full text-[#4e3419] hover:bg-[#4e3419]/10 disabled:opacity-25 disabled:pointer-events-none transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
              )}

              <span
                data-testid="fullscreen-page-number"
                className="font-manuscript text-sm sm:text-base tracking-[0.24em] text-[#4e3419]/85"
              >
                {totalPages > 1 ? `— ${safePageIndex + 1} / ${totalPages} —` : '— 1 —'}
              </span>

              {totalPages > 1 && (
                <button
                  type="button"
                  disabled={safePageIndex >= totalPages - 1}
                  onClick={() => {
                    smokeSound.playPaperRustle();
                    setCurrentPage((p) => Math.min(totalPages - 1, p + 1));
                  }}
                  data-testid="fullscreen-next-page"
                  aria-label="Next page"
                  className="p-1.5 rounded-full text-[#4e3419] hover:bg-[#4e3419]/10 disabled:opacity-25 disabled:pointer-events-none transition-colors"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              )}
            </footer>
          </article>
        </div>
      </div>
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

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isAshing}
                data-testid="live-export-thought-button"
                title="Download page as white .doc or smoked .png"
                className="h-8 px-2.5 rounded-xl bg-[#f4e8ce]/85 dark:bg-[#1a1009]/80 border-[#7c5328]/40 dark:border-brand-gold/30 text-[#2b1e12] dark:text-brand-gold-light text-xs font-mono gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Download</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56 rounded-xl border-brand-gold/30">
              <DropdownMenuItem
                onClick={() => {
                  smokeSound.playPaperRustle();
                  exportSimpleWhiteDoc({ ...note, title, content });
                }}
                className="gap-2.5 text-xs cursor-pointer"
              >
                <FileText className="w-4 h-4 text-muted-foreground" />
                <div className="flex flex-col">
                  <span className="font-semibold">Simple White (.doc)</span>
                  <span className="text-[10px] text-muted-foreground">Clean page &amp; text only</span>
                </div>
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => {
                  smokeSound.playPaperRustle();
                  void exportThoughtCardPng({ ...note, title, content });
                }}
                className="gap-2.5 text-xs cursor-pointer"
              >
                <ImageIcon className="w-4 h-4 text-brand-gold-deep dark:text-brand-gold" />
                <div className="flex flex-col">
                  <span className="font-semibold">Smoked Page (.png)</span>
                  <span className="text-[10px] text-muted-foreground">Exact torn antique page UI</span>
                </div>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <Button
            type="button"
            variant="outline"
            size="icon"
            disabled={isAshing}
            onClick={() => setIsFullscreen(true)}
            data-testid="toggle-page-fullscreen-button"
            title="Fullscreen page"
            aria-label="Fullscreen page"
            className="h-8 w-8 rounded-xl bg-[#f4e8ce]/85 dark:bg-[#1a1009]/80 border-[#7c5328]/40 dark:border-brand-gold/30 text-[#2b1e12] dark:text-brand-gold-light"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </Button>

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

      {/* Desk Composition: Foreground Left Hand Holding Lit Cigarette + Antique Manuscript Page */}
      <div className="relative flex items-end justify-center pt-2 pb-2">
        {/* Foreground LEFT HAND Holding Lit Cigarette (ONLY one hand, on the left side!) */}
        <div className="hidden md:block absolute -left-8 lg:-left-10 -bottom-8 z-30 pointer-events-none">
          <FirstPersonHandCigarette
            burnPercent={burnPercent}
            isInhaling={isInhaling}
            isAshing={isAshing}
            exhaleKey={exhaleKey}
            onTapAsh={handleTapAsh}
          />
        </div>

        {/* Authentic Torn & Rat-Chewed Antique Book / Manuscript Page ("old is gold") */}
        <div className="relative z-10 w-full max-w-[650px] md:ml-14 lg:ml-16 manuscript-shadow-wrap">
        <article className="relative w-full manuscript-parchment px-8 sm:px-14 pt-10 sm:pt-12 pb-9 sm:pb-11 text-[#2b1e12]">
          {/* Subtle top vintage hairline ornament */}
          <div className="pointer-events-none flex items-center justify-center gap-3 mb-3 opacity-55" aria-hidden="true">
            <span className="h-px w-10 bg-[#4e3419]" />
            <span className="w-1 h-1 rounded-full bg-[#4e3419]" />
            <span className="h-px w-10 bg-[#4e3419]" />
          </div>

          {/* Centered Wide-Tracked Antique Title Header */}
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
            placeholder="T I T L E"
            aria-label="Lit note title"
            data-testid="lit-note-title-input"
            autoFocus
            className="w-full text-center bg-transparent font-manuscript font-semibold text-2xl sm:text-[28px] uppercase tracking-[0.26em] text-[#281a0e] placeholder:text-[#6f5232]/50 caret-[#8b211d] focus:outline-hidden mb-5"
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
            placeholder="Don't Let your Cigarette Burn into Ashes... Build your Thoughts from those ashes"
            aria-label="Lit note content"
            data-testid="lit-note-content-input"
            className="w-full min-h-[200px] bg-transparent font-manuscript text-[18px] sm:text-[19px] leading-[1.72] tracking-[0.01em] text-[#2a1d11] placeholder:italic placeholder:text-[#5c4024]/65 caret-[#8b211d] resize-y focus:outline-hidden pl-0 md:pl-12"
          />

          {/* Page Folio Footer */}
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
        </div>
      </div>
    </section>
  );
}
