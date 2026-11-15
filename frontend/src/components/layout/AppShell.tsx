import { useState, useRef, type ReactNode } from 'react';
import { Sidebar } from './Sidebar';
import { TopBar } from './TopBar';
import { MobileDrawer } from './MobileDrawer';
import { SmokeBackground } from '../brand/SmokeBackground';

export interface AppShellProps {
  children?: ReactNode;
  searchQuery?: string;
  onSearchChange?: (query: string) => void;
  onNewNote?: () => void;
  viewMode?: 'grid' | 'list';
  onViewModeChange?: (mode: 'grid' | 'list') => void;
}

export function AppShell({
  children,
  searchQuery,
  onSearchChange,
  onNewNote,
  viewMode = 'grid',
  onViewModeChange,
}: AppShellProps) {
  const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState(false);
  const menuTriggerRef = useRef<HTMLButtonElement>(null);

  return (
    <div className="relative min-h-screen flex bg-background text-foreground antialiased selection:bg-brand-orange/20 selection:text-foreground">
      {/* Restrained Smoke-inspired Background */}
      <SmokeBackground />

      {/* Desktop / Tablet Sidebar */}
      <Sidebar onNewNote={onNewNote} />

      {/* Mobile Drawer */}
      <MobileDrawer
        isOpen={isMobileDrawerOpen}
        onClose={() => setIsMobileDrawerOpen(false)}
        onNewNote={onNewNote}
        triggerRef={menuTriggerRef}
      />

      {/* Main Content Column */}
      <div className="flex-1 flex flex-col min-w-0">
        <TopBar
          searchQuery={searchQuery}
          onSearchChange={onSearchChange}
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
