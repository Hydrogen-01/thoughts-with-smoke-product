/**
 * Typed API Client Interface for Thoughts with Smoke.
 * Source of truth: docs/DATABASE_AND_API.md
 *
 * Exclusively defines domain business operations (Notes, Categories, Tags, Checklist Items).
 * Authentication operations are segregated in src/lib/auth/auth-client.interface.ts.
 */

import type {
  Category,
  Tag,
  ChecklistItem,
  NoteWithRelations,
} from './types';
import type {
  ListNotesQuery,
  PaginatedResponse,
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

export interface ApiClient {
  // ==========================================
  // Notes Operations (/api/v1/notes)
  // ==========================================

  /**
   * Lists notes with multi-factor filtering, search, and keyset pagination.
   * GET /api/v1/notes?query=&category_id=&tag_id=&pinned=&archived=&trashed=&limit=20&cursor=
   */
  listNotes(query?: ListNotesQuery): Promise<PaginatedResponse<NoteWithRelations>>;

  /**
   * Retrieves a single note by its unique identifier.
   * GET /api/v1/notes/{note_id}
   */
  getNote(noteId: string): Promise<NoteWithRelations>;

  /**
   * Creates a new note. Owner ID is stamped by server/adapter from session identity.
   * POST /api/v1/notes
   */
  createNote(payload: CreateNoteRequest): Promise<NoteWithRelations>;

  /**
   * Updates an existing note.
   * PATCH /api/v1/notes/{note_id}
   */
  updateNote(noteId: string, payload: UpdateNoteRequest): Promise<NoteWithRelations>;

  /**
   * Soft-deletes a note by setting deleted_at to current timestamp.
   * DELETE /api/v1/notes/{note_id}
   */
  softDeleteNote(noteId: string): Promise<NoteWithRelations>;

  /**
   * Restores a soft-deleted note from trash (sets deleted_at to null).
   * POST /api/v1/notes/{note_id}/restore
   */
  restoreNote(noteId: string): Promise<NoteWithRelations>;

  /**
   * Permanently purges a note and all its checklist items.
   * DELETE /api/v1/notes/{note_id}/permanent
   */
  permanentDeleteNote(noteId: string): Promise<void>;

  /**
   * Pins a note to highlight it in lists.
   * POST /api/v1/notes/{note_id}/pin
   */
  pinNote(noteId: string): Promise<NoteWithRelations>;

  /**
   * Unpins a note.
   * DELETE /api/v1/notes/{note_id}/pin
   */
  unpinNote(noteId: string): Promise<NoteWithRelations>;

  /**
   * Archives a note to hide it from active views.
   * POST /api/v1/notes/{note_id}/archive
   */
  archiveNote(noteId: string): Promise<NoteWithRelations>;

  /**
   * Unarchives a note to return it to active views.
   * DELETE /api/v1/notes/{note_id}/archive
   */
  unarchiveNote(noteId: string): Promise<NoteWithRelations>;

  // ==========================================
  // Categories Operations (/api/v1/categories)
  // ==========================================

  /**
   * Lists all categories owned by the authenticated user.
   * GET /api/v1/categories
   */
  listCategories(): Promise<Category[]>;

  /**
   * Creates a new category.
   * POST /api/v1/categories
   */
  createCategory(payload: CreateCategoryRequest): Promise<Category>;

  /**
   * Updates a category name or color.
   * PATCH /api/v1/categories/{category_id}
   */
  updateCategory(categoryId: string, payload: UpdateCategoryRequest): Promise<Category>;

  /**
   * Deletes a category and nullifies category_id on associated notes.
   * DELETE /api/v1/categories/{category_id}
   */
  deleteCategory(categoryId: string): Promise<void>;

  // ==========================================
  // Tags Operations (/api/v1/tags)
  // ==========================================

  /**
   * Lists all tags owned by the authenticated user.
   * GET /api/v1/tags
   */
  listTags(): Promise<Tag[]>;

  /**
   * Creates a new tag.
   * POST /api/v1/tags
   */
  createTag(payload: CreateTagRequest): Promise<Tag>;

  /**
   * Updates a tag name.
   * PATCH /api/v1/tags/{tag_id}
   */
  updateTag(tagId: string, payload: UpdateTagRequest): Promise<Tag>;

  /**
   * Deletes a tag and removes its associations from notes.
   * DELETE /api/v1/tags/{tag_id}
   */
  deleteTag(tagId: string): Promise<void>;

  /**
   * Associates a tag with a note.
   * POST /api/v1/notes/{note_id}/tags/{tag_id}
   */
  addTagToNote(noteId: string, tagId: string): Promise<NoteWithRelations>;

  /**
   * Disassociates a tag from a note.
   * DELETE /api/v1/notes/{note_id}/tags/{tag_id}
   */
  removeTagFromNote(noteId: string, tagId: string): Promise<NoteWithRelations>;

  // ==========================================
  // Checklist Items Operations (/api/v1/notes/{note_id}/checklist-items)
  // ==========================================

  /**
   * Lists all checklist items for a note in sort order.
   * GET /api/v1/notes/{note_id}/checklist-items
   */
  listChecklistItems(noteId: string): Promise<ChecklistItem[]>;

  /**
   * Appends a new checklist item to a note.
   * POST /api/v1/notes/{note_id}/checklist-items
   */
  createChecklistItem(noteId: string, payload: CreateChecklistItemRequest): Promise<ChecklistItem>;

  /**
   * Updates a checklist item text, completed state, or position.
   * PATCH /api/v1/notes/{note_id}/checklist-items/{item_id}
   */
  updateChecklistItem(noteId: string, itemId: string, payload: UpdateChecklistItemRequest): Promise<ChecklistItem>;

  /**
   * Deletes a checklist item.
   * DELETE /api/v1/notes/{note_id}/checklist-items/{item_id}
   */
  deleteChecklistItem(noteId: string, itemId: string): Promise<void>;

  /**
   * Reorders all checklist items for a note.
   * POST /api/v1/notes/{note_id}/checklist-items/reorder
   */
  reorderChecklistItems(noteId: string, payload: ReorderChecklistItemsRequest): Promise<ChecklistItem[]>;
}
