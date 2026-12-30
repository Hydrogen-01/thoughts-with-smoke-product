import { useState, useEffect, useCallback, useRef } from 'react';
import {
  Pin,
  Archive,
  Trash2,
  BookOpen,
  AlertCircle,
  RefreshCw,
  X,
  Plus,
  Loader2,
  Search,
  ChevronRight,
  Flame,
  CircleDot,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { AppShell } from '@/components/layout/AppShell';
import { useAuth } from '@/lib/auth/auth-provider';
import { useNavigation } from '@/components/router/AppRouter';
import type { NoteWithRelations, NoteType } from '@/lib/api/types';
import { useNotesWorkspace } from './useNotesWorkspace';
import { QuickNoteBar } from './QuickNoteBar';
import { NoteCard } from './NoteCard';
import { NoteEditorDialog } from './NoteEditorDialog';
import { ConfirmDeleteDialog } from './ConfirmDeleteDialog';
import { ManageCategoriesDialog, ManageTagsDialog } from './OrganizationDialogs';
import { ActiveRitualBanner } from './SmokeRitualStage';
import type { RitualPhase } from './SmokeRitualShowcase';
import { RitualGatewayPage, type GatewayView } from './RitualGatewayPage';
import { PackStatsRing } from './PackStatsRing';
import { AshtrayRail } from './AshtrayRail';
import { CigaretteBurnBar } from './CigaretteBurnBar';
import { formatRelativeTime } from './utils';
import { smokeSound } from '@/lib/audio/smoke-sound-engine';
import { fetchRemotePackState, patchRemotePackState } from '@/lib/notes/pack-sync';

const PACK_CAPACITY = 10;
const PACK_STORAGE_PREFIX = 'thoughts-with-smoke:pack-state:v1:';

function readStoredSmokedCount(userId: string | undefined): number {
  if (typeof window === 'undefined' || !userId) return 0;
  try {
    const raw = window.localStorage.getItem(`${PACK_STORAGE_PREFIX}${userId}`);
    if (!raw) return 0;
    const parsed = Number.parseInt(raw, 10);
    if (!Number.isFinite(parsed) || parsed < 0) return 0;
    return Math.min(PACK_CAPACITY, parsed);
  } catch {
    return 0;
  }
}

function writeStoredSmokedCount(userId: string | undefined, count: number): void {
  if (typeof window === 'undefined' || !userId) return;
  try {
    window.localStorage.setItem(`${PACK_STORAGE_PREFIX}${userId}`, String(count));
  } catch {
    // Ignore storage quota errors
  }
}

function getGreeting(): string {
  const hr = new Date().getHours();
  if (hr < 12) return 'Good morning';
  if (hr < 17) return 'Good afternoon';
  return 'Good evening';
}

export interface NotesWorkspaceProps {
  autosaveDebounceMs?: number;
}

export function NotesWorkspace({ autosaveDebounceMs = 500 }: NotesWorkspaceProps) {
  const { user, session } = useAuth();
  const { view, noteId: routeNoteId, navigate, openNote, closeNote } = useNavigation();
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [selectedTagId, setSelectedTagId] = useState<string | null>(null);

  const [activeNote, setActiveNote] = useState<NoteWithRelations | null>(null);
  const [isEditorOpen, setIsEditorOpen] = useState(false);

  const [pendingDeleteNote, setPendingDeleteNote] = useState<NoteWithRelations | null>(null);
  const [isDeletingPermanent, setIsDeletingPermanent] = useState(false);

  const [isCategoriesDialogOpen, setIsCategoriesDialogOpen] = useState(false);
  const [isTagsDialogOpen, setIsTagsDialogOpen] = useState(false);

  // Pure full-screen gateway shown first on login (no dashboard until user picks)
  const [enteredDashboard, setEnteredDashboard] = useState(
    () => Boolean(routeNoteId) || view !== 'notes'
  );
  const [gatewayView, setGatewayView] = useState<GatewayView>('table');

  // Pack & Ashtray ritual state (smoked cigarettes never return to the box)
  const [litNote, setLitNote] = useState<NoteWithRelations | null>(null);
  const [ritualPhase, setRitualPhase] = useState<RitualPhase>('idle');
  const [smokedCount, setSmokedCount] = useState(() => readStoredSmokedCount(user?.id));
  const [activeBurnPercent, setActiveBurnPercent] = useState(0);
  const [lastAshedNote, setLastAshedNote] = useState<NoteWithRelations | null>(null);
  const pullTimerRef = useRef<number | null>(null);
  const lightTimerRef = useRef<number | null>(null);
  const ashTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const isAshing = ritualPhase === 'ashing';

  useEffect(() => {
    setSmokedCount(readStoredSmokedCount(user?.id));
  }, [user?.id]);

  // Hydrate pack state from Supabase Postgres when in live mode (cross-device sync)
  useEffect(() => {
    const token = session?.access_token;
    if (!token) return;
    let cancelled = false;
    void (async () => {
      const remote = await fetchRemotePackState(token);
      if (!cancelled && remote && Number.isFinite(remote.smoked_count)) {
        setSmokedCount(Math.max(0, Math.min(PACK_CAPACITY, remote.smoked_count)));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [session?.access_token]);

  useEffect(() => {
    writeStoredSmokedCount(user?.id, smokedCount);
  }, [user?.id, smokedCount]);

  useEffect(() => {
    return () => {
      if (pullTimerRef.current !== null) window.clearTimeout(pullTimerRef.current);
      if (lightTimerRef.current !== null) window.clearTimeout(lightTimerRef.current);
      if (ashTimerRef.current !== null) window.clearTimeout(ashTimerRef.current);
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const workspace = useNotesWorkspace({
    view,
    searchQuery,
    selectedCategoryId,
    selectedTagId,
  });

  const freshLeft = Math.max(0, PACK_CAPACITY - smokedCount);

  // Sync deep-linked noteId (#/notes/:id) into editor modal & bypass gateway
  useEffect(() => {
    if (!routeNoteId) {
      return;
    }
    setEnteredDashboard(true);
    const existing = workspace.notes.find((n) => n.id === routeNoteId);
    if (existing) {
      setActiveNote(existing);
      setIsEditorOpen(true);
      return;
    }
    void (async () => {
      const fetched = await workspace.getNoteById(routeNoteId);
      if (fetched) {
        setActiveNote(fetched);
        setIsEditorOpen(true);
      }
    })();
  }, [routeNoteId]);

  const handleOpenNote = useCallback(
    (note: NoteWithRelations) => {
      setActiveNote(note);
      setIsEditorOpen(true);
      if (view === 'notes') {
        openNote(note.id);
      }
    },
    [view, openNote]
  );

  const handleCloseEditor = useCallback(() => {
    setIsEditorOpen(false);
    setActiveNote(null);
    if (routeNoteId) {
      closeNote();
    }
  }, [routeNoteId, closeNote]);

  const handleCreateAndOpen = useCallback(
    async (noteType: NoteType = 'text') => {
      try {
        const created = await workspace.createNote({
          title: 'Untitled Note',
          content: '',
          note_type: noteType,
          category_id: selectedCategoryId,
          tag_ids: selectedTagId ? [selectedTagId] : undefined,
        });
        if (created) {
          handleOpenNote(created);
        }
      } catch {
        // Error surfaced via workspace.actionError banner
      }
    },
    [workspace, selectedCategoryId, selectedTagId, handleOpenNote]
  );

  const handlePullAndLight = useCallback(() => {
    if (ritualPhase !== 'idle') return;
    if (freshLeft <= 0) {
      setSmokedCount(0);
    }
    if (view !== 'notes') navigate('notes');

    // Step 1: pull a fresh cigarette up out of the pack + play crisp cardboard/paper slide
    smokeSound.playPackSlide();
    setRitualPhase('pulling');
    if (pullTimerRef.current !== null) window.clearTimeout(pullTimerRef.current);
    if (lightTimerRef.current !== null) window.clearTimeout(lightTimerRef.current);

    pullTimerRef.current = window.setTimeout(() => {
      // Step 2: brass flip lighter sweeps in, sparks, ignites the flame + realistic lighter/fire sound
      smokeSound.playLighterSparkAndFlame();
      setRitualPhase('lighting');

      lightTimerRef.current = window.setTimeout(() => {
        void (async () => {
          try {
            const created = await workspace.createNote({
              title: 'Untitled Thought',
              content: '',
              note_type: 'text',
              category_id: selectedCategoryId,
              tag_ids: selectedTagId ? [selectedTagId] : undefined,
            });
            if (created) {
              setLitNote(created);
              setActiveBurnPercent(12);
              setRitualPhase('lit');
              setEnteredDashboard(true);
            } else {
              setRitualPhase('idle');
            }
          } catch {
            // Error surfaced via workspace.actionError banner
            setRitualPhase('idle');
          }
        })();
      }, 950);
    }, 620);
  }, [ritualPhase, freshLeft, workspace, selectedCategoryId, selectedTagId, view, navigate]);

  const handleFinishAndAsh = useCallback(() => {
    if (!litNote || ritualPhase !== 'lit') return;
    // Step 3: stub flies into the ashtray with ash puff, fading ember & sizzle/tap sound
    const finishedNote = litNote;
    smokeSound.playAshStub();
    setRitualPhase('ashing');
    setActiveBurnPercent(100);
    setSmokedCount((c) => Math.min(PACK_CAPACITY, c + 1));
    setLitNote(null);
    setLastAshedNote(finishedNote);
    void patchRemotePackState(session?.access_token, 'ash');

    if (ashTimerRef.current !== null) window.clearTimeout(ashTimerRef.current);
    ashTimerRef.current = window.setTimeout(() => {
      setRitualPhase('idle');
      setActiveBurnPercent(0);
    }, 950);

    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setLastAshedNote(null);
    }, 5200);
  }, [litNote, ritualPhase, session?.access_token]);

  const handleQuickCreate = useCallback(
    async (payload: { title: string; content: string; note_type: NoteType }) => {
      await workspace.createNote({
        ...payload,
        category_id: selectedCategoryId,
        tag_ids: selectedTagId ? [selectedTagId] : undefined,
      });
    },
    [workspace, selectedCategoryId, selectedTagId]
  );

  const handleConfirmPermanentDelete = async () => {
    if (!pendingDeleteNote) return;
    setIsDeletingPermanent(true);
    try {
      const deleted = await workspace.permanentDeleteNote(pendingDeleteNote.id);
      if (deleted && activeNote?.id === pendingDeleteNote.id) {
        handleCloseEditor();
      }
      setPendingDeleteNote(null);
    } finally {
      setIsDeletingPermanent(false);
    }
  };

  const handleSelectCategory = (categoryId: string | null) => {
    setSelectedCategoryId((prev) => (prev === categoryId ? null : categoryId));
    if (view === 'archive' || view === 'trash') {
      navigate('notes');
    }
  };

  const handleSelectTag = (tagId: string | null) => {
    setSelectedTagId((prev) => (prev === tagId ? null : tagId));
    if (view === 'archive' || view === 'trash') {
      navigate('notes');
    }
  };

  const handleDeleteCategory = async (categoryId: string) => {
    const ok = await workspace.deleteCategory(categoryId);
    if (ok && selectedCategoryId === categoryId) {
      setSelectedCategoryId(null);
    }
    return ok;
  };

  const handleDeleteTag = async (tagId: string) => {
    const ok = await workspace.deleteTag(tagId);
    if (ok && selectedTagId === tagId) {
      setSelectedTagId(null);
    }
    return ok;
  };

  const clearFilters = () => {
    setSearchQuery('');
    setSelectedCategoryId(null);
    setSelectedTagId(null);
  };

  const isTrashView = view === 'trash';
  const activeCategory = selectedCategoryId
    ? workspace.categories.find((c) => c.id === selectedCategoryId) ?? null
    : null;
  const activeTag = selectedTagId
    ? workspace.tags.find((t) => t.id === selectedTagId) ?? null
    : null;
  const hasActiveFilters = Boolean(searchQuery.trim() || selectedCategoryId || selectedTagId);

  const pinnedNotes = workspace.notes.filter((n) => n.is_pinned);
  const otherNotes = workspace.notes.filter((n) => !n.is_pinned);
  const recentQuickList = workspace.notes.slice(0, 3);

  const firstName =
    user?.display_name?.trim().split(/\s+/)[0]?.toUpperCase() ||
    user?.email?.split('@')[0]?.toUpperCase() ||
    'WRITER';

  const viewTitle =
    view === 'notes'
      ? activeCategory
        ? activeCategory.name
        : activeTag
          ? `#${activeTag.name}`
          : 'All notes'
      : view;

  const gridClass =
    viewMode === 'grid'
      ? 'grid grid-cols-1 tablet:grid-cols-2 laptop:grid-cols-3 gap-4'
      : 'grid grid-cols-1 gap-3';

  const renderCard = (note: NoteWithRelations) => (
    <NoteCard
      key={note.id}
      note={note}
      viewMode={viewMode}
      isTrashView={isTrashView}
      onOpen={handleOpenNote}
      onTogglePin={(n) => void workspace.togglePin(n)}
      onToggleArchive={(n) => void workspace.toggleArchive(n)}
      onSoftDelete={(n) => void workspace.softDeleteNote(n.id)}
      onRestore={(n) => void workspace.restoreNote(n.id)}
      onRequestPermanentDelete={(n) => setPendingDeleteNote(n)}
    />
  );

  const synchronizedActiveNote = activeNote
    ? workspace.notes.find((n) => n.id === activeNote.id) ?? activeNote
    : null;

  const scrollToLibrary = () => {
    document.getElementById('notes-library-section')?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleOpenGateway = useCallback(() => {
    setIsEditorOpen(false);
    setActiveNote(null);
    setGatewayView('table');
    setEnteredDashboard(false);
    if (view !== 'notes' || routeNoteId) navigate('notes');
  }, [view, routeNoteId, navigate]);

  const handleSelectFromAshtray = useCallback(
    (note: NoteWithRelations) => {
      setEnteredDashboard(true);
      handleOpenNote(note);
    },
    [handleOpenNote]
  );

  const handleRefillPack = useCallback(() => {
    setSmokedCount(0);
    void patchRemotePackState(session?.access_token, 'refill');
  }, [session?.access_token]);

  // FIRST SCREEN AFTER LOGIN: ONLY the Cigarette Box & Ashtray (NO dashboard, NO sidebar, NO topbar)
  if (!enteredDashboard && view === 'notes' && !routeNoteId) {
    return (
      <RitualGatewayPage
        gatewayView={gatewayView}
        phase={ritualPhase}
        freshLeft={freshLeft}
        packCapacity={PACK_CAPACITY}
        notes={workspace.notes}
        totalSavedCount={workspace.totalCount}
        isLoadingNotes={workspace.isLoadingNotes}
        onPullNew={handlePullAndLight}
        onRefillPack={handleRefillPack}
        onOpenAshtrayView={() => setGatewayView('ashtray')}
        onBackToTable={() => setGatewayView('table')}
        onSelectNote={handleSelectFromAshtray}
        onOpenDashboard={() => setEnteredDashboard(true)}
      />
    );
  }

  return (
    <AppShell
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
      onNewNote={() => void handlePullAndLight()}
      onOpenGateway={handleOpenGateway}
      viewMode={viewMode}
      onViewModeChange={setViewMode}
      categories={workspace.categories}
      tags={workspace.tags}
      selectedCategoryId={selectedCategoryId}
      selectedTagId={selectedTagId}
      onSelectCategory={handleSelectCategory}
      onSelectTag={handleSelectTag}
      onManageCategories={() => setIsCategoriesDialogOpen(true)}
      onManageTags={() => setIsTagsDialogOpen(true)}
    >
      <div className="flex gap-5 items-start" data-testid="dashboard-workspace">
        {/* Main Bento Column */}
        <div className="flex-1 min-w-0 space-y-6">
          {/* Greeting Row (mirroring reference header) */}
          {view === 'notes' && !hasActiveFilters && (
            <div className="flex flex-wrap items-baseline justify-between gap-2 px-1">
              <p className="text-lg sm:text-xl font-sans text-muted-foreground">
                {getGreeting()},{' '}
                <span className="font-bold tracking-wider text-foreground">{firstName}</span>
              </p>
              <span className="text-[11px] font-mono text-muted-foreground">
                New thoughts, new cigarette · Old thoughts, smoked cigarette
              </span>
            </div>
          )}

          {/* Error Recovery Banners */}
          {(workspace.notesError || workspace.actionError || workspace.taxonomyError) && (
            <div
              role="alert"
              className="p-3.5 rounded-2xl border border-destructive/35 bg-destructive/10 text-destructive text-xs flex items-center justify-between gap-3"
              data-testid="workspace-error-banner"
            >
              <div className="flex items-center gap-2 min-w-0">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span className="truncate">
                  {workspace.notesError || workspace.actionError || workspace.taxonomyError}
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {workspace.notesError && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => void workspace.fetchNotes()}
                    className="h-7 px-2.5 rounded-lg text-xs gap-1"
                  >
                    <RefreshCw className="w-3 h-3" />
                    Retry
                  </Button>
                )}
                {workspace.actionError && (
                  <button
                    type="button"
                    onClick={workspace.clearActionError}
                    aria-label="Dismiss error"
                    className="p-1 rounded-md hover:bg-destructive/15"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Full-Width Single-Screen Cigarette Box + Ashtray Ritual Stage */}
          {view === 'notes' && !hasActiveFilters && (
            <ActiveRitualBanner
              note={litNote}
              phase={ritualPhase}
              categories={workspace.categories}
              savedNotes={workspace.notes}
              totalSavedCount={workspace.totalCount}
              freshLeft={freshLeft}
              packCapacity={PACK_CAPACITY}
              autosaveDebounceMs={autosaveDebounceMs}
              onPullNew={handlePullAndLight}
              onRefillPack={handleRefillPack}
              onOpenNote={handleOpenNote}
              onBrowseAshtray={scrollToLibrary}
              onUpdateNote={workspace.updateNote}
              onFinishAndAsh={handleFinishAndAsh}
              onBurnChange={setActiveBurnPercent}
            />
          )}

          {/* Reference-Inspired Bento Row: Quick Capture + Now Burning + Recent Smoked Stack (Left) & Stats Ring (Right) */}
          {view === 'notes' && !hasActiveFilters && (
            <div className="grid grid-cols-1 laptop:grid-cols-[1fr_290px] gap-5 items-stretch">
              <div className="flex flex-col justify-between gap-4">
                <QuickNoteBar
                  onCreate={handleQuickCreate}
                  onOpenFullEditor={(type) => void handleCreateAndOpen(type)}
                />

                {/* Recent Smoked Buds Quick Stack */}
                {recentQuickList.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {recentQuickList.map((note) => (
                      <button
                        key={note.id}
                        type="button"
                        onClick={() => handleOpenNote(note)}
                        className="bento-card group w-full text-left flex items-center gap-3 p-3 rounded-2xl border border-brand-gold/25 hover:border-brand-gold/55 bg-card/85 backdrop-blur-xl shadow-sm"
                      >
                        <div className="relative w-10 h-10 rounded-xl overflow-hidden shrink-0 border border-brand-gold/30 bg-background/80 flex items-center justify-center">
                          <span className="absolute top-0 inset-x-0 h-2 cork-tip-band" aria-hidden="true" />
                          {note.is_pinned ? (
                            <Pin className="w-3.5 h-3.5 mt-1 text-brand-crimson fill-brand-crimson/70" />
                          ) : (
                            <CircleDot className="w-3.5 h-3.5 mt-1 text-brand-gold-deep dark:text-brand-gold" />
                          )}
                        </div>

                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-semibold text-foreground truncate group-hover:text-brand-gold-deep dark:group-hover:text-brand-gold transition-colors">
                            {note.title || 'Untitled Note'}
                          </p>
                          <p className="text-[10px] font-mono text-muted-foreground truncate mt-0.5">
                            {formatRelativeTime(note.updated_at)}
                          </p>
                        </div>

                        <ChevronRight className="w-3.5 h-3.5 text-muted-foreground group-hover:text-brand-gold-deep dark:group-hover:text-brand-gold group-hover:translate-x-0.5 transition-all shrink-0" />
                      </button>
                    ))}
                  </div>
                )}

                {/* Bottom-Left "Now Burning" Strip (mirroring reference Last Downloads bar) */}
                <div className="rounded-2xl border border-brand-gold/18 bg-card/80 backdrop-blur-xl px-5 py-4 flex flex-col sm:flex-row sm:items-center gap-4">
                  <div className="flex items-center gap-3 shrink-0">
                    <span
                      className={`w-10 h-10 rounded-xl flex items-center justify-center border border-brand-gold/35 ${
                        litNote ? 'crimson-ribbon text-brand-ivory' : 'bg-brand-gold/15 text-brand-gold-deep dark:text-brand-gold'
                      }`}
                    >
                      <Flame className={`w-4 h-4 ${litNote ? 'animate-pulse' : ''}`} />
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-foreground truncate">
                        {litNote ? litNote.title || 'Burning thought...' : 'Pack ready'}
                      </p>
                      <p className="text-[10px] font-mono text-muted-foreground">
                        {litNote
                          ? `${activeBurnPercent}% smoked · auto-saving`
                          : `${freshLeft} fresh cigarettes remaining`}
                      </p>
                    </div>
                  </div>

                  <div className="flex-1 min-w-0">
                    <CigaretteBurnBar
                      burnPercent={litNote ? activeBurnPercent : 0}
                      isLit={Boolean(litNote) && !isAshing}
                      isAshing={isAshing}
                      compact={true}
                    />
                  </div>
                </div>
              </div>

              <PackStatsRing
                totalSaved={workspace.totalCount}
                freshLeft={freshLeft}
                packCapacity={PACK_CAPACITY}
                pinnedCount={pinnedNotes.length}
                activeBurnPercent={activeBurnPercent}
                onPullNew={handlePullAndLight}
                onViewAshtray={scrollToLibrary}
              />
            </div>
          )}

          {/* Library Section Header & Active Filters */}
          <div id="notes-library-section" className="pt-2 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <h1 className="text-2xl sm:text-3xl font-bold tracking-wide font-serif capitalize text-foreground truncate">
                {view === 'notes' ? 'Ashtray · All notes' : viewTitle}
              </h1>
              <span
                className="px-2.5 py-0.5 rounded-full text-xs font-mono bg-brand-gold/15 text-brand-gold-deep dark:text-brand-gold border border-brand-gold/25"
                data-testid="notes-count-badge"
              >
                {workspace.totalCount}
              </span>
            </div>

            {hasActiveFilters && (
              <div className="flex flex-wrap items-center gap-2" data-testid="active-filters-bar">
                {searchQuery.trim() && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-mono bg-brand-gold/15 text-brand-gold-deep dark:text-brand-gold border border-brand-gold/30">
                    <Search className="w-3 h-3" />
                    <span>&quot;{searchQuery.trim()}&quot;</span>
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="Clear search filter"
                      className="ml-0.5 hover:text-foreground"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                )}
                {activeCategory && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-mono bg-muted text-foreground border border-border">
                    <span
                      className="w-2 h-2 rounded-full"
                      style={{ backgroundColor: activeCategory.color || '#D89124' }}
                    />
                    <span>{activeCategory.name}</span>
                    <button
                      type="button"
                      onClick={() => setSelectedCategoryId(null)}
                      aria-label="Clear category filter"
                      className="ml-0.5 hover:text-destructive"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                )}
                {activeTag && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-mono bg-muted text-foreground border border-border">
                    <span>#{activeTag.name}</span>
                    <button
                      type="button"
                      onClick={() => setSelectedTagId(null)}
                      aria-label="Clear label filter"
                      className="ml-0.5 hover:text-destructive"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                )}
                <button
                  type="button"
                  onClick={clearFilters}
                  className="text-xs font-mono text-muted-foreground hover:text-foreground underline px-1"
                >
                  Clear all
                </button>
              </div>
            )}
          </div>

          {/* Search Quick Bar visible on Pinned/Filtered views */}
          {view !== 'notes' && view === 'pinned' && (
            <QuickNoteBar
              onCreate={handleQuickCreate}
              onOpenFullEditor={(type) => void handleCreateAndOpen(type)}
            />
          )}

          {/* Loading Skeletons */}
          {workspace.isLoadingNotes ? (
            <div className={gridClass} data-testid="notes-loading-skeleton">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="rounded-2xl border border-brand-gold/15 bg-card/70 p-5 space-y-3 min-h-[176px]"
                >
                  <Skeleton className="h-4 w-2/3" />
                  <Skeleton className="h-3 w-full" />
                  <Skeleton className="h-3 w-5/6" />
                </div>
              ))}
            </div>
          ) : workspace.notes.length === 0 ? (
            <div
              className="p-12 text-center rounded-3xl border border-dashed border-brand-gold/25 bg-card/50 my-4 space-y-3"
              data-testid="notes-empty-state"
            >
              <div className="w-12 h-12 rounded-2xl bg-brand-gold/15 text-brand-gold-deep dark:text-brand-gold mx-auto flex items-center justify-center">
                {hasActiveFilters ? (
                  <Search className="w-6 h-6" />
                ) : view === 'archive' ? (
                  <Archive className="w-6 h-6" />
                ) : view === 'trash' ? (
                  <Trash2 className="w-6 h-6" />
                ) : view === 'pinned' ? (
                  <Pin className="w-6 h-6" />
                ) : (
                  <BookOpen className="w-6 h-6" />
                )}
              </div>
              <h3 className="font-serif font-bold text-xl text-foreground">
                {hasActiveFilters
                  ? 'No matching notes'
                  : view === 'notes'
                    ? 'The ashtray is empty'
                    : view === 'pinned'
                      ? 'No pinned notes'
                      : view === 'archive'
                        ? 'No archived notes'
                        : 'Trash is empty'}
              </h3>
              <p className="text-sm text-muted-foreground max-w-sm mx-auto">
                {hasActiveFilters
                  ? 'Try a different search term or clear your active filters.'
                  : view === 'notes'
                    ? 'Pull a fresh cigarette above to light your first thought.'
                    : 'Your notes will appear here when organized.'}
              </p>
              <div className="pt-2 flex items-center justify-center gap-2">
                {hasActiveFilters ? (
                  <Button variant="outline" size="sm" onClick={clearFilters} className="rounded-xl">
                    Clear filters
                  </Button>
                ) : view === 'notes' ? (
                  <Button
                    size="sm"
                    onClick={() => void handleCreateAndOpen('text')}
                    className="rounded-xl gold-foil-surface text-[#241607] font-bold gap-1.5"
                  >
                    <Plus className="w-4 h-4" />
                    Create note
                  </Button>
                ) : (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => navigate('notes')}
                    className="rounded-xl"
                  >
                    Back to notes
                  </Button>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-8">
              {view === 'notes' ? (
                <>
                  {pinnedNotes.length > 0 && (
                    <section aria-label="Pinned notes" className="space-y-3">
                      <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-[0.14em] text-muted-foreground font-semibold">
                        <Pin className="w-3.5 h-3.5 text-brand-gold-deep dark:text-brand-gold fill-current" />
                        <span>Pinned Reserve ({pinnedNotes.length})</span>
                      </div>
                      <div className={gridClass} data-testid="pinned-notes-grid">
                        {pinnedNotes.map(renderCard)}
                      </div>
                    </section>
                  )}

                  {otherNotes.length > 0 && (
                    <section aria-label="Other notes" className="space-y-3">
                      {pinnedNotes.length > 0 && (
                        <div className="text-xs font-mono uppercase tracking-[0.14em] text-muted-foreground font-semibold">
                          <span>Smoked Thoughts ({otherNotes.length})</span>
                        </div>
                      )}
                      <div className={gridClass} data-testid="other-notes-grid">
                        {otherNotes.map(renderCard)}
                      </div>
                    </section>
                  )}
                </>
              ) : (
                <section aria-label={`${view} notes`} className="space-y-3">
                  <div
                    className={gridClass}
                    data-testid={view === 'pinned' ? 'pinned-notes-grid' : `${view}-notes-grid`}
                  >
                    {workspace.notes.map(renderCard)}
                  </div>
                </section>
              )}

              {workspace.hasMore && (
                <div className="flex justify-center pt-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={workspace.isLoadingMore}
                    onClick={() => void workspace.loadMoreNotes()}
                    className="rounded-xl gap-2"
                    data-testid="load-more-notes-button"
                  >
                    {workspace.isLoadingMore && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>Load more notes</span>
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Slim Vertical Ashtray Rail (mirroring reference right avatar rail) */}
        <AshtrayRail
          notes={workspace.notes}
          freshLeft={freshLeft}
          onSelectNote={handleOpenNote}
          onPullNew={() => void handlePullAndLight()}
        />
      </div>

      {/* Note Editor Dialog */}
      <NoteEditorDialog
        note={synchronizedActiveNote}
        open={isEditorOpen && synchronizedActiveNote !== null}
        categories={workspace.categories}
        tags={workspace.tags}
        autosaveDebounceMs={autosaveDebounceMs}
        onClose={handleCloseEditor}
        onUpdateNote={workspace.updateNote}
        onTogglePin={workspace.togglePin}
        onToggleArchive={workspace.toggleArchive}
        onSoftDelete={workspace.softDeleteNote}
        onRestore={workspace.restoreNote}
        onRequestPermanentDelete={(n) => setPendingDeleteNote(n)}
        onAddTagToNote={workspace.addTagToNote}
        onRemoveTagFromNote={workspace.removeTagFromNote}
        onCreateTag={workspace.createTag}
        onChecklistItemsChange={workspace.syncChecklistItems}
      />

      {/* Confirm Permanent Delete Dialog */}
      <ConfirmDeleteDialog
        open={pendingDeleteNote !== null}
        title="Delete note permanently?"
        description={`"${pendingDeleteNote?.title || 'Untitled Note'}" and all of its checklist items will be permanently removed. This action cannot be undone.`}
        isLoading={isDeletingPermanent}
        onCancel={() => setPendingDeleteNote(null)}
        onConfirm={() => void handleConfirmPermanentDelete()}
      />

      {/* Category & Label Management Dialogs */}
      <ManageCategoriesDialog
        open={isCategoriesDialogOpen}
        categories={workspace.categories}
        onClose={() => setIsCategoriesDialogOpen(false)}
        onCreateCategory={workspace.createCategory}
        onDeleteCategory={handleDeleteCategory}
      />

      <ManageTagsDialog
        open={isTagsDialogOpen}
        tags={workspace.tags}
        onClose={() => setIsTagsDialogOpen(false)}
        onCreateTag={workspace.createTag}
        onDeleteTag={handleDeleteTag}
      />

      {/* Post-Ash Confirmation Toast */}
      {lastAshedNote && (
        <div
          role="status"
          data-testid="post-ash-toast"
          className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 px-4 py-2.5 rounded-2xl border border-brand-gold/40 bg-popover/95 backdrop-blur-xl shadow-2xl text-xs animate-scale-in"
        >
          <CircleDot className="w-4 h-4 text-brand-gold-deep dark:text-brand-gold shrink-0" />
          <span className="text-foreground font-medium truncate max-w-[200px] sm:max-w-[280px]">
            Ashed &amp; saved in the tray
          </span>
          <button
            type="button"
            onClick={() => {
              const target = lastAshedNote;
              setLastAshedNote(null);
              handleOpenNote(target);
            }}
            className="font-mono font-semibold text-brand-gold-deep dark:text-brand-gold hover:underline shrink-0"
          >
            Open
          </button>
          <button
            type="button"
            onClick={() => setLastAshedNote(null)}
            aria-label="Dismiss notification"
            className="p-0.5 text-muted-foreground hover:text-foreground shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </AppShell>
  );
}
