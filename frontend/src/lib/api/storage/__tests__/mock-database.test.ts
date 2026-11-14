import { describe, it, expect, vi } from 'vitest';
import { MockDatabase } from '../mock-database';
import type { StorageDriver } from '../storage-driver.interface';
import { MemoryStorageDriver } from '../memory-storage-driver';
import { LocalStorageDriver } from '../local-storage-driver';
import {
  MOCK_STORAGE_KEY,
  CURRENT_SCHEMA_VERSION,
  isValidUUID,
} from '../mock-database.schema';
import {
  DEMO_USER_ELENA_ID,
  DEMO_USER_MARCUS_ID,
  createInitialSeedData,
} from '../seed-data';
import {
  UnsupportedSchemaVersionError,
  DatabaseIntegrityError,
  StorageQuotaError,
  StorageRecoveryError,
} from '../storage-errors';

describe('MockDatabase Storage Abstraction & Lifecycle', () => {
  it('initializes with seed data when storage is completely empty', () => {
    const driver = new MemoryStorageDriver();
    expect(driver.getItem(MOCK_STORAGE_KEY)).toBeNull();

    const db = new MockDatabase(driver);
    const state = db.getState();

    expect(state.version).toBe(CURRENT_SCHEMA_VERSION);
    expect(state.notes.length).toBeGreaterThan(0);

    // Verifies seed data was persisted to driver
    const persistedRaw = driver.getItem(MOCK_STORAGE_KEY);
    expect(persistedRaw).not.toBeNull();
    const persistedParsed = JSON.parse(persistedRaw!);
    expect(persistedParsed.version).toBe(CURRENT_SCHEMA_VERSION);
    expect(persistedParsed.notes.length).toBe(state.notes.length);
  });

  it('preserves valid existing user data across re-initialization (no destructive resets)', () => {
    const driver = new MemoryStorageDriver();
    const db1 = new MockDatabase(driver);

    // Mutate state by adding a custom user note
    const customNoteId = '99999999-9999-9999-9999-999999999999';
    db1.mutate((draft) => {
      draft.notes.push({
        id: customNoteId,
        owner_id: DEMO_USER_ELENA_ID,
        title: 'Custom User Created Note',
        content: 'This note was created during a previous session.',
        note_type: 'text',
        category_id: null,
        is_pinned: false,
        is_archived: false,
        deleted_at: null,
        created_at: '2026-11-14T00:00:00.000Z',
        updated_at: '2026-11-14T00:00:00.000Z',
      });
    });

    // Re-instantiate a new MockDatabase instance using the exact same driver
    const db2 = new MockDatabase(driver);
    const reloadedNotes = db2.getNotes(DEMO_USER_ELENA_ID);

    const customNote = reloadedNotes.find((n) => n.id === customNoteId);
    expect(customNote).toBeDefined();
    expect(customNote?.title).toBe('Custom User Created Note');
  });

  it('never overwrites stored data when an unsupported newer schema version is encountered', () => {
    const driver = new MemoryStorageDriver();

    const futurePayload = JSON.stringify({
      version: 99,
      notes: [{ id: 'future-note' }],
      categories: [],
      tags: [],
      note_tags: [],
      checklist_items: [],
    });

    driver.setItem(MOCK_STORAGE_KEY, futurePayload);

    // Initializing with newer version MUST throw UnsupportedSchemaVersionError
    expect(() => new MockDatabase(driver)).toThrow(UnsupportedSchemaVersionError);

    // CRUCIAL: The exact stored value in storage driver remains 100% UNCHANGED
    expect(driver.getItem(MOCK_STORAGE_KEY)).toBe(futurePayload);
  });

  it('never overwrites stored data when an unsupported older schema version is encountered', () => {
    const driver = new MemoryStorageDriver();

    const olderPayload = JSON.stringify({
      version: 0,
      notes: [],
      categories: [],
      tags: [],
      note_tags: [],
      checklist_items: [],
    });

    driver.setItem(MOCK_STORAGE_KEY, olderPayload);

    expect(() => new MockDatabase(driver)).toThrow(UnsupportedSchemaVersionError);
    expect(driver.getItem(MOCK_STORAGE_KEY)).toBe(olderPayload);
  });

  it('safeguard: preserves multiple successive corrupted backups without overwriting earlier ones', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const driver = new MemoryStorageDriver();

    // First corruption event
    const firstCorruptedPayload = '{ first corruption @#$ }';
    driver.setItem(MOCK_STORAGE_KEY, firstCorruptedPayload);

    new MockDatabase(driver);

    // Find the first backup key
    const allKeysAfterFirst = driver.keys();
    const firstBackupKey = allKeysAfterFirst.find((k) =>
      k.startsWith(`${MOCK_STORAGE_KEY}:corrupted-backup:`)
    );
    expect(firstBackupKey).toBeDefined();
    expect(driver.getItem(firstBackupKey!)).toBe(firstCorruptedPayload);

    // Second corruption event
    const secondCorruptedPayload = '{ second corruption %^& }';
    driver.setItem(MOCK_STORAGE_KEY, secondCorruptedPayload);

    new MockDatabase(driver);

    // Find all backup keys
    const allKeysAfterSecond = driver.keys();
    const backupKeys = allKeysAfterSecond.filter((k) =>
      k.startsWith(`${MOCK_STORAGE_KEY}:corrupted-backup:`)
    );

    // Both backups MUST exist with distinct keys and distinct payloads
    expect(backupKeys.length).toBe(2);
    expect(driver.getItem(backupKeys[0])).toBe(firstCorruptedPayload);
    expect(driver.getItem(backupKeys[1])).toBe(secondCorruptedPayload);
    expect(backupKeys[0]).not.toBe(backupKeys[1]);

    warnSpy.mockRestore();
  });

  it('safeguard: generateBackupKey retries and avoids collision when candidate backup key already exists', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const driver = new MemoryStorageDriver();

    vi.useFakeTimers();
    const fixedDate = new Date('2026-11-14T02:00:00.000Z');
    vi.setSystemTime(fixedDate);

    const fixedTimestampStr = fixedDate.toISOString().replace(/[:.]/g, '-');
    const suffix1 = (0.1).toString(36).slice(2, 9);
    const suffix2 = (0.2).toString(36).slice(2, 9);

    const collidingBackupKey = `${MOCK_STORAGE_KEY}:corrupted-backup:${fixedTimestampStr}-${suffix1}`;
    const secondBackupKey = `${MOCK_STORAGE_KEY}:corrupted-backup:${fixedTimestampStr}-${suffix2}`;

    // Pre-populate colliding key with existing backup payload
    driver.setItem(collidingBackupKey, 'pre-existing-archived-backup-data');

    // First Math.random returns 0.1 (producing suffix1, which collides), second returns 0.2 (producing suffix2, which is free)
    let randCalls = 0;
    vi.spyOn(Math, 'random').mockImplementation(() => {
      randCalls++;
      return randCalls === 1 ? 0.1 : 0.2;
    });

    const newCorruptedPayload = '{ new unparseable payload }';
    driver.setItem(MOCK_STORAGE_KEY, newCorruptedPayload);

    new MockDatabase(driver);

    // Verifies pre-existing backup payload was NOT overwritten
    expect(driver.getItem(collidingBackupKey)).toBe('pre-existing-archived-backup-data');

    // Verifies second unique backup key was created with new corrupted payload
    expect(driver.getItem(secondBackupKey)).toBe(newCorruptedPayload);

    // Verifies exactly two backup keys exist in storage
    const backupKeys = driver
      .keys()
      .filter((k) => k.startsWith(`${MOCK_STORAGE_KEY}:corrupted-backup:`));
    expect(backupKeys).toHaveLength(2);
    expect(backupKeys).toContain(collidingBackupKey);
    expect(backupKeys).toContain(secondBackupKey);

    vi.restoreAllMocks();
    vi.useRealTimers();
    warnSpy.mockRestore();
  });

  it('safeguard: halts immediately via StorageRecoveryError and preserves corrupted key when backup write fails', () => {
    const corruptedPayload = '{ unparseable user notes that must not be destroyed }';

    // Faulty storage that allows reading the corrupted key, but fails when writing backup
    const store = new Map<string, string>();
    store.set(MOCK_STORAGE_KEY, corruptedPayload);

    const throwingDriver: StorageDriver = {
      isPersistent: true,
      getStatus: () => ({ mode: 'persistent', isPersistent: true }),
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string) => {
        if (k.includes(':corrupted-backup:')) {
          const quotaErr = new Error('Disk quota exceeded during backup archive');
          quotaErr.name = 'QuotaExceededError';
          throw quotaErr;
        }
        store.set(k, 'should-not-be-called');
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
      clear: () => store.clear(),
    };

    // Constructing MockDatabase MUST throw StorageRecoveryError
    let thrownError: unknown;
    try {
      new MockDatabase(throwingDriver);
    } catch (err) {
      thrownError = err;
    }

    expect(thrownError).toBeInstanceOf(StorageRecoveryError);
    expect((thrownError as StorageRecoveryError).cause).toBeInstanceOf(Error);
    expect(
      (thrownError as StorageRecoveryError).message
    ).toContain('Halting recovery to prevent irreversible data loss');

    // CRITICAL GUARANTEE: Original corrupted storage key was NOT overwritten or destroyed!
    expect(throwingDriver.getItem(MOCK_STORAGE_KEY)).toBe(corruptedPayload);
  });

  it('preserves raw invalid structure payload into unique backup key before recovering', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const driver = new MemoryStorageDriver();

    const invalidStructureRaw = JSON.stringify({
      version: CURRENT_SCHEMA_VERSION,
      notes: 'not-an-array',
    });
    driver.setItem(MOCK_STORAGE_KEY, invalidStructureRaw);

    const db = new MockDatabase(driver);

    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining('Invalid database state in storage key')
    );

    const backupKey = driver.keys().find((k) =>
      k.startsWith(`${MOCK_STORAGE_KEY}:corrupted-backup:`)
    );
    expect(backupKey).toBeDefined();
    expect(driver.getItem(backupKey!)).toBe(invalidStructureRaw);

    const state = db.getState();
    expect(Array.isArray(state.notes)).toBe(true);

    warnSpy.mockRestore();
  });

  it('safeguard: structural 128-bit UUID validation preserves approved demo IDs and rejects invalid formats', () => {
    // Approved deterministic demo UUIDs must be accepted
    expect(isValidUUID('00000000-0000-0000-0000-000000000001')).toBe(true);
    expect(isValidUUID('00000000-0000-0000-0000-000000000002')).toBe(true);
    expect(isValidUUID('10000000-0000-0000-0000-000000000001')).toBe(true);
    expect(isValidUUID('20000000-0000-0000-0000-000000000001')).toBe(true);
    expect(isValidUUID('30000000-0000-0000-0000-000000000001')).toBe(true);
    expect(isValidUUID('40000000-0000-0000-0000-000000000001')).toBe(true);

    // Standard UUIDs (case-insensitive)
    expect(isValidUUID('a1b2c3d4-e5f6-7890-abcd-ef1234567890')).toBe(true);
    expect(isValidUUID('A1B2C3D4-E5F6-7890-ABCD-EF1234567890')).toBe(true);

    // Invalid UUIDs
    expect(isValidUUID('')).toBe(false);
    expect(isValidUUID('not-a-uuid')).toBe(false);
    expect(isValidUUID('12345678-1234-1234-1234-12345678901z')).toBe(false); // non-hex
    expect(isValidUUID('12345678-1234-1234-1234-12345678901')).toBe(false); // too short
    expect(isValidUUID(12345)).toBe(false); // non-string
    expect(isValidUUID(null)).toBe(false);
  });

  it('rolls back in-memory state when driver persistence fails during mutate()', () => {
    let shouldFail = false;
    const store = new Map<string, string>();

    const faultyStorage: Storage = {
      get length() {
        return store.size;
      },
      key: (i) => Array.from(store.keys())[i] ?? null,
      getItem: (k) => store.get(k) ?? null,
      setItem: (k, v) => {
        if (shouldFail) {
          const quotaErr = new Error('QuotaExceededError: Storage quota exceeded');
          quotaErr.name = 'QuotaExceededError';
          throw quotaErr;
        }
        store.set(k, v);
      },
      removeItem: (k) => {
        store.delete(k);
      },
      clear: () => {
        store.clear();
      },
    };

    const driver = new LocalStorageDriver(faultyStorage);
    const db = new MockDatabase(driver);
    const initialNoteCount = db.getState().notes.length;

    // Arm faulty storage for write failure
    shouldFail = true;

    // Attempting a mutation when storage is full must throw StorageQuotaError
    expect(() => {
      db.mutate((draft) => {
        draft.notes.push({
          id: '88888888-8888-8888-8888-888888888888',
          owner_id: DEMO_USER_ELENA_ID,
          title: 'Unpersisted Note',
          content: 'This note should fail to persist and roll back.',
          note_type: 'text',
          category_id: null,
          is_pinned: false,
          is_archived: false,
          deleted_at: null,
          created_at: '2026-11-14T02:00:00.000Z',
          updated_at: '2026-11-14T02:00:00.000Z',
        });
      });
    }).toThrow(StorageQuotaError);

    // TRANSACTIONAL ROLLBACK: In-memory state remains untouched!
    expect(db.getState().notes.length).toBe(initialNoteCount);
    expect(db.getNoteById(DEMO_USER_ELENA_ID, '88888888-8888-8888-8888-888888888888')).toBeNull();
  });

  it('rejects mutations that violate referential or cross-owner integrity constraints', () => {
    const driver = new MemoryStorageDriver();
    const db = new MockDatabase(driver);
    const initialNoteCount = db.getState().notes.length;

    // 1. Cross-owner category assignment (Elena's note assigned to Marcus's category)
    const marcusCatId = db.getCategories(DEMO_USER_MARCUS_ID)[0].id;
    expect(() => {
      db.mutate((draft) => {
        draft.notes.push({
          id: '77777777-7777-7777-7777-777777777771',
          owner_id: DEMO_USER_ELENA_ID,
          title: 'Cross-owner category test',
          content: 'Illegal category reference',
          note_type: 'text',
          category_id: marcusCatId, // Belongs to Marcus, not Elena!
          is_pinned: false,
          is_archived: false,
          deleted_at: null,
          created_at: '2026-11-14T02:00:00.000Z',
          updated_at: '2026-11-14T02:00:00.000Z',
        });
      });
    }).toThrow(DatabaseIntegrityError);

    // 2. Cross-owner tag association
    const marcusTagId = db.getTags(DEMO_USER_MARCUS_ID)[0].id;
    const elenaNoteId = db.getNotes(DEMO_USER_ELENA_ID)[0].id;
    expect(() => {
      db.mutate((draft) => {
        draft.note_tags.push({
          note_id: elenaNoteId,
          tag_id: marcusTagId, // Cross-owner join
        });
      });
    }).toThrow(DatabaseIntegrityError);

    // 3. ChecklistItem attached to text note
    const elenaTextNoteId = db.getNotes(DEMO_USER_ELENA_ID).find((n) => n.note_type === 'text')!.id;
    expect(() => {
      db.mutate((draft) => {
        draft.checklist_items.push({
          id: '77777777-7777-7777-7777-777777777772',
          note_id: elenaTextNoteId, // Note is text, not checklist!
          owner_id: DEMO_USER_ELENA_ID,
          text: 'Illegal item on text note',
          is_completed: false,
          position: 0,
          created_at: '2026-11-14T02:00:00.000Z',
          updated_at: '2026-11-14T02:00:00.000Z',
        });
      });
    }).toThrow(DatabaseIntegrityError);

    // 4. ChecklistItem with mismatched owner_id
    const elenaChecklistNoteId = db.getNotes(DEMO_USER_ELENA_ID).find((n) => n.note_type === 'checklist')!.id;
    expect(() => {
      db.mutate((draft) => {
        draft.checklist_items.push({
          id: '77777777-7777-7777-7777-777777777773',
          note_id: elenaChecklistNoteId, // Elena's note
          owner_id: DEMO_USER_MARCUS_ID, // Marcus's item ID!
          text: 'Cross-owner item',
          is_completed: false,
          position: 0,
          created_at: '2026-11-14T02:00:00.000Z',
          updated_at: '2026-11-14T02:00:00.000Z',
        });
      });
    }).toThrow(DatabaseIntegrityError);

    // 5. Malformed UUID or timestamp format
    expect(() => {
      db.mutate((draft) => {
        draft.notes.push({
          id: 'not-a-valid-uuid',
          owner_id: DEMO_USER_ELENA_ID,
          title: 'Bad UUID',
          content: '',
          note_type: 'text',
          category_id: null,
          is_pinned: false,
          is_archived: false,
          deleted_at: null,
          created_at: 'not-an-iso-date',
          updated_at: '2026-11-14T02:00:00.000Z',
        });
      });
    }).toThrow(DatabaseIntegrityError);

    // Verify state was completely unaffected by all rejected mutations
    expect(db.getState().notes.length).toBe(initialNoteCount);
  });

  it('resets to fresh seed data when resetToSeed() is invoked', () => {
    const driver = new MemoryStorageDriver();
    const db = new MockDatabase(driver);

    // Mutate state with a valid custom category
    db.mutate((draft) => {
      draft.categories.push({
        id: '10000000-0000-0000-0000-888888888888',
        owner_id: DEMO_USER_ELENA_ID,
        name: 'Temporary Category',
        color: null,
        created_at: '2026-11-14T02:00:00.000Z',
        updated_at: '2026-11-14T02:00:00.000Z',
      });
    });
    expect(db.getCategories(DEMO_USER_ELENA_ID).some((c) => c.name === 'Temporary Category')).toBe(true);

    // Reset
    db.resetToSeed();
    expect(db.getCategories(DEMO_USER_ELENA_ID).some((c) => c.name === 'Temporary Category')).toBe(false);
    expect(db.getState().categories.length).toBe(createInitialSeedData().categories.length);
  });

  it('clears storage key from driver when clear() is invoked', () => {
    const driver = new MemoryStorageDriver();
    const db = new MockDatabase(driver);

    expect(driver.getItem(MOCK_STORAGE_KEY)).not.toBeNull();
    db.clear();
    expect(driver.getItem(MOCK_STORAGE_KEY)).toBeNull();
  });
});

