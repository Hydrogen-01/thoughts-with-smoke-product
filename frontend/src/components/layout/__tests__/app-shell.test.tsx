import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within, waitFor } from '@testing-library/react';
import { TooltipProvider } from '../../ui/tooltip';
import { NavigationProvider } from '../../router/AppRouter';
import { AppShell } from '../AppShell';
import App from '../../../App';

function renderWithProviders(ui: React.ReactElement, initialHash = '#/notes') {
  return render(
    <TooltipProvider delayDuration={0}>
      <NavigationProvider initialHash={initialHash}>
        {ui}
      </NavigationProvider>
    </TooltipProvider>
  );
}

describe('AppShell & Brand System Layout Suite', () => {
  beforeEach(() => {
    window.location.hash = '';
  });

  it('renders application shell with sidebar, topbar, and smoke background', () => {
    renderWithProviders(
      <AppShell>
        <div data-testid="test-content">Main Content Area</div>
      </AppShell>
    );

    expect(screen.getByTestId('app-sidebar')).toBeInTheDocument();
    expect(screen.getByTestId('app-topbar')).toBeInTheDocument();
    expect(screen.getByTestId('test-content')).toBeInTheDocument();
  });

  it('renders all primary navigation links with active indicators', () => {
    renderWithProviders(<AppShell />);

    const notesNav = screen.getByTestId('nav-item-notes');
    const pinnedNav = screen.getByTestId('nav-item-pinned');
    const archiveNav = screen.getByTestId('nav-item-archive');
    const trashNav = screen.getByTestId('nav-item-trash');

    expect(notesNav).toHaveAttribute('aria-current', 'page');
    expect(pinnedNav).not.toHaveAttribute('aria-current');
    expect(archiveNav).not.toHaveAttribute('aria-current');
    expect(trashNav).not.toHaveAttribute('aria-current');

    // Click Pinned navigation
    fireEvent.click(pinnedNav);
    expect(window.location.hash).toBe('#/pinned');
  });

  it('clearly identifies user avatar as a demo persona preview', () => {
    renderWithProviders(<AppShell />);

    // Check avatar in TopBar
    const topBar = screen.getByTestId('app-topbar');
    const topBarAvatar = within(topBar).getByLabelText('Demo Persona: Elena Rostova');
    expect(topBarAvatar).toBeInTheDocument();
    expect(topBarAvatar).toHaveAttribute('title', 'Demo Persona: Elena Rostova (Static preview)');

    // Check sidebar persona label
    expect(screen.getByText('Demo Persona')).toBeInTheDocument();
  });

  it('renders sidebar New Note buttons as visibly disabled shell preview for Task A.3.3', () => {
    renderWithProviders(<AppShell />);

    const desktopNewNote = screen.getByTestId('sidebar-new-note-desktop');
    expect(desktopNewNote).toBeDisabled();
    expect(desktopNewNote).toHaveTextContent('New note (A.3.3)');
    expect(desktopNewNote).toHaveAttribute('title', 'Note creation arrives in Task A.3.3');

    const tabletNewNote = screen.getByTestId('sidebar-new-note-tablet');
    expect(tabletNewNote).toBeDisabled();
    expect(tabletNewNote).toHaveAttribute('aria-label', 'New note (Arriving in Task A.3.3)');
  });
});

