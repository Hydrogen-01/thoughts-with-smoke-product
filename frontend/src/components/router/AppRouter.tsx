import { createContext, useContext, useEffect, useState, useMemo, type ReactNode } from 'react';

export type AppView = 'notes' | 'pinned' | 'archive' | 'trash' | 'login' | 'register';

export interface RouteState {
  view: AppView;
  noteId: string | null;
  rawHash: string;
}

export interface NavigationContextValue extends RouteState {
  navigate: (view: AppView, noteId?: string | null) => void;
  openNote: (noteId: string) => void;
  closeNote: () => void;
}

const NavigationContext = createContext<NavigationContextValue | null>(null);

export function parseHash(hash: string): RouteState {
  // Normalize: remove leading # and any leading/trailing slashes
  const clean = hash.replace(/^#\/?/, '').replace(/\/+$/, '');

  if (!clean || clean === 'notes') {
    return { view: 'notes', noteId: null, rawHash: hash };
  }

  if (clean === 'pinned') {
    return { view: 'pinned', noteId: null, rawHash: hash };
  }

  if (clean === 'archive') {
    return { view: 'archive', noteId: null, rawHash: hash };
  }

  if (clean === 'trash') {
    return { view: 'trash', noteId: null, rawHash: hash };
  }

  if (clean === 'login') {
    return { view: 'login', noteId: null, rawHash: hash };
  }

  if (clean === 'register') {
    return { view: 'register', noteId: null, rawHash: hash };
  }

  // Deep link match: notes/:id
  // Must have exactly two segments: ['notes', ':id']
  const segments = clean.split('/');
  if (segments[0] === 'notes') {
    if (segments.length === 2 && segments[1].length > 0) {
      try {
        const decodedId = decodeURIComponent(segments[1]);
        if (decodedId.trim().length > 0) {
          return { view: 'notes', noteId: decodedId, rawHash: hash };
        }
      } catch {
        // Malformed URI percent encoding (e.g. %invalid, %E0%A4%A)
        // Fall back safely without throwing
        return { view: 'notes', noteId: null, rawHash: hash };
      }
    }
    // Extra segments (e.g. notes/123/edit) or empty ID fallback safely to notes view
    return { view: 'notes', noteId: null, rawHash: hash };
  }

  // Unrecognized routes default safely to 'notes'
  return { view: 'notes', noteId: null, rawHash: hash };
}

export interface NavigationProviderProps {
  initialHash?: string;
  children: ReactNode;
}

export function NavigationProvider({ initialHash, children }: NavigationProviderProps) {
  const [routeState, setRouteState] = useState<RouteState>(() => {
    if (initialHash !== undefined) {
      return parseHash(initialHash);
    }
    if (typeof window !== 'undefined') {
      return parseHash(window.location.hash);
    }
    return { view: 'notes', noteId: null, rawHash: '#/notes' };
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleHashChange = () => {
      setRouteState(parseHash(window.location.hash));
    };

    window.addEventListener('hashchange', handleHashChange);
    return () => {
      window.removeEventListener('hashchange', handleHashChange);
    };
  }, []);

  const navigate = useMemo(() => {
    return (view: AppView, noteId?: string | null) => {
      const targetHash = noteId ? `#/notes/${encodeURIComponent(noteId)}` : `#/${view}`;
      if (typeof window !== 'undefined') {
        window.location.hash = targetHash;
      }
      setRouteState(parseHash(targetHash));
    };
  }, []);

  const openNote = useMemo(() => {
    return (noteId: string) => navigate('notes', noteId);
  }, [navigate]);

  const closeNote = useMemo(() => {
    return () => navigate(routeState.view, null);
  }, [navigate, routeState.view]);

  const value = useMemo<NavigationContextValue>(() => ({
    ...routeState,
    navigate,
    openNote,
    closeNote,
  }), [routeState, navigate, openNote, closeNote]);

  return <NavigationContext.Provider value={value}>{children}</NavigationContext.Provider>;
}

export function useNavigation(): NavigationContextValue {
  const context = useContext(NavigationContext);
  if (!context) {
    throw new Error('useNavigation must be used within a NavigationProvider');
  }
  return context;
}
