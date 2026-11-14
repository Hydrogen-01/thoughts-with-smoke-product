/**
 * Mock API Adapter for Thoughts with Smoke.
 * Implements ApiClient contract backed by MockDatabase and AuthClient.
 * Source of truth: docs/DATABASE_AND_API.md
 *
 * Security & Ownership Guarantees:
 * 1. Derives owner_id strictly from active AuthClient session. Never accepts owner_id from client.
 * 2. Multi-user isolation: Accessing non-existent resources or resources owned by another user
 *    consistently returns 404 NotFoundError to prevent information leakage.
 * 3. Atomic mutations: Uses MockDatabase.mutate() for transactional consistency and rollback on failure.
 * 4. Keyset pagination: Orders notes by (updated_at DESC, id DESC). Keyset ordering is deterministic
 *    for an unchanged dataset; concurrent updates between requests may shift items across subsequent pages.
 */

import type { ApiClient } from './client.interface';
import type {
  Note,
  NoteWithRelations,
  Category,
  Tag,
  ChecklistItem,
} from './types';
import type {
  ListNotesQuery,
  PaginatedResponse,
  PaginationCursor,
  CreateNoteRequest,
  UpdateNoteRequest,
  CreateCategoryRequest,
  UpdateCategoryRequest,
  CreateTagRequest,
  UpdateTagRequest,
  CreateChecklistItemRequest,
  UpdateChecklistItemRequest,
  ReorderChecklistItemsRequest,
} from './dto';
import type { AuthClient } from '../auth/auth-client.interface';
import type { AuthUser } from '../auth/types';
import { MockDatabase } from './storage/mock-database';
import {
  UnauthorizedError,
  NotFoundError,
  ValidationError,
  ConflictError,
} from './errors';

function generateUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function encodeCursor(cursor: PaginationCursor): string {
  try {
    return btoa(JSON.stringify(cursor));
  } catch {
    return Buffer.from(JSON.stringify(cursor)).toString('base64');
  }
}

function decodeCursor(cursorStr: string): PaginationCursor | null {
  try {
    let jsonStr: string;
    try {
      jsonStr = atob(cursorStr);
    } catch {
      jsonStr = Buffer.from(cursorStr, 'base64').toString('utf-8');
    }
    const parsed = JSON.parse(jsonStr);
    if (parsed && typeof parsed.t === 'string' && typeof parsed.id === 'string') {
      return { t: parsed.t, id: parsed.id };
    }
    return null;
  } catch {
    return null;
  }
}

export class MockApiAdapter implements ApiClient {
  private readonly db: MockDatabase;
  private readonly authClient: AuthClient;
  private readonly latencyMs: number;

  constructor(options: {
    db: MockDatabase;
    authClient: AuthClient;
    latencyMs?: number;
  }) {
    this.db = options.db;
    this.authClient = options.authClient;
    this.latencyMs = options.latencyMs ?? 0;
  }

