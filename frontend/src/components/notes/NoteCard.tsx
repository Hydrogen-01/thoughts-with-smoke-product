import { Pin, Archive, ArchiveRestore, Trash2, RotateCcw, CheckSquare, Square } from 'lucide-react';
import type { NoteWithRelations } from '@/lib/api/types';
import { formatRelativeTime } from './utils';

export interface NoteCardProps {
  note: NoteWithRelations;
  viewMode?: 'grid' | 'list';
  isTrashView?: boolean;
  onOpen: (note: NoteWithRelations) => void;
  onTogglePin: (note: NoteWithRelations) => void;
  onToggleArchive: (note: NoteWithRelations) => void;
  onSoftDelete: (note: NoteWithRelations) => void;
  onRestore: (note: NoteWithRelations) => void;
  onRequestPermanentDelete: (note: NoteWithRelations) => void;
}

export function NoteCard({
  note,
  viewMode = 'grid',
  isTrashView = false,
  onOpen,
  onTogglePin,
  onToggleArchive,
  onSoftDelete,
  onRestore,
  onRequestPermanentDelete,
}: NoteCardProps) {
  const checklistItems = [...(note.checklist_items ?? [])].sort((a, b) => a.position - b.position);
  const isChecklist = note.note_type === 'checklist' || checklistItems.length > 0;
  const completedCount = checklistItems.filter((i) => i.is_completed).length;
  const tags = note.tags ?? [];

  const handleCardKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    if (e.target !== e.currentTarget) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onOpen(note);
    }
  };

  return (
    <div className="relative pt-1">
      {/* Recessed gold collar hint underneath the card (creating the pull-out sleeve illusion) */}
      {viewMode === 'grid' && !isTrashView && (
        <div
          className="pointer-events-none absolute inset-x-2 bottom-0 h-5 rounded-b-2xl gold-collar-surface opacity-30 dark:opacity-50 -z-0"
          aria-hidden="true"
        />
      )}

      <article
        role="button"
        tabIndex={0}
        onClick={() => onOpen(note)}
        onKeyDown={handleCardKeyDown}
        data-testid={`note-card-${note.id}`}
        className={`group relative z-10 overflow-hidden rounded-2xl border backdrop-blur-md text-card-foreground shadow-[0_12px_30px_-20px_rgba(0,0,0,0.35)] note-card-hover focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-gold/60 cursor-pointer flex ${
          viewMode === 'list'
            ? 'flex-col sm:flex-row sm:items-center justify-between gap-4'
            : 'flex-col justify-between min-h-[196px]'
        } ${
          note.is_pinned && !isTrashView
            ? 'border-brand-gold/55 bg-gradient-to-br from-brand-ember/55 via-card/95 to-card/90 dark:from-[#342113]/85 dark:via-[#241812]/92 dark:to-[#1b120e]/95'
            : isChecklist
              ? 'border-brand-gold/30 bg-gradient-to-br from-brand-ash/45 via-card/95 to-card/90 dark:from-[#261d17]/85 dark:via-[#211711]/92 dark:to-[#19110d]/95 hover:border-brand-gold/60'
              : 'border-brand-gold/25 bg-card/92 ribbed-paper hover:border-brand-gold/55'
        }`}
      >
        {/* Honey-cork filter tip band on top of each card (wider when grid) */}
        {viewMode === 'grid' && (
          <div className="relative shrink-0">
            <div
              className={`w-full cork-tip-band ${note.is_pinned && !isTrashView ? 'h-3' : 'h-2'}`}
              aria-hidden="true"
            />
            {note.is_pinned && !isTrashView && (
              <div className="h-[2px] w-full crimson-ribbon" aria-hidden="true" />
            )}
          </div>
        )}

        <div
          className={`min-w-0 flex-1 ${
            viewMode === 'list' ? 'p-4' : 'px-5 pt-4 pb-3 space-y-2.5'
          }`}
        >
          {/* Header Row */}
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1 space-y-1">
              {note.category && (
                <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.12em] text-muted-foreground">
                  <span
                    className="w-2 h-2 rounded-full shrink-0 ring-1 ring-black/10"
                    style={{ backgroundColor: note.category.color || '#C8923A' }}
                    aria-hidden="true"
                  />
                  <span className="truncate">{note.category.name}</span>
                </div>
              )}
              <h3 className="font-serif font-bold text-[20px] leading-[1.18] tracking-[0.01em] text-foreground line-clamp-2 group-hover:text-brand-gold-deep dark:group-hover:text-brand-gold-light transition-colors">
                {note.title || 'Untitled Note'}
              </h3>
            </div>

            {!isTrashView && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onTogglePin(note);
                }}
                aria-label={note.is_pinned ? 'Unpin note' : 'Pin note'}
                title={note.is_pinned ? 'Unpin note' : 'Pin note'}
                data-testid={`note-pin-${note.id}`}
                className={`p-1.5 rounded-lg shrink-0 transition-colors ${
                  note.is_pinned
                    ? 'text-brand-ivory bg-brand-crimson hover:bg-brand-crimson-bright shadow-xs'
                    : 'text-muted-foreground opacity-80 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100 hover:text-foreground hover:bg-muted'
                }`}
              >
                <Pin className={`w-3.5 h-3.5 ${note.is_pinned ? 'fill-current' : ''}`} />
              </button>
            )}
          </div>

          {/* Body / Checklist Preview */}
          {isChecklist && checklistItems.length > 0 ? (
            <ul className="space-y-1 pt-0.5">
              {checklistItems.slice(0, viewMode === 'list' ? 2 : 4).map((item) => (
                <li
                  key={item.id}
                  className="flex items-center gap-2 text-[13px] text-muted-foreground min-w-0"
                >
                  {item.is_completed ? (
                    <CheckSquare className="w-3.5 h-3.5 text-brand-gold-deep dark:text-brand-gold shrink-0" />
                  ) : (
                    <Square className="w-3.5 h-3.5 text-muted-foreground/70 shrink-0" />
                  )}
                  <span
                    className={`truncate ${
                      item.is_completed ? 'line-through opacity-75' : 'text-foreground/90'
                    }`}
                  >
                    {item.text}
                  </span>
                </li>
              ))}
              {checklistItems.length > (viewMode === 'list' ? 2 : 4) && (
                <li className="text-[11px] font-mono text-muted-foreground pl-5">
                  +{checklistItems.length - (viewMode === 'list' ? 2 : 4)} more
                </li>
              )}
            </ul>
          ) : note.content.trim().length > 0 ? (
            <p
              className={`font-sans text-[13px] leading-relaxed text-muted-foreground whitespace-pre-line ${
                viewMode === 'list' ? 'line-clamp-1' : 'line-clamp-4'
              }`}
            >
              {note.content}
            </p>
          ) : (
            <p className="font-sans text-[13px] italic text-muted-foreground/60">
              {isChecklist ? 'Empty checklist' : 'Empty note'}
            </p>
          )}

          {/* Tags */}
          {tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {tags.slice(0, 3).map((tag) => (
                <span
                  key={tag.id}
                  className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-mono bg-brand-gold/10 text-brand-gold-deep dark:text-brand-gold-light border border-brand-gold/25"
                >
                  #{tag.name}
                </span>
              ))}
              {tags.length > 3 && (
                <span className="text-[10px] font-mono text-muted-foreground self-center">
                  +{tags.length - 3}
                </span>
              )}
            </div>
          )}
        </div>

        {/* Footer Metadata & Actions */}
        <div
          className={`flex items-center justify-between gap-2 text-[11px] font-mono text-muted-foreground ${
            viewMode === 'list'
              ? 'shrink-0 px-4 pb-4 sm:py-4 sm:pl-4 sm:border-l sm:border-brand-gold/20'
              : 'px-5 py-2.5 border-t border-brand-gold/20 bg-brand-gold/[0.04]'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className="truncate">{formatRelativeTime(note.updated_at)}</span>
            {isChecklist && checklistItems.length > 0 && (
              <span className="text-[10px] text-brand-gold-deep dark:text-brand-gold font-semibold shrink-0">
                {completedCount}/{checklistItems.length}
              </span>
            )}
          </div>

          <div className="flex items-center gap-0.5 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100 transition-opacity shrink-0">
            {isTrashView ? (
              <>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onRestore(note);
                  }}
                  aria-label="Restore note"
                  title="Restore note"
                  data-testid={`note-restore-${note.id}`}
                  className="p-1.5 rounded-lg text-muted-foreground hover:text-brand-gold hover:bg-brand-gold/10 transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onRequestPermanentDelete(note);
                  }}
                  aria-label="Delete note permanently"
                  title="Delete permanently"
                  data-testid={`note-permanent-delete-${note.id}`}
                  className="p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleArchive(note);
                  }}
                  aria-label={note.is_archived ? 'Unarchive note' : 'Archive note'}
                  title={note.is_archived ? 'Unarchive note' : 'Archive note'}
                  data-testid={`note-archive-${note.id}`}
                  className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                >
                  {note.is_archived ? (
                    <ArchiveRestore className="w-3.5 h-3.5" />
                  ) : (
                    <Archive className="w-3.5 h-3.5" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSoftDelete(note);
                  }}
                  aria-label="Move note to trash"
                  title="Move to trash"
                  data-testid={`note-trash-${note.id}`}
                  className="p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </>
            )}
          </div>
        </div>
      </article>
    </div>
  );
}
