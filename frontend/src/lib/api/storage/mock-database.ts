import type { StorageDriver, StorageStatus } from './storage-driver.interface';
import { LocalStorageDriver } from './local-storage-driver';
import type { MockDatabaseState } from './mock-database.schema';
import {
  MOCK_STORAGE_KEY,
  CURRENT_SCHEMA_VERSION,
  validateDatabaseState,
} from './mock-database.schema';
import {
  UnsupportedSchemaVersionError,
  DatabaseIntegrityError,
  StorageRecoveryError,
} from './storage-errors';
import { createInitialSeedData } from './seed-data';
import type { Note, Category, Tag, NoteTag, ChecklistItem } from '@/lib/api/types';

/**
 * Encapsulated mock database manager.
 *
 * Responsibilities:
 * 1. Safe lifecycle management, versioned key handling, and non-destructive storage loading.
 * 2. Non-destructive corrupted payload preservation: Every corrupted payload is archived to a guaranteed
 *    unique backup key before recovery, verifying that the candidate key does not already exist before writing.
 * 3. Immediate recovery halt on backup write failure: If writing to the backup key fails, recovery halts
 *    immediately via StorageRecoveryError, preserving the original corrupted key untouched.
 * 4. Strict schema versioning: Newer/unsupported versions halt immediately via UnsupportedSchemaVersionError
 *    without touching or overwriting stored records.
 * 5. Atomic mutations: Changes are validated against comprehensive schema and referential integrity
 *    rules, and persistent storage errors (such as QuotaExceededError) rollback in-memory state.
 * 6. Strict multi-user data isolation via owner-scoped accessors.
 */
export class MockDatabase {
  private readonly driver: StorageDriver;
  private readonly storageKey: string;
  private state: MockDatabaseState;

  constructor(driver?: StorageDriver, storageKey: string = MOCK_STORAGE_KEY) {
    this.driver = driver ?? new LocalStorageDriver();
    this.storageKey = storageKey;
    this.state = this.loadOrInitialize();
  }

  /**
   * Diagnostic storage status reporting.
   */
  getStatus(): StorageStatus {
    return this.driver.getStatus();
  }

  /**
   * Safe initialization and loader.
   *
   * Rules:
   * A. Missing storage: Initialize with deterministic seed data and persist.
   * B. Valid current schema: Load existing data without modification.
   * C. Corrupted JSON: Archive raw payload to a unique backup key; if backup write fails, halt
   *    immediately without overwriting. Only if backup succeeds, initialize seed data.
   * D. Unsupported newer schema: Throw UnsupportedSchemaVersionError and DO NOT overwrite storage.
   * E. Older schema: Migrate if migration exists; otherwise halt without overwriting.
   * F. Invalid database structure: Archive raw payload to unique backup key and halt if backup fails.
   */
  private loadOrInitialize(): MockDatabaseState {
    const rawData = this.driver.getItem(this.storageKey);

    // Scenario A: Missing or empty storage -> Initialize deterministic seed fixtures
    if (rawData === null || rawData.trim() === '') {
      const seedState = createInitialSeedData();
      this.persist(seedState);
      return seedState;
    }

    // Attempt JSON parsing
    let parsed: unknown;
    try {
      parsed = JSON.parse(rawData);
    } catch (parseError) {
      // Scenario C: Corrupted JSON -> Must safely archive to a unique backup key
      // If backup preservation fails, preserveCorruptedBackup throws StorageRecoveryError and halts immediately
      const backupKey = this.preserveCorruptedBackup(rawData);
      console.warn(
        `[MockDatabase] Corrupted JSON detected in storage key "${this.storageKey}". Raw payload preserved to unique backup key "${backupKey}". Re-initializing with seed data.`,
        parseError
      );
      const seedState = createInitialSeedData();
      this.persist(seedState);
      return seedState;
    }

    // Inspect version
    if (parsed && typeof parsed === 'object') {
      const versionCandidate = (parsed as Record<string, unknown>).version;

      // Scenario D: Unsupported newer schema -> Halt immediately without overwriting stored data
      if (typeof versionCandidate === 'number' && versionCandidate > CURRENT_SCHEMA_VERSION) {
        throw new UnsupportedSchemaVersionError(
          `[MockDatabase] Storage key "${this.storageKey}" contains newer schema version ${versionCandidate} (supported version is ${CURRENT_SCHEMA_VERSION}). Halting to prevent destructive data loss.`,
          versionCandidate,
          CURRENT_SCHEMA_VERSION
        );
      }

      // Scenario E: Unsupported older schema
      if (typeof versionCandidate === 'number' && versionCandidate < CURRENT_SCHEMA_VERSION) {
        throw new UnsupportedSchemaVersionError(
          `[MockDatabase] Storage key "${this.storageKey}" contains unsupported older schema version ${versionCandidate} without a registered migration.`,
          versionCandidate,
          CURRENT_SCHEMA_VERSION
        );
      }
    }

    // Validate structural and referential integrity
    const validation = validateDatabaseState(parsed);
    if (!validation.isValid) {
      // Scenario F: Invalid database structure -> Archive to unique backup key before recovery
      const backupKey = this.preserveCorruptedBackup(rawData);
      console.warn(
        `[MockDatabase] Invalid database state in storage key "${this.storageKey}". Raw payload preserved to unique backup key "${backupKey}". Errors: ${validation.errors.join(
          '; '
        )}. Re-initializing with seed data.`
      );
      const seedState = createInitialSeedData();
      this.persist(seedState);
      return seedState;
    }

    // Scenario B: Storage is valid and current -> Load intact without destructive modifications
    return parsed as MockDatabaseState;
  }

