/**
 * Typed Data Transfer Objects (DTOs) for Thoughts with Smoke API.
 * Source of truth: docs/DATABASE_AND_API.md
 *
 * This module is exclusively reserved for business API request/response payloads.
 * Authentication DTOs are located in src/lib/auth/types.ts.
 */

import type { NoteType } from './types';

/**
 * Keyset cursor structure for note pagination.
 * Tuple: (updated_at, id) for deterministic pagination over static datasets.
 */
export interface PaginationCursor {
  t: string;                       // ISO 8601 UTC timestamp of updated_at
  id: string;                      // UUID of note for tie-breaking
}

/**
 * Query parameters for GET /api/v1/notes
 */
export interface ListNotesQuery {
  query?: string;                  // Search title and content (case-insensitive)
  category_id?: string | null;     // Filter by category UUID (or null for uncategorized)
  tag_id?: string;                 // Filter by tag UUID
  pinned?: boolean;                // true: pinned only; false: unpinned only; undefined: all
  archived?: boolean;              // true: archived only; false/undefined: unarchived active only
  trashed?: boolean;               // true: soft-deleted only; false/undefined: active only
  limit?: number;                  // Pagination limit (1-100, default 20)
  cursor?: string | null;          // Base64-encoded keyset pagination cursor
}

/**
 * Standard paginated response envelope for list endpoints.
 */
export interface PaginatedResponse<T> {
  items: T[];
  next_cursor: string | null;
  has_more: boolean;
  total_count?: number;
}

/**
 * Payload for POST /api/v1/notes
 * Note: owner_id is derived from auth identity on the server/adapter, never accepted from client.
 */
export interface CreateNoteRequest {
  title: string;
  content?: string;
  note_type?: NoteType;
  category_id?: string | null;
  tag_ids?: string[];
}

/**
 * Payload for PATCH /api/v1/notes/{note_id}
 */
export interface UpdateNoteRequest {
  title?: string;
  content?: string;
  note_type?: NoteType;
  category_id?: string | null;
  tag_ids?: string[];
  is_pinned?: boolean;
  is_archived?: boolean;
}

/**
 * Payload for POST /api/v1/categories
 */
export interface CreateCategoryRequest {
  name: string;
  color?: string | null;
}

/**
 * Payload for PATCH /api/v1/categories/{category_id}
 */
export interface UpdateCategoryRequest {
  name?: string;
  color?: string | null;
}

/**
 * Payload for POST /api/v1/tags
 */
export interface CreateTagRequest {
  name: string;
}

/**
 * Payload for PATCH /api/v1/tags/{tag_id}
 */
export interface UpdateTagRequest {
  name: string;
}

/**
 * Payload for POST /api/v1/notes/{note_id}/checklist-items
 */
export interface CreateChecklistItemRequest {
  text: string;
  is_completed?: boolean;
  position?: number;
}

/**
 * Payload for PATCH /api/v1/notes/{note_id}/checklist-items/{item_id}
 */
export interface UpdateChecklistItemRequest {
  text?: string;
  is_completed?: boolean;
  position?: number;
}

/**
 * Payload for POST /api/v1/notes/{note_id}/checklist-items/reorder
 */
export interface ReorderChecklistItemsRequest {
  item_ids: string[];
}

/**
 * Generic response for deletion or action endpoints returning { success: true }.
 */
export interface ApiSuccessResponse {
  success: boolean;
  message?: string;
}
