import React from 'react';
import {
  BookOpen,
  Pin,
  Archive,
  Trash2,
  Plus,
  X,
} from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../ui/dialog';
import { BrandLogo } from '../brand/BrandLogo';
import { Button } from '../ui/button';
import { ThemeToggle } from '../theme/theme-toggle';
import { useNavigation, type AppView } from '../router/AppRouter';

export interface MobileDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onNewNote?: () => void;
  triggerRef?: React.RefObject<HTMLElement | null>;
}

export function MobileDrawer({ isOpen, onClose, onNewNote: _onNewNote, triggerRef }: MobileDrawerProps) {
  const { view, navigate } = useNavigation();
  const previousActiveElementRef = React.useRef<HTMLElement | null>(null);

  // Capture focused trigger when drawer opens to guarantee focus restoration
  React.useEffect(() => {
    if (isOpen) {
      previousActiveElementRef.current = document.activeElement as HTMLElement | null;
    }
  }, [isOpen]);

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

  const handleNavClick = (targetView: AppView) => {
    navigate(targetView);
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        onCloseAutoFocus={(e) => {
          const targetToFocus = triggerRef?.current || previousActiveElementRef.current;
          if (targetToFocus && typeof targetToFocus.focus === 'function') {
            e.preventDefault();
            targetToFocus.focus();
          }
        }}
        className="fixed inset-y-0 left-0 z-50 w-[280px] max-w-[85vw] h-full p-0 bg-card border-r border-border shadow-2xl rounded-none data-[state=open]:slide-in-from-left data-[state=closed]:slide-out-to-left duration-200"
        data-testid="mobile-drawer"
      >
        <DialogHeader className="p-4 border-b border-border flex flex-row items-center justify-between">
          <DialogTitle className="sr-only">Navigation Menu</DialogTitle>
          <BrandLogo size={32} showText={true} />
          <Button
            variant="ghost"
            size="icon"
            onClick={onClose}
            className="w-8 h-8 rounded-lg"
            aria-label="Close menu"
          >
            <X className="w-4 h-4" />
          </Button>
        </DialogHeader>

        {/* New Note CTA (Disabled shell preview for Task A.3.1) */}
        <div className="p-4 pb-2">
          <Button
            variant="outline"
            disabled
            className="w-full flex items-center justify-center gap-2 h-10 rounded-xl font-semibold shadow-xs opacity-60 cursor-not-allowed border-dashed border-border"
            title="Note creation arrives in Task A.3.3"
            aria-label="New note (Arriving in Task A.3.3)"
            data-testid="mobile-new-note"
          >
            <Plus className="w-4 h-4 opacity-60" />
            <span>New note (Arrives in A.3.3)</span>
          </Button>
        </div>

        {/* Navigation Items */}
        <nav className="flex-1 px-3 py-2 space-y-1 overflow-y-auto" aria-label="Mobile Navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = view === item.id;

            return (
              <button
                key={item.id}
                onClick={() => handleNavClick(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm transition-colors ${
                  isActive
                    ? 'bg-brand-orange-tint text-brand-orange-dark dark:bg-brand-orange/15 dark:text-brand-orange font-semibold'
                    : 'text-muted-foreground hover:text-foreground hover:bg-muted/50 font-medium'
                }`}
                aria-current={isActive ? 'page' : undefined}
                data-testid={`mobile-nav-item-${item.id}`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    isActive ? 'text-brand-orange-dark dark:text-brand-orange' : 'text-muted-foreground'
                  }`}
                />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Footer info (Demo Persona preview) */}
        <div className="p-4 border-t border-border flex items-center justify-between bg-muted/20" title="Demo Persona: Elena Rostova (Static preview)">
          <div className="flex items-center gap-2">
            <div
              className="w-8 h-8 rounded-full bg-brand-charcoal text-white dark:bg-card border border-border flex items-center justify-center font-bold text-xs"
              aria-label="Demo Persona: Elena Rostova"
            >
              ER
            </div>
            <div className="flex flex-col min-w-0">
              <span className="text-xs font-semibold text-foreground">Elena Rostova</span>
              <span className="text-[10px] text-muted-foreground font-mono">Demo Persona</span>
            </div>
          </div>
          <ThemeToggle />
        </div>
      </DialogContent>
    </Dialog>
  );
}
