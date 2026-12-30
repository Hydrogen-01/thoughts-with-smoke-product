import { useState, useEffect, useCallback, useRef } from 'react';
import { useApiClient } from '@/lib/api/api-provider';
import { useIdentityBoundRequest } from '@/lib/auth/use-identity-bound-request';
import type { Category, Tag, NoteWithRelations, ChecklistItem } from '@/lib/api/types';
import type {
  ListNotesQuery,
  CreateNoteRequest,
  UpdateNoteRequest,
  CreateCategoryRequest,
  CreateTagRequest,
} from '@/lib/api/dto';
import type { AppView } from '@/components/router/AppRouter';
import { getErrorMessage } from './utils';

export interface UseNotesWorkspaceOptions {
  view: AppView;
  searchQuery: string;
  selectedCategoryId: string | null;
  selectedTagId: string | null;
}

const PAGE_LIMIT = 24;

export function useNotesWorkspace({
  view,
  searchQuery,
  selectedCategoryId,
  selectedTagId,
}: UseNotesWorkspaceOptions) {
  const api = useApiClient();
  const { executeProtected } = useIdentityBoundRequest();

  const [notes, setNotes] = useState<NoteWithRelations[]>([]);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState<boolean>(false);
  const [isLoadingNotes, setIsLoadingNotes] = useState<boolean>(true);
  const [isLoadingMore, setIsLoadingMore] = useState<boolean>(false);
  const [notesError, setNotesError] = useState<string | null>(null);

  const [categories, setCategories] = useState<Category[]>([]);
  const [tags, setTags] = useState<Tag[]>([]);
  const [taxonomyError, setTaxonomyError] = useState<string | null>(null);

  const [actionError, setActionError] = useState<string | null>(null);

  // Separate monotonically increasing sequence for list fetches (so taxonomy fetches
  // or mutations never cancel an in-flight list request via executeProtected's shared ref)
  const listFetchSeqRef = useRef(0);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const buildQuery = useCallback(
    (cursor?: string | null): ListNotesQuery => {
      const q: ListNotesQuery = {
        limit: PAGE_LIMIT,
      };
      const trimmed = searchQuery.trim();
      if (trimmed.length > 0) {
        q.query = trimmed;
      }
      if (selectedCategoryId !== null) {
        q.category_id = selectedCategoryId;
      }
      if (selectedTagId !== null) {
        q.tag_id = selectedTagId;
      }
      if (view === 'trash') {
        q.trashed = true;
      } else if (view === 'archive') {
        q.archived = true;
      } else if (view === 'pinned') {
        q.pinned = true;
      }
      if (cursor) {
        q.cursor = cursor;
      }
      return q;
    },
    [view, searchQuery, selectedCategoryId, selectedTagId]
  );

  const fetchNotes = useCallback(
    async (options?: { silent?: boolean }) => {
      if (view === 'login' || view === 'register') return;
      const seq = ++listFetchSeqRef.current;
      if (!options?.silent) {
        setIsLoadingNotes(true);
      }
      setNotesError(null);

      try {
        const res = await api.listNotes(buildQuery(null));
        if (!mountedRef.current || listFetchSeqRef.current !== seq) return;
        setNotes(res.items);
        setNextCursor(res.next_cursor);
        setHasMore(res.has_more);
        setTotalCount(res.total_count ?? res.items.length);
      } catch (err) {
        if (!mountedRef.current || listFetchSeqRef.current !== seq) return;
        setNotesError(getErrorMessage(err, 'Failed to load notes.'));
      } finally {
        if (mountedRef.current && listFetchSeqRef.current === seq) {
          setIsLoadingNotes(false);
        }
      }
    },
    [api, view, buildQuery]
  );

  const loadMoreNotes = useCallback(async () => {
    if (!hasMore || !nextCursor || isLoadingMore) return;
    const seq = ++listFetchSeqRef.current;
    setIsLoadingMore(true);
    setNotesError(null);

    try {
      const res = await api.listNotes(buildQuery(nextCursor));
      if (!mountedRef.current || listFetchSeqRef.current !== seq) return;
      setNotes((prev) => {
        const seen = new Set(prev.map((n) => n.id));
        const appended = res.items.filter((n) => !seen.has(n.id));
        return [...prev, ...appended];
      });
      setNextCursor(res.next_cursor);
      setHasMore(res.has_more);
      setTotalCount(res.total_count ?? totalCount);
    } catch (err) {
      if (!mountedRef.current || listFetchSeqRef.current !== seq) return;
      setNotesError(getErrorMessage(err, 'Failed to load more notes.'));
    } finally {
      if (mountedRef.current && listFetchSeqRef.current === seq) {
        setIsLoadingMore(false);
      }
    }
  }, [api, buildQuery, hasMore, nextCursor, isLoadingMore, totalCount]);

  const fetchTaxonomy = useCallback(async () => {
    if (view === 'login' || view === 'register') return;
    try {
      const [cats, tgs] = await Promise.all([api.listCategories(), api.listTags()]);
      if (!mountedRef.current) return;
      setCategories(cats);
      setTags(tgs);
      setTaxonomyError(null);
    } catch (err) {
      if (!mountedRef.current) return;
      setTaxonomyError(getErrorMessage(err, 'Failed to load categories and labels.'));
    }
  }, [api, view]);

  // Load categories and tags once per workspace mount (reset on user switch via UserWorkspaceBoundary)
  useEffect(() => {
    void fetchTaxonomy();
  }, [fetchTaxonomy]);

  // Fetch notes whenever view, searchQuery, or filters change (debounce text search slightly)
  useEffect(() => {
    if (view === 'login' || view === 'register') return;
    const trimmed = searchQuery.trim();
    if (trimmed.length === 0) {
      void fetchNotes();
      return;
    }
    const timer = window.setTimeout(() => {
      void fetchNotes();
    }, 150);
    return () => window.clearTimeout(timer);
  }, [view, searchQuery, selectedCategoryId, selectedTagId, fetchNotes]);

  const matchesCurrentView = useCallback(
    (note: NoteWithRelations): boolean => {
      if (view === 'trash') {
        if (note.deleted_at === null) return false;
      } else {
        if (note.deleted_at !== null) return false;
        if (view === 'archive' && !note.is_archived) return false;
        if (view === 'notes' && note.is_archived) return false;
        if (view === 'pinned' && (note.is_archived || !note.is_pinned)) return false;
      }

      if (selectedCategoryId !== null && note.category_id !== selectedCategoryId) {
        return false;
      }
      if (selectedTagId !== null && !(note.tags ?? []).some((t) => t.id === selectedTagId)) {
        return false;
      }
      const trimmed = searchQuery.trim().toLowerCase();
      if (trimmed.length > 0) {
        const hit =
          note.title.toLowerCase().includes(trimmed) ||
          note.content.toLowerCase().includes(trimmed);
        if (!hit) return false;
      }
      return true;
    },
    [view, selectedCategoryId, selectedTagId, searchQuery]
  );

  const upsertLocalNote = useCallback(
    (updated: NoteWithRelations) => {
      setNotes((prev) => {
        const exists = prev.some((n) => n.id === updated.id);
        const shouldStay = matchesCurrentView(updated);

        if (!shouldStay) {
          if (exists) {
            setTotalCount((c) => Math.max(0, c - 1));
            return prev.filter((n) => n.id !== updated.id);
          }
          return prev;
        }

        const next = exists
          ? prev.map((n) => (n.id === updated.id ? updated : n))
          : [updated, ...prev];

        if (!exists) {
          setTotalCount((c) => c + 1);
        }

        next.sort((a, b) => {
          const diff = Date.parse(b.updated_at) - Date.parse(a.updated_at);
          if (diff !== 0) return diff;
          return b.id.localeCompare(a.id);
        });
        return next;
      });
    },
    [matchesCurrentView]
  );

  const removeLocalNote = useCallback((noteId: string) => {
    setNotes((prev) => {
      if (!prev.some((n) => n.id === noteId)) return prev;
      setTotalCount((c) => Math.max(0, c - 1));
      return prev.filter((n) => n.id !== noteId);
    });
  }, []);

  const createNote = useCallback(
    async (payload: CreateNoteRequest): Promise<NoteWithRelations | null> => {
      setActionError(null);
      try {
        const created = await executeProtected(() => api.createNote(payload));
        if (!created) return null;
        upsertLocalNote(created);
        return created;
      } catch (err) {
        setActionError(getErrorMessage(err, 'Failed to create note.'));
        throw err;
      }
    },
    [api, executeProtected, upsertLocalNote]
  );

  const updateNote = useCallback(
    async (noteId: string, payload: UpdateNoteRequest): Promise<NoteWithRelations | null> => {
      setActionError(null);
      try {
        const updated = await api.updateNote(noteId, payload);
        if (!mountedRef.current) return null;
        upsertLocalNote(updated);
        return updated;
      } catch (err) {
        if (mountedRef.current) {
          setActionError(getErrorMessage(err, 'Failed to update note.'));
        }
        throw err;
      }
    },
    [api, upsertLocalNote]
  );

  const togglePin = useCallback(
    async (note: NoteWithRelations): Promise<NoteWithRelations | null> => {
      setActionError(null);
      try {
        const updated = note.is_pinned ? await api.unpinNote(note.id) : await api.pinNote(note.id);
        if (!mountedRef.current) return null;
        upsertLocalNote(updated);
        return updated;
      } catch (err) {
        if (mountedRef.current) {
          setActionError(getErrorMessage(err, 'Failed to update pin status.'));
        }
        return null;
      }
    },
    [api, upsertLocalNote]
  );

  const toggleArchive = useCallback(
    async (note: NoteWithRelations): Promise<NoteWithRelations | null> => {
      setActionError(null);
      try {
        const updated = note.is_archived
          ? await api.unarchiveNote(note.id)
          : await api.archiveNote(note.id);
        if (!mountedRef.current) return null;
        upsertLocalNote(updated);
        return updated;
      } catch (err) {
        if (mountedRef.current) {
          setActionError(getErrorMessage(err, 'Failed to update archive status.'));
        }
        return null;
      }
    },
    [api, upsertLocalNote]
  );

  const softDeleteNote = useCallback(
    async (noteId: string): Promise<NoteWithRelations | null> => {
      setActionError(null);
      try {
        const updated = await api.softDeleteNote(noteId);
        if (!mountedRef.current) return null;
        upsertLocalNote(updated);
        return updated;
      } catch (err) {
        if (mountedRef.current) {
          setActionError(getErrorMessage(err, 'Failed to move note to trash.'));
        }
        return null;
      }
    },
    [api, upsertLocalNote]
  );

  const restoreNote = useCallback(
    async (noteId: string): Promise<NoteWithRelations | null> => {
      setActionError(null);
      try {
        const updated = await api.restoreNote(noteId);
        if (!mountedRef.current) return null;
        upsertLocalNote(updated);
        return updated;
      } catch (err) {
        if (mountedRef.current) {
          setActionError(getErrorMessage(err, 'Failed to restore note.'));
        }
        return null;
      }
    },
    [api, upsertLocalNote]
  );

  const permanentDeleteNote = useCallback(
    async (noteId: string): Promise<boolean> => {
      setActionError(null);
      try {
        await api.permanentDeleteNote(noteId);
        if (!mountedRef.current) return false;
        removeLocalNote(noteId);
        return true;
      } catch (err) {
        if (mountedRef.current) {
          setActionError(getErrorMessage(err, 'Failed to permanently delete note.'));
        }
        return false;
      }
    },
    [api, removeLocalNote]
  );

  const getNoteById = useCallback(
    async (noteId: string): Promise<NoteWithRelations | null> => {
      try {
        const note = await api.getNote(noteId);
        return mountedRef.current ? note : null;
      } catch {
        return null;
      }
    },
    [api]
  );

  const createCategory = useCallback(
    async (payload: CreateCategoryRequest): Promise<Category | null> => {
      setActionError(null);
      try {
        const created = await api.createCategory(payload);
        if (!mountedRef.current) return null;
        setCategories((prev) => [...prev, created].sort((a, b) => a.name.localeCompare(b.name)));
        return created;
      } catch (err) {
        if (mountedRef.current) {
          setActionError(getErrorMessage(err, 'Failed to create category.'));
        }
        throw err;
      }
    },
    [api]
  );

  const deleteCategory = useCallback(
    async (categoryId: string): Promise<boolean> => {
      setActionError(null);
      try {
        await api.deleteCategory(categoryId);
        if (!mountedRef.current) return false;
        setCategories((prev) => prev.filter((c) => c.id !== categoryId));
        setNotes((prev) =>
          prev.map((n) =>
            n.category_id === categoryId ? { ...n, category_id: null, category: null } : n
          )
        );
        return true;
      } catch (err) {
        if (mountedRef.current) {
          setActionError(getErrorMessage(err, 'Failed to delete category.'));
        }
        return false;
      }
    },
    [api]
  );

  const createTag = useCallback(
    async (payload: CreateTagRequest): Promise<Tag | null> => {
      setActionError(null);
      try {
        const created = await api.createTag(payload);
        if (!mountedRef.current) return null;
        setTags((prev) => [...prev, created].sort((a, b) => a.name.localeCompare(b.name)));
        return created;
      } catch (err) {
        if (mountedRef.current) {
          setActionError(getErrorMessage(err, 'Failed to create label.'));
        }
        throw err;
      }
    },
    [api]
  );

  const deleteTag = useCallback(
    async (tagId: string): Promise<boolean> => {
      setActionError(null);
      try {
        await api.deleteTag(tagId);
        if (!mountedRef.current) return false;
        setTags((prev) => prev.filter((t) => t.id !== tagId));
        setNotes((prev) =>
          prev.map((n) => ({
            ...n,
            tags: (n.tags ?? []).filter((t) => t.id !== tagId),
          }))
        );
        return true;
      } catch (err) {
        if (mountedRef.current) {
          setActionError(getErrorMessage(err, 'Failed to delete label.'));
        }
        return false;
      }
    },
    [api]
  );

  const addTagToNote = useCallback(
    async (noteId: string, tagId: string): Promise<NoteWithRelations | null> => {
      try {
        const updated = await api.addTagToNote(noteId, tagId);
        if (!mountedRef.current) return null;
        upsertLocalNote(updated);
        return updated;
      } catch (err) {
        if (mountedRef.current) {
          setActionError(getErrorMessage(err, 'Failed to add label to note.'));
        }
        throw err;
      }
    },
    [api, upsertLocalNote]
  );

  const removeTagFromNote = useCallback(
    async (noteId: string, tagId: string): Promise<NoteWithRelations | null> => {
      try {
        const updated = await api.removeTagFromNote(noteId, tagId);
        if (!mountedRef.current) return null;
        upsertLocalNote(updated);
        return updated;
      } catch (err) {
        if (mountedRef.current) {
          setActionError(getErrorMessage(err, 'Failed to remove label from note.'));
        }
        throw err;
      }
    },
    [api, upsertLocalNote]
  );

  const syncChecklistItems = useCallback((noteId: string, items: ChecklistItem[]) => {
    setNotes((prev) =>
      prev.map((n) =>
        n.id === noteId
          ? {
              ...n,
              checklist_items: [...items].sort((a, b) => a.position - b.position),
              updated_at: new Date().toISOString(),
            }
          : n
      )
    );
  }, []);

  return {
    notes,
    totalCount,
    hasMore,
    isLoadingNotes,
    isLoadingMore,
    notesError,
    categories,
    tags,
    taxonomyError,
    actionError,
    clearActionError: () => setActionError(null),
    fetchNotes,
    loadMoreNotes,
    fetchTaxonomy,
    createNote,
    updateNote,
    togglePin,
    toggleArchive,
    softDeleteNote,
    restoreNote,
    permanentDeleteNote,
    getNoteById,
    createCategory,
    deleteCategory,
    createTag,
    deleteTag,
    addTagToNote,
    removeTagFromNote,
    syncChecklistItems,
    upsertLocalNote,
  };
}
