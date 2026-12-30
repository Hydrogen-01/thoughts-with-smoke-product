import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { TooltipProvider } from '@/components/ui/tooltip';
import { NavigationProvider } from '@/components/router/AppRouter';
import { AuthProvider } from '@/lib/auth/auth-provider';
import { ApiProvider } from '@/lib/api/api-provider';
import { MockAuthClient } from '@/lib/auth/mock-auth-client';
import { MockApiAdapter } from '@/lib/api/mock-api-adapter';
import { MockDatabase } from '@/lib/api/storage/mock-database';
import { MemoryStorageDriver } from '@/lib/api/storage/memory-storage-driver';
import { NotesWorkspace } from '../NotesWorkspace';

function setupWorkspace(options?: { initialHash?: string; autosaveDebounceMs?: number }) {
  const driver = new MemoryStorageDriver();
  const db = new MockDatabase(driver);
  const authClient = new MockAuthClient({ driver });
  const apiClient = new MockApiAdapter({ db, authClient });

  const utils = render(
    <TooltipProvider delayDuration={0}>
      <AuthProvider client={authClient}>
        <ApiProvider client={apiClient}>
          <NavigationProvider initialHash={options?.initialHash ?? '#/notes'}>
            <NotesWorkspace autosaveDebounceMs={options?.autosaveDebounceMs ?? 40} />
          </NavigationProvider>
        </ApiProvider>
      </AuthProvider>
    </TooltipProvider>
  );

  return { ...utils, apiClient, authClient, db };
}

async function enterDashboardViaAshtray() {
  const ashtrayBtn = await screen.findByTestId('open-ashtray-view-button');
  fireEvent.click(ashtrayBtn);
  const dashBtn = await screen.findByTestId('open-full-dashboard-button');
  fireEvent.click(dashBtn);
  await screen.findByTestId('dashboard-workspace');
}

const ELENA_NOTE_1_ID = '30000000-0000-0000-0000-000000000001';
const ELENA_NOTE_1_TITLE = 'System Principles & Calm Editorial Philosophy';