describe('MockDatabase Multi-User Isolation & Scoped Accessors', () => {
  it('strictly isolates notes by authenticated owner_id', () => {
    const driver = new MemoryStorageDriver();
    const db = new MockDatabase(driver);

    const elenaNotes = db.getNotes(DEMO_USER_ELENA_ID);
    const marcusNotes = db.getNotes(DEMO_USER_MARCUS_ID);

    expect(elenaNotes.length).toBeGreaterThan(0);
    expect(marcusNotes.length).toBeGreaterThan(0);

    for (const note of elenaNotes) {
      expect(note.owner_id).toBe(DEMO_USER_ELENA_ID);
      expect(note.owner_id).not.toBe(DEMO_USER_MARCUS_ID);
    }

    for (const note of marcusNotes) {
      expect(note.owner_id).toBe(DEMO_USER_MARCUS_ID);
      expect(note.owner_id).not.toBe(DEMO_USER_ELENA_ID);
    }
  });

  it('prevents cross-user note lookup by ID', () => {
    const driver = new MemoryStorageDriver();
    const db = new MockDatabase(driver);

    const elenaNote = db.getNotes(DEMO_USER_ELENA_ID)[0];
    expect(elenaNote).toBeDefined();

    // Elena can access her own note
    expect(db.getNoteById(DEMO_USER_ELENA_ID, elenaNote.id)).not.toBeNull();

    // Marcus cannot access Elena's note (returns null)
    expect(db.getNoteById(DEMO_USER_MARCUS_ID, elenaNote.id)).toBeNull();
  });

  it('strictly isolates categories and category lookups by owner_id', () => {
    const driver = new MemoryStorageDriver();
    const db = new MockDatabase(driver);

    const elenaCategories = db.getCategories(DEMO_USER_ELENA_ID);
    const marcusCategories = db.getCategories(DEMO_USER_MARCUS_ID);

    for (const cat of elenaCategories) {
      expect(cat.owner_id).toBe(DEMO_USER_ELENA_ID);
      expect(db.getCategoryById(DEMO_USER_MARCUS_ID, cat.id)).toBeNull();
    }

    for (const cat of marcusCategories) {
      expect(cat.owner_id).toBe(DEMO_USER_MARCUS_ID);
      expect(db.getCategoryById(DEMO_USER_ELENA_ID, cat.id)).toBeNull();
    }
  });

  it('strictly isolates tags and tag lookups by owner_id', () => {
    const driver = new MemoryStorageDriver();
    const db = new MockDatabase(driver);

    const elenaTags = db.getTags(DEMO_USER_ELENA_ID);
    const marcusTags = db.getTags(DEMO_USER_MARCUS_ID);

    for (const tag of elenaTags) {
      expect(tag.owner_id).toBe(DEMO_USER_ELENA_ID);
      expect(db.getTagById(DEMO_USER_MARCUS_ID, tag.id)).toBeNull();
    }

    for (const tag of marcusTags) {
      expect(tag.owner_id).toBe(DEMO_USER_MARCUS_ID);
      expect(db.getTagById(DEMO_USER_ELENA_ID, tag.id)).toBeNull();
    }
  });

  it('strictly isolates checklist items and note-specific checklists by owner_id', () => {
    const driver = new MemoryStorageDriver();
    const db = new MockDatabase(driver);

    const elenaItems = db.getChecklistItems(DEMO_USER_ELENA_ID);
    const marcusItems = db.getChecklistItems(DEMO_USER_MARCUS_ID);

    expect(elenaItems.length).toBeGreaterThan(0);
    expect(marcusItems.length).toBeGreaterThan(0);

    for (const item of elenaItems) {
      expect(item.owner_id).toBe(DEMO_USER_ELENA_ID);
      expect(db.getChecklistItemById(DEMO_USER_MARCUS_ID, item.id)).toBeNull();
    }

    for (const item of marcusItems) {
      expect(item.owner_id).toBe(DEMO_USER_MARCUS_ID);
      expect(db.getChecklistItemById(DEMO_USER_ELENA_ID, item.id)).toBeNull();
    }
  });
});