  /**
   * Generates a guaranteed-unique backup key combining storage key, formatted ISO timestamp,
   * and high-entropy random suffix.
   *
   * Collision verification: Checks `this.driver.getItem(candidateKey)` to ensure the candidate key
   * does not already exist in storage, retrying if a collision occurs.
   *
   * Format: `${storageKey}:corrupted-backup:<ISO-timestamp>-<random-suffix>`
   */
  private generateBackupKey(): string {
    let candidateKey = '';
    let attempts = 0;
    const maxAttempts = 100;

    do {
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const randomSuffix = Math.random().toString(36).slice(2, 9);
      candidateKey = `${this.storageKey}:corrupted-backup:${timestamp}-${randomSuffix}`;
      attempts++;
    } while (this.driver.getItem(candidateKey) !== null && attempts < maxAttempts);

    if (this.driver.getItem(candidateKey) !== null) {
      throw new StorageRecoveryError(
        `[MockDatabase] Collision resolution failure: Unable to find an unused backup key after ${maxAttempts} attempts.`
      );
    }

    return candidateKey;
  }

  /**
   * Safely archives an unparseable or malformed storage payload to a guaranteed-unique backup key.
   *
   * Crucial safety guarantee:
   * If writing the backup fails (e.g. quota exceeded or disk failure), this method throws
   * `StorageRecoveryError`. Recovery is immediately aborted, ensuring the original corrupted
   * storage key is NEVER overwritten or destroyed.
   */
  private preserveCorruptedBackup(rawCorruptedData: string): string {
    const backupKey = this.generateBackupKey();
    try {
      this.driver.setItem(backupKey, rawCorruptedData);
      return backupKey;
    } catch (backupError) {
      throw new StorageRecoveryError(
        `[MockDatabase] Critical recovery failure: Unable to write corrupted payload backup to "${backupKey}". Halting recovery to prevent irreversible data loss. Original corrupted data remains preserved in "${this.storageKey}".`,
        backupError
      );
    }
  }

  /**
   * Persists a database state snapshot to the storage driver.
   * Throws StorageQuotaError or StorageWriteError if the driver cannot save.
   */
  private persist(state: MockDatabaseState): void {
    this.driver.setItem(this.storageKey, JSON.stringify(state));
  }

