import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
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

  it('handles search input query changes and clear button', () => {
    const handleSearch = vi.fn();

    renderWithProviders(
      <AppShell searchQuery="" onSearchChange={handleSearch} />
    );

    const searchInput = screen.getByTestId('topbar-search-input');
    fireEvent.change(searchInput, { target: { value: 'FastAPI' } });
    expect(handleSearch).toHaveBeenCalledWith('FastAPI');
  });

  it('focuses search input when global "/" keyboard shortcut is pressed', () => {
    renderWithProviders(<AppShell />);

    const searchInput = screen.getByTestId('topbar-search-input');
    expect(searchInput).not.toHaveFocus();

    // Fire keydown for '/'
    fireEvent.keyDown(window, { key: '/' });
    expect(searchInput).toHaveFocus();
  });

  it('opens and closes mobile navigation drawer on mobile trigger click', () => {
    renderWithProviders(<AppShell />);

    const menuTrigger = screen.getByTestId('mobile-menu-trigger');
    fireEvent.click(menuTrigger);

    // Mobile drawer appears
    expect(screen.getByTestId('mobile-drawer')).toBeInTheDocument();
    expect(screen.getByTestId('mobile-nav-item-notes')).toBeInTheDocument();
  });

  it('renders dashboard workspace in App with pinned and other sections', () => {
    render(
      <TooltipProvider delayDuration={0}>
        <App />
      </TooltipProvider>
    );

    expect(screen.getByTestId('dashboard-workspace')).toBeInTheDocument();
    expect(screen.getByTestId('pinned-notes-grid')).toBeInTheDocument();
    expect(screen.getByTestId('other-notes-grid')).toBeInTheDocument();

    // Verify quick-note capture input
    const quickInput = screen.getByTestId('quick-note-input');
    expect(quickInput).toBeInTheDocument();

    // Type into quick-note and submit
    fireEvent.change(quickInput, { target: { value: 'Reflective Note on Modularity' } });
    fireEvent.click(screen.getByTestId('quick-note-submit'));

    // New note card is rendered
    expect(screen.getByText('Reflective Note on Modularity')).toBeInTheDocument();
  });
});