  private async simulateLatency(): Promise<void> {
    if (this.latencyMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, this.latencyMs));
    }
  }

  /**
   * Derives authenticated user identity from active AuthClient session.
   * Throws 401 UnauthorizedError if no active session exists.
   */
  private async requireUser(): Promise<AuthUser> {
    await this.simulateLatency();
    const user = await this.authClient.getUser();
    if (!user) {
      throw new UnauthorizedError('Authentication required.');
    }
    return user;
  }

  /**
   * Hydrates canonical Note with joined Category, Tags, and ChecklistItems.
   */
  private getHydratedNote(ownerId: string, noteId: string): NoteWithRelations | null {
    const note = this.db.getNoteById(ownerId, noteId);
    if (!note) return null;

    let category: Category | null = null;
    if (note.category_id) {
      category = this.db.getCategoryById(ownerId, note.category_id);
    }

    const noteTags = this.db.getNoteTags([note.id]);
    const tags: Tag[] = [];
    for (const nt of noteTags) {
      const tag = this.db.getTagById(ownerId, nt.tag_id);
      if (tag) {
        tags.push(tag);
      }
    }

    const checklistItems = this.db
      .getChecklistItems(ownerId, note.id)
      .sort((a, b) => a.position - b.position);

    return {
      ...note,
      category,
      tags,
      checklist_items: checklistItems,
    };
  }

  // ==========================================
  // Notes Operations (/api/v1/notes)
  // ==========================================

  /**
   * Lists notes with multi-factor filtering, search, and keyset pagination.
   * GET /api/v1/notes?query=&category_id=&tag_id=&pinned=&archived=&trashed=&limit=20&cursor=
   *
   * Note on Concurrency: Keyset ordering by (updated_at DESC, id DESC) is deterministic for an
   * unchanged dataset, but concurrent updates between requests may shift items across pages.
   */
  async listNotes(query?: ListNotesQuery): Promise<PaginatedResponse<NoteWithRelations>> {
    const user = await this.requireUser();

    // 1. Fetch raw user-scoped notes
    let notes = this.db.getNotes(user.id);

    // 2. Filter: Trashed vs Active
    if (query?.trashed === true) {
      notes = notes.filter((n) => n.deleted_at !== null);
    } else {
      notes = notes.filter((n) => n.deleted_at === null);

      // Active filter: Archived vs Active unarchived
      if (query?.archived === true) {
        notes = notes.filter((n) => n.is_archived === true);
      } else {
        notes = notes.filter((n) => n.is_archived === false);
      }
    }

    // 3. Filter: Pinned
    if (query?.pinned !== undefined) {
      notes = notes.filter((n) => n.is_pinned === query.pinned);
    }

    // 4. Filter: Category
    if (query?.category_id !== undefined) {
      if (query.category_id === null) {
        notes = notes.filter((n) => n.category_id === null);
      } else {
        notes = notes.filter((n) => n.category_id === query.category_id);
      }
    }

    // 5. Filter: Tag
    if (query?.tag_id) {
      const noteTags = this.db.getNoteTags(notes.map((n) => n.id));
      const noteIdsWithTag = new Set(
        noteTags.filter((nt) => nt.tag_id === query.tag_id).map((nt) => nt.note_id)
      );
      notes = notes.filter((n) => noteIdsWithTag.has(n.id));
    }

    // 6. Filter: Case-insensitive Text Search (title & content)
    if (query?.query) {
      const searchLower = query.query.trim().toLowerCase();
      if (searchLower) {
        notes = notes.filter(
          (n) =>
            n.title.toLowerCase().includes(searchLower) ||
            n.content.toLowerCase().includes(searchLower)
        );
      }
    }

    // 7. Deterministic Keyset Sort: (updated_at DESC, id DESC)
    notes.sort((a, b) => {
      const timeDiff = Date.parse(b.updated_at) - Date.parse(a.updated_at);
      if (timeDiff !== 0) return timeDiff;
      return b.id.localeCompare(a.id);
    });

    const totalCount = notes.length;

    // 8. Keyset Cursor Offset
    if (query?.cursor) {
      const cursor = decodeCursor(query.cursor);
      if (!cursor) {
        throw new ValidationError('Invalid pagination cursor format.');
      }
      const cursorTime = Date.parse(cursor.t);
      notes = notes.filter((n) => {
        const itemTime = Date.parse(n.updated_at);
        if (itemTime < cursorTime) return true;
        if (itemTime === cursorTime && n.id.localeCompare(cursor.id) < 0) return true;
        return false;
      });
    }

    // 9. Pagination bounds and windowing
    const rawLimit = query?.limit ?? 20;
    if (typeof rawLimit !== 'number' || isNaN(rawLimit) || rawLimit <= 0) {
      throw new ValidationError('Pagination limit must be a positive integer.');
    }
    const limit = Math.max(1, Math.min(100, rawLimit));

    const pageItems = notes.slice(0, limit);
    const hasMore = notes.length > limit;

    let nextCursor: string | null = null;
    if (hasMore && pageItems.length > 0) {
      const lastItem = pageItems[pageItems.length - 1];
      nextCursor = encodeCursor({ t: lastItem.updated_at, id: lastItem.id });
    }

    // 10. Hydrate relations for each note
    const items = pageItems
      .map((n) => this.getHydratedNote(user.id, n.id))
      .filter((n): n is NoteWithRelations => n !== null);

    return {
      items,
      next_cursor: nextCursor,
      has_more: hasMore,
      total_count: totalCount,
    };
  }

  /**
   * Retrieves a single note by its unique identifier.
   * GET /api/v1/notes/{note_id}
   */
  async getNote(noteId: string): Promise<NoteWithRelations> {
    const user = await this.requireUser();
    const note = this.getHydratedNote(user.id, noteId);
    if (!note) {
      throw new NotFoundError(`Note "${noteId}" not found.`);
    }
    return note;
  }

  /**
   * Creates a new note with optional category and tag associations.
   * POST /api/v1/notes
   */
  async createNote(payload: CreateNoteRequest): Promise<NoteWithRelations> {
    const user = await this.requireUser();

    if (!payload || typeof payload !== 'object') {
      throw new ValidationError('Note payload must be provided.');
    }

    // Normalize empty or whitespace title to safe default per product requirements
    const rawTitle = (payload.title ?? '').trim();
    const title = rawTitle.length > 0 ? rawTitle : 'Untitled Note';
    const content = payload.content ?? '';
    const noteType = payload.note_type ?? 'text';

    if (noteType !== 'text' && noteType !== 'checklist') {
      throw new ValidationError(`Invalid note_type "${noteType}". Must be "text" or "checklist".`);
    }

    // Verify category exists and belongs to user
    if (payload.category_id) {
      const cat = this.db.getCategoryById(user.id, payload.category_id);
      if (!cat) {
        throw new NotFoundError(`Category "${payload.category_id}" not found.`);
      }
    }

    // Verify all tags exist and belong to user
    const tagIds = Array.isArray(payload.tag_ids) ? Array.from(new Set(payload.tag_ids)) : [];
    for (const tagId of tagIds) {
      const tag = this.db.getTagById(user.id, tagId);
      if (!tag) {
        throw new NotFoundError(`Tag "${tagId}" not found.`);
      }
    }

    const noteId = generateUuid();
    const now = new Date().toISOString();

    this.db.mutate((draft) => {
      const newNote: Note = {
        id: noteId,
        owner_id: user.id,
        title,
        content,
        note_type: noteType,
        category_id: payload.category_id ?? null,
        is_pinned: false,
        is_archived: false,
        deleted_at: null,
        created_at: now,
        updated_at: now,
      };
      draft.notes.push(newNote);

      for (const tagId of tagIds) {
        draft.note_tags.push({ note_id: noteId, tag_id: tagId });
      }
    });

    const created = this.getHydratedNote(user.id, noteId);
    if (!created) {
      throw new Error('[MockApiAdapter] Failed to retrieve created note.');
    }
    return created;
  }

  /**
   * Updates an existing note.
   * PATCH /api/v1/notes/{note_id}
   */
  async updateNote(noteId: string, payload: UpdateNoteRequest): Promise<NoteWithRelations> {
    const user = await this.requireUser();

    if (!payload || typeof payload !== 'object') {
      throw new ValidationError('Update payload must be provided.');
    }

    // Pre-verify category ownership if updated
    if (payload.category_id !== undefined && payload.category_id !== null) {
      const cat = this.db.getCategoryById(user.id, payload.category_id);
      if (!cat) {
        throw new NotFoundError(`Category "${payload.category_id}" not found.`);
      }
    }

    // Pre-verify tag ownership if updated
    if (payload.tag_ids !== undefined) {
      for (const tagId of payload.tag_ids) {
        const tag = this.db.getTagById(user.id, tagId);
        if (!tag) {
          throw new NotFoundError(`Tag "${tagId}" not found.`);
        }
      }
    }

    const now = new Date().toISOString();

    this.db.mutate((draft) => {
      const note = draft.notes.find((n) => n.id === noteId && n.owner_id === user.id);
      if (!note) {
        throw new NotFoundError(`Note "${noteId}" not found.`);
      }

      if (note.deleted_at !== null) {
        throw new ValidationError('Cannot update a trashed note. Restore it first.');
      }

      if (payload.title !== undefined) {
        const trimmed = payload.title.trim();
        note.title = trimmed.length > 0 ? trimmed : 'Untitled Note';
      }

      if (payload.content !== undefined) {
        note.content = payload.content;
      }

      if (payload.note_type !== undefined) {
        if (payload.note_type !== 'text' && payload.note_type !== 'checklist') {
          throw new ValidationError(`Invalid note_type "${payload.note_type}".`);
        }
        note.note_type = payload.note_type;
      }

      if (payload.category_id !== undefined) {
        note.category_id = payload.category_id;
      }

      if (payload.is_pinned !== undefined) {
        note.is_pinned = payload.is_pinned;
      }

      if (payload.is_archived !== undefined) {
        note.is_archived = payload.is_archived;
      }

      if (payload.tag_ids !== undefined) {
        draft.note_tags = draft.note_tags.filter((nt) => nt.note_id !== noteId);
        const uniqueTags = Array.from(new Set(payload.tag_ids));
        for (const tagId of uniqueTags) {
          draft.note_tags.push({ note_id: noteId, tag_id: tagId });
        }
      }

      note.updated_at = now;
    });

    const updated = this.getHydratedNote(user.id, noteId);
    if (!updated) {
      throw new NotFoundError(`Note "${noteId}" not found.`);
    }
    return updated;
  }

  /**
   * Soft-deletes a note by setting deleted_at to current timestamp.
   * DELETE /api/v1/notes/{note_id}
   */
  async softDeleteNote(noteId: string): Promise<NoteWithRelations> {
    const user = await this.requireUser();
    const now = new Date().toISOString();

    this.db.mutate((draft) => {
      const note = draft.notes.find((n) => n.id === noteId && n.owner_id === user.id);
      if (!note) {
        throw new NotFoundError(`Note "${noteId}" not found.`);
      }
      note.deleted_at = now;
      note.updated_at = now;
    });

    const updated = this.getHydratedNote(user.id, noteId);
    if (!updated) {
      throw new NotFoundError(`Note "${noteId}" not found.`);
    }
    return updated;
  }

  /**
   * Restores a soft-deleted note from trash (sets deleted_at to null).
   * POST /api/v1/notes/{note_id}/restore
   */
  async restoreNote(noteId: string): Promise<NoteWithRelations> {
    const user = await this.requireUser();
    const now = new Date().toISOString();

    this.db.mutate((draft) => {
      const note = draft.notes.find((n) => n.id === noteId && n.owner_id === user.id);
      if (!note) {
        throw new NotFoundError(`Note "${noteId}" not found.`);
      }
      note.deleted_at = null;
      note.updated_at = now;
    });

    const updated = this.getHydratedNote(user.id, noteId);
    if (!updated) {
      throw new NotFoundError(`Note "${noteId}" not found.`);
    }
    return updated;
  }

  /**
   * Permanently purges a note and all associated checklist items and tag links.
   * DELETE /api/v1/notes/{note_id}/permanent
   */
  async permanentDeleteNote(noteId: string): Promise<void> {
    const user = await this.requireUser();

    this.db.mutate((draft) => {
      const noteIndex = draft.notes.findIndex((n) => n.id === noteId && n.owner_id === user.id);
      if (noteIndex === -1) {
        throw new NotFoundError(`Note "${noteId}" not found.`);
      }

      // Remove note
      draft.notes.splice(noteIndex, 1);
      // Cascade delete note tags
      draft.note_tags = draft.note_tags.filter((nt) => nt.note_id !== noteId);
      // Cascade delete checklist items
      draft.checklist_items = draft.checklist_items.filter((ci) => ci.note_id !== noteId);
    });
  }

  /**
   * Pins a note to highlight it in lists.
   * POST /api/v1/notes/{note_id}/pin
   */
  async pinNote(noteId: string): Promise<NoteWithRelations> {
    return this.updateNote(noteId, { is_pinned: true });
  }

  /**
   * Unpins a note.
   * DELETE /api/v1/notes/{note_id}/pin
   */
  async unpinNote(noteId: string): Promise<NoteWithRelations> {
    return this.updateNote(noteId, { is_pinned: false });
  }

  /**
   * Archives a note to hide it from active views.
   * POST /api/v1/notes/{note_id}/archive
   */
  async archiveNote(noteId: string): Promise<NoteWithRelations> {
    return this.updateNote(noteId, { is_archived: true });
  }

  /**
   * Unarchives a note to return it to active views.
   * DELETE /api/v1/notes/{note_id}/archive
   */
  async unarchiveNote(noteId: string): Promise<NoteWithRelations> {
    return this.updateNote(noteId, { is_archived: false });
  }

  // ==========================================
  // Categories Operations (/api/v1/categories)
  // ==========================================

  /**
   * Lists all categories owned by the authenticated user.
   * GET /api/v1/categories
   */
  async listCategories(): Promise<Category[]> {
    const user = await this.requireUser();
    return this.db
      .getCategories(user.id)
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  /**
   * Creates a new category.
   * POST /api/v1/categories
   */
  async createCategory(payload: CreateCategoryRequest): Promise<Category> {
    const user = await this.requireUser();

    if (!payload || typeof payload !== 'object') {
      throw new ValidationError('Category payload must be provided.');
    }

    const name = (payload.name ?? '').trim();
    if (!name) {
      throw new ValidationError('Category name is required.', [
        { field: 'name', message: 'Category name is required' },
      ]);
    }

    // Check unique category name per owner (case-insensitive)
    const existing = this.db.getCategories(user.id);
    if (existing.some((c) => c.name.toLowerCase() === name.toLowerCase())) {
      throw new ConflictError(`A category named "${name}" already exists.`, {
        field: 'name',
      });
    }

    const categoryId = generateUuid();
    const now = new Date().toISOString();

    this.db.mutate((draft) => {
      const newCat: Category = {
        id: categoryId,
        owner_id: user.id,
        name,
        color: payload.color ?? null,
        created_at: now,
        updated_at: now,
      };
      draft.categories.push(newCat);
    });

    const created = this.db.getCategoryById(user.id, categoryId);
    if (!created) {
      throw new Error('[MockApiAdapter] Failed to retrieve created category.');
    }
    return created;
  }

  /**
   * Updates a category name or color.
   * PATCH /api/v1/categories/{category_id}
   */
  async updateCategory(categoryId: string, payload: UpdateCategoryRequest): Promise<Category> {
    const user = await this.requireUser();

    if (!payload || typeof payload !== 'object') {
      throw new ValidationError('Update payload must be provided.');
    }

    const now = new Date().toISOString();

    this.db.mutate((draft) => {
      const cat = draft.categories.find((c) => c.id === categoryId && c.owner_id === user.id);
      if (!cat) {
        throw new NotFoundError(`Category "${categoryId}" not found.`);
      }

      if (payload.name !== undefined) {
        const trimmed = payload.name.trim();
        if (!trimmed) {
          throw new ValidationError('Category name cannot be empty.');
        }

        // Check uniqueness among other categories of the same owner
        const duplicate = draft.categories.some(
          (c) => c.id !== categoryId && c.owner_id === user.id && c.name.toLowerCase() === trimmed.toLowerCase()
        );
        if (duplicate) {
          throw new ConflictError(`A category named "${trimmed}" already exists.`);
        }
        cat.name = trimmed;
      }

      if (payload.color !== undefined) {
        cat.color = payload.color;
      }

      cat.updated_at = now;
    });

    const updated = this.db.getCategoryById(user.id, categoryId);
    if (!updated) {
      throw new NotFoundError(`Category "${categoryId}" not found.`);
    }
    return updated;
  }

  /**
   * Deletes a category and nullifies category_id on associated notes.
   * DELETE /api/v1/categories/{category_id}
   */
  async deleteCategory(categoryId: string): Promise<void> {
    const user = await this.requireUser();
    const now = new Date().toISOString();

    this.db.mutate((draft) => {
      const catIndex = draft.categories.findIndex(
        (c) => c.id === categoryId && c.owner_id === user.id
      );
      if (catIndex === -1) {
        throw new NotFoundError(`Category "${categoryId}" not found.`);
      }

      // Remove category
      draft.categories.splice(catIndex, 1);

      // Cascade nullify category_id on notes
      for (const note of draft.notes) {
        if (note.owner_id === user.id && note.category_id === categoryId) {
          note.category_id = null;
          note.updated_at = now;
        }
      }
    });
  }

  // ==========================================
  // Tags Operations (/api/v1/tags)
  // ==========================================

  /**
   * Lists all tags owned by the authenticated user.
   * GET /api/v1/tags
   */
  async listTags(): Promise<Tag[]> {
    const user = await this.requireUser();
    return this.db
      .getTags(user.id)
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  /**
   * Creates a new tag.
   * POST /api/v1/tags
   */
  async createTag(payload: CreateTagRequest): Promise<Tag> {
    const user = await this.requireUser();

    if (!payload || typeof payload !== 'object') {
      throw new ValidationError('Tag payload must be provided.');
    }

    const name = (payload.name ?? '').trim();
    if (!name) {
      throw new ValidationError('Tag name is required.', [
        { field: 'name', message: 'Tag name is required' },
      ]);
    }

    // Check unique tag name per owner (case-insensitive)
    const existing = this.db.getTags(user.id);
    if (existing.some((t) => t.name.toLowerCase() === name.toLowerCase())) {
      throw new ConflictError(`A tag named "${name}" already exists.`, {
        field: 'name',
      });
    }

    const tagId = generateUuid();
    const now = new Date().toISOString();

    this.db.mutate((draft) => {
      const newTag: Tag = {
        id: tagId,
        owner_id: user.id,
        name,
        created_at: now,
      };
      draft.tags.push(newTag);
    });

    const created = this.db.getTagById(user.id, tagId);
    if (!created) {
      throw new Error('[MockApiAdapter] Failed to retrieve created tag.');
    }
    return created;
  }

  /**
   * Updates a tag name.
   * PATCH /api/v1/tags/{tag_id}
   */
  async updateTag(tagId: string, payload: UpdateTagRequest): Promise<Tag> {
    const user = await this.requireUser();

    if (!payload || typeof payload !== 'object') {
      throw new ValidationError('Update payload must be provided.');
    }

    const trimmed = (payload.name ?? '').trim();
    if (!trimmed) {
      throw new ValidationError('Tag name cannot be empty.');
    }

    this.db.mutate((draft) => {
      const tag = draft.tags.find((t) => t.id === tagId && t.owner_id === user.id);
      if (!tag) {
        throw new NotFoundError(`Tag "${tagId}" not found.`);
      }

      const duplicate = draft.tags.some(
        (t) => t.id !== tagId && t.owner_id === user.id && t.name.toLowerCase() === trimmed.toLowerCase()
      );
      if (duplicate) {
        throw new ConflictError(`A tag named "${trimmed}" already exists.`);
      }

      tag.name = trimmed;
    });

    const updated = this.db.getTagById(user.id, tagId);
    if (!updated) {
      throw new NotFoundError(`Tag "${tagId}" not found.`);
    }
    return updated;
  }

  /**
   * Deletes a tag and removes its associations from notes.
   * DELETE /api/v1/tags/{tag_id}
   */
  async deleteTag(tagId: string): Promise<void> {
    const user = await this.requireUser();

    this.db.mutate((draft) => {
      const tagIndex = draft.tags.findIndex((t) => t.id === tagId && t.owner_id === user.id);
      if (tagIndex === -1) {
        throw new NotFoundError(`Tag "${tagId}" not found.`);
      }

      // Remove tag
      draft.tags.splice(tagIndex, 1);

      // Cascade remove note_tags
      draft.note_tags = draft.note_tags.filter((nt) => nt.tag_id !== tagId);
    });
  }

  /**
   * Associates a tag with a note.
   * POST /api/v1/notes/{note_id}/tags/{tag_id}
   */
  async addTagToNote(noteId: string, tagId: string): Promise<NoteWithRelations> {
    const user = await this.requireUser();
    const now = new Date().toISOString();

    this.db.mutate((draft) => {
      const note = draft.notes.find((n) => n.id === noteId && n.owner_id === user.id);
      if (!note) {
        throw new NotFoundError(`Note "${noteId}" not found.`);
      }

      const tag = draft.tags.find((t) => t.id === tagId && t.owner_id === user.id);
      if (!tag) {
        throw new NotFoundError(`Tag "${tagId}" not found.`);
      }

      const alreadyAssociated = draft.note_tags.some(
        (nt) => nt.note_id === noteId && nt.tag_id === tagId
      );
      if (!alreadyAssociated) {
        draft.note_tags.push({ note_id: noteId, tag_id: tagId });
        note.updated_at = now;
      }
    });

    const updated = this.getHydratedNote(user.id, noteId);
    if (!updated) {
      throw new NotFoundError(`Note "${noteId}" not found.`);
    }
    return updated;
  }

  /**
   * Disassociates a tag from a note.
   * DELETE /api/v1/notes/{note_id}/tags/{tag_id}
   */
  async removeTagFromNote(noteId: string, tagId: string): Promise<NoteWithRelations> {
    const user = await this.requireUser();
    const now = new Date().toISOString();

    this.db.mutate((draft) => {
      const note = draft.notes.find((n) => n.id === noteId && n.owner_id === user.id);
      if (!note) {
        throw new NotFoundError(`Note "${noteId}" not found.`);
      }

      const prevLen = draft.note_tags.length;
      draft.note_tags = draft.note_tags.filter(
        (nt) => !(nt.note_id === noteId && nt.tag_id === tagId)
      );
      if (draft.note_tags.length !== prevLen) {
        note.updated_at = now;
      }
    });

    const updated = this.getHydratedNote(user.id, noteId);
    if (!updated) {
      throw new NotFoundError(`Note "${noteId}" not found.`);
    }
    return updated;
  }

  // ==========================================
  // Checklist Items Operations (/api/v1/notes/{note_id}/checklist-items)
  // ==========================================

  /**
   * Lists all checklist items for a note in sort order.
   * GET /api/v1/notes/{note_id}/checklist-items
   */
  async listChecklistItems(noteId: string): Promise<ChecklistItem[]> {
    const user = await this.requireUser();
    const note = this.db.getNoteById(user.id, noteId);
    if (!note) {
      throw new NotFoundError(`Note "${noteId}" not found.`);
    }

    return this.db
      .getChecklistItems(user.id, noteId)
      .sort((a, b) => a.position - b.position);
  }

  /**
   * Appends a new checklist item to a note.
   * POST /api/v1/notes/{note_id}/checklist-items
   */
  async createChecklistItem(
    noteId: string,
    payload: CreateChecklistItemRequest
  ): Promise<ChecklistItem> {
    const user = await this.requireUser();

    if (!payload || typeof payload !== 'object') {
      throw new ValidationError('Checklist item payload must be provided.');
    }

    const text = (payload.text ?? '').trim();
    if (!text) {
      throw new ValidationError('Checklist item text is required.');
    }

    const itemId = generateUuid();
    const now = new Date().toISOString();

    this.db.mutate((draft) => {
      const note = draft.notes.find((n) => n.id === noteId && n.owner_id === user.id);
      if (!note) {
        throw new NotFoundError(`Note "${noteId}" not found.`);
      }

      const existingItems = draft.checklist_items.filter((ci) => ci.note_id === noteId);
      const nextPosition =
        payload.position !== undefined
          ? payload.position
          : existingItems.length > 0
          ? Math.max(...existingItems.map((ci) => ci.position)) + 1
          : 0;

      const newItem: ChecklistItem = {
        id: itemId,
        note_id: noteId,
        owner_id: user.id,
        text,
        is_completed: payload.is_completed ?? false,
        position: nextPosition,
        created_at: now,
        updated_at: now,
      };

      draft.checklist_items.push(newItem);
      note.updated_at = now;
    });

    const created = this.db.getChecklistItemById(user.id, itemId);
    if (!created) {
      throw new Error('[MockApiAdapter] Failed to retrieve created checklist item.');
    }
    return created;
  }

  /**
   * Updates a checklist item text, completed state, or position.
   * PATCH /api/v1/notes/{note_id}/checklist-items/{item_id}
   */
  async updateChecklistItem(
    noteId: string,
    itemId: string,
    payload: UpdateChecklistItemRequest
  ): Promise<ChecklistItem> {
    const user = await this.requireUser();

    if (!payload || typeof payload !== 'object') {
      throw new ValidationError('Update payload must be provided.');
    }

    const now = new Date().toISOString();

    this.db.mutate((draft) => {
      const note = draft.notes.find((n) => n.id === noteId && n.owner_id === user.id);
      if (!note) {
        throw new NotFoundError(`Note "${noteId}" not found.`);
      }

      const item = draft.checklist_items.find(
        (ci) => ci.id === itemId && ci.note_id === noteId && ci.owner_id === user.id
      );
      if (!item) {
        throw new NotFoundError(`Checklist item "${itemId}" not found.`);
      }

      if (payload.text !== undefined) {
        const trimmed = payload.text.trim();
        if (!trimmed) {
          throw new ValidationError('Checklist item text cannot be empty.');
        }
        item.text = trimmed;
      }

      if (payload.is_completed !== undefined) {
        item.is_completed = payload.is_completed;
      }

      if (payload.position !== undefined) {
        item.position = payload.position;
      }

      item.updated_at = now;
      note.updated_at = now;
    });

    const updated = this.db.getChecklistItemById(user.id, itemId);
    if (!updated) {
      throw new NotFoundError(`Checklist item "${itemId}" not found.`);
    }
    return updated;
  }

  /**
   * Deletes a checklist item.
   * DELETE /api/v1/notes/{note_id}/checklist-items/{item_id}
   */
  async deleteChecklistItem(noteId: string, itemId: string): Promise<void> {
    const user = await this.requireUser();
    const now = new Date().toISOString();

    this.db.mutate((draft) => {
      const note = draft.notes.find((n) => n.id === noteId && n.owner_id === user.id);
      if (!note) {
        throw new NotFoundError(`Note "${noteId}" not found.`);
      }

      const itemIndex = draft.checklist_items.findIndex(
        (ci) => ci.id === itemId && ci.note_id === noteId && ci.owner_id === user.id
      );
      if (itemIndex === -1) {
        throw new NotFoundError(`Checklist item "${itemId}" not found.`);
      }

      draft.checklist_items.splice(itemIndex, 1);

      // Re-sequence remaining checklist items for this note to preserve 0, 1, 2... sequential positions
      const remainingForNote = draft.checklist_items
        .filter((ci) => ci.note_id === noteId && ci.owner_id === user.id)
        .sort((a, b) => a.position - b.position);
      for (let i = 0; i < remainingForNote.length; i++) {
        remainingForNote[i].position = i;
        remainingForNote[i].updated_at = now;
      }

      note.updated_at = now;
    });
  }

  /**
   * Reorders all checklist items for a note.
   * POST /api/v1/notes/{note_id}/checklist-items/reorder
   */
  async reorderChecklistItems(
    noteId: string,
    payload: ReorderChecklistItemsRequest
  ): Promise<ChecklistItem[]> {
    const user = await this.requireUser();

    if (!payload || !Array.isArray(payload.item_ids)) {
      throw new ValidationError('payload.item_ids array must be provided.');
    }

    const now = new Date().toISOString();

    this.db.mutate((draft) => {
      const note = draft.notes.find((n) => n.id === noteId && n.owner_id === user.id);
      if (!note) {
        throw new NotFoundError(`Note "${noteId}" not found.`);
      }

      const currentItems = draft.checklist_items.filter(
        (ci) => ci.note_id === noteId && ci.owner_id === user.id
      );
      const currentItemMap = new Map(currentItems.map((ci) => [ci.id, ci]));

      const uniqueIds = new Set(payload.item_ids);
      if (
        uniqueIds.size !== currentItems.length ||
        payload.item_ids.length !== currentItems.length
      ) {
        throw new ValidationError(
          `Reorder list length (${payload.item_ids.length}) and unique IDs (${uniqueIds.size}) must match note checklist item count (${currentItems.length}).`
        );
      }

      for (let i = 0; i < payload.item_ids.length; i++) {
        const id = payload.item_ids[i];
        const item = currentItemMap.get(id);
        if (!item) {
          throw new ValidationError(`Checklist item "${id}" does not belong to note "${noteId}".`);
        }
        item.position = i;
        item.updated_at = now;
      }

      note.updated_at = now;
    });

    return this.listChecklistItems(noteId);
  }
}
