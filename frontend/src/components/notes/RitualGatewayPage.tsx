import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Flame, Pin, Loader2, CircleDot, RotateCw, Search, X, BookDown } from 'lucide-react';
import { SmokeBackground } from '@/components/brand/SmokeBackground';
import { BrandLogo } from '@/components/brand/BrandLogo';
import { ThemeToggle } from '@/components/theme/theme-toggle';
import { AudioMixerPopover } from '@/components/brand/AudioMixerPopover';
import { UserProfileMenu } from '@/components/auth/UserProfileMenu';
import { Button } from '@/components/ui/button';
import {
  CigarettePackVisual,
  BrassLighterIgnitionOverlay,
  AshtrayVisual,
  type RitualPhase,
} from './SmokeRitualShowcase';
import { formatRelativeTime } from './utils';
import { smokeSound } from '@/lib/audio/smoke-sound-engine';
import { exportAshtrayBookDoc } from '@/lib/notes/export-thought-card';
import type { NoteWithRelations } from '@/lib/api/types';

export type GatewayView = 'table' | 'ashtray';

export interface RitualGatewayPageProps {
  gatewayView: GatewayView;
  phase: RitualPhase;
  freshLeft: number;
  packCapacity: number;
  notes: NoteWithRelations[];
  totalSavedCount: number;
  isLoadingNotes: boolean;
  onPullNew: () => void;
  onRefillPack: () => void;
  onOpenAshtrayView: () => void;
  onBackToTable: () => void;
  onSelectNote: (note: NoteWithRelations) => void;
  onOpenDashboard: () => void;
}

/**
 * Computes realistic remaining smoked paper ratio (0.48 short stub .. 1.0 longer bud)
 * based on the actual note length — longer notes leave shorter charred buds!
 */
function computeBudPaperScale(note: NoteWithRelations): number {
  const textLen = `${note.title ?? ''} ${note.content ?? ''}`.trim().length;
  const burned = Math.min(1, textLen / 420);
  // Keep enough room to display the title legibly (70% .. 100% card width)
  return Number((1 - burned * 0.24).toFixed(3));
}

function getWordCount(note: NoteWithRelations): number {
  const text = (note.content ?? '').trim();
  if (!text) return 0;
  return text.split(/\s+/).length;
}

/**
 * Pure, distraction-free full-screen entry page shown immediately after login:
 * - NO sidebar, NO topbar, NO dashboard, NO cards.
 * - ONLY the Gold Flake Reserve Cigarette Box (new thoughts) and the Sculpted
 *   Ashtray (old thoughts) resting on a moody studio-lit tabletop with gentle
 *   mouse-following spotlight parallax & keyboard shortcuts (N, A, Esc).
 */
