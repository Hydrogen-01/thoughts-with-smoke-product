/**
 * Canonical domain models for Thoughts with Smoke.
 * Source of truth: docs/DATABASE_AND_API.md
 *
 * This module is exclusively reserved for core domain entities.
 * Authentication models are located in src/lib/auth/.
 */

export type NoteType = 'text' | 'checklist';

/**
 * Canonical Note entity matching the database notes table verbatim.
 * Source: docs/DATABASE_AND_API.md lines 10-22
 */
export interface Note {
  id: string;                      // UUID primary key
  owner_id: string;                // UUID, references authenticated user
  title: string;                   // varchar, not null
  content: string;                 // text, default empty
  note_type: NoteType;             // varchar/enum ('text', 'checklist')
  category_id: string | null;      // nullable UUID
  is_pinned: boolean;              // boolean, default false
  is_archived: boolean;            // boolean, default false
  deleted_at: string | null;       // nullable timestamptz (ISO 8601 UTC)
  created_at: string;              // timestamptz (ISO 8601 UTC)
  updated_at: string;              // timestamptz (ISO 8601 UTC)
}

/**
 * Enriched Note read-model including joined relational metadata.
 * Used by application views requiring joined category, tags, and checklist items.
 */
export interface NoteWithRelations extends Note {
  category?: Category | null;
  tags?: Tag[];
  checklist_items?: ChecklistItem[];
}

/**
 * Category domain entity matching the database categories table verbatim.
 * Source: docs/DATABASE_AND_API.md lines 23-29
 */
export interface Category {
  id: string;                      // UUID primary key
  owner_id: string;                // UUID, references authenticated user
  name: string;                    // varchar
  color: string | null;            // nullable varchar (e.g. hex code or theme token)
  created_at: string;              // timestamptz (ISO 8601 UTC)
  updated_at: string;              // timestamptz (ISO 8601 UTC)
}

/**
 * Tag domain entity matching the database tags table verbatim.
 * Source: docs/DATABASE_AND_API.md lines 30-35 (created_at only, no updated_at).
 */
export interface Tag {
  id: string;                      // UUID primary key
  owner_id: string;                // UUID, references authenticated user
  name: string;                    // varchar
  created_at: string;              // timestamptz (ISO 8601 UTC)
}

/**
 * Note-to-Tag join entity matching the note_tags composite table.
 * Source: docs/DATABASE_AND_API.md lines 36-40
 */
export interface NoteTag {
  note_id: string;                 // UUID composite primary key
  tag_id: string;                  // UUID composite primary key
}

/**
 * Checklist item entity matching the database checklist_items table verbatim.
 * Source: docs/DATABASE_AND_API.md lines 41-49 (includes owner_id).
 */
export interface ChecklistItem {
  id: string;                      // UUID primary key
  note_id: string;                 // UUID referencing notes
  owner_id: string;                // UUID referencing authenticated user
  text: string;                    // varchar/text
  is_completed: boolean;           // boolean
  position: number;                // integer sort order
  created_at: string;              // timestamptz (ISO 8601 UTC)
  updated_at: string;              // timestamptz (ISO 8601 UTC)
}
