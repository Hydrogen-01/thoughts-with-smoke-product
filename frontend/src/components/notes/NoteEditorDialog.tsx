import { useState, useEffect, useRef, useCallback } from 'react';
import {
  Pin,
  Archive,
  ArchiveRestore,
  Trash2,
  RotateCcw,
  Check,
  Loader2,
  AlertCircle,
  Tag as TagIcon,
  Folder,
  FileText,
  CheckSquare,
  Plus,
  X,
  Download,
  FileText as DocFileIcon,
  Image as ImageFileIcon,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Button } from '@/components/ui/button';
import type { Category, Tag, NoteWithRelations, ChecklistItem, NoteType } from '@/lib/api/types';
import type { UpdateNoteRequest } from '@/lib/api/dto';
import { ChecklistEditor } from './ChecklistEditor';
import { type AutosaveStatus, formatRelativeTime, getErrorMessage } from './utils';
import { smokeSound } from '@/lib/audio/smoke-sound-engine';
import { exportThoughtCardPng, exportSimpleWhiteDoc } from '@/lib/notes/export-thought-card';

export interface NoteEditorDialogProps {
  note: NoteWithRelations | null;
  open: boolean;
  categories: Category[];
  tags: Tag[];
  autosaveDebounceMs?: number;
  onClose: () => void;
  onUpdateNote: (noteId: string, payload: UpdateNoteRequest) => Promise<NoteWithRelations | null>;
  onTogglePin: (note: NoteWithRelations) => Promise<NoteWithRelations | null>;
  onToggleArchive: (note: NoteWithRelations) => Promise<NoteWithRelations | null>;
  onSoftDelete: (noteId: string) => Promise<NoteWithRelations | null>;
  onRestore: (noteId: string) => Promise<NoteWithRelations | null>;
  onRequestPermanentDelete: (note: NoteWithRelations) => void;
  onAddTagToNote: (noteId: string, tagId: string) => Promise<NoteWithRelations | null>;
  onRemoveTagFromNote: (noteId: string, tagId: string) => Promise<NoteWithRelations | null>;
  onCreateTag: (payload: { name: string }) => Promise<Tag | null>;
  onChecklistItemsChange: (noteId: string, items: ChecklistItem[]) => void;
}

interface PendingDraft {
  title: string;
  content: string;
}

