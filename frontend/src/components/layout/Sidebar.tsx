import React from 'react';
import {
  BookOpen,
  Pin,
  Archive,
  Trash2,
  Plus,
  Folder,
  Tag,
} from 'lucide-react';
import { BrandLogo } from '../brand/BrandLogo';
import { Button } from '../ui/button';
import { ThemeToggle } from '../theme/theme-toggle';
import { useNavigation, type AppView } from '../router/AppRouter';
import { Tooltip, TooltipContent, TooltipTrigger } from '../ui/tooltip';

export interface SidebarProps {
  className?: string;
  onNewNote?: () => void;
}

export function Sidebar({ className = '', onNewNote: _onNewNote }: SidebarProps) {
  const { view, navigate } = useNavigation();

  const navItems: Array<{
    id: AppView;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'notes', label: 'All notes', icon: BookOpen },
    { id: 'pinned', label: 'Pinned', icon: Pin },
    { id: 'archive', label: 'Archive', icon: Archive },
    { id: 'trash', label: 'Trash', icon: Trash2 },
  ];

  return (
    <aside
      className={`hidden tablet:flex flex-col shrink-0 h-screen sticky top-0 border-r border-border bg-card/60 dark:bg-card/80 backdrop-blur-md transition-all duration-300 z-30 select-none ${className}`}
      data-testid="app-sidebar"
    >
      {/* Brand Header */}
      <div className="h-[72px] px-4 laptop:px-5 flex items-center justify-between border-b border-border/60">
        {/* Full logo on laptop/desktop, icon-only on tablet */}
        <div className="hidden laptop:block">
          <BrandLogo size={34} showText={true} showTagline={false} />
        </div>
        <div className="laptop:hidden tablet:flex w-full justify-center">
          <BrandLogo size={34} showText={false} />
        </div>
      </div>

      {/* New Note Action (Disabled shell preview for Task A.3.1) */}
      <div className="p-3 laptop:p-4">
        {/* Desktop / Laptop: Full button */}
        <Button
          variant="outline"
          disabled
          className="hidden laptop:flex w-full items-center justify-center gap-2 h-10 px-4 rounded-xl font-semibold shadow-xs opacity-60 cursor-not-allowed border-dashed border-border"
          data-testid="sidebar-new-note-desktop"
          title="Note creation arrives in Task A.3.3"
          aria-label="New note (Arriving in Task A.3.3)"
        >
          <Plus className="w-4 h-4 shrink-0 opacity-60" />
          <span>New note (A.3.3)</span>
        </Button>

        {/* Tablet: Icon-only button with tooltip */}
        <div className="laptop:hidden tablet:flex justify-center">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="outline"
                size="icon"
                disabled
                className="w-10 h-10 rounded-xl shadow-xs opacity-60 cursor-not-allowed border-dashed border-border"
                aria-label="New note (Arriving in Task A.3.3)"
                title="Note creation arrives in Task A.3.3"
                data-testid="sidebar-new-note-tablet"
              >
                <Plus className="w-4 h-4 opacity-60" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right">New note (Arrives in Task A.3.3)</TooltipContent>
          </Tooltip>
        </div>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 px-2.5 laptop:px-3 py-2 space-y-1 overflow-y-auto" aria-label="Main Navigation">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = view === item.id;

          return (
            <Tooltip key={item.id}>
              <TooltipTrigger asChild>
                <button
                  onClick={() => navigate(item.id)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition-colors duration-150 group ${
                    isActive
                      ? 'bg-brand-orange-tint text-brand-orange-dark dark:bg-brand-orange/15 dark:text-brand-orange font-semibold shadow-xs'
                      : 'text-muted-foreground hover:text-foreground hover:bg-muted/50 dark:hover:bg-muted/30 font-medium'
                  }`}
                  data-testid={`nav-item-${item.id}`}
                  aria-current={isActive ? 'page' : undefined}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 transition-colors ${
                      isActive ? 'text-brand-orange-dark dark:text-brand-orange' : 'text-muted-foreground group-hover:text-foreground'
                    }`}
                  />
                  <span className="hidden laptop:inline truncate">{item.label}</span>
                </button>
              </TooltipTrigger>
              <TooltipContent side="right" className="laptop:hidden">
                {item.label}
              </TooltipContent>
            </Tooltip>
          );
        })}

        {/* Categories Section Preview (Desktop only) */}
        <div className="hidden laptop:block pt-6 pb-2">
          <div className="px-3 flex items-center justify-between text-[11px] font-mono uppercase tracking-[0.14em] text-muted-foreground">
            <span>Categories</span>
            <Folder className="w-3.5 h-3.5 opacity-60" />
          </div>
          <div className="mt-2 px-3 text-xs text-muted-foreground/80 italic font-sans">
            Ready for Category setup
          </div>
        </div>

        {/* Labels Section Preview (Desktop only) */}
        <div className="hidden laptop:block pt-4 pb-2">
          <div className="px-3 flex items-center justify-between text-[11px] font-mono uppercase tracking-[0.14em] text-muted-foreground">
            <span>Labels</span>
            <Tag className="w-3.5 h-3.5 opacity-60" />
          </div>
          <div className="mt-2 px-3 text-xs text-muted-foreground/80 italic font-sans">
            Ready for Tag filters
          </div>
        </div>
      </nav>

      {/* Footer Profile & Theme Toggle */}
      <div className="p-3 laptop:p-4 border-t border-border/60 bg-muted/20 dark:bg-muted/10 space-y-3">
        {/* Demo persona preview on desktop */}
        <div className="hidden laptop:flex items-center justify-between" title="Demo Persona: Elena Rostova (Static preview)">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="w-8 h-8 rounded-full bg-brand-charcoal text-white dark:bg-card border border-border flex items-center justify-center font-bold text-xs shrink-0"
              aria-label="Demo Persona: Elena Rostova"
            >
              ER
            </div>
            <div className="flex flex-col min-w-0">
              <span className="text-xs font-semibold text-foreground truncate">Elena Rostova</span>
              <span className="text-[10px] text-muted-foreground font-mono truncate">Demo Persona</span>
            </div>
          </div>
          <ThemeToggle />
        </div>

        {/* Tablet footer: Centered theme toggle */}
        <div className="laptop:hidden tablet:flex justify-center">
          <ThemeToggle />
        </div>
      </div>
    </aside>
  );
}