describe('TopBar Keyboard Shortcut & Search UI Suite', () => {
  beforeEach(() => {
    window.location.hash = '';
  });

  it('handles search input query changes and clear button', () => {
    const handleSearch = vi.fn();

    renderWithProviders(
      <AppShell searchQuery="" onSearchChange={handleSearch} />
    );

    const searchInput = screen.getByTestId('topbar-search-input');
    expect(searchInput).toHaveAttribute('placeholder', 'Search notes... (Arriving in Task A.3.5)');

    fireEvent.change(searchInput, { target: { value: 'FastAPI' } });
    expect(handleSearch).toHaveBeenCalledWith('FastAPI');
  });

  it('focuses search input when global "/" keyboard shortcut is pressed without modifiers', () => {
    renderWithProviders(<AppShell />);

    const searchInput = screen.getByTestId('topbar-search-input');
    expect(searchInput).not.toHaveFocus();

    // Fire bare '/' keydown on window
    fireEvent.keyDown(window, { key: '/' });
    expect(searchInput).toHaveFocus();
  });

  it('ignores "/" shortcut when modifier keys (Ctrl, Meta, Alt) are active', () => {
    renderWithProviders(<AppShell />);

    const searchInput = screen.getByTestId('topbar-search-input');

    // Ctrl + /
    fireEvent.keyDown(window, { key: '/', ctrlKey: true });
    expect(searchInput).not.toHaveFocus();

    // Meta + / (Cmd + /)
    fireEvent.keyDown(window, { key: '/', metaKey: true });
    expect(searchInput).not.toHaveFocus();

    // Alt + /
    fireEvent.keyDown(window, { key: '/', altKey: true });
    expect(searchInput).not.toHaveFocus();
  });

  it('ignores "/" shortcut when focus is inside INPUT, TEXTAREA, SELECT, or contenteditable', () => {
    renderWithProviders(
      <AppShell>
        <div>
          <input data-testid="test-input" type="text" />
          <textarea data-testid="test-textarea" />
          <select data-testid="test-select">
            <option value="1">Option 1</option>
          </select>
          <div data-testid="test-editable" contentEditable="true" />
        </div>
      </AppShell>
    );

    const searchInput = screen.getByTestId('topbar-search-input');
    const testInput = screen.getByTestId('test-input');
    const testTextarea = screen.getByTestId('test-textarea');
    const testSelect = screen.getByTestId('test-select');
    const testEditable = screen.getByTestId('test-editable');

    // Focus input and press '/'
    testInput.focus();
    fireEvent.keyDown(testInput, { key: '/' });
    expect(searchInput).not.toHaveFocus();
    expect(testInput).toHaveFocus();

    // Focus textarea and press '/'
    testTextarea.focus();
    fireEvent.keyDown(testTextarea, { key: '/' });
    expect(searchInput).not.toHaveFocus();
    expect(testTextarea).toHaveFocus();

    // Focus select and press '/'
    testSelect.focus();
    fireEvent.keyDown(testSelect, { key: '/' });
    expect(searchInput).not.toHaveFocus();
    expect(testSelect).toHaveFocus();

    // Focus contenteditable and press '/'
    testEditable.focus();
    fireEvent.keyDown(testEditable, { key: '/' });
    expect(searchInput).not.toHaveFocus();
  });
});