describe('NotesWorkspace Integration Suite', () => {
  beforeEach(() => {
    window.location.hash = '#/notes';
  });

  it('loads and renders Elena seed notes, categories, and tags', async () => {
    setupWorkspace();
    await enterDashboardViaAshtray();

    const pinnedGrid = await screen.findByTestId('pinned-notes-grid');
    expect(within(pinnedGrid).getByText(ELENA_NOTE_1_TITLE)).toBeInTheDocument();
    expect(screen.getByTestId('pack-stats-ring')).toBeInTheDocument();
    expect(screen.getByTestId('sidebar-category-10000000-0000-0000-0000-000000000001')).toBeInTheDocument();
    expect(screen.getByTestId('sidebar-tag-20000000-0000-0000-0000-000000000001')).toBeInTheDocument();
  });

  it('creates a new note via the quick-note capture bar', async () => {
    setupWorkspace();
    await enterDashboardViaAshtray();

    await screen.findByTestId('pinned-notes-grid');
    const titleInput = screen.getByTestId('quick-note-input');
    fireEvent.focus(titleInput);
    fireEvent.change(titleInput, { target: { value: 'Quick Captured Thought' } });

    const contentInput = screen.getByTestId('quick-note-content-input');
    fireEvent.change(contentInput, { target: { value: 'Saved directly via MockApiAdapter.' } });

    fireEvent.click(screen.getByTestId('quick-note-submit'));

    await waitFor(() => {
      const otherGrid = screen.getByTestId('other-notes-grid');
      expect(within(otherGrid).getByText('Quick Captured Thought')).toBeInTheDocument();
      expect(within(otherGrid).getByText('Saved directly via MockApiAdapter.')).toBeInTheDocument();
    });
  });

  it('opens editor, autosaves edits with Saving/Saved status, and persists changes', async () => {
    setupWorkspace({ autosaveDebounceMs: 30 });
    await enterDashboardViaAshtray();

    const card = await screen.findByTestId(`note-card-${ELENA_NOTE_1_ID}`);
    fireEvent.click(card);

    expect(await screen.findByTestId('note-editor-dialog')).toBeInTheDocument();

    const titleInput = screen.getByTestId('editor-title-input');
    fireEvent.change(titleInput, { target: { value: 'Updated Editorial Philosophy' } });

    await waitFor(() => {
      expect(screen.getByTestId('autosave-status')).toHaveTextContent('Saved');
    });

    fireEvent.click(screen.getByTestId('editor-close-button'));

    await waitFor(() => {
      expect(screen.queryByTestId('note-editor-dialog')).not.toBeInTheDocument();
    });
    expect(within(screen.getByTestId(`note-card-${ELENA_NOTE_1_ID}`)).getByText('Updated Editorial Philosophy')).toBeInTheDocument();
  });

  it('surfaces autosave errors and lets the user retry cleanly', async () => {
    const { apiClient } = setupWorkspace({ autosaveDebounceMs: 20 });
    await enterDashboardViaAshtray();

    const updateSpy = vi
      .spyOn(apiClient, 'updateNote')
      .mockRejectedValueOnce(new Error('Network unavailable'));

    const card = await screen.findByTestId(`note-card-${ELENA_NOTE_1_ID}`);
    fireEvent.click(card);

    const titleInput = await screen.findByTestId('editor-title-input');
    fireEvent.change(titleInput, { target: { value: 'Retry Save Title' } });

    expect(await screen.findByTestId('autosave-retry-button')).toBeInTheDocument();
    expect(screen.getByTestId('autosave-status')).toHaveTextContent('Network unavailable');

    fireEvent.click(screen.getByTestId('autosave-retry-button'));

    await waitFor(() => {
      expect(screen.getByTestId('autosave-status')).toHaveTextContent('Saved');
    });
    expect(updateSpy).toHaveBeenCalledTimes(2);
    updateSpy.mockRestore();
  });

  it('supports pin/unpin, archive, trash, restore, and permanent delete with confirmation', async () => {
    setupWorkspace();
    await enterDashboardViaAshtray();

    await screen.findByTestId(`note-card-${ELENA_NOTE_1_ID}`);

    // Unpin note -> moves from pinned grid to other grid
    fireEvent.click(screen.getByTestId(`note-pin-${ELENA_NOTE_1_ID}`));
    await waitFor(() => {
      const otherGrid = screen.getByTestId('other-notes-grid');
      expect(within(otherGrid).getByText(ELENA_NOTE_1_TITLE)).toBeInTheDocument();
    });

    // Archive note -> disappears from All notes, appears in Archive
    fireEvent.click(screen.getByTestId(`note-archive-${ELENA_NOTE_1_ID}`));
    await waitFor(() => {
      expect(screen.queryByTestId(`note-card-${ELENA_NOTE_1_ID}`)).not.toBeInTheDocument();
    });
    fireEvent.click(screen.getByTestId('nav-item-archive'));
    expect(await screen.findByTestId(`note-card-${ELENA_NOTE_1_ID}`)).toBeInTheDocument();

    // Unarchive back to All notes
    fireEvent.click(screen.getByTestId(`note-archive-${ELENA_NOTE_1_ID}`));
    await waitFor(() => {
      expect(screen.queryByTestId(`note-card-${ELENA_NOTE_1_ID}`)).not.toBeInTheDocument();
    });
    fireEvent.click(screen.getByTestId('nav-item-notes'));
    expect(await screen.findByTestId(`note-card-${ELENA_NOTE_1_ID}`)).toBeInTheDocument();

    // Soft-delete -> Trash
    fireEvent.click(screen.getByTestId(`note-trash-${ELENA_NOTE_1_ID}`));
    await waitFor(() => {
      expect(screen.queryByTestId(`note-card-${ELENA_NOTE_1_ID}`)).not.toBeInTheDocument();
    });
    fireEvent.click(screen.getByTestId('nav-item-trash'));
    expect(await screen.findByTestId(`note-card-${ELENA_NOTE_1_ID}`)).toBeInTheDocument();

    // Restore -> back to All notes
    fireEvent.click(screen.getByTestId(`note-restore-${ELENA_NOTE_1_ID}`));
    await waitFor(() => {
      expect(screen.queryByTestId(`note-card-${ELENA_NOTE_1_ID}`)).not.toBeInTheDocument();
    });
    fireEvent.click(screen.getByTestId('nav-item-notes'));
    expect(await screen.findByTestId(`note-card-${ELENA_NOTE_1_ID}`)).toBeInTheDocument();

    // Soft-delete again, then permanently delete via confirmation dialog
    fireEvent.click(screen.getByTestId(`note-trash-${ELENA_NOTE_1_ID}`));
    await waitFor(() => {
      expect(screen.queryByTestId(`note-card-${ELENA_NOTE_1_ID}`)).not.toBeInTheDocument();
    });
    fireEvent.click(screen.getByTestId('nav-item-trash'));
    await screen.findByTestId(`note-card-${ELENA_NOTE_1_ID}`);

    fireEvent.click(screen.getByTestId(`note-permanent-delete-${ELENA_NOTE_1_ID}`));
    expect(await screen.findByTestId('confirm-delete-dialog')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('confirm-delete-submit'));
    await waitFor(() => {
      expect(screen.queryByTestId(`note-card-${ELENA_NOTE_1_ID}`)).not.toBeInTheDocument();
    });
  });

  it('creates a checklist note and supports adding, toggling, and deleting items', async () => {
    setupWorkspace();
    await enterDashboardViaAshtray();

    await screen.findByTestId('pinned-notes-grid');
    fireEvent.click(screen.getByTestId('quick-note-checklist-button'));

    const checklistEditor = await screen.findByTestId('checklist-editor');

    const itemInput = screen.getByTestId('checklist-new-item-input');
    fireEvent.change(itemInput, { target: { value: 'Ship Stage A frontend' } });
    fireEvent.click(screen.getByTestId('checklist-add-item-button'));

    expect(await within(checklistEditor).findByText('Ship Stage A frontend')).toBeInTheDocument();
    expect(screen.getByTestId('checklist-progress')).toHaveTextContent('0 / 1 completed');

    const toggleButton = screen.getByLabelText('Mark "Ship Stage A frontend" complete');
    fireEvent.click(toggleButton);

    await waitFor(() => {
      expect(screen.getByTestId('checklist-progress')).toHaveTextContent('1 / 1 completed');
    });

    const deleteButton = screen.getByLabelText('Delete "Ship Stage A frontend"');
    fireEvent.click(deleteButton);

    await waitFor(() => {
      expect(within(checklistEditor).queryByText('Ship Stage A frontend')).not.toBeInTheDocument();
    });
  });

  it('filters notes by category and label from the sidebar and creates a new category', async () => {
    setupWorkspace();
    await enterDashboardViaAshtray();

    await screen.findByTestId(`note-card-${ELENA_NOTE_1_ID}`);

    // Filter by category "Reflections"
    fireEvent.click(screen.getByTestId('sidebar-category-10000000-0000-0000-0000-000000000002'));
    await waitFor(() => {
      expect(screen.getByTestId('active-filters-bar')).toHaveTextContent('Reflections');
      expect(screen.queryByTestId(`note-card-${ELENA_NOTE_1_ID}`)).not.toBeInTheDocument();
    });

    // Clear filters
    fireEvent.click(screen.getByText('Clear all'));
    expect(await screen.findByTestId(`note-card-${ELENA_NOTE_1_ID}`)).toBeInTheDocument();

    // Create a new category via Manage Categories dialog
    fireEvent.click(screen.getByTestId('sidebar-manage-categories'));
    const catDialog = await screen.findByTestId('manage-categories-dialog');
    fireEvent.change(screen.getByTestId('new-category-input'), {
      target: { value: 'Research' },
    });
    fireEvent.click(screen.getByTestId('create-category-button'));

    expect(await within(catDialog).findByText('Research')).toBeInTheDocument();
    expect(within(screen.getByTestId('app-sidebar')).getByText('Research')).toBeInTheDocument();
  });
});