export function NoteEditorDialog({
  note,
  open,
  categories,
  tags,
  autosaveDebounceMs = 500,
  onClose,
  onUpdateNote,
  onTogglePin,
  onToggleArchive,
  onSoftDelete,
  onRestore,
  onRequestPermanentDelete,
  onAddTagToNote,
  onRemoveTagFromNote,
  onCreateTag,
  onChecklistItemsChange,
}: NoteEditorDialogProps) {
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [noteType, setNoteType] = useState<NoteType>('text');
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [noteTags, setNoteTags] = useState<Tag[]>([]);
  const [checklistItems, setChecklistItems] = useState<ChecklistItem[]>([]);
  const [isPinned, setIsPinned] = useState(false);
  const [isArchived, setIsArchived] = useState(false);
  const [updatedAt, setUpdatedAt] = useState<string>('');

  const [autosaveStatus, setAutosaveStatus] = useState<AutosaveStatus>('idle');
  const [autosaveError, setAutosaveError] = useState<string | null>(null);
  const [newTagName, setNewTagName] = useState('');
  const [isAddingTag, setIsAddingTag] = useState(false);
  const [showTagPicker, setShowTagPicker] = useState(false);

  // Single-flight autosave refs
  const noteIdRef = useRef<string | null>(null);
  const lastSavedDraftRef = useRef<PendingDraft>({ title: '', content: '' });
  const pendingDraftRef = useRef<PendingDraft | null>(null);
  const inFlightRef = useRef(false);
  const debounceTimerRef = useRef<number | null>(null);
  const editEpochRef = useRef(0);
  const mountedRef = useRef(true);

  const isTrashed = note?.deleted_at !== null && note?.deleted_at !== undefined;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
      }
    };
  }, []);

  // Hydrate local state whenever a different note is opened
  useEffect(() => {
    if (!note || !open) {
      noteIdRef.current = null;
      return;
    }

    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }

    noteIdRef.current = note.id;
    setTitle(note.title);
    setContent(note.content);
    setNoteType(note.note_type);
    setCategoryId(note.category_id);
    setNoteTags(note.tags ?? []);
    setChecklistItems(note.checklist_items ?? []);
    setIsPinned(note.is_pinned);
    setIsArchived(note.is_archived);
    setUpdatedAt(note.updated_at);
    lastSavedDraftRef.current = { title: note.title, content: note.content };
    pendingDraftRef.current = null;
    editEpochRef.current = 0;
    setAutosaveStatus('idle');
    setAutosaveError(null);
    setShowTagPicker(false);
    setNewTagName('');
  }, [note?.id, open]);

  // Keep relational/flag fields synchronized if parent note updates externally
  useEffect(() => {
    if (!note || !open || note.id !== noteIdRef.current) return;
    setIsPinned(note.is_pinned);
    setIsArchived(note.is_archived);
    setCategoryId(note.category_id);
    setNoteTags(note.tags ?? []);
    setChecklistItems(note.checklist_items ?? []);
    setNoteType(note.note_type);
  }, [
    note?.is_pinned,
    note?.is_archived,
    note?.category_id,
    note?.tags,
    note?.checklist_items,
    note?.note_type,
    note?.id,
    open,
  ]);

  const flushSave = useCallback(async () => {
    const activeNoteId = noteIdRef.current;
    if (!activeNoteId || isTrashed) return;
    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }

    const draft = pendingDraftRef.current;
    if (!draft) return;
    if (
      draft.title === lastSavedDraftRef.current.title &&
      draft.content === lastSavedDraftRef.current.content
    ) {
      pendingDraftRef.current = null;
      return;
    }

    if (inFlightRef.current) {
      // Latest edit stays in pendingDraftRef and will be drained once the active flight settles
      return;
    }

    inFlightRef.current = true;
    const sentDraft = draft;
    const sentEpoch = editEpochRef.current;
    pendingDraftRef.current = null;
    let didError = false;

    if (mountedRef.current) {
      setAutosaveStatus('saving');
      setAutosaveError(null);
    }

    try {
      const updated = await onUpdateNote(activeNoteId, {
        title: sentDraft.title,
        content: sentDraft.content,
      });

      if (!mountedRef.current || noteIdRef.current !== activeNoteId) return;

      if (updated) {
        lastSavedDraftRef.current = { title: sentDraft.title, content: sentDraft.content };
        setUpdatedAt(updated.updated_at);
      }

      if (editEpochRef.current === sentEpoch && !pendingDraftRef.current) {
        setAutosaveStatus('saved');
      }
    } catch (err) {
      didError = true;
      if (!mountedRef.current || noteIdRef.current !== activeNoteId) return;
      // Restore draft so user can retry without losing edits
      if (!pendingDraftRef.current) {
        pendingDraftRef.current = sentDraft;
      }
      setAutosaveStatus('error');
      setAutosaveError(getErrorMessage(err, 'Failed to save changes.'));
    } finally {
      inFlightRef.current = false;
      // Drain coalesced edits queued while in-flight (only if the last flight succeeded)
      if (
        !didError &&
        mountedRef.current &&
        noteIdRef.current === activeNoteId &&
        pendingDraftRef.current
      ) {
        const queued = pendingDraftRef.current;
        if (
          queued.title !== lastSavedDraftRef.current.title ||
          queued.content !== lastSavedDraftRef.current.content
        ) {
          void flushSave();
        }
      }
    }
  }, [isTrashed, onUpdateNote]);

  const scheduleSave = useCallback(
    (nextDraft: PendingDraft) => {
      if (isTrashed) return;
      editEpochRef.current += 1;
      pendingDraftRef.current = nextDraft;
      setAutosaveStatus('unsaved');
      setAutosaveError(null);

      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
      }
      debounceTimerRef.current = window.setTimeout(() => {
        debounceTimerRef.current = null;
        void flushSave();
      }, autosaveDebounceMs);
    },
    [isTrashed, autosaveDebounceMs, flushSave]
  );

  const handleClose = useCallback(async () => {
    if (pendingDraftRef.current && !isTrashed) {
      await flushSave();
    }
    onClose();
  }, [flushSave, isTrashed, onClose]);

  const handleTitleChange = (val: string) => {
    setTitle(val);
    scheduleSave({ title: val, content });
  };

  const handleContentChange = (val: string) => {
    setContent(val);
    scheduleSave({ title, content: val });
  };

  const handleNoteTypeSwitch = async (nextType: NoteType) => {
    if (!note || isTrashed || nextType === noteType) return;
    setNoteType(nextType);
    try {
      const updated = await onUpdateNote(note.id, { note_type: nextType });
      if (updated) {
        setUpdatedAt(updated.updated_at);
      }
    } catch (err) {
      setNoteType(note.note_type);
      setAutosaveStatus('error');
      setAutosaveError(getErrorMessage(err, 'Failed to change note type.'));
    }
  };

  const handleCategoryChange = async (nextCategoryId: string) => {
    if (!note || isTrashed) return;
    const normalized = nextCategoryId === '' ? null : nextCategoryId;
    setCategoryId(normalized);
    try {
      const updated = await onUpdateNote(note.id, { category_id: normalized });
      if (updated) {
        setUpdatedAt(updated.updated_at);
      }
    } catch (err) {
      setCategoryId(note.category_id);
      setAutosaveStatus('error');
      setAutosaveError(getErrorMessage(err, 'Failed to update category.'));
    }
  };

  const handleToggleTag = async (tag: Tag) => {
    if (!note || isTrashed) return;
    const hasTag = noteTags.some((t) => t.id === tag.id);
    try {
      const updated = hasTag
        ? await onRemoveTagFromNote(note.id, tag.id)
        : await onAddTagToNote(note.id, tag.id);
      if (updated) {
        setNoteTags(updated.tags ?? []);
        setUpdatedAt(updated.updated_at);
      }
    } catch (err) {
      setAutosaveStatus('error');
      setAutosaveError(getErrorMessage(err, 'Failed to update label.'));
    }
  };

  const handleCreateAndAttachTag = async () => {
    if (!note || isTrashed || isAddingTag) return;
    const trimmed = newTagName.trim().replace(/^#/, '');
    if (!trimmed) return;

    const existing = tags.find((t) => t.name.toLowerCase() === trimmed.toLowerCase());
    setIsAddingTag(true);
    try {
      const targetTag = existing ?? (await onCreateTag({ name: trimmed }));
      if (!targetTag) return;
      if (!noteTags.some((t) => t.id === targetTag.id)) {
        const updated = await onAddTagToNote(note.id, targetTag.id);
        if (updated) {
          setNoteTags(updated.tags ?? []);
        }
      }
      setNewTagName('');
    } catch (err) {
      setAutosaveStatus('error');
      setAutosaveError(getErrorMessage(err, 'Failed to add label.'));
    } finally {
      setIsAddingTag(false);
    }
  };

  if (!note) return null;

  const renderAutosaveIndicator = () => {
    if (isTrashed) {
      return (
        <span className="text-xs font-mono text-muted-foreground">
          Read-only (in Trash)
        </span>
      );
    }

    switch (autosaveStatus) {
      case 'unsaved':
        return (
          <span
            className="text-xs font-mono text-muted-foreground"
            data-testid="autosave-status"
          >
            Unsaved changes...
          </span>
        );
      case 'saving':
        return (
          <span
            className="inline-flex items-center gap-1.5 text-xs font-mono text-brand-orange"
            data-testid="autosave-status"
          >
            <Loader2 className="w-3 h-3 animate-spin" />
            Saving...
          </span>
        );
      case 'saved':
        return (
          <span
            className="inline-flex items-center gap-1 text-xs font-mono text-muted-foreground"
            data-testid="autosave-status"
          >
            <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
            Saved
          </span>
        );
      case 'error':
        return (
          <span
            className="inline-flex items-center gap-2 text-xs font-mono text-destructive"
            data-testid="autosave-status"
          >
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate max-w-[200px]">{autosaveError || 'Save failed'}</span>
            <button
              type="button"
              onClick={() => void flushSave()}
              className="underline font-semibold hover:text-destructive/80 shrink-0"
              data-testid="autosave-retry-button"
            >
              Retry
            </button>
          </span>
        );
      case 'idle':
      default:
        return (
          <span
            className="text-xs font-mono text-muted-foreground"
            data-testid="autosave-status"
          >
            {updatedAt ? `Updated ${formatRelativeTime(updatedAt)}` : 'Ready'}
          </span>
        );
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && void handleClose()}>
      <DialogContent
        className="sm:max-w-2xl w-[95vw] max-h-[90vh] flex flex-col p-0 gap-0 rounded-2xl overflow-hidden bg-card ribbed-paper border border-brand-gold/40 shadow-2xl"
        data-testid="note-editor-dialog"
      >
        {/* Honey-cork & crimson top foil edge */}
        <div className="h-2.5 w-full cork-tip-band shrink-0" aria-hidden="true" />
        <div className="h-[2px] w-full crimson-ribbon shrink-0" aria-hidden="true" />
        <DialogHeader className="sr-only">
          <DialogTitle>{title || 'Edit Note'}</DialogTitle>
          <DialogDescription>Edit note title, content, checklist items, category, and labels.</DialogDescription>
        </DialogHeader>

        {/* Trashed Banner */}
        {isTrashed && (
          <div className="px-5 py-2.5 bg-destructive/10 border-b border-destructive/20 flex items-center justify-between gap-2 text-xs text-destructive pr-12">
            <span>This note is in Trash. Restore it to make edits.</span>
            <div className="flex items-center gap-2 shrink-0">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={async () => {
                  const restored = await onRestore(note.id);
                  if (restored) {
                    setUpdatedAt(restored.updated_at);
                  }
                }}
                className="h-7 rounded-lg text-xs gap-1"
                data-testid="editor-restore-button"
              >
                <RotateCcw className="w-3 h-3" />
                Restore
              </Button>
              <Button
                type="button"
                size="sm"
                variant="destructive"
                onClick={() => onRequestPermanentDelete(note)}
                className="h-7 rounded-lg text-xs gap-1"
                data-testid="editor-permanent-delete-button"
              >
                <Trash2 className="w-3 h-3" />
                Delete
              </Button>
            </div>
          </div>
        )}

        {/* Top Action Strip */}
        <div className="px-5 py-3 border-b border-border/70 flex items-center justify-between gap-3 pr-12">
          <div className="flex items-center gap-1.5">
            {!isTrashed && (
              <div className="inline-flex items-center p-0.5 rounded-lg border border-border bg-muted/40">
                <button
                  type="button"
                  onClick={() => void handleNoteTypeSwitch('text')}
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium transition-colors ${
                    noteType === 'text'
                      ? 'bg-card text-foreground shadow-xs'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                  data-testid="editor-type-text"
                >
                  <FileText className="w-3 h-3" />
                  <span>Note</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleNoteTypeSwitch('checklist')}
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium transition-colors ${
                    noteType === 'checklist'
                      ? 'bg-card text-foreground shadow-xs'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                  data-testid="editor-type-checklist"
                >
                  <CheckSquare className="w-3 h-3" />
                  <span>Checklist</span>
                </button>
              </div>
            )}
          </div>

          {!isTrashed && (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={async () => {
                  const updated = await onTogglePin({ ...note, is_pinned: isPinned });
                  if (updated) setIsPinned(updated.is_pinned);
                }}
                aria-label={isPinned ? 'Unpin note' : 'Pin note'}
                title={isPinned ? 'Unpin note' : 'Pin note'}
                data-testid="editor-pin-button"
                className={`p-2 rounded-lg transition-colors ${
                  isPinned
                    ? 'text-brand-orange bg-brand-orange/15'
                    : 'text-muted-foreground hover:text-foreground hover:bg-muted'
                }`}
              >
                <Pin className={`w-4 h-4 ${isPinned ? 'fill-current' : ''}`} />
              </button>

              <button
                type="button"
                onClick={async () => {
                  const updated = await onToggleArchive({ ...note, is_archived: isArchived });
                  if (updated) setIsArchived(updated.is_archived);
                }}
                aria-label={isArchived ? 'Unarchive note' : 'Archive note'}
                title={isArchived ? 'Unarchive note' : 'Archive note'}
                data-testid="editor-archive-button"
                className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
              >
                {isArchived ? <ArchiveRestore className="w-4 h-4" /> : <Archive className="w-4 h-4" />}
              </button>

              <button
                type="button"
                onClick={async () => {
                  await onSoftDelete(note.id);
                  onClose();
                }}
                aria-label="Move note to trash"
                title="Move to trash"
                data-testid="editor-trash-button"
                className="p-2 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>

        {/* Editable Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          <input
            type="text"
            value={title}
            readOnly={isTrashed}
            onKeyDown={(e) => {
              if (isTrashed) return;
              if (e.key === 'Backspace' || e.key === 'Delete') {
                smokeSound.playPencilScratch('erase');
              } else if (e.key.length === 1 || e.key === 'Enter') {
                smokeSound.playPencilScratch('stroke');
              }
            }}
            onChange={(e) => handleTitleChange(e.target.value)}
            placeholder="Note title..."
            aria-label="Note title"
            data-testid="editor-title-input"
            className="w-full bg-transparent font-serif text-2xl sm:text-3xl font-bold tracking-wide text-foreground placeholder:text-muted-foreground/60 focus:outline-hidden"
          />

          {noteType === 'checklist' ? (
            <div className="space-y-4">
              <ChecklistEditor
                noteId={note.id}
                items={checklistItems}
                readOnly={isTrashed}
                onItemsChange={(nextItems) => {
                  setChecklistItems(nextItems);
                  onChecklistItemsChange(note.id, nextItems);
                }}
              />

              <div className="pt-3 border-t border-border/50">
                <label className="block text-[11px] font-mono uppercase tracking-[0.12em] text-muted-foreground mb-1.5">
                  Notes
                </label>
                <textarea
                  value={content}
                  readOnly={isTrashed}
                  onKeyDown={(e) => {
                    if (isTrashed) return;
                    if (e.key === 'Backspace' || e.key === 'Delete') {
                      smokeSound.playPencilScratch('erase');
                    } else if (e.key.length === 1 || e.key === 'Enter') {
                      smokeSound.playPencilScratch('stroke');
                    }
                  }}
                  onChange={(e) => handleContentChange(e.target.value)}
                  rows={3}
                  placeholder="Optional context or details..."
                  aria-label="Note content"
                  data-testid="editor-content-input"
                  className="w-full bg-transparent text-sm leading-relaxed text-foreground placeholder:text-muted-foreground/60 resize-none focus:outline-hidden"
                />
              </div>
            </div>
          ) : (
            <textarea
              value={content}
              readOnly={isTrashed}
              onKeyDown={(e) => {
                if (isTrashed) return;
                if (e.key === 'Backspace' || e.key === 'Delete') {
                  smokeSound.playPencilScratch('erase');
                } else if (e.key.length === 1 || e.key === 'Enter') {
                  smokeSound.playPencilScratch('stroke');
                }
              }}
              onChange={(e) => handleContentChange(e.target.value)}
              rows={10}
              placeholder="Write your thoughts here... (Markdown supported as plain text)"
              aria-label="Note content"
              data-testid="editor-content-input"
              className="w-full min-h-[220px] bg-transparent text-[15px] leading-relaxed text-foreground placeholder:text-muted-foreground/60 resize-y focus:outline-hidden"
            />
          )}

          {/* Metadata: Category & Labels */}
          <div className="pt-4 border-t border-border/60 space-y-3">
            <div className="flex flex-wrap items-center gap-3">
              {/* Category Select */}
              <div className="inline-flex items-center gap-1.5">
                <Folder className="w-3.5 h-3.5 text-muted-foreground" />
                <select
                  value={categoryId ?? ''}
                  disabled={isTrashed}
                  onChange={(e) => void handleCategoryChange(e.target.value)}
                  aria-label="Note category"
                  data-testid="editor-category-select"
                  className="h-8 px-2.5 rounded-lg bg-muted/50 border border-border text-xs font-medium text-foreground focus:outline-hidden focus:ring-2 focus:ring-brand-orange/40"
                >
                  <option value="">Uncategorized</option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Labels Chips */}
              <div className="flex flex-wrap items-center gap-1.5">
                {noteTags.map((tag) => (
                  <span
                    key={tag.id}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-mono bg-brand-orange/10 text-brand-orange-dark dark:text-brand-orange border border-brand-orange/25"
                  >
                    <span>#{tag.name}</span>
                    {!isTrashed && (
                      <button
                        type="button"
                        onClick={() => void handleToggleTag(tag)}
                        aria-label={`Remove label ${tag.name}`}
                        className="hover:text-destructive transition-colors"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </span>
                ))}

                {!isTrashed && (
                  <button
                    type="button"
                    onClick={() => setShowTagPicker((s) => !s)}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-mono text-muted-foreground hover:text-foreground hover:bg-muted border border-dashed border-border transition-colors"
                    data-testid="editor-toggle-tag-picker"
                  >
                    <TagIcon className="w-3 h-3" />
                    <span>{showTagPicker ? 'Done' : 'Add label'}</span>
                  </button>
                )}
              </div>
            </div>

            {showTagPicker && !isTrashed && (
              <div className="p-3 rounded-xl border border-border bg-muted/30 space-y-2.5">
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={newTagName}
                    onChange={(e) => setNewTagName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        void handleCreateAndAttachTag();
                      }
                    }}
                    placeholder="Create or attach label..."
                    aria-label="New label name"
                    className="flex-1 h-8 px-2.5 rounded-lg bg-background border border-border text-xs text-foreground placeholder:text-muted-foreground focus:outline-hidden focus:ring-2 focus:ring-brand-orange/40"
                    data-testid="editor-new-tag-input"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={!newTagName.trim() || isAddingTag}
                    onClick={() => void handleCreateAndAttachTag()}
                    className="h-8 px-2.5 rounded-lg text-xs gap-1"
                    data-testid="editor-add-tag-button"
                  >
                    <Plus className="w-3 h-3" />
                    Add
                  </Button>
                </div>

                {tags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {tags.map((tag) => {
                      const active = noteTags.some((t) => t.id === tag.id);
                      return (
                        <button
                          key={tag.id}
                          type="button"
                          onClick={() => void handleToggleTag(tag)}
                          className={`px-2 py-0.5 rounded-md text-xs font-mono border transition-colors ${
                            active
                              ? 'bg-brand-orange text-white border-brand-orange'
                              : 'bg-background text-muted-foreground border-border hover:text-foreground'
                          }`}
                        >
                          #{tag.name}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Footer Status, Export Card Menu & Close */}
        <div className="px-6 py-3 border-t border-border/70 bg-muted/20 flex items-center justify-between gap-3">
          {renderAutosaveIndicator()}
          <div className="flex items-center gap-2">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  data-testid="export-thought-card-button"
                  title="Download Thought Card"
                  className="rounded-xl h-8 px-3 text-xs font-mono gap-1.5 text-brand-gold-deep dark:text-brand-gold hover:bg-brand-gold/10"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Download</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56 rounded-xl border-brand-gold/30">
                <DropdownMenuItem
                  data-testid="export-white-doc-item"
                  onClick={() => {
                    smokeSound.playPaperRustle();
                    exportSimpleWhiteDoc({ ...note, title, content });
                  }}
                  className="gap-2.5 text-xs cursor-pointer"
                >
                  <DocFileIcon className="w-4 h-4 text-muted-foreground" />
                  <div className="flex flex-col">
                    <span className="font-semibold">Simple White (.doc)</span>
                    <span className="text-[10px] text-muted-foreground">Clean page &amp; text only</span>
                  </div>
                </DropdownMenuItem>
                <DropdownMenuItem
                  data-testid="export-smoked-png-item"
                  onClick={() => {
                    smokeSound.playPaperRustle();
                    void exportThoughtCardPng({ ...note, title, content });
                  }}
                  className="gap-2.5 text-xs cursor-pointer"
                >
                  <ImageFileIcon className="w-4 h-4 text-brand-gold-deep dark:text-brand-gold" />
                  <div className="flex flex-col">
                    <span className="font-semibold">Smoked Page (.png)</span>
                    <span className="text-[10px] text-muted-foreground">Exact torn antique page UI</span>
                  </div>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void handleClose()}
              className="rounded-xl h-8 px-4 text-xs font-semibold"
              data-testid="editor-close-button"
            >
              Done
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