describe('Mobile Navigation & Accessibility Suite', () => {
  beforeEach(() => {
    window.location.hash = '';
  });

  it('opens and closes mobile navigation drawer via trigger and close button', () => {
    renderWithProviders(<AppShell />);

    const menuTrigger = screen.getByTestId('mobile-menu-trigger');
    expect(menuTrigger).toHaveAttribute('aria-label', 'Open navigation drawer');

    // Open drawer
    fireEvent.click(menuTrigger);
    expect(screen.getByTestId('mobile-drawer')).toBeInTheDocument();
    expect(screen.getByLabelText('Mobile Navigation')).toBeInTheDocument();

    // Close button
    const closeBtn = screen.getByLabelText('Close menu');
    fireEvent.click(closeBtn);
    expect(screen.queryByTestId('mobile-drawer')).not.toBeInTheDocument();
  });

  it('closes mobile drawer when Escape key is pressed', () => {
    renderWithProviders(<AppShell />);

    const menuTrigger = screen.getByTestId('mobile-menu-trigger');
    fireEvent.click(menuTrigger);

    const drawer = screen.getByTestId('mobile-drawer');
    expect(drawer).toBeInTheDocument();

    // Press Escape
    fireEvent.keyDown(drawer, { key: 'Escape', code: 'Escape' });
    expect(screen.queryByTestId('mobile-drawer')).not.toBeInTheDocument();
  });

  it('closes mobile drawer and navigates after selecting a navigation item', () => {
    renderWithProviders(<AppShell />);

    const menuTrigger = screen.getByTestId('mobile-menu-trigger');
    fireEvent.click(menuTrigger);

    const pinnedNavItem = screen.getByTestId('mobile-nav-item-pinned');
    expect(pinnedNavItem).toBeInTheDocument();

    // Click item
    fireEvent.click(pinnedNavItem);
    expect(window.location.hash).toBe('#/pinned');
    expect(screen.queryByTestId('mobile-drawer')).not.toBeInTheDocument();
  });

  it('manages focus correctly when opening and closing mobile drawer with Escape', async () => {
    renderWithProviders(<AppShell />);

    const menuTrigger = screen.getByTestId('mobile-menu-trigger');
    menuTrigger.focus();
    expect(menuTrigger).toHaveFocus();

    // Open drawer
    fireEvent.click(menuTrigger);

    const drawer = screen.getByTestId('mobile-drawer');
    expect(drawer).toBeInTheDocument();

    // Opening the drawer moves focus inside the dialog
    expect(drawer.contains(document.activeElement)).toBe(true);

    // Press Escape
    fireEvent.keyDown(drawer, { key: 'Escape', code: 'Escape' });
    expect(screen.queryByTestId('mobile-drawer')).not.toBeInTheDocument();

    // Focus returns to the original menu trigger
    await waitFor(() => {
      expect(menuTrigger).toHaveFocus();
    });
  });

  it('renders mobile New Note button as visibly disabled shell preview for Task A.3.3', () => {
    renderWithProviders(<AppShell />);

    const menuTrigger = screen.getByTestId('mobile-menu-trigger');
    fireEvent.click(menuTrigger);

    const mobileNewNote = screen.getByTestId('mobile-new-note');
    expect(mobileNewNote).toBeDisabled();
    expect(mobileNewNote).toHaveTextContent('New note (Arrives in A.3.3)');
    expect(mobileNewNote).toHaveAttribute('title', 'Note creation arrives in Task A.3.3');
  });
});

describe('App Demonstration Content & Shell Boundaries Suite', () => {
  beforeEach(() => {
    window.location.hash = '';
  });

  it('renders dashboard workspace with static demo cards and clear demo labels', async () => {
    render(
      <TooltipProvider delayDuration={0}>
        <App />
      </TooltipProvider>
    );

    expect(await screen.findByTestId('dashboard-workspace')).toBeInTheDocument();
    expect(screen.getByText('Demo Shell Preview')).toBeInTheDocument();
    expect(screen.getByTestId('pinned-notes-grid')).toBeInTheDocument();
    expect(screen.getByTestId('other-notes-grid')).toBeInTheDocument();

    // Verify demo card labels
    const demoCardTags = screen.getAllByText('Demo Card');
    expect(demoCardTags.length).toBeGreaterThan(0);
  });

  it('renders quick-note capture bar as visibly disabled future feature for Task A.3.3', async () => {
    render(
      <TooltipProvider delayDuration={0}>
        <App />
      </TooltipProvider>
    );

    const quickInput = await screen.findByTestId('quick-note-input');
    const quickSubmit = screen.getByTestId('quick-note-submit');

    expect(quickInput).toBeDisabled();
    expect(quickInput).toHaveAttribute(
      'placeholder',
      'Quick note capture arriving in Task A.3.3...'
    );
    expect(quickSubmit).toBeDisabled();
    expect(quickSubmit).toHaveTextContent('Task A.3.3');
  });

  it('displays search shell status notice when search query is typed without mutating cards', async () => {
    render(
      <TooltipProvider delayDuration={0}>
        <App />
      </TooltipProvider>
    );

    const searchInput = await screen.findByTestId('topbar-search-input');
    fireEvent.change(searchInput, { target: { value: 'FastAPI' } });

    const statusNotice = screen.getByTestId('search-status-notice');
    expect(statusNotice).toBeInTheDocument();
    expect(statusNotice).toHaveTextContent('Search query: "FastAPI"');
    expect(statusNotice).toHaveTextContent('Note search filtering arrives in Task A.3.5');
  });
});
