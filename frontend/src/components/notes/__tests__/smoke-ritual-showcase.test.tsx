import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { TooltipProvider } from '@/components/ui/tooltip';
import { NavigationProvider } from '@/components/router/AppRouter';
import { AuthProvider } from '@/lib/auth/auth-provider';
import { ApiProvider } from '@/lib/api/api-provider';
import { MockAuthClient } from '@/lib/auth/mock-auth-client';
import { MockApiAdapter } from '@/lib/api/mock-api-adapter';
import { MockDatabase } from '@/lib/api/storage/mock-database';
import { MemoryStorageDriver } from '@/lib/api/storage/memory-storage-driver';
import { NotesWorkspace } from '../NotesWorkspace';

const ELENA_NOTE_1_ID = '30000000-0000-0000-0000-000000000001';
const ELENA_NOTE_1_TITLE = 'System Principles & Calm Editorial Philosophy';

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

describe('Pure Full-Screen Cigarette & Ashtray Gateway', () => {
  beforeEach(() => {
    window.localStorage?.clear?.();
    window.location.hash = '#/notes';
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows ONLY the cigarette box and ashtray first — zero dashboard, sidebar, or topbar', async () => {
    setupWorkspace();

    expect(await screen.findByTestId('ritual-gateway-page')).toBeInTheDocument();
    expect(screen.getByTestId('gateway-table-view')).toBeInTheDocument();
    expect(screen.getByTestId('cigarette-box-trigger')).toBeInTheDocument();
    expect(screen.getByTestId('ashtray-trigger')).toBeInTheDocument();

    // Dashboard chrome must NOT be shown on entry
    expect(screen.queryByTestId('dashboard-workspace')).not.toBeInTheDocument();
    expect(screen.queryByTestId('app-sidebar')).not.toBeInTheDocument();
    expect(screen.queryByTestId('app-topbar')).not.toBeInTheDocument();
  });

  it('opens the ashtray showing each smoked cigarette labeled with its title, and opens the dashboard on pick', async () => {
    setupWorkspace();

    const ashtray = await screen.findByTestId('ashtray-trigger');
    fireEvent.click(ashtray);

    expect(await screen.findByTestId('gateway-ashtray-view')).toBeInTheDocument();
    expect(screen.queryByTestId('dashboard-workspace')).not.toBeInTheDocument();

    // Each saved note appears as a smoked cigarette labeled with its title
    const cig = await screen.findByTestId(`ashtray-cigarette-${ELENA_NOTE_1_ID}`);
    expect(cig).toHaveTextContent(ELENA_NOTE_1_TITLE);

    // Picking a named smoked cigarette opens the dashboard with that note editor
    fireEvent.click(cig);

    expect(await screen.findByTestId('dashboard-workspace')).toBeInTheDocument();
    expect(await screen.findByTestId('note-editor-dialog')).toBeInTheDocument();
  });

  it('pulls a cigarette, lights with the brass lighter, opens dashboard in lit composer, and ashes permanently out of the pack', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    setupWorkspace();

    const box = await screen.findByTestId('cigarette-box-trigger');
    expect(box).toHaveAttribute('aria-label', expect.stringContaining('10 of 10 remaining'));

    fireEvent.click(box);

    // Phase 1: pulling on pure gateway screen
    expect(screen.getByText('Drawing a fresh cigarette...')).toBeInTheDocument();
    expect(screen.queryByTestId('dashboard-workspace')).not.toBeInTheDocument();

    // Phase 2: brass lighter ignition on pure gateway screen
    await act(async () => {
      vi.advanceTimersByTime(650);
    });
    expect(screen.getByTestId('lighter-ignition-stage')).toBeInTheDocument();
    expect(screen.queryByTestId('dashboard-workspace')).not.toBeInTheDocument();

    // Phase 3: opens dashboard straight into the lit composer
    await act(async () => {
      vi.advanceTimersByTime(1100);
    });
    expect(await screen.findByTestId('dashboard-workspace')).toBeInTheDocument();
    expect(await screen.findByTestId('lit-note-composer')).toBeInTheDocument();

    // Verify writing visibly shrinks BOTH the burn bar AND the left-hand cigarette paper height
    const burnBarBefore = Number(screen.getAllByTestId('cigarette-burn-bar')[0].getAttribute('data-burn-percent'));
    const handPaperBefore = Number(screen.getByTestId('left-hand-cigarette').getAttribute('data-paper-height'));
    expect(handPaperBefore).toBe(180);

    fireEvent.change(screen.getByTestId('lit-note-content-input'), {
      target: {
        value:
          'Rain taps softly against the detective office window while smoke curls upward from the glowing tip.',
      },
    });
    const burnBarAfter = Number(screen.getAllByTestId('cigarette-burn-bar')[0].getAttribute('data-burn-percent'));
    const handPaperAfter = Number(screen.getByTestId('left-hand-cigarette').getAttribute('data-paper-height'));
    expect(burnBarAfter).toBeGreaterThan(burnBarBefore + 30);
    expect(handPaperAfter).toBeLessThan(handPaperBefore - 60);

    // Toggle pure fullscreen manuscript page mode (only page + page number)
    fireEvent.click(screen.getByTestId('toggle-page-fullscreen-button'));
    expect(screen.getByTestId('fullscreen-manuscript-overlay')).toBeInTheDocument();
    expect(screen.getByTestId('fullscreen-page-number')).toHaveTextContent('— 1 —');
    fireEvent.click(screen.getByTestId('exit-page-fullscreen-button'));
    expect(screen.queryByTestId('fullscreen-manuscript-overlay')).not.toBeInTheDocument();

    // Phase 4: Finish & Ash permanently decrements remaining fresh cigarettes & shows post-ash toast
    fireEvent.click(screen.getByTestId('finish-and-ash-button'));

    await act(async () => {
      vi.advanceTimersByTime(100);
    });
    expect(screen.getByText('Stubbing out into the ashtray...')).toBeInTheDocument();
    expect(screen.getByTestId('post-ash-toast')).toBeInTheDocument();

    await act(async () => {
      vi.advanceTimersByTime(950);
    });

    expect(screen.getByTestId('cigarette-box-trigger')).toHaveAttribute(
      'aria-label',
      expect.stringContaining('9 of 10 remaining')
    );
  });
});
