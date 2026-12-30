import React, { useState } from 'react';
import { Folder, Tag as TagIcon, Plus, Trash2, Loader2 } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import type { Category, Tag } from '@/lib/api/types';
import { CATEGORY_COLOR_OPTIONS, getErrorMessage } from './utils';

export interface ManageCategoriesDialogProps {
  open: boolean;
  categories: Category[];
  onClose: () => void;
  onCreateCategory: (payload: { name: string; color: string }) => Promise<Category | null>;
  onDeleteCategory: (categoryId: string) => Promise<boolean>;
}

export function ManageCategoriesDialog({
  open,
  categories,
  onClose,
  onCreateCategory,
  onDeleteCategory,
}: ManageCategoriesDialogProps) {
  const [name, setName] = useState('');
  const [color, setColor] = useState<string>(CATEGORY_COLOR_OPTIONS[0].value);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed || isSubmitting) return;

    setIsSubmitting(true);
    setError(null);
    try {
      await onCreateCategory({ name: trimmed, color });
      setName('');
    } catch (err) {
      setError(getErrorMessage(err, 'Could not create category.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (categoryId: string) => {
    setDeletingId(categoryId);
    setError(null);
    try {
      await onDeleteCategory(categoryId);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="sm:max-w-md rounded-2xl" data-testid="manage-categories-dialog">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-sans text-lg font-bold">
            <Folder className="w-4 h-4 text-brand-orange" />
            <span>Categories</span>
          </DialogTitle>
          <DialogDescription>
            Group notes by project, theme, or life area.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-3 pt-1">
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="New category name..."
              aria-label="New category name"
              data-testid="new-category-input"
              className="flex-1 h-9 px-3 rounded-xl bg-background border border-border text-sm text-foreground placeholder:text-muted-foreground focus:outline-hidden focus:ring-2 focus:ring-brand-orange/40"
            />
            <Button
              type="submit"
              size="sm"
              disabled={!name.trim() || isSubmitting}
              className="h-9 px-3 rounded-xl bg-brand-orange hover:bg-brand-orange-hover text-white gap-1"
              data-testid="create-category-button"
            >
              {isSubmitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
              <span>Add</span>
            </Button>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[11px] font-mono text-muted-foreground">Color:</span>
            <div className="flex items-center gap-1.5">
              {CATEGORY_COLOR_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setColor(opt.value)}
                  aria-label={opt.label}
                  title={opt.label}
                  className={`w-5 h-5 rounded-full transition-transform ${
                    color === opt.value ? 'ring-2 ring-offset-2 ring-brand-orange scale-110' : 'opacity-80 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: opt.value }}
                />
              ))}
            </div>
          </div>
        </form>

        {error && (
          <p role="alert" className="text-xs text-destructive">
            {error}
          </p>
        )}

        <div className="max-h-56 overflow-y-auto space-y-1 pt-2 border-t border-border/60">
          {categories.length === 0 ? (
            <p className="text-xs text-muted-foreground italic py-3 text-center">
              No categories yet.
            </p>
          ) : (
            categories.map((cat) => (
              <div
                key={cat.id}
                className="flex items-center justify-between px-3 py-2 rounded-xl hover:bg-muted/50"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: cat.color || '#F48037' }}
                  />
                  <span className="text-sm text-foreground truncate">{cat.name}</span>
                </div>
                <button
                  type="button"
                  onClick={() => void handleDelete(cat.id)}
                  disabled={deletingId === cat.id}
                  aria-label={`Delete category ${cat.name}`}
                  className="p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors disabled:opacity-40"
                >
                  {deletingId === cat.id ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            ))
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export interface ManageTagsDialogProps {
  open: boolean;
  tags: Tag[];
  onClose: () => void;
  onCreateTag: (payload: { name: string }) => Promise<Tag | null>;
  onDeleteTag: (tagId: string) => Promise<boolean>;
}

export function ManageTagsDialog({
  open,
  tags,
  onClose,
  onCreateTag,
  onDeleteTag,
}: ManageTagsDialogProps) {
  const [name, setName] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim().replace(/^#/, '');
    if (!trimmed || isSubmitting) return;

    setIsSubmitting(true);
    setError(null);
    try {
      await onCreateTag({ name: trimmed });
      setName('');
    } catch (err) {
      setError(getErrorMessage(err, 'Could not create label.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (tagId: string) => {
    setDeletingId(tagId);
    setError(null);
    try {
      await onDeleteTag(tagId);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="sm:max-w-md rounded-2xl" data-testid="manage-tags-dialog">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-sans text-lg font-bold">
            <TagIcon className="w-4 h-4 text-brand-orange" />
            <span>Labels</span>
          </DialogTitle>
          <DialogDescription>
            Tag notes across categories for fast cross-cutting filtering.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex items-center gap-2 pt-1">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="New label name..."
            aria-label="New label name"
            data-testid="new-tag-input"
            className="flex-1 h-9 px-3 rounded-xl bg-background border border-border text-sm text-foreground placeholder:text-muted-foreground focus:outline-hidden focus:ring-2 focus:ring-brand-orange/40"
          />
          <Button
            type="submit"
            size="sm"
            disabled={!name.trim() || isSubmitting}
            className="h-9 px-3 rounded-xl bg-brand-orange hover:bg-brand-orange-hover text-white gap-1"
            data-testid="create-tag-button"
          >
            {isSubmitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
            <span>Add</span>
          </Button>
        </form>

        {error && (
          <p role="alert" className="text-xs text-destructive">
            {error}
          </p>
        )}

        <div className="max-h-56 overflow-y-auto space-y-1 pt-2 border-t border-border/60">
          {tags.length === 0 ? (
            <p className="text-xs text-muted-foreground italic py-3 text-center">
              No labels yet.
            </p>
          ) : (
            tags.map((tag) => (
              <div
                key={tag.id}
                className="flex items-center justify-between px-3 py-2 rounded-xl hover:bg-muted/50"
              >
                <span className="text-sm font-mono text-foreground truncate">#{tag.name}</span>
                <button
                  type="button"
                  onClick={() => void handleDelete(tag.id)}
                  disabled={deletingId === tag.id}
                  aria-label={`Delete label ${tag.name}`}
                  className="p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors disabled:opacity-40"
                >
                  {deletingId === tag.id ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            ))
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
