import type { Note, Category, Tag, NoteTag, ChecklistItem } from '@/lib/api/types';

/**
 * Storage key for persisting the Thoughts with Smoke mock database state.
 * Versioned to guarantee clean isolation across breaking schema migrations.
 */
export const MOCK_STORAGE_KEY = 'thoughts-with-smoke:mock-db:v1';

/**
 * Active schema version for the mock database state.
 */
export const CURRENT_SCHEMA_VERSION = 1;

/**
 * Structured mock database state containing all canonical domain collections.
 */
export interface MockDatabaseState {
  version: number;
  notes: Note[];
  categories: Category[];
  tags: Tag[];
  note_tags: NoteTag[];
  checklist_items: ChecklistItem[];
}

/**
 * Canonical 128-bit hexadecimal UUID structural format regex (8-4-4-4-12 hex).
 * Validates structural syntax without restricting to RFC 4122 v4 nibbles,
 * preserving deterministic fixed demo IDs (e.g., 00000000-0000-0000-0000-000000000001).
 */
const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Validates whether a value is a valid UUID string (8-4-4-4-12 hex characters).
 */
export function isValidUUID(val: unknown): val is string {
  return typeof val === 'string' && UUID_REGEX.test(val);
}

/**
 * Validates whether a value is a valid ISO 8601 UTC timestamp string.
 */
export function isValidISODate(val: unknown): val is string {
  if (typeof val !== 'string') return false;
  const isoPattern =
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/;
  return isoPattern.test(val) && !isNaN(Date.parse(val));
}

export interface ValidationResult {
  isValid: boolean;
  errors: string[];
}

/**
 * Performs comprehensive structural, field-level, and referential integrity validation
 * on a candidate database state.
 *
 * Enforces:
 * 1. Root schema version matches CURRENT_SCHEMA_VERSION.
 * 2. All collections are valid arrays.
 * 3. Field formats (128-bit UUIDs, ISO 8601 timestamps, note types, non-negative integer positions).
 * 4. Tag entity strictly omits `updated_at` per docs/DATABASE_AND_API.md.
 * 5. Category ownership consistency: note.category_id must exist and share the same owner_id.
 * 6. Note-tag ownership consistency: note and tag in note_tags must share the same owner_id.
 * 7. Checklist parent consistency: checklist items must point to parent notes with note_type === 'checklist'.
 * 8. Checklist ownership consistency: checklist_item.owner_id must match parent note.owner_id.
 */
