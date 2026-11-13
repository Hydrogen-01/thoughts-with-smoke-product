import { describe, it, expect } from 'vitest';
import {
  createInitialSeedData,
  DEMO_USERS,
  DEMO_USER_ELENA_ID,
  DEMO_USER_MARCUS_ID,
} from '../seed-data';
import {
  CURRENT_SCHEMA_VERSION,
  isValidDatabaseState,
  validateDatabaseState,
  isValidUUID,
  isValidISODate,
} from '../mock-database.schema';

describe('Seed Data Determinism & Schema Conformance', () => {
  it('creates valid seed data adhering strictly to MockDatabaseState schema with 0 validation errors', () => {
    const seed = createInitialSeedData();
    expect(seed.version).toBe(CURRENT_SCHEMA_VERSION);

    const validation = validateDatabaseState(seed);
    expect(validation.isValid).toBe(true);
    expect(validation.errors).toEqual([]);
    expect(isValidDatabaseState(seed)).toBe(true);
  });

  it('guarantees pure determinism and deep isolation across calls', () => {
    const seed1 = createInitialSeedData();
    const seed2 = createInitialSeedData();

    // Deep equality
    expect(seed1).toEqual(seed2);

    // Deep reference independence: mutating seed1 must NOT affect seed2 or subsequent calls
    seed1.notes[0].title = 'Mutated Title in Seed 1';
    expect(seed2.notes[0].title).not.toBe('Mutated Title in Seed 1');

    const seed3 = createInitialSeedData();
    expect(seed3.notes[0].title).toBe('System Principles & Calm Editorial Philosophy');
  });

  it('validates canonical tag schema (created_at only, no updated_at)', () => {
    const seed = createInitialSeedData();
    expect(seed.tags.length).toBeGreaterThan(0);

    for (const tag of seed.tags) {
      expect(isValidUUID(tag.id)).toBe(true);
      expect(isValidUUID(tag.owner_id)).toBe(true);
      expect(typeof tag.name).toBe('string');
      expect(isValidISODate(tag.created_at)).toBe(true);
      // Tag must NOT have updated_at per docs/DATABASE_AND_API.md
      expect('updated_at' in tag).toBe(false);
    }
  });

  it('validates canonical checklist_item schema (includes owner_id, valid timestamps and positions)', () => {
    const seed = createInitialSeedData();
    expect(seed.checklist_items.length).toBeGreaterThan(0);

    for (const item of seed.checklist_items) {
      expect(isValidUUID(item.id)).toBe(true);
      expect(isValidUUID(item.note_id)).toBe(true);
      expect(isValidUUID(item.owner_id)).toBe(true);
      expect(typeof item.text).toBe('string');
      expect(typeof item.is_completed).toBe('boolean');
      expect(typeof item.position).toBe('number');
      expect(Number.isInteger(item.position)).toBe(true);
      expect(item.position).toBeGreaterThanOrEqual(0);
      expect(isValidISODate(item.created_at)).toBe(true);
      expect(isValidISODate(item.updated_at)).toBe(true);
    }
  });

  it('verifies referential integrity across seed collections', () => {
    const seed = createInitialSeedData();

    const categoryMap = new Map(seed.categories.map((c) => [c.id, c]));
    const tagMap = new Map(seed.tags.map((t) => [t.id, t]));
    const noteMap = new Map(seed.notes.map((n) => [n.id, n]));

    // All note categories reference existing categories owned by the same user
    for (const note of seed.notes) {
      if (note.category_id !== null) {
        const cat = categoryMap.get(note.category_id);
        expect(cat).toBeDefined();
        expect(cat?.owner_id).toBe(note.owner_id);
      }
    }

    // All note_tags reference existing notes and tags owned by the same user
    for (const nt of seed.note_tags) {
      const note = noteMap.get(nt.note_id);
      const tag = tagMap.get(nt.tag_id);
      expect(note).toBeDefined();
      expect(tag).toBeDefined();
      expect(note?.owner_id).toBe(tag?.owner_id);
    }

    // All checklist_items reference existing checklist notes owned by the same user
    for (const item of seed.checklist_items) {
      const note = noteMap.get(item.note_id);
      expect(note).toBeDefined();
      expect(note?.note_type).toBe('checklist');
      expect(note?.owner_id).toBe(item.owner_id);
    }
  });

  it('verifies strict multi-user isolation between Elena and Marcus in seed fixtures', () => {
    const seed = createInitialSeedData();

    const elenaNotes = seed.notes.filter((n) => n.owner_id === DEMO_USER_ELENA_ID);
    const marcusNotes = seed.notes.filter((n) => n.owner_id === DEMO_USER_MARCUS_ID);

    expect(elenaNotes.length).toBeGreaterThanOrEqual(4);
    expect(marcusNotes.length).toBeGreaterThanOrEqual(3);

    // Total notes must equal Elena + Marcus notes (no orphan notes)
    expect(seed.notes.length).toBe(elenaNotes.length + marcusNotes.length);

    // Both users must have pinned, active, archived, and trashed notes
    expect(elenaNotes.some((n) => n.is_pinned && !n.is_archived && !n.deleted_at)).toBe(true);
    expect(elenaNotes.some((n) => !n.is_pinned && !n.is_archived && !n.deleted_at)).toBe(true);
    expect(elenaNotes.some((n) => n.is_archived && !n.deleted_at)).toBe(true);
    expect(elenaNotes.some((n) => n.deleted_at !== null)).toBe(true);

    expect(marcusNotes.some((n) => n.is_pinned && !n.is_archived && !n.deleted_at)).toBe(true);
    expect(marcusNotes.some((n) => !n.is_pinned && !n.is_archived && !n.deleted_at)).toBe(true);
    expect(marcusNotes.some((n) => n.is_archived && !n.deleted_at)).toBe(true);
    expect(marcusNotes.some((n) => n.deleted_at !== null)).toBe(true);

    // Distinct categories and tags per user
    const elenaCategories = seed.categories.filter((c) => c.owner_id === DEMO_USER_ELENA_ID);
    const marcusCategories = seed.categories.filter((c) => c.owner_id === DEMO_USER_MARCUS_ID);
    expect(seed.categories.length).toBe(elenaCategories.length + marcusCategories.length);

    const elenaTags = seed.tags.filter((t) => t.owner_id === DEMO_USER_ELENA_ID);
    const marcusTags = seed.tags.filter((t) => t.owner_id === DEMO_USER_MARCUS_ID);
    expect(seed.tags.length).toBe(elenaTags.length + marcusTags.length);

    // Confirms demo users registry
    expect(DEMO_USERS[DEMO_USER_ELENA_ID].email).toBe('elena.rostova@example.com');
    expect(DEMO_USERS[DEMO_USER_MARCUS_ID].email).toBe('marcus.vance@example.com');
  });
});
