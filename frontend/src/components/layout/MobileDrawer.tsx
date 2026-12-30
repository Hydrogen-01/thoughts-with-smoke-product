import React from 'react';
import {
  BookOpen,
  Pin,
  Archive,
  Trash2,
  Plus,
  X,
  Settings2,
} from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../ui/dialog';
import { BrandLogo } from '../brand/BrandLogo';
import { Button } from '../ui/button';
import { useNavigation, type AppView } from '../router/AppRouter';
import { UserProfileMenu } from '../auth/UserProfileMenu';
import type { Category, Tag } from '@/lib/api/types';

export interface MobileDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onNewNote?: () => void;
  triggerRef?: React.RefObject<HTMLElement | null>;
  categories?: Category[];
  tags?: Tag[];
  selectedCategoryId?: string | null;
  selectedTagId?: string | null;
  onSelectCategory?: (categoryId: string | null) => void;
  onSelectTag?: (tagId: string | null) => void;
  onManageCategories?: () => void;
  onManageTags?: () => void;
}

export function MobileDrawer({
  isOpen,
  onClose,
  onNewNote,
  triggerRef,
  categories = [],
  tags = [],
  selectedCategoryId = null,
  selectedTagId = null,
  onSelectCategory,
  onSelectTag,
  onManageCategories,
  onManageTags,
}: MobileDrawerProps) {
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
    if (targetView === 'notes') {
      onSelectCategory?.(null);
      onSelectTag?.(null);
    }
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
        className="fixed inset-y-0 left-0 z-50 w-[280px] max-w-[85vw] h-full p-0 bg-card border-r border-border shadow-2xl rounded-none data-[state=open]:slide-in-from-left data-[state=closed]:slide-out-to-left duration-200 flex flex-col"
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

        {/* New Note CTA */}
        <div className="p-4 pb-2">
          <Button
            onClick={() => {
              onClose();
              onNewNote?.();
            }}
            className="w-full flex items-center justify-center gap-2 h-10 rounded-xl font-bold shadow-sm gold-foil-surface hover:brightness-105 text-[#2a1a07] border border-brand-gold-light/50"
            aria-label="New note"
            data-testid="mobile-new-note"
          >
            <Plus className="w-4 h-4" />
            <span>New note</span>
          </Button>
        </div>

        {/* Navigation Items */}
        <nav className="flex-1 px-3 py-2 space-y-1 overflow-y-auto" aria-label="Mobile Navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive =
              view === item.id &&
              !(item.id === 'notes' && (selectedCategoryId !== null || selectedTagId !== null));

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

          {(categories.length > 0 || onManageCategories) && (
            <div className="pt-5 pb-1">
              <div className="px-3.5 flex items-center justify-between text-[11px] font-mono uppercase tracking-[0.14em] text-muted-foreground">
                <span>Categories</span>
                {onManageCategories && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onManageCategories();
                    }}
                    aria-label="Manage categories"
                    className="p-0.5 rounded hover:text-foreground"
                  >
                    <Settings2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <div className="mt-1.5 space-y-0.5">
                {categories.map((cat) => {
                  const isSelected = selectedCategoryId === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        onSelectCategory?.(cat.id);
                        onClose();
                      }}
                      className={`w-full flex items-center gap-2.5 px-3.5 py-2 rounded-lg text-xs transition-colors ${
                        isSelected
                          ? 'bg-brand-orange-tint text-brand-orange-dark dark:bg-brand-orange/15 dark:text-brand-orange font-semibold'
                          : 'text-muted-foreground hover:text-foreground hover:bg-muted/50'
                      }`}
                    >
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: cat.color || '#F48037' }}
                      />
                      <span className="truncate">{cat.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {(tags.length > 0 || onManageTags) && (
            <div className="pt-3 pb-1">
              <div className="px-3.5 flex items-center justify-between text-[11px] font-mono uppercase tracking-[0.14em] text-muted-foreground">
                <span>Labels</span>
                {onManageTags && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onManageTags();
                    }}
                    aria-label="Manage labels"
                    className="p-0.5 rounded hover:text-foreground"
                  >
                    <Settings2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <div className="mt-1.5 space-y-0.5">
                {tags.map((tag) => {
                  const isSelected = selectedTagId === tag.id;
                  return (
                    <button
                      key={tag.id}
                      type="button"
                      onClick={() => {
                        onSelectTag?.(tag.id);
                        onClose();
                      }}
                      className={`w-full flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-mono transition-colors ${
                        isSelected
                          ? 'bg-brand-orange-tint text-brand-orange-dark dark:bg-brand-orange/15 dark:text-brand-orange font-semibold'
                          : 'text-muted-foreground hover:text-foreground hover:bg-muted/50'
                      }`}
                    >
                      <span className="truncate">#{tag.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </nav>

        {/* Footer info (Dynamic User Profile Menu) */}
        <div className="p-4 border-t border-border bg-muted/20">
          <UserProfileMenu variant="drawer" />
        </div>
      </DialogContent>
    </Dialog>
  );
}
