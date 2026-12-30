import React, { useState } from 'react';
import {
  CheckSquare,
  Square,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Loader2,
} from 'lucide-react';
import { useApiClient } from '@/lib/api/api-provider';
import type { ChecklistItem } from '@/lib/api/types';
import { Button } from '@/components/ui/button';
import { getErrorMessage } from './utils';

export interface ChecklistEditorProps {
  noteId: string;
  items: ChecklistItem[];
  readOnly?: boolean;
  onItemsChange: (items: ChecklistItem[]) => void;
}

export function ChecklistEditor({
  noteId,
  items,
  readOnly = false,
  onItemsChange,
}: ChecklistEditorProps) {
  const api = useApiClient();
  const [newItemText, setNewItemText] = useState('');
  const [isAdding, setIsAdding] = useState(false);
  const [busyItemId, setBusyItemId] = useState<string | null>(null);
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');
  const [error, setError] = useState<string | null>(null);

  const sortedItems = [...items].sort((a, b) => a.position - b.position);
  const completedCount = sortedItems.filter((i) => i.is_completed).length;

  const handleAdd = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmed = newItemText.trim();
    if (!trimmed || isAdding || readOnly) return;

    setIsAdding(true);
    setError(null);
    try {
      const created = await api.createChecklistItem(noteId, {
        text: trimmed,
        is_completed: false,
        position: sortedItems.length,
      });
      onItemsChange([...sortedItems, created]);
      setNewItemText('');
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to add checklist item.'));
    } finally {
      setIsAdding(false);
    }
  };

  const handleToggle = async (item: ChecklistItem) => {
    if (readOnly || busyItemId === item.id) return;
    setBusyItemId(item.id);
    setError(null);
    try {
      const updated = await api.updateChecklistItem(noteId, item.id, {
        is_completed: !item.is_completed,
      });
      onItemsChange(sortedItems.map((i) => (i.id === item.id ? updated : i)));
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to update checklist item.'));
    } finally {
      setBusyItemId(null);
    }
  };

  const handleCommitEdit = async (item: ChecklistItem) => {
    const trimmed = editingText.trim();
    setEditingItemId(null);
    if (!trimmed || trimmed === item.text || readOnly) return;

    setBusyItemId(item.id);
    setError(null);
    try {
      const updated = await api.updateChecklistItem(noteId, item.id, { text: trimmed });
      onItemsChange(sortedItems.map((i) => (i.id === item.id ? updated : i)));
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to rename checklist item.'));
    } finally {
      setBusyItemId(null);
    }
  };

  const handleDelete = async (itemId: string) => {
    if (readOnly || busyItemId === itemId) return;
    setBusyItemId(itemId);
    setError(null);
    try {
      await api.deleteChecklistItem(noteId, itemId);
      onItemsChange(sortedItems.filter((i) => i.id !== itemId));
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to remove checklist item.'));
    } finally {
      setBusyItemId(null);
    }
  };

  const handleMove = async (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction;
    if (readOnly || targetIndex < 0 || targetIndex >= sortedItems.length) return;

    const reordered = [...sortedItems];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIndex, 0, moved);

    setError(null);
    try {
      const serverItems = await api.reorderChecklistItems(noteId, {
        item_ids: reordered.map((i) => i.id),
      });
      onItemsChange(serverItems);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to reorder checklist items.'));
    }
  };

  return (
    <div className="space-y-3" data-testid="checklist-editor">
      <div className="flex items-center justify-between text-xs font-mono text-muted-foreground">
        <span>Checklist items</span>
        <span data-testid="checklist-progress">
          {completedCount} / {sortedItems.length} completed
        </span>
      </div>

      {error && (
        <div
          role="alert"
          className="px-3 py-2 rounded-xl border border-destructive/30 bg-destructive/10 text-destructive text-xs"
        >
          {error}
        </div>
      )}

      {sortedItems.length === 0 ? (
        <p className="text-sm text-muted-foreground italic py-2">
          No items yet. Add your first task below.
        </p>
      ) : (
        <ul className="space-y-1.5">
          {sortedItems.map((item, idx) => {
            const isEditing = editingItemId === item.id;
            const isBusy = busyItemId === item.id;

            return (
              <li
                key={item.id}
                className="group flex items-center gap-2 px-2.5 py-1.5 rounded-xl hover:bg-muted/50 transition-colors border border-transparent hover:border-border/60"
                data-testid={`checklist-item-${item.id}`}
              >
                <button
                  type="button"
                  onClick={() => void handleToggle(item)}
                  disabled={readOnly || isBusy}
                  aria-label={item.is_completed ? `Mark "${item.text}" incomplete` : `Mark "${item.text}" complete`}
                  className="text-muted-foreground hover:text-brand-orange transition-colors shrink-0 disabled:opacity-50"
                  data-testid={`checklist-toggle-${item.id}`}
                >
                  {isBusy ? (
                    <Loader2 className="w-4 h-4 animate-spin text-brand-orange" />
                  ) : item.is_completed ? (
                    <CheckSquare className="w-4 h-4 text-brand-orange" />
                  ) : (
                    <Square className="w-4 h-4" />
                  )}
                </button>

                {isEditing ? (
                  <input
                    type="text"
                    value={editingText}
                    onChange={(e) => setEditingText(e.target.value)}
                    onBlur={() => void handleCommitEdit(item)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        void handleCommitEdit(item);
                      } else if (e.key === 'Escape') {
                        setEditingItemId(null);
                      }
                    }}
                    autoFocus
                    className="flex-1 bg-background border border-brand-orange/60 rounded-lg px-2 py-0.5 text-sm text-foreground focus:outline-hidden"
                    aria-label="Edit checklist item text"
                  />
                ) : (
                  <button
                    type="button"
                    disabled={readOnly}
                    onClick={() => {
                      if (readOnly) return;
                      setEditingItemId(item.id);
                      setEditingText(item.text);
                    }}
                    className={`flex-1 text-left text-sm leading-snug break-words ${
                      item.is_completed ? 'line-through text-muted-foreground' : 'text-foreground'
                    } ${readOnly ? 'cursor-default' : 'cursor-text'}`}
                  >
                    {item.text}
                  </button>
                )}

                {!readOnly && (
                  <div className="flex items-center gap-0.5 opacity-80 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100 transition-opacity shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleMove(idx, -1)}
                      disabled={idx === 0 || isBusy}
                      aria-label={`Move "${item.text}" up`}
                      className="p-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted disabled:opacity-30"
                      data-testid={`checklist-move-up-${item.id}`}
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleMove(idx, 1)}
                      disabled={idx === sortedItems.length - 1 || isBusy}
                      aria-label={`Move "${item.text}" down`}
                      className="p-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted disabled:opacity-30"
                      data-testid={`checklist-move-down-${item.id}`}
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDelete(item.id)}
                      disabled={isBusy}
                      aria-label={`Delete "${item.text}"`}
                      className="p-1 rounded-md text-muted-foreground hover:text-destructive hover:bg-destructive/10 disabled:opacity-30"
                      data-testid={`checklist-delete-${item.id}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {!readOnly && (
        <form onSubmit={handleAdd} className="flex items-center gap-2 pt-1">
          <input
            type="text"
            value={newItemText}
            onChange={(e) => setNewItemText(e.target.value)}
            placeholder="Add checklist item..."
            aria-label="New checklist item"
            className="flex-1 h-9 px-3 rounded-xl bg-background border border-border text-sm text-foreground placeholder:text-muted-foreground focus:outline-hidden focus:ring-2 focus:ring-brand-orange/40 focus:border-brand-orange"
            data-testid="checklist-new-item-input"
          />
          <Button
            type="submit"
            size="sm"
            variant="outline"
            disabled={!newItemText.trim() || isAdding}
            className="rounded-xl h-9 px-3 gap-1.5"
            data-testid="checklist-add-item-button"
          >
            {isAdding ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
            <span>Add</span>
          </Button>
        </form>
      )}
    </div>
  );
}