export function validateDatabaseState(candidate: unknown): ValidationResult {
  const errors: string[] = [];

  if (!candidate || typeof candidate !== 'object') {
    return { isValid: false, errors: ['Database state must be a non-null object.'] };
  }

  const record = candidate as Record<string, unknown>;

  if (record.version !== CURRENT_SCHEMA_VERSION) {
    errors.push(
      `Schema version mismatch: Expected ${CURRENT_SCHEMA_VERSION}, received ${String(
        record.version
      )}.`
    );
  }

  if (!Array.isArray(record.notes)) errors.push('Field "notes" must be an array.');
  if (!Array.isArray(record.categories)) errors.push('Field "categories" must be an array.');
  if (!Array.isArray(record.tags)) errors.push('Field "tags" must be an array.');
  if (!Array.isArray(record.note_tags)) errors.push('Field "note_tags" must be an array.');
  if (!Array.isArray(record.checklist_items)) errors.push('Field "checklist_items" must be an array.');

  if (errors.length > 0) {
    return { isValid: false, errors };
  }

  const notes = record.notes as Record<string, unknown>[];
  const categories = record.categories as Record<string, unknown>[];
  const tags = record.tags as Record<string, unknown>[];
  const noteTags = record.note_tags as Record<string, unknown>[];
  const checklistItems = record.checklist_items as Record<string, unknown>[];

  // Lookup maps for referential and cross-ownership validation
  const noteMap = new Map<string, { owner_id: string; note_type: string }>();
  const categoryMap = new Map<string, { owner_id: string }>();
  const tagMap = new Map<string, { owner_id: string }>();

  // 1. Validate categories
  for (let i = 0; i < categories.length; i++) {
    const c = categories[i];
    if (!c || typeof c !== 'object') {
      errors.push(`Category at index ${i} is not an object.`);
      continue;
    }
    if (!isValidUUID(c.id)) errors.push(`Category at index ${i} has invalid UUID id: ${String(c.id)}`);
    if (!isValidUUID(c.owner_id)) errors.push(`Category "${String(c.id)}" has invalid owner_id: ${String(c.owner_id)}`);
    if (typeof c.name !== 'string' || c.name.trim() === '') errors.push(`Category "${String(c.id)}" must have a non-empty name.`);
    if (c.color !== null && typeof c.color !== 'string') errors.push(`Category "${String(c.id)}" color must be string or null.`);
    if (!isValidISODate(c.created_at)) errors.push(`Category "${String(c.id)}" has invalid created_at timestamp.`);
    if (!isValidISODate(c.updated_at)) errors.push(`Category "${String(c.id)}" has invalid updated_at timestamp.`);

    if (isValidUUID(c.id) && isValidUUID(c.owner_id)) {
      categoryMap.set(c.id, { owner_id: c.owner_id });
    }
  }

  // 2. Validate tags (canonical Tag: created_at only, no updated_at)
  for (let i = 0; i < tags.length; i++) {
    const t = tags[i];
    if (!t || typeof t !== 'object') {
      errors.push(`Tag at index ${i} is not an object.`);
      continue;
    }
    if (!isValidUUID(t.id)) errors.push(`Tag at index ${i} has invalid UUID id: ${String(t.id)}`);
    if (!isValidUUID(t.owner_id)) errors.push(`Tag "${String(t.id)}" has invalid owner_id: ${String(t.owner_id)}`);
    if (typeof t.name !== 'string' || t.name.trim() === '') errors.push(`Tag "${String(t.id)}" must have a non-empty name.`);
    if (!isValidISODate(t.created_at)) errors.push(`Tag "${String(t.id)}" has invalid created_at timestamp.`);
    if ('updated_at' in t && t.updated_at !== undefined) {
      errors.push(`Tag "${String(t.id)}" violates canonical schema: tags table does not have updated_at.`);
    }

    if (isValidUUID(t.id) && isValidUUID(t.owner_id)) {
      tagMap.set(t.id, { owner_id: t.owner_id });
    }
  }

  // 3. Validate notes
  for (let i = 0; i < notes.length; i++) {
    const n = notes[i];
    if (!n || typeof n !== 'object') {
      errors.push(`Note at index ${i} is not an object.`);
      continue;
    }
    if (!isValidUUID(n.id)) errors.push(`Note at index ${i} has invalid UUID id: ${String(n.id)}`);
    if (!isValidUUID(n.owner_id)) errors.push(`Note "${String(n.id)}" has invalid owner_id: ${String(n.owner_id)}`);
    if (typeof n.title !== 'string') errors.push(`Note "${String(n.id)}" title must be a string.`);
    if (typeof n.content !== 'string') errors.push(`Note "${String(n.id)}" content must be a string.`);
    if (n.note_type !== 'text' && n.note_type !== 'checklist') {
      errors.push(`Note "${String(n.id)}" has invalid note_type: ${String(n.note_type)}. Must be 'text' or 'checklist'.`);
    }
    if (n.category_id !== null && !isValidUUID(n.category_id)) {
      errors.push(`Note "${String(n.id)}" has invalid category_id: ${String(n.category_id)}`);
    }
    if (typeof n.is_pinned !== 'boolean') errors.push(`Note "${String(n.id)}" is_pinned must be a boolean.`);
    if (typeof n.is_archived !== 'boolean') errors.push(`Note "${String(n.id)}" is_archived must be a boolean.`);
    if (n.deleted_at !== null && !isValidISODate(n.deleted_at)) {
      errors.push(`Note "${String(n.id)}" has invalid deleted_at timestamp: ${String(n.deleted_at)}`);
    }
    if (!isValidISODate(n.created_at)) errors.push(`Note "${String(n.id)}" has invalid created_at timestamp.`);
    if (!isValidISODate(n.updated_at)) errors.push(`Note "${String(n.id)}" has invalid updated_at timestamp.`);

    if (isValidUUID(n.id) && isValidUUID(n.owner_id)) {
      noteMap.set(n.id, {
        owner_id: n.owner_id,
        note_type: typeof n.note_type === 'string' ? n.note_type : '',
      });

      // Referential check: Category ownership must match note ownership
      if (typeof n.category_id === 'string') {
        const cat = categoryMap.get(n.category_id);
        if (!cat) {
          errors.push(`Note "${n.id}" references non-existent category "${n.category_id}".`);
        } else if (cat.owner_id !== n.owner_id) {
          errors.push(
            `Cross-user category assignment: Note "${n.id}" (owner ${n.owner_id}) references category "${n.category_id}" owned by ${cat.owner_id}.`
          );
        }
      }
    }
  }

  // 4. Validate note_tags associations
  for (let i = 0; i < noteTags.length; i++) {
    const nt = noteTags[i];
    if (!nt || typeof nt !== 'object') {
      errors.push(`NoteTag at index ${i} is not an object.`);
      continue;
    }
    if (!isValidUUID(nt.note_id)) errors.push(`NoteTag at index ${i} has invalid note_id: ${String(nt.note_id)}`);
    if (!isValidUUID(nt.tag_id)) errors.push(`NoteTag at index ${i} has invalid tag_id: ${String(nt.tag_id)}`);

    if (isValidUUID(nt.note_id) && isValidUUID(nt.tag_id)) {
      const note = noteMap.get(nt.note_id);
      const tag = tagMap.get(nt.tag_id);

      if (!note) {
        errors.push(`NoteTag references non-existent note "${nt.note_id}".`);
      }
      if (!tag) {
        errors.push(`NoteTag references non-existent tag "${nt.tag_id}".`);
      }
      if (note && tag && note.owner_id !== tag.owner_id) {
        errors.push(
          `Cross-user tag association: Note "${nt.note_id}" (owner ${note.owner_id}) associated with tag "${nt.tag_id}" (owner ${tag.owner_id}).`
        );
      }
    }
  }

  // 5. Validate checklist_items
  for (let i = 0; i < checklistItems.length; i++) {
    const ci = checklistItems[i];
    if (!ci || typeof ci !== 'object') {
      errors.push(`ChecklistItem at index ${i} is not an object.`);
      continue;
    }
    if (!isValidUUID(ci.id)) errors.push(`ChecklistItem at index ${i} has invalid UUID id: ${String(ci.id)}`);
    if (!isValidUUID(ci.note_id)) errors.push(`ChecklistItem at index ${i} has invalid note_id: ${String(ci.note_id)}`);
    if (!isValidUUID(ci.owner_id)) errors.push(`ChecklistItem at index ${i} has invalid owner_id: ${String(ci.owner_id)}`);
    if (typeof ci.text !== 'string') errors.push(`ChecklistItem "${String(ci.id)}" text must be a string.`);
    if (typeof ci.is_completed !== 'boolean') errors.push(`ChecklistItem "${String(ci.id)}" is_completed must be boolean.`);
    if (typeof ci.position !== 'number' || !Number.isInteger(ci.position) || ci.position < 0) {
      errors.push(`ChecklistItem "${String(ci.id)}" position must be a non-negative integer.`);
    }
    if (!isValidISODate(ci.created_at)) errors.push(`ChecklistItem "${String(ci.id)}" has invalid created_at timestamp.`);
    if (!isValidISODate(ci.updated_at)) errors.push(`ChecklistItem "${String(ci.id)}" has invalid updated_at timestamp.`);

    if (isValidUUID(ci.id) && isValidUUID(ci.note_id) && isValidUUID(ci.owner_id)) {
      const note = noteMap.get(ci.note_id);
      if (!note) {
        errors.push(`ChecklistItem "${ci.id}" references non-existent parent note "${ci.note_id}".`);
      } else {
        if (note.note_type !== 'checklist') {
          errors.push(
            `Invalid checklist association: ChecklistItem "${ci.id}" is attached to note "${ci.note_id}" of type "${note.note_type}" (must be 'checklist').`
          );
        }
        if (note.owner_id !== ci.owner_id) {
          errors.push(
            `Cross-user checklist assignment: ChecklistItem "${ci.id}" (owner ${ci.owner_id}) attached to note "${ci.note_id}" owned by ${note.owner_id}.`
          );
        }
      }
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
}

/**
 * Type guard for candidate database state.
 */
export function isValidDatabaseState(candidate: unknown): candidate is MockDatabaseState {
  return validateDatabaseState(candidate).isValid;
}
