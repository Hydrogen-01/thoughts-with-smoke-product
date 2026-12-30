import React, { useRef, useEffect, useState } from 'react';
import {
  Search,
  Menu,
  X,
  LayoutGrid,
  List,
} from 'lucide-react';
import { Button } from '../ui/button';
import { ThemeToggle } from '../theme/theme-toggle';
import { AudioMixerPopover } from '../brand/AudioMixerPopover';
import { BrandLogo } from '../brand/BrandLogo';
import { UserProfileMenu } from '../auth/UserProfileMenu';

export interface TopBarProps {
  searchQuery?: string;
  onSearchChange?: (query: string) => void;
  onOpenGateway?: () => void;
  onMenuToggle?: () => void;
  menuTriggerRef?: React.Ref<HTMLButtonElement>;
  viewMode?: 'grid' | 'list';
  onViewModeChange?: (mode: 'grid' | 'list') => void;
  className?: string;
}

export function TopBar({
  searchQuery = '',
  onSearchChange,
  onOpenGateway,
  onMenuToggle,
  menuTriggerRef,
  viewMode = 'grid',
  onViewModeChange,
  className = '',
}: TopBarProps) {
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [localQuery, setLocalQuery] = useState(searchQuery);

  // Synchronize external query prop
  useEffect(() => {
    setLocalQuery(searchQuery);
  }, [searchQuery]);

  // Global "/" keyboard shortcut to focus search input
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Must be "/" key
      if (e.key !== '/') return;

      // Ignore when modifiers are pressed (Ctrl, Meta, Alt)
      if (e.ctrlKey || e.metaKey || e.altKey) {
        return;
      }

      // Ignore when focus is inside interactive text/form elements or contenteditable
      const target = e.target as HTMLElement | null;
      if (target && typeof target.getAttribute === 'function') {
        const tagName = target.tagName;
        if (['INPUT', 'TEXTAREA', 'SELECT'].includes(tagName)) {
          return;
        }
        if (target.isContentEditable || target.getAttribute('contenteditable') === 'true') {
          return;
        }
      }

      e.preventDefault();
      searchInputRef.current?.focus();
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const next = e.target.value;
    setLocalQuery(next);
    onSearchChange?.(next);
  };

  const handleClear = () => {
    setLocalQuery('');
    onSearchChange?.('');
    searchInputRef.current?.focus();
  };

  return (
    <header
      className={`h-[72px] sticky top-0 z-20 border-b border-brand-gold/20 bg-background/45 dark:bg-background/35 backdrop-blur-xl px-4 sm:px-6 flex items-center justify-between gap-4 select-none ${className}`}
      data-testid="app-topbar"
    >
      {/* Mobile Branding & Drawer Trigger */}
      <div className="flex items-center gap-3 tablet:hidden shrink-0">
        <Button
          ref={menuTriggerRef}
          variant="ghost"
          size="icon"
          onClick={onMenuToggle}
          aria-label="Open navigation drawer"
          data-testid="mobile-menu-trigger"
          className="w-9 h-9"
        >
          <Menu className="w-5 h-5 text-foreground" />
        </Button>
        <button
          type="button"
          onClick={onOpenGateway}
          title="Back to cigarette & ashtray table"
          aria-label="Back to cigarette and ashtray table"
          data-testid="topbar-brand-home-button"
          className="focus:outline-hidden hover:opacity-85 transition-opacity cursor-pointer"
        >
          <BrandLogo size={28} showText={false} />
        </button>
      </div>

      {/* Centered Search Bar */}
      <div className="flex-1 max-w-[560px] mx-auto">
        <div className="relative flex items-center w-full">
          <Search className="absolute left-3.5 w-4 h-4 text-muted-foreground pointer-events-none" />
          <input
            ref={searchInputRef}
            type="text"
            value={localQuery}
            onChange={handleChange}
            placeholder="Search notes..."
            aria-label="Search notes"
            data-testid="topbar-search-input"
            className="w-full h-10 pl-10 pr-12 rounded-xl bg-card dark:bg-card border border-border text-sm text-foreground placeholder:text-muted-foreground focus:outline-hidden focus:ring-2 focus:ring-brand-orange/40 focus:border-brand-orange transition-all shadow-xs"
          />

          {localQuery ? (
            <button
              type="button"
              onClick={handleClear}
              aria-label="Clear search query"
              className="absolute right-3 p-1 rounded-md text-muted-foreground hover:text-foreground transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          ) : (
            <kbd className="absolute right-3 hidden sm:inline-flex items-center px-1.5 py-0.5 rounded border border-border text-[10px] font-mono text-muted-foreground bg-muted/50 pointer-events-none">
              /
            </kbd>
          )}
        </div>
      </div>

      {/* Right Controls */}
      <div className="flex items-center gap-2 shrink-0">
        {/* View Mode Toggle (Grid vs List) */}
        {onViewModeChange && (
          <div className="hidden sm:flex items-center p-0.5 rounded-lg border border-border bg-muted/40">
            <button
              onClick={() => onViewModeChange('grid')}
              aria-label="Grid view"
              className={`p-1.5 rounded-md transition-colors ${
                viewMode === 'grid'
                  ? 'bg-card text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              onClick={() => onViewModeChange('list')}
              aria-label="List view"
              className={`p-1.5 rounded-md transition-colors ${
                viewMode === 'list'
                  ? 'bg-card text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Atmosphere Audio Mixer (Detective BGM, SFX & Midnight Rain) */}
        <AudioMixerPopover />

        {/* Mobile Theme Toggle */}
        <div className="tablet:hidden">
          <ThemeToggle />
        </div>

        {/* User Profile & Account Menu */}
        <UserProfileMenu variant="compact" />
      </div>
    </header>
  );
}
