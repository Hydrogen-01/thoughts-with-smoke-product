import React from 'react';
import {
  BookOpen,
  Pin,
  Archive,
  Trash2,
  Plus,
  Settings2,
  Flame,
} from 'lucide-react';
import { BrandLogo } from '../brand/BrandLogo';
import { Button } from '../ui/button';
import { ThemeToggle } from '../theme/theme-toggle';
import { useNavigation, type AppView } from '../router/AppRouter';
import { Tooltip, TooltipContent, TooltipTrigger } from '../ui/tooltip';
import { UserProfileMenu } from '../auth/UserProfileMenu';
import type { Category, Tag } from '@/lib/api/types';

export interface SidebarProps {
  className?: string;
  onNewNote?: () => void;
  onOpenGateway?: () => void;
  categories?: Category[];
  tags?: Tag[];
  selectedCategoryId?: string | null;
  selectedTagId?: string | null;
  onSelectCategory?: (categoryId: string | null) => void;
  onSelectTag?: (tagId: string | null) => void;
  onManageCategories?: () => void;
  onManageTags?: () => void;
}

export function Sidebar({
  className = '',
  onNewNote,
  onOpenGateway,
  categories = [],
  tags = [],
  selectedCategoryId = null,
  selectedTagId = null,
  onSelectCategory,
  onSelectTag,
  onManageCategories,
  onManageTags,
}: SidebarProps) {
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

  const handlePrimaryNav = (id: AppView) => {
    if (id === 'notes') {
      onSelectCategory?.(null);
      onSelectTag?.(null);
    }
    navigate(id);
  };

  return (
    <aside
      className={`hidden tablet:flex flex-col shrink-0 h-screen sticky top-0 border-r border-brand-gold/20 bg-card/40 dark:bg-card/35 backdrop-blur-xl transition-all duration-300 z-30 select-none laptop:w-[240px] tablet:w-[72px] ${className}`}
      data-testid="app-sidebar"
    >
      {/* Brand Header (clicking returns to the detective table / cigarette & ashtray gateway) */}
      <div className="h-[72px] px-4 laptop:px-5 flex items-center justify-between border-b border-border/60">
        <button
          type="button"
          onClick={onOpenGateway}
          data-testid="sidebar-brand-home-button"
          title="Back to cigarette & ashtray table"
          aria-label="Back to cigarette and ashtray table"
          className="hidden laptop:flex items-center focus:outline-hidden hover:opacity-85 transition-opacity cursor-pointer"
        >
          <BrandLogo size={34} showText={true} showTagline={false} />
        </button>
        <button
          type="button"
          onClick={onOpenGateway}
          title="Back to cigarette & ashtray table"
          aria-label="Back to cigarette and ashtray table"
          className="laptop:hidden tablet:flex w-full justify-center focus:outline-hidden hover:opacity-85 transition-opacity cursor-pointer"
        >
          <BrandLogo size={34} showText={false} />
        </button>
      </div>

      {/* New Note Action */}
      <div className="p-3 laptop:p-4 space-y-2">
        {/* Desktop / Laptop: Full button */}
        <Button
          onClick={onNewNote}
          className="hidden laptop:flex w-full items-center justify-center gap-2 h-10 px-4 rounded-xl font-bold shadow-sm gold-foil-surface hover:brightness-105 text-[#2a1a07] border border-brand-gold-light/50"
          data-testid="sidebar-new-note-desktop"
          aria-label="New note"
        >
          <Plus className="w-4 h-4 shrink-0" />
          <span>New note</span>
        </Button>

        {onOpenGateway && (
          <Button
            variant="outline"
            onClick={onOpenGateway}
            className="hidden laptop:flex w-full items-center justify-center gap-2 h-8 px-3 rounded-xl text-[11px] font-mono border-brand-gold/25 hover:border-brand-gold/55 bg-background/40 text-muted-foreground hover:text-foreground"
            data-testid="sidebar-open-gateway"
            aria-label="Open Pack and Ashtray"
          >
            <Flame className="w-3.5 h-3.5 text-brand-gold-deep dark:text-brand-gold" />
            <span>Pack &amp; Ashtray</span>
          </Button>
        )}

        {/* Tablet: Icon-only button with tooltip */}
        <div className="laptop:hidden tablet:flex justify-center">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                size="icon"
                onClick={onNewNote}
                className="w-10 h-10 rounded-xl shadow-sm gold-foil-surface hover:brightness-105 text-[#2a1a07] border border-brand-gold-light/50"
                aria-label="New note"
                data-testid="sidebar-new-note-tablet"
              >
                <Plus className="w-4 h-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right">New note</TooltipContent>
          </Tooltip>
        </div>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 px-2.5 laptop:px-3 py-2 space-y-1 overflow-y-auto" aria-label="Main Navigation">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive =
            view === item.id &&
            !(item.id === 'notes' && (selectedCategoryId !== null || selectedTagId !== null));

          return (
            <Tooltip key={item.id}>
              <TooltipTrigger asChild>
                <button
                  onClick={() => handlePrimaryNav(item.id)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition-all duration-150 group ${
                    isActive
                      ? 'crimson-ribbon text-brand-ivory font-semibold shadow-[0_6px_18px_-8px_rgba(166,36,34,0.65)] ring-1 ring-brand-gold/30'
                      : 'text-muted-foreground hover:text-foreground hover:bg-foreground/[0.05] font-medium'
                  }`}
                  data-testid={`nav-item-${item.id}`}
                  aria-current={isActive ? 'page' : undefined}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 transition-colors ${
                      isActive ? 'text-brand-gold-light' : 'text-muted-foreground group-hover:text-foreground'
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

        {/* Categories Section (Desktop only) */}
        <div className="hidden laptop:block pt-6 pb-2">
          <div className="px-3 flex items-center justify-between text-[11px] font-mono uppercase tracking-[0.14em] text-muted-foreground">
            <span>Categories</span>
            {onManageCategories && (
              <button
                type="button"
                onClick={onManageCategories}
                aria-label="Manage categories"
                title="Manage categories"
                data-testid="sidebar-manage-categories"
                className="p-0.5 rounded hover:text-foreground hover:bg-muted transition-colors"
              >
                <Settings2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <div className="mt-2 space-y-0.5">
            {categories.length === 0 ? (
              <div className="px-3 text-xs text-muted-foreground/80 italic font-sans">
                No categories yet
              </div>
            ) : (
              categories.map((cat) => {
                const isSelected = selectedCategoryId === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => onSelectCategory?.(cat.id)}
                    data-testid={`sidebar-category-${cat.id}`}
                    aria-pressed={isSelected}
                    className={`w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs transition-colors ${
                      isSelected
                        ? 'bg-brand-orange-tint text-brand-orange-dark dark:bg-brand-orange/15 dark:text-brand-orange font-semibold'
                        : 'text-muted-foreground hover:text-foreground hover:bg-muted/50'
                    }`}
                  >
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: cat.color || '#F48037' }}
                      aria-hidden="true"
                    />
                    <span className="truncate">{cat.name}</span>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Labels Section (Desktop only) */}
        <div className="hidden laptop:block pt-4 pb-2">
          <div className="px-3 flex items-center justify-between text-[11px] font-mono uppercase tracking-[0.14em] text-muted-foreground">
            <span>Labels</span>
            {onManageTags && (
              <button
                type="button"
                onClick={onManageTags}
                aria-label="Manage labels"
                title="Manage labels"
                data-testid="sidebar-manage-tags"
                className="p-0.5 rounded hover:text-foreground hover:bg-muted transition-colors"
              >
                <Settings2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <div className="mt-2 space-y-0.5">
            {tags.length === 0 ? (
              <div className="px-3 text-xs text-muted-foreground/80 italic font-sans">
                No labels yet
              </div>
            ) : (
              tags.map((tag) => {
                const isSelected = selectedTagId === tag.id;
                return (
                  <button
                    key={tag.id}
                    type="button"
                    onClick={() => onSelectTag?.(tag.id)}
                    data-testid={`sidebar-tag-${tag.id}`}
                    aria-pressed={isSelected}
                    className={`w-full flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-mono transition-colors ${
                      isSelected
                        ? 'bg-brand-orange-tint text-brand-orange-dark dark:bg-brand-orange/15 dark:text-brand-orange font-semibold'
                        : 'text-muted-foreground hover:text-foreground hover:bg-muted/50'
                    }`}
                  >
                    <span className="truncate">#{tag.name}</span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      </nav>

      {/* Footer Profile & Theme Toggle */}
      <div className="p-3 laptop:p-4 border-t border-border/60 bg-muted/20 dark:bg-muted/10 space-y-3">
        {/* Desktop / Laptop: Full User Profile Menu with Theme Toggle */}
        <div className="hidden laptop:block">
          <UserProfileMenu variant="full" />
        </div>

        {/* Tablet footer: Compact avatar & Theme toggle */}
        <div className="laptop:hidden tablet:flex flex-col items-center gap-2">
          <UserProfileMenu variant="compact" />
          <ThemeToggle />
        </div>
      </div>
    </aside>
  );
}
