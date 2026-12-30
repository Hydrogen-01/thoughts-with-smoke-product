import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, act, within } from '@testing-library/react';
import { TooltipProvider } from '@/components/ui/tooltip';
import { NavigationProvider } from '@/components/router/AppRouter';
import { AuthProvider } from '@/lib/auth/auth-provider';
import { ApiProvider } from '@/lib/api/api-provider';
import { MockAuthClient } from '@/lib/auth/mock-auth-client';
import { MockApiAdapter } from '@/lib/api/mock-api-adapter';
import { MockDatabase } from '@/lib/api/storage/mock-database';
import { MemoryStorageDriver } from '@/lib/api/storage/memory-storage-driver';
import { NotesWorkspace } from '../NotesWorkspace';

function setupWorkspace() {
  const driver = new MemoryStorageDriver();
  const db = new MockDatabase(driver);
  const authClient = new MockAuthClient({ driver });
  const apiClient = new MockApiAdapter({ db, authClient });

  return render(
    <TooltipProvider delayDuration={0}>
      <AuthProvider client={authClient}>
        <ApiProvider client={apiClient}>
          <NavigationProvider initialHash="#/notes">
            <NotesWorkspace autosaveDebounceMs={25} />
          </NavigationProvider>
        </ApiProvider>
      </AuthProvider>
    </TooltipProvider>
  );
}

describe('Single-Screen Smoke Ritual Showcase', () => {
  beforeEach(() => {
    window.localStorage?.clear?.();
    window.location.hash = '#/notes';
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows both the cigarette box and ashtray on the single screen right after login', async () => {
    setupWorkspace();

    const hero = await screen.findByTestId('ritual-hero-banner');
    expect(within(hero).getByTestId('cigarette-box-trigger')).toBeInTheDocument();
    expect(within(hero).getByTestId('ashtray-trigger')).toBeInTheDocument();
    expect(within(hero).getByText(/New thoughts,/i)).toBeInTheDocument();
    expect(within(hero).getByText(/Old thoughts, smoked cigarette\./i)).toBeInTheDocument();
  });

  it('animates pulling a cigarette, lighting with brass lighter, writing, and ashing permanently out of the pack', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    setupWorkspace();

    const box = await screen.findByTestId('cigarette-box-trigger');
    expect(box).toHaveAttribute('aria-label', expect.stringContaining('6 of 6 remaining'));

    fireEvent.click(box);

    // Phase 1: pulling
    expect(screen.getByText('Drawing a fresh cigarette...')).toBeInTheDocument();

    // Phase 2: brass lighter ignition
    await act(async () => {
      vi.advanceTimersByTime(650);
    });
    expect(screen.getByTestId('lighter-ignition-stage')).toBeInTheDocument();

    // Phase 3: lit composer
    await act(async () => {
      vi.advanceTimersByTime(1100);
    });
    expect(await screen.findByTestId('lit-note-composer')).toBeInTheDocument();

    // Phase 4: Finish & Ash decrements pack permanently (never returns to box)
    fireEvent.click(screen.getByTestId('finish-and-ash-button'));

    await act(async () => {
      vi.advanceTimersByTime(100);
    });
    expect(screen.getByText('Stubbing out into the ashtray...')).toBeInTheDocument();

    await act(async () => {
      vi.advanceTimersByTime(950);
    });

    expect(screen.getByTestId('cigarette-box-trigger')).toHaveAttribute(
      'aria-label',
      expect.stringContaining('5 of 6 remaining')
    );
  });
});