  /**
   * Returns a deep clone of the current in-memory database state.
   */
  getState(): MockDatabaseState {
    return JSON.parse(JSON.stringify(this.state));
  }

  /**
   * Executes an atomic mutation against a draft copy of the database.
   *
   * Transactional Guarantees:
   * 1. Mutator runs against a deep clone.
   * 2. Draft is checked against comprehensive schema and referential integrity validations.
   *    If validation fails, DatabaseIntegrityError is thrown and in-memory state is NOT modified.
   * 3. Driver persist is attempted. If persistence throws (e.g. StorageQuotaError), in-memory
   *    state remains completely unchanged, and the storage error is re-thrown to the caller.
   * 4. Only after successful persistence is in-memory state committed.
   */
  mutate(mutator: (draft: MockDatabaseState) => void): MockDatabaseState {
    const draft: MockDatabaseState = JSON.parse(JSON.stringify(this.state));
    mutator(draft);

    const validation = validateDatabaseState(draft);
    if (!validation.isValid) {
      throw new DatabaseIntegrityError(
        `[MockDatabase] Mutation rejected: Resulting state violates database integrity. ${validation.errors.join(
          ' | '
        )}`,
        validation.errors
      );
    }

    // Attempt persistence before committing to in-memory state
    this.persist(draft);

    // Persistence succeeded: commit state
    this.state = draft;
    return this.getState();
  }

  /**
   * Explicitly resets storage back to clean deterministic seed fixtures.
   */
  resetToSeed(): MockDatabaseState {
    const freshSeed = createInitialSeedData();
    this.persist(freshSeed);
    this.state = freshSeed;
    return this.getState();
  }

  /**
   * Removes storage key from the driver and resets in-memory state to clean seed data.
   */
  clear(): void {
    this.driver.removeItem(this.storageKey);
    this.state = createInitialSeedData();
  }

  /* -------------------------------------------------------------------------- */
  /* User-Scoped Domain Accessors (Strict Multi-User Isolation)                 */
  /* -------------------------------------------------------------------------- */

  getNotes(ownerId: string): Note[] {
    return this.state.notes
      .filter((note) => note.owner_id === ownerId)
      .map((note) => ({ ...note }));
  }

  getNoteById(ownerId: string, noteId: string): Note | null {
    const note = this.state.notes.find(
      (n) => n.id === noteId && n.owner_id === ownerId
    );
    return note ? { ...note } : null;
  }

  getCategories(ownerId: string): Category[] {
    return this.state.categories
      .filter((cat) => cat.owner_id === ownerId)
      .map((cat) => ({ ...cat }));
  }

  getCategoryById(ownerId: string, categoryId: string): Category | null {
    const cat = this.state.categories.find(
      (c) => c.id === categoryId && c.owner_id === ownerId
    );
    return cat ? { ...cat } : null;
  }

  getTags(ownerId: string): Tag[] {
    return this.state.tags
      .filter((tag) => tag.owner_id === ownerId)
      .map((tag) => ({ ...tag }));
  }

  getTagById(ownerId: string, tagId: string): Tag | null {
    const tag = this.state.tags.find(
      (t) => t.id === tagId && t.owner_id === ownerId
    );
    return tag ? { ...tag } : null;
  }

  getNoteTags(noteIds: string[]): NoteTag[] {
    const noteIdSet = new Set(noteIds);
    return this.state.note_tags
      .filter((nt) => noteIdSet.has(nt.note_id))
      .map((nt) => ({ ...nt }));
  }

  getChecklistItems(ownerId: string, noteId?: string): ChecklistItem[] {
    return this.state.checklist_items
      .filter((item) => {
        if (item.owner_id !== ownerId) return false;
        if (noteId !== undefined && item.note_id !== noteId) return false;
        return true;
      })
      .map((item) => ({ ...item }));
  }

  getChecklistItemById(ownerId: string, itemId: string): ChecklistItem | null {
    const item = this.state.checklist_items.find(
      (ci) => ci.id === itemId && ci.owner_id === ownerId
    );
    return item ? { ...item } : null;
  }
}