export function RitualGatewayPage({
  gatewayView,
  phase,
  freshLeft,
  packCapacity,
  notes,
  totalSavedCount,
  isLoadingNotes,
  onPullNew,
  onRefillPack,
  onOpenAshtrayView,
  onBackToTable,
  onSelectNote,
  onOpenDashboard,
}: RitualGatewayPageProps) {
  const isPulling = phase === 'pulling';
  const isLighting = phase === 'lighting';
  const [traySearch, setTraySearch] = useState('');
  const spotlightRef = useRef<HTMLDivElement>(null);

  // Subtle GPU-composited mouse spotlight parallax (zero React re-renders)
  useEffect(() => {
    const el = spotlightRef.current;
    if (!el || typeof window === 'undefined') return;
    const prefersReduced =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const handleMove = (e: MouseEvent) => {
      const xPct = (e.clientX / window.innerWidth) * 100;
      const yPct = (e.clientY / window.innerHeight) * 100;
      el.style.setProperty('--gx', `${xPct.toFixed(1)}%`);
      el.style.setProperty('--gy', `${yPct.toFixed(1)}%`);
    };

    window.addEventListener('pointermove', handleMove, { passive: true });
    return () => window.removeEventListener('pointermove', handleMove);
  }, []);

  // Keyboard ritual shortcuts: N = pull & light, A = open ashtray, Esc = back
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) {
        if (e.key === 'Escape' && gatewayView === 'ashtray') {
          setTraySearch('');
          onBackToTable();
        }
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key === 'Escape' && gatewayView === 'ashtray') {
        onBackToTable();
      } else if ((e.key === 'a' || e.key === 'A') && gatewayView === 'table' && phase === 'idle') {
        smokeSound.playAshtrayOpen();
        onOpenAshtrayView();
      } else if ((e.key === 'n' || e.key === 'N') && gatewayView === 'table' && phase === 'idle') {
        if (freshLeft > 0) onPullNew();
        else onRefillPack();
      }
    };

    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [gatewayView, phase, freshLeft, onPullNew, onRefillPack, onOpenAshtrayView, onBackToTable]);

  const handleOpenAshtray = () => {
    smokeSound.playAshtrayOpen();
    onOpenAshtrayView();
  };

  const handleSelectBud = (note: NoteWithRelations) => {
    smokeSound.playPaperRustle();
    onSelectNote(note);
  };

  const normalizedQuery = traySearch.trim().toLowerCase();
  const filteredBuds = normalizedQuery
    ? notes.filter(
        (n) =>
          (n.title || '').toLowerCase().includes(normalizedQuery) ||
          (n.content || '').toLowerCase().includes(normalizedQuery) ||
          (n.category?.name || '').toLowerCase().includes(normalizedQuery)
      )
    : notes;

  return (
    <div
      data-testid="ritual-gateway-page"
      className="relative min-h-screen w-full flex flex-col justify-between overflow-x-clip bg-background text-foreground"
    >
      {/* Atmospheric background with rising smoke plumes */}
      <SmokeBackground />

      {/* Dual directional cigarette-toned studio spotlights */}
      <div
        className="pointer-events-none fixed inset-0 -z-10 dark:hidden"
        style={{
          background:
            'radial-gradient(ellipse 46% 58% at 28% 52%, rgba(226, 152, 42, 0.34), rgba(208, 128, 30, 0.14) 50%, transparent 74%), radial-gradient(ellipse 40% 54% at 72% 54%, rgba(248, 240, 224, 0.42), rgba(182, 138, 78, 0.16) 52%, transparent 74%)',
        }}
        aria-hidden="true"
      />
      <div
        className="pointer-events-none fixed inset-0 -z-10 hidden dark:block"
        style={{
          background:
            'radial-gradient(ellipse 48% 60% at 28% 52%, rgba(232, 158, 48, 0.34), rgba(166, 36, 34, 0.14) 48%, transparent 76%), radial-gradient(ellipse 42% 56% at 72% 54%, rgba(196, 128, 42, 0.2), rgba(92, 52, 20, 0.18) 54%, transparent 76%)',
        }}
        aria-hidden="true"
      />

      {/* Interactive mouse-following warm amber studio spotlight */}
      <div
        ref={spotlightRef}
        className="pointer-events-none fixed inset-0 -z-10 transition-opacity duration-500"
        style={{
          background:
            'radial-gradient(circle 420px at var(--gx, 50%) var(--gy, 48%), rgba(244, 184, 82, 0.14), transparent 72%)',
        }}
        aria-hidden="true"
      />

      {/* Minimalist floating corner chrome — zero header bar, zero borders */}
      <header className="relative z-20 flex items-center justify-between px-5 sm:px-8 pt-5 sm:pt-6">
        <button
          type="button"
          onClick={onBackToTable}
          data-testid="gateway-brand-home-button"
          title="Thoughts with Smoke — back to table"
          aria-label="Thoughts with Smoke — back to cigarette and ashtray table"
          className="focus:outline-hidden hover:opacity-85 transition-opacity cursor-pointer"
        >
          <BrandLogo size={32} showText={true} showTagline={false} />
        </button>

        <div className="flex items-center gap-1.5">
          <AudioMixerPopover />
          <ThemeToggle />
          <UserProfileMenu variant="compact" />
        </div>
      </header>

      {/* Main Pure Full-Screen Canvas */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-5 sm:px-8 py-8">
        {isLighting ? (
          <div className="w-full max-w-2xl flex flex-col items-center justify-center animate-fade-in">
            <BrassLighterIgnitionOverlay className="min-h-[340px]" />
          </div>
        ) : gatewayView === 'ashtray' ? (
          /* ---------------- FULL-SCREEN ASHTRAY WITH NAMED SMOKED CIGARETTES ---------------- */
          <section
            data-testid="gateway-ashtray-view"
            className="w-full max-w-4xl flex flex-col items-center gap-6 animate-fade-in"
          >
            {/* Minimal navigation row */}
            <div className="w-full flex flex-wrap items-center justify-between gap-3">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={onBackToTable}
                data-testid="ashtray-back-button"
                className="rounded-full text-xs font-mono text-muted-foreground hover:text-foreground gap-1.5"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </Button>

              <div className="text-center">
                <h1 className="font-serif font-bold text-3xl sm:text-4xl tracking-wide text-foreground">
                  The Ashtray
                </h1>
                <p className="text-xs font-mono text-muted-foreground mt-1">
                  Shorter bud, longer thought · pick one to revisit
                </p>
              </div>

              <div className="flex items-center gap-2">
                {notes.length > 0 && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      smokeSound.playPaperRustle();
                      exportAshtrayBookDoc(notes);
                    }}
                    data-testid="export-ashtray-book-button"
                    title="Export all saved thoughts as a single .doc book"
                    className="rounded-full text-xs font-mono border-brand-gold/35 hover:border-brand-gold/70 bg-card/60 gap-1.5"
                  >
                    <BookDown className="w-3.5 h-3.5 text-brand-gold-deep dark:text-brand-gold" />
                    <span className="hidden sm:inline">Book (.doc)</span>
                  </Button>
                )}

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={onOpenDashboard}
                  data-testid="open-full-dashboard-button"
                  className="rounded-full text-xs font-mono border-brand-gold/35 hover:border-brand-gold/70 bg-card/60 gap-1.5"
                >
                  <span>Dashboard</span>
                  <ArrowRight className="w-3.5 h-3.5 text-brand-gold-deep dark:text-brand-gold" />
                </Button>
              </div>
            </div>

            {/* Whisper-quiet search filter inside the Ashtray when 3+ notes exist */}
            {notes.length >= 3 && (
              <div className="w-full max-w-sm relative">
                <Search className="w-3.5 h-3.5 absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
                <input
                  type="text"
                  value={traySearch}
                  onChange={(e) => setTraySearch(e.target.value)}
                  placeholder="Find a smoked thought..."
                  aria-label="Search smoked buds"
                  data-testid="ashtray-search-input"
                  className="w-full h-9 pl-9 pr-8 rounded-full bg-card/65 border border-brand-gold/25 focus:border-brand-gold/55 text-xs font-mono text-foreground placeholder:text-muted-foreground/70 focus:outline-hidden backdrop-blur-md"
                />
                {traySearch && (
                  <button
                    type="button"
                    onClick={() => setTraySearch('')}
                    aria-label="Clear ashtray search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 text-muted-foreground hover:text-foreground"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            )}

            {/* Expansive Sculpted Tray Holding Titled Smoked Cigarettes (length mirrors note depth) */}
            <div className="relative w-full rounded-[2rem] border border-brand-gold/30 dark:border-brand-gold/25 ashtray-rim-light dark:ashtray-rim-dark p-3 sm:p-4 shadow-[0_32px_70px_-24px_rgba(0,0,0,0.65)]">
              <span
                className="pointer-events-none hidden sm:block absolute top-1 left-1/2 -translate-x-1/2 w-12 h-2.5 rounded-b-full bg-background/70 dark:bg-[#100a08] border-x border-b border-brand-gold/40"
                aria-hidden="true"
              />
              <span
                className="pointer-events-none hidden sm:block absolute bottom-1 left-1/2 -translate-x-1/2 w-12 h-2.5 rounded-t-full bg-background/70 dark:bg-[#100a08] border-x border-t border-brand-gold/40"
                aria-hidden="true"
              />

              <div className="relative rounded-[1.5rem] ashtray-basin min-h-[320px] max-h-[56vh] overflow-y-auto p-5 sm:p-7 border border-black/50">
                <div className="pointer-events-none absolute inset-0 opacity-45" aria-hidden="true">
                  <span className="absolute top-10 left-12 w-2 h-1 rounded-full bg-[#b4aba1]/70" />
                  <span className="absolute top-24 right-20 w-2.5 h-1.5 rounded-full bg-[#7c746c]/80 rotate-12" />
                  <span className="absolute bottom-14 left-1/3 w-2 h-1 rounded-full bg-[#928980]/75 -rotate-6" />
                  <span className="absolute bottom-20 right-1/4 w-1.5 h-1 rounded-full bg-[#a8a097]/65" />
                </div>

                {isLoadingNotes ? (
                  <div className="relative z-10 h-[260px] flex flex-col items-center justify-center gap-2 text-[#dfd5c7]">
                    <Loader2 className="w-6 h-6 animate-spin text-brand-gold-light" />
                    <span className="text-xs font-mono">Sifting through the ashes...</span>
                  </div>
                ) : filteredBuds.length === 0 ? (
                  <div className="relative z-10 h-[260px] flex flex-col items-center justify-center text-center gap-4">
                    <CircleDot className="w-8 h-8 text-brand-gold-light/60" />
                    <div className="space-y-1">
                      <p className="font-serif text-2xl text-[#f4efe4]">
                        {normalizedQuery ? 'No matching smoked bud' : 'The ashtray is empty'}
                      </p>
                      <p className="text-xs font-mono text-[#c9beb0]/80">
                        {normalizedQuery
                          ? 'Try a different keyword or clear search.'
                          : "You haven't smoked a thought yet."}
                      </p>
                    </div>
                    {!normalizedQuery && (
                      <Button
                        type="button"
                        onClick={() => {
                          onBackToTable();
                          onPullNew();
                        }}
                        className="rounded-xl gold-foil-surface text-[#241607] font-bold text-xs gap-2 h-10 px-5"
                      >
                        <Flame className="w-4 h-4 text-brand-crimson fill-brand-crimson/70" />
                        <span>Pull your first cigarette</span>
                      </Button>
                    )}
                  </div>
                ) : (
                  <div
                    data-testid="ashtray-smoked-list"
                    className="relative z-10 grid grid-cols-1 md:grid-cols-2 gap-4"
                  >
                    {filteredBuds.map((note, idx) => {
                      const title = note.title || 'Untitled Note';
                      const tiltDeg = idx % 3 === 0 ? -1.1 : idx % 3 === 1 ? 0.9 : -0.4;
                      const widthScale = computeBudPaperScale(note);
                      const words = getWordCount(note);
                      return (
                        <div key={note.id} className="flex items-center">
                          <button
                            type="button"
                            onClick={() => handleSelectBud(note)}
                            data-testid={`ashtray-cigarette-${note.id}`}
                            data-bud-scale={widthScale}
                            style={{
                              width: `${Math.round(widthScale * 100)}%`,
                              transform: `rotate(${tiltDeg}deg)`,
                              filter: 'drop-shadow(0 8px 14px rgba(0,0,0,0.65))',
                            }}
                            className="group relative text-left flex items-center transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-1 hover:scale-[1.02] focus:outline-hidden min-w-[210px]"
                          >
                            {/* Speckled Honey-Cork Filter Tip */}
                            <span className="relative shrink-0 w-14 sm:w-16 h-12 sm:h-[52px] cork-filter-tip rounded-l-full flex items-center justify-center">
                              <span
                                className="pointer-events-none absolute inset-x-1 top-[3px] h-[26%] rounded-full bg-gradient-to-b from-white/35 to-transparent"
                                aria-hidden="true"
                              />
                              {note.is_pinned ? (
                                <Pin className="w-3.5 h-3.5 text-brand-crimson fill-brand-crimson/85" />
                              ) : (
                                <span className="w-1.5 h-1.5 rounded-full bg-[#4a2e0b]/45" />
                              )}
                              <span
                                className="absolute right-0 inset-y-0 w-[3px] bg-gradient-to-b from-[#fae6ad] via-[#c78b2f] to-[#744c12]"
                                aria-hidden="true"
                              />
                            </span>

                            {/* Smoked Ribbed Paper Body Carrying the Note's Actual TITLE */}
                            <span className="relative flex-1 min-w-0 h-12 sm:h-[52px] stick-paper-horizontal px-3.5 flex flex-col justify-center overflow-hidden group-hover:brightness-105 transition-all">
                              <span
                                className="pointer-events-none absolute inset-x-0 top-[2px] h-[22%] bg-gradient-to-b from-white/55 to-transparent"
                                aria-hidden="true"
                              />
                              <span className="font-serif font-bold text-[15px] sm:text-base leading-tight text-[#231912] truncate">
                                {title}
                              </span>
                              <span className="text-[10px] font-mono text-[#5f5246] truncate mt-0.5 flex items-center gap-1.5">
                                {note.category && (
                                  <span
                                    className="inline-block w-1.5 h-1.5 rounded-full shrink-0"
                                    style={{ backgroundColor: note.category.color || '#D89124' }}
                                    aria-hidden="true"
                                  />
                                )}
                                <span className="truncate">
                                  {words > 0 ? `${words}w · ` : ''}
                                  {formatRelativeTime(note.updated_at)}
                                </span>
                              </span>
                            </span>

                            {/* Charred Ash Tip */}
                            <span
                              className="relative shrink-0 w-6 sm:w-7 h-12 sm:h-[52px] rounded-r-full bg-gradient-to-r from-[#807870] via-[#46403a] to-[#201c19] border-l border-[#3a342e]/60 flex items-center justify-center"
                              aria-hidden="true"
                            >
                              <span className="w-1.5 h-7 rounded-full bg-gradient-to-b from-[#9c938a]/50 via-[#5a534c]/40 to-transparent" />
                            </span>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </section>
        ) : (
          /* ---------------- PURE FRONT PAGE: CIGARETTE BOX & ASHTRAY ON OLD DETECTIVE TABLE ---------------- */
          <section
            data-testid="gateway-table-view"
            className="w-full max-w-5xl flex flex-col items-center justify-center gap-6"
          >
            <p className="text-[11px] sm:text-xs font-mono uppercase tracking-[0.26em] text-muted-foreground text-center">
              {isPulling
                ? 'Drawing a fresh cigarette...'
                : 'New thoughts, new cigarette · Old thoughts, smoked cigarette'}
            </p>

            {/* Old Detective Walnut/Mahogany Desk Tabletop Surface */}
            <div className="relative w-full rounded-[2rem] p-3 sm:p-5 detective-desk-surface-light dark:detective-desk-surface-dark border border-[#7c5328]/45 dark:border-[#c99242]/28 overflow-visible">
              {/* Brass desk corner brackets */}
              <span className="pointer-events-none hidden sm:block absolute top-3 left-3 w-5 h-5 border-t-2 border-l-2 border-[#f2d085]/55 rounded-tl-md" aria-hidden="true" />
              <span className="pointer-events-none hidden sm:block absolute top-3 right-3 w-5 h-5 border-t-2 border-r-2 border-[#f2d085]/55 rounded-tr-md" aria-hidden="true" />
              <span className="pointer-events-none hidden sm:block absolute bottom-3 left-3 w-5 h-5 border-b-2 border-l-2 border-[#f2d085]/45 rounded-bl-md" aria-hidden="true" />
              <span className="pointer-events-none hidden sm:block absolute bottom-3 right-3 w-5 h-5 border-b-2 border-r-2 border-[#f2d085]/45 rounded-br-md" aria-hidden="true" />

              {/* Subtle recessed green-leather detective desk blotter */}
              <div className="relative rounded-[1.45rem] detective-desk-blotter border border-[#6e522b]/30 dark:border-[#d6a24c]/18 px-5 sm:px-10 py-10 sm:py-14 overflow-visible">
                {/* Faint aged brass ring mark & scattered ash dust resting on the table */}
                <span
                  className="pointer-events-none hidden md:block absolute top-7 right-12 w-20 h-20 rounded-full border border-[#3d230b]/18 dark:border-[#f0cf92]/10"
                  aria-hidden="true"
                />
                <span className="pointer-events-none absolute bottom-10 left-[44%] w-2 h-1 rounded-full bg-[#b4aba1]/45 rotate-12" aria-hidden="true" />
                <span className="pointer-events-none absolute bottom-14 left-[48%] w-1.5 h-1 rounded-full bg-[#8f877f]/40" aria-hidden="true" />
                <span className="pointer-events-none absolute top-14 left-[52%] w-1.5 h-1 rounded-full bg-[#cfc6b8]/35" aria-hidden="true" />

                <div className="relative z-10 w-full grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] items-center justify-items-center gap-14 md:gap-10">
                  {/* LEFT: Cigarette Box (New Note) */}
                  <div
                    className={`flex flex-col items-center gap-10 transition-opacity duration-500 ${
                      isPulling ? 'scale-105' : ''
                    }`}
                  >
                    <CigarettePackVisual
                      freshLeft={freshLeft}
                      packCapacity={packCapacity}
                      isPulling={isPulling}
                      size="hero"
                      hideCaption={true}
                      onClick={freshLeft > 0 ? onPullNew : onRefillPack}
                    />

                    <div className="text-center space-y-2 pt-2">
                      <h2 className="font-serif font-bold text-2xl sm:text-3xl tracking-wide text-[#24160a] dark:text-[#f6efe0]">
                        New Thoughts
                      </h2>
                      <p className="font-serif italic text-base text-[#493018] dark:text-[#d8cbb5]">
                        Pull a fresh cigarette
                      </p>
                      <button
                        type="button"
                        onClick={freshLeft > 0 ? onPullNew : onRefillPack}
                        disabled={isPulling}
                        data-testid="pull-and-light-button"
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[11px] font-mono bg-[#f7ebd2]/85 dark:bg-brand-gold/20 hover:brightness-105 border border-[#7c5324]/45 dark:border-brand-gold/45 text-[#4a2e0d] dark:text-brand-gold-light font-semibold transition-all shadow-sm tabular-nums"
                      >
                        {freshLeft > 0 ? (
                          <>
                            <Flame className="w-3.5 h-3.5 text-brand-crimson fill-brand-crimson/70" />
                            <span>{freshLeft}/{packCapacity} fresh · light one</span>
                          </>
                        ) : (
                          <>
                            <RotateCw className="w-3.5 h-3.5" />
                            <span>Open fresh pack</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Minimal Hairline Divider */}
                  <div
                    className={`hidden md:flex flex-col items-center gap-3 transition-opacity duration-300 ${
                      isPulling ? 'opacity-0' : 'opacity-100'
                    }`}
                    aria-hidden="true"
                  >
                    <span className="w-px h-24 bg-gradient-to-b from-transparent via-[#7a5022]/45 dark:via-brand-gold/45 to-transparent" />
                    <span className="font-serif italic text-sm text-[#4a3016]/80 dark:text-[#d8cbb5]/80">or</span>
                    <span className="w-px h-24 bg-gradient-to-b from-transparent via-[#7a5022]/45 dark:via-brand-gold/45 to-transparent" />
                  </div>

                  {/* RIGHT: Ashtray (Old Notes) */}
                  <div
                    className={`flex flex-col items-center gap-6 transition-all duration-500 ${
                      isPulling ? 'opacity-25 scale-95 pointer-events-none' : 'opacity-100'
                    }`}
                  >
                    <AshtrayVisual
                      savedNotes={notes}
                      totalSavedCount={totalSavedCount}
                      isReceivingAsh={false}
                      size="hero"
                      hideCaption={true}
                      onOpenNote={handleOpenAshtray}
                      onBrowseAshtray={handleOpenAshtray}
                    />

                    <div className="text-center space-y-2 pt-1">
                      <h2 className="font-serif font-bold text-2xl sm:text-3xl tracking-wide text-[#24160a] dark:text-[#f6efe0]">
                        Old Thoughts
                      </h2>
                      <p className="font-serif italic text-base text-[#493018] dark:text-[#d8cbb5]">
                        Smoked cigarettes in ash
                      </p>
                      <button
                        type="button"
                        onClick={handleOpenAshtray}
                        data-testid="open-ashtray-view-button"
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[11px] font-mono bg-[#f7ebd2]/80 dark:bg-[#1e130c]/75 hover:brightness-105 border border-[#7c5324]/40 dark:border-brand-gold/35 text-[#3b2511] dark:text-[#f0e6d2] font-semibold transition-all shadow-sm tabular-nums"
                      >
                        <CircleDot className="w-3.5 h-3.5 text-[#7a4e14] dark:text-brand-gold" />
                        <span>{totalSavedCount} smoked · open tray</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}
      </main>

      {/* Subtle footer whisper with keyboard shortcuts */}
      <footer className="relative z-10 pb-5 px-5 text-center">
        {gatewayView === 'table' && !isPulling && !isLighting && (
          <p className="text-[10px] font-mono tracking-[0.2em] uppercase text-muted-foreground/65">
            Click box or press <kbd className="px-1 py-0.5 rounded border border-brand-gold/30 text-foreground/80">N</kbd> to light · click ashtray or press <kbd className="px-1 py-0.5 rounded border border-brand-gold/30 text-foreground/80">A</kbd> to revisit
          </p>
        )}
      </footer>
    </div>
  );
}
