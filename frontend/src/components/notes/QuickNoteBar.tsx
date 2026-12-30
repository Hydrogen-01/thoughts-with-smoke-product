import React, { useState } from 'react';
import { Plus, CheckSquare, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { NoteType } from '@/lib/api/types';

export interface QuickNoteBarProps {
  onCreate: (payload: { title: string; content: string; note_type: NoteType }) => Promise<void>;
  onOpenFullEditor: (type: NoteType) => void;
}

export function QuickNoteBar({ onCreate, onOpenFullEditor }: QuickNoteBarProps) {
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [isExpanded, setIsExpanded] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (isSubmitting) return;

    const trimmedTitle = title.trim();
    const trimmedContent = content.trim();
    if (!trimmedTitle && !trimmedContent) {
      onOpenFullEditor('text');
      return;
    }

    setIsSubmitting(true);
    setError(null);
    try {
      await onCreate({
        title: trimmedTitle || 'Untitled Note',
        content: trimmedContent,
        note_type: 'text',
      });
      setTitle('');
      setContent('');
      setIsExpanded(false);
    } catch {
      setError('Could not save note. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-[660px] mx-auto w-full">
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl bg-card ribbed-paper border border-brand-gold/40 shadow-[0_10px_28px_-16px_rgba(45,28,8,0.28)] focus-within:ring-2 focus-within:ring-brand-gold/40 focus-within:border-brand-gold overflow-hidden transition-all"
      >
        <div className="h-[3px] w-full cork-tip-band" aria-hidden="true" />
        <div className="flex items-center gap-2 p-2">
          <input
            type="text"
            value={title}
            onFocus={() => setIsExpanded(true)}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={isExpanded ? 'Note title...' : 'Take a note...'}
            aria-label="Quick note title"
            className="flex-1 px-3 py-1.5 bg-transparent text-sm font-medium text-foreground placeholder:text-muted-foreground focus:outline-hidden"
            data-testid="quick-note-input"
          />

          <button
            type="button"
            onClick={() => onOpenFullEditor('checklist')}
            title="New checklist note"
            aria-label="New checklist note"
            className="p-2 rounded-xl text-muted-foreground hover:text-brand-orange hover:bg-brand-orange/10 transition-colors shrink-0"
            data-testid="quick-note-checklist-button"
          >
            <CheckSquare className="w-4 h-4" />
          </button>

          <Button
            type="submit"
            size="sm"
            disabled={isSubmitting}
            className="rounded-xl px-4 h-8 gap-1.5 shrink-0 gold-foil-surface hover:brightness-105 text-[#2b1a07] border border-brand-gold-light/50 font-bold text-xs shadow-xs"
            data-testid="quick-note-submit"
          >
            {isSubmitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
            <span>{title.trim() || content.trim() ? 'Save' : 'New'}</span>
          </Button>
        </div>

        {isExpanded && (
          <div className="px-2 pb-2 border-t border-border/50 pt-2 space-y-2">
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              onKeyDown={(e) => {
                if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                  e.preventDefault();
                  void handleSubmit();
                }
              }}
              rows={3}
              placeholder="Write your thought... (Ctrl/Cmd + Enter to save)"
              aria-label="Quick note content"
              className="w-full px-3 py-1.5 bg-transparent text-sm text-foreground placeholder:text-muted-foreground resize-none focus:outline-hidden leading-relaxed"
              data-testid="quick-note-content-input"
            />

            <div className="flex items-center justify-between px-2">
              <span className="text-[11px] font-mono text-muted-foreground">
                Markdown &amp; plain text
              </span>
              <button
                type="button"
                onClick={() => {
                  setIsExpanded(false);
                  setError(null);
                }}
                className="text-xs text-muted-foreground hover:text-foreground px-2 py-1 rounded-lg hover:bg-muted transition-colors"
              >
                Collapse
              </button>
            </div>
          </div>
        )}
      </form>

      {error && (
        <p role="alert" className="mt-2 text-xs text-destructive text-center">
          {error}
        </p>
      )}
    </div>
  );
}
