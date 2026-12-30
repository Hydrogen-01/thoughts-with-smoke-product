import { useState, useRef, type ReactNode } from 'react';
import { Sidebar } from './Sidebar';
import { TopBar } from './TopBar';
import { MobileDrawer } from './MobileDrawer';
import { SmokeBackground } from '../brand/SmokeBackground';
import type { Category, Tag } from '@/lib/api/types';

export interface AppShellProps {
  children?: ReactNode;
  searchQuery?: string;
  onSearchChange?: (query: string) => void;
  onNewNote?: () => void;
  onOpenGateway?: () => void;
  viewMode?: 'grid' | 'list';
  onViewModeChange?: (mode: 'grid' | 'list') => void;
  categories?: Category[];
  tags?: Tag[];
  selectedCategoryId?: string | null;
  selectedTagId?: string | null;
  onSelectCategory?: (categoryId: string | null) => void;
  onSelectTag?: (tagId: string | null) => void;
  onManageCategories?: () => void;
  onManageTags?: () => void;
}

export function AppShell({
  children,
  searchQuery,
  onSearchChange,
  onNewNote,
  onOpenGateway,
  viewMode = 'grid',
  onViewModeChange,
  categories,
  tags,
  selectedCategoryId,
  selectedTagId,
  onSelectCategory,
  onSelectTag,
  onManageCategories,
  onManageTags,
}: AppShellProps) {
  const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState(false);
  const menuTriggerRef = useRef<HTMLButtonElement>(null);

  return (
    <div className="relative min-h-screen flex overflow-x-clip bg-background text-foreground antialiased selection:bg-brand-orange/20 selection:text-foreground">
      {/* Restrained Smoke-inspired Background */}
      <SmokeBackground />

      {/* Desktop / Tablet Sidebar */}
      <Sidebar
        onNewNote={onNewNote}
        onOpenGateway={onOpenGateway}
        categories={categories}
        tags={tags}
        selectedCategoryId={selectedCategoryId}
        selectedTagId={selectedTagId}
        onSelectCategory={onSelectCategory}
        onSelectTag={onSelectTag}
        onManageCategories={onManageCategories}
        onManageTags={onManageTags}
      />

      {/* Mobile Drawer */}
      <MobileDrawer
        isOpen={isMobileDrawerOpen}
        onClose={() => setIsMobileDrawerOpen(false)}
        onNewNote={onNewNote}
        triggerRef={menuTriggerRef}
        categories={categories}
        tags={tags}
        selectedCategoryId={selectedCategoryId}
        selectedTagId={selectedTagId}
        onSelectCategory={onSelectCategory}
        onSelectTag={onSelectTag}
        onManageCategories={onManageCategories}
        onManageTags={onManageTags}
      />

      {/* Main Content Column */}
      <div className="flex-1 flex flex-col min-w-0">
        <TopBar
          searchQuery={searchQuery}
          onSearchChange={onSearchChange}
          onOpenGateway={onOpenGateway}
          onMenuToggle={() => setIsMobileDrawerOpen(true)}
          menuTriggerRef={menuTriggerRef}
          viewMode={viewMode}
          onViewModeChange={onViewModeChange}
        />

        {/* Dynamic Workspace Container */}
        <main className="flex-1 overflow-y-auto px-4 sm:px-6 laptop:px-8 py-6 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
