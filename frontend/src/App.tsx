import { useState, useEffect } from 'react';
import {
  Pin,
  Plus,
  BookOpen,
  Archive,
  Trash2,
  CheckCircle2,
  Sparkles,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { NavigationProvider, useNavigation } from '@/components/router/AppRouter';
import { AppShell } from '@/components/layout/AppShell';
import { AuthProvider, useAuth } from '@/lib/auth/auth-provider';
import type { AuthClient } from '@/lib/auth/auth-client.interface';
import type { AuthClientConfig } from '@/lib/auth/auth-client.factory';
import { ConnectedApiProvider } from '@/components/auth/ConnectedApiProvider';
import { LoginForm } from '@/components/auth/LoginForm';
import { RegisterForm } from '@/components/auth/RegisterForm';
import { AuthLoadingSplash } from '@/components/auth/AuthLoadingSplash';
import { UserWorkspaceBoundary } from '@/components/auth/UserWorkspaceBoundary';

interface ShellDemoCard {
  id: string;
  title: string;
  body: string;
  isPinned: boolean;
  surface: 'paper' | 'ember' | 'ash' | 'charcoal';
  updatedAt: string;
  isChecklist?: boolean;
}

const DEMO_CARDS: ShellDemoCard[] = [
  {
    id: 'demo-1',
    title: 'Thoughts with Smoke: Architecture Vision',
    body: 'A calm, contemplative space for notes and personal knowledge. Built on a modular monolith with clean seams: React frontend, typed API contracts, and swappable storage layers.',
    isPinned: true,
    surface: 'ember',
    updatedAt: '10 mins ago',
  },
  {
    id: 'demo-2',
    title: 'FastAPI & Storage Layer Design',
    body: 'Router → dependency (auth) → service → repository → response model. Keep routers strictly focused on HTTP translation while repositories encapsulate persistence.',
    isPinned: true,
    surface: 'paper',
    updatedAt: '1 hour ago',
  },
  {
    id: 'demo-3',
    title: 'Reading & Reflection Queue',
    body: '1. Designing Data-Intensive Applications (Kleppmann)\n2. Architecture Patterns with Python (Percival & Gregory)\n3. PostgreSQL 16 Internals & Index Types',
    isPinned: false,
    surface: 'ash',
    updatedAt: 'Yesterday',
    isChecklist: true,
  },
  {
    id: 'demo-4',
    title: 'Contemplative UI Metaphors',
    body: 'Smoke as an ambient visual storytelling tool: the pause between thoughts, where ideas take shape. Charcoal and ash surfaces, warm ember accents, and distraction-free typography.',
    isPinned: false,
    surface: 'charcoal',
    updatedAt: 'Nov 14',
  },
  {
    id: 'demo-5',
    title: 'Single-Flight Autosave Guarantees',
    body: 'Coalesce rapid keystrokes into a single in-flight update. Protect against stale server responses with monotonic generation epochs. Never drop user input during unmount.',
    isPinned: false,
    surface: 'paper',
    updatedAt: 'Nov 13',
  },
  {
    id: 'demo-6',
    title: 'Accessible Responsive Grid System',
    body: 'Use row-major CSS Grid across 640px tablet, 1024px laptop, and 1440px desktop breakpoints to guarantee strict WCAG 2.4.3 focus ordering for keyboard navigation.',
    isPinned: false,
    surface: 'ember',
    updatedAt: 'Nov 12',
  },
];

function AppContent() {
  const { user, isLoading, isAuthenticated } = useAuth();
  const { view, rawHash, navigate, setReturnTarget } = useNavigation();
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  // If navigating to a protected route while unauthenticated, save return target safely in effect
  useEffect(() => {
    if (!isLoading && !isAuthenticated && view !== 'login' && view !== 'register') {
      setReturnTarget(rawHash);
    }
  }, [isLoading, isAuthenticated, view, rawHash, setReturnTarget]);

  // If already authenticated and accessing login/register, redirect to notes
  useEffect(() => {
    if (!isLoading && isAuthenticated && (view === 'login' || view === 'register')) {
      navigate('notes');
    }
  }, [isLoading, isAuthenticated, view, navigate]);

  // Zero-flash guarantee: while resolving session, render loading splash
  if (isLoading || (isAuthenticated && (view === 'login' || view === 'register'))) {
    return <AuthLoadingSplash />;
  }

  // Unauthenticated routing: render Register or Login form
  if (!isAuthenticated) {
    if (view === 'register') {
      return <RegisterForm />;
    }
    return <LoginForm />;
  }

  // Filter static demo cards based on active view
  const visibleCards = DEMO_CARDS.filter((c) => {
    if (view === 'pinned') return c.isPinned;
    if (view === 'archive' || view === 'trash') return false;
    return true;
  });

  const pinnedCards = visibleCards.filter((c) => c.isPinned);
  const otherCards = visibleCards.filter((c) => !c.isPinned);

  const getSurfaceClass = (surface: ShellDemoCard['surface']) => {
    switch (surface) {
      case 'ember':
        return 'bg-brand-ember/60 border-[#F6D2BD] dark:bg-brand-ember-dark/70 dark:border-[#4A3728]';
      case 'ash':
        return 'bg-brand-ash/70 border-[#D5D7DA] dark:bg-brand-ash-dark/70 dark:border-[#3D3E42]';
      case 'charcoal':
        return 'bg-white/80 border-border dark:bg-[#252527] dark:border-[#3A3B3E]';
      case 'paper':
      default:
        return 'bg-card border-border';
    }
  };

  const renderCard = (card: ShellDemoCard) => (
    <article
      key={card.id}
      className={`rounded-2xl p-5 border text-card-foreground shadow-xs flex flex-col justify-between cursor-default select-text ${getSurfaceClass(
        card.surface
      )}`}
      data-testid={`note-card-${card.id}`}
    >
      <div>
        <div className="flex items-start justify-between gap-3 mb-2">
          <h3 className="font-sans font-bold text-[15px] leading-snug tracking-tight text-foreground line-clamp-2">
            {card.title}
          </h3>
          {card.isPinned && (
            <span
              aria-label="Pinned note preview"
              className="p-1.5 rounded-lg text-brand-orange bg-brand-orange/10 shrink-0"
            >
              <Pin className="w-3.5 h-3.5 fill-current" />
            </span>
          )}
        </div>

        <p className="font-sans text-[13px] leading-relaxed text-muted-foreground whitespace-pre-line line-clamp-4">
          {card.body}
        </p>
      </div>

      <div className="mt-4 pt-3 border-t border-border/40 flex items-center justify-between text-[11px] font-mono text-muted-foreground">
        <span>{card.updatedAt}</span>
        {card.isChecklist ? (
          <span className="flex items-center gap-1 text-brand-orange font-sans font-medium text-xs">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Checklist</span>
          </span>
        ) : (
          <span className="text-[10px] text-muted-foreground/60 uppercase tracking-wider">
            Demo Card
          </span>
        )}
      </div>
    </article>
  );

  return (
    <UserWorkspaceBoundary key={user?.id ?? 'anonymous'} userId={user?.id ?? 'anonymous'}>
      <AppShell
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
      >
        <div className="space-y-8" data-testid="dashboard-workspace">
          {/* Quick Note Capture Bar (Disabled shell preview for Task A.3.1) */}
          {(view === 'notes' || view === 'pinned') && (
            <div className="max-w-[620px] mx-auto w-full">
              <div className="relative flex items-center p-1.5 rounded-2xl bg-card/60 border border-border/80 shadow-xs opacity-75">
                <input
                  type="text"
                  disabled
                  placeholder="Quick note capture arriving in Task A.3.3..."
                  aria-label="Quick note capture preview"
                  className="w-full px-4 py-2 bg-transparent text-sm text-muted-foreground placeholder:text-muted-foreground/70 cursor-not-allowed focus:outline-hidden"
                  data-testid="quick-note-input"
                />
                <Button
                  variant="outline"
                  size="sm"
                  disabled
                  className="rounded-xl px-3.5 h-8 gap-1.5 shrink-0 opacity-60 cursor-not-allowed text-xs font-mono"
                  data-testid="quick-note-submit"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Task A.3.3</span>
                </Button>
              </div>
            </div>
          )}

          {/* Search Shell Status Notice (A.3.1 shell preview) */}
          {searchQuery.trim().length > 0 && (
            <div
              role="status"
              className="p-3.5 rounded-xl border border-dashed border-brand-orange/40 bg-brand-orange/5 text-xs font-mono text-muted-foreground flex flex-col sm:flex-row sm:items-center justify-between gap-1"
              data-testid="search-status-notice"
            >
              <span>Search query: &quot;{searchQuery}&quot;</span>
              <span className="text-brand-orange font-semibold">Note search filtering arrives in Task A.3.5</span>
            </div>
          )}

          {/* View Header */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight font-sans capitalize text-foreground">
                {view === 'notes' ? 'All notes' : view}
              </h1>
              <span className="px-2 py-0.5 rounded-full text-xs font-mono bg-muted text-muted-foreground">
                {visibleCards.length}
              </span>
            </div>

            <div className="flex items-center gap-2 text-xs font-mono text-muted-foreground">
              <span className="px-2 py-0.5 rounded-full bg-brand-orange/10 text-brand-orange border border-brand-orange/20 font-medium">
                Demo Shell Preview
              </span>
              <Sparkles className="w-3.5 h-3.5 text-brand-orange" />
            </div>
          </div>

          {/* Notes Grid: Row-major accessible CSS Grid */}
          {view === 'notes' ? (
            <div className="space-y-8">
              {/* Pinned Section */}
              {pinnedCards.length > 0 && (
                <section aria-label="Pinned notes" className="space-y-3">
                  <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-[0.14em] text-muted-foreground font-semibold">
                    <Pin className="w-3.5 h-3.5 text-brand-orange fill-current" />
                    <span>Pinned ({pinnedCards.length})</span>
                  </div>
                  <div
                    className={`grid ${
                      viewMode === 'grid'
                        ? 'grid-cols-1 tablet:grid-cols-2 laptop:grid-cols-3 desktop:grid-cols-4 gap-4'
                        : 'grid-cols-1 gap-3'
                    }`}
                    data-testid="pinned-notes-grid"
                  >
                    {pinnedCards.map(renderCard)}
                  </div>
                </section>
              )}

              {/* Other Notes Section */}
              <section aria-label="Other notes" className="space-y-3">
                {pinnedCards.length > 0 && (
                  <div className="text-xs font-mono uppercase tracking-[0.14em] text-muted-foreground font-semibold">
                    <span>Others ({otherCards.length})</span>
                  </div>
                )}
                <div
                  className={`grid ${
                    viewMode === 'grid'
                      ? 'grid-cols-1 tablet:grid-cols-2 laptop:grid-cols-3 desktop:grid-cols-4 gap-4'
                      : 'grid-cols-1 gap-3'
                  }`}
                  data-testid="other-notes-grid"
                >
                  {otherCards.map(renderCard)}
                </div>
              </section>
            </div>
          ) : view === 'pinned' ? (
            <section aria-label="Pinned notes" className="space-y-3">
              <div
                className={`grid ${
                  viewMode === 'grid'
                    ? 'grid-cols-1 tablet:grid-cols-2 laptop:grid-cols-3 desktop:grid-cols-4 gap-4'
                    : 'grid-cols-1 gap-3'
                }`}
                data-testid="pinned-notes-grid"
              >
                {pinnedCards.map(renderCard)}
              </div>
            </section>
          ) : (
            /* Empty State for Archive or Trash */
            <div className="p-12 text-center rounded-2xl border border-dashed border-border bg-card/40 my-8 space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-muted/50 text-muted-foreground mx-auto flex items-center justify-center">
                {view === 'archive' ? (
                  <Archive className="w-6 h-6" />
                ) : view === 'trash' ? (
                  <Trash2 className="w-6 h-6" />
                ) : (
                  <BookOpen className="w-6 h-6" />
                )}
              </div>
              <h3 className="font-bold text-base text-foreground capitalize">
                No {view} notes
              </h3>
              <p className="text-sm text-muted-foreground max-w-sm mx-auto">
                {view === 'archive'
                  ? 'Notes you archive are safely stored here out of your daily workspace.'
                  : 'Notes moved to trash stay here for recovery before permanent deletion.'}
              </p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => navigate('notes')}
                className="mt-2 rounded-xl"
              >
                Back to notes
              </Button>
            </div>
          )}
        </div>
      </AppShell>
    </UserWorkspaceBoundary>
  );
}

export interface AppProps {
  authClient?: AuthClient;
  authConfig?: AuthClientConfig;
  initialHash?: string;
}

export default function App({ authClient, authConfig, initialHash }: AppProps = {}) {
  return (
    <AuthProvider client={authClient} config={authConfig}>
      <ConnectedApiProvider>
        <NavigationProvider initialHash={initialHash}>
          <AppContent />
        </NavigationProvider>
      </ConnectedApiProvider>
    </AuthProvider>
  );
}
