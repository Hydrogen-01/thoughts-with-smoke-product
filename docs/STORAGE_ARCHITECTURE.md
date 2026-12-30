# Storage Architecture & Persistence Foundation

## 1. Overview & Purpose

Thoughts with Smoke is an intentional, calm personal knowledge curation platform. Stage A establishes the frontend foundation and mock API architecture before handing off frozen contracts to Track B.

To guarantee that the frontend remains completely decoupled from any specific backend implementation without losing user data or compromising testability, data storage is abstracted behind a typed driver boundary.

UI components and application pages **never access `window.localStorage` directly for domain data**. All domain queries and mutations route through the mock database layer (`MockDatabase`), which enforces:
- Explicit persistence reporting and transparent failure surfacing.
- Versioned schema validation and non-destructive data loading.
- Protection against destructive resets when encountering unsupported newer schemas.
- Non-destructive archiving of corrupted raw payloads to guaranteed-unique backup keys before recovery.
- Immediate recovery halt via `StorageRecoveryError` if writing a backup fails, preserving the original corrupted key.
- Scoped clear semantics that never wipe unrelated origin keys (such as `vite-ui-theme`).
- Transactional atomic mutations with rollback upon validation or persistence failure.
- Strict multi-user data isolation between authenticated demo users.

---

## 2. Storage Driver Abstraction

The storage abstraction is defined by the `StorageDriver` interface in `frontend/src/lib/api/storage/storage-driver.interface.ts`:

```typescript
export type StorageMode = 'persistent' | 'memory';

export const APPLICATION_STORAGE_PREFIX = 'thoughts-with-smoke:';

export interface StorageStatus {
  mode: StorageMode;
  isPersistent: boolean;
  quotaExceeded?: boolean;
  lastError?: Error | null;
}

export interface StorageDriver {
  readonly isPersistent: boolean;
  getStatus(): StorageStatus;
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
  clear(): void;
}
```

### Implementations

### A. `LocalStorageDriver`
- **Primary Target:** Browser `window.localStorage`.
- **Mode:** `persistent` (`isPersistent: true`).
- **Persistence Guarantees:**
  - Persistent writes **never fail silently**. If `storage.setItem` throws `QuotaExceededError` or disk write failures, the driver immediately surfaces the failure to the caller by throwing `StorageQuotaError` or `StorageWriteError`.
  - It **never silently swallows errors or redirects writes to volatile memory while reporting success**.
  - **Scoped Clear:** `clear()` removes only keys starting with `APPLICATION_STORAGE_PREFIX` (`'thoughts-with-smoke:'`). It never calls global `localStorage.clear()`, preserving `vite-ui-theme` and all other unrelated keys on the origin.
  - **Collision-Safe Probe:** Storage write probing uses a unique timestamped key (`__tws_probe_<timestamp>_<random>__`), preventing accidental collision with or deletion of existing application data.
  - Operates in explicit temporary `memory` fallback mode only when constructed in an unsupported environment (SSR/Node) or when browser storage is completely blocked at startup by strict privacy policies, logging an explicit diagnostic warning and reporting `isPersistent: false`.

### B. `MemoryStorageDriver`
- **Target:** Volatile in-memory `Map<string, string>`.
- **Mode:** `memory` (`isPersistent: false`).
- **Use Cases:** Fast, fully isolated automated tests in Vitest; ephemeral development sessions.
- **Guarantees:** Zero cross-test state leakage; independent store instances.

---

## 3. Persistence Status Reporting

The application communicates its active persistence state via `getStatus()`, enabling future UI indicators to warn the user if storage quota is exhausted or if running in an ephemeral session:

- `mode`: `'persistent' | 'memory'`
- `isPersistent`: `boolean` (indicates whether writes survive page reloads)
- `quotaExceeded`: `boolean` (true if `QuotaExceededError` was breached)
- `lastError`: `Error | null` (last captured storage exception)

---

## 4. Schema Versioning & Storage Keys

- **Storage Key:** `thoughts-with-smoke:mock-db:v1`
- **Active Schema Version:** `CURRENT_SCHEMA_VERSION = 1`
- **State Structure:**
  ```typescript
  export interface MockDatabaseState {
    version: number;
    notes: Note[];
    categories: Category[];
    tags: Tag[];
    note_tags: NoteTag[];
    checklist_items: ChecklistItem[];
  }
  ```

---

## 5. Non-Destructive Loading & Recovery Behavior

When `MockDatabase` initializes, it evaluates existing storage data according to strict data-preservation rules:

| Condition | Storage Payload | Action Taken | Data Loss Prevention |
| :--- | :--- | :--- | :--- |
| **Missing Storage** | `null` or empty string | Initializes deterministic seed data and saves to driver. | Normal initial run. |
| **Valid Current Schema** | Valid JSON, `version === 1`, passes integrity checks | Loads data intact into memory. | **Zero changes** to existing user data. |
| **Corrupted JSON** | Unparseable malformed string | Archives raw string to unique key `${key}:corrupted-backup:<timestamp>-<suffix>`. If backup succeeds, logs warning and seeds database. | Raw corrupted payload preserved non-destructively. |
| **Backup Write Failure** | Storage full during corrupted payload archive | Throws `StorageRecoveryError` immediately and halts. | **Halts recovery without writing seed data.** Original corrupted key preserved untouched. |
| **Unsupported Newer Schema** | `version > 1` | Throws `UnsupportedSchemaVersionError` immediately and halts. | **Storage is untouched.** Prevents catastrophic overwrite. |
| **Unsupported Older Schema** | `version < 1` | Throws `UnsupportedSchemaVersionError` without overwriting. | Prevents overwrite when no migration exists. |
| **Invalid Database Structure** | Fails schema or relational validation | Archives raw string to unique backup key before recovery. | Raw payload preserved non-destructively. |

### Corrupted Backup Naming Convention & Recovery
- **Key Pattern:** `${storageKey}:corrupted-backup:<ISO-timestamp>-<random-suffix>`
  - Example: `thoughts-with-smoke:mock-db:v1:corrupted-backup:2026-11-14T01-53-00-123Z-a1b2c3d`
- **Non-Destructive Guarantee:** Successive corruption events generate unique timestamped keys with random suffixes, ensuring earlier backups are never overwritten.
- **Manual / Forensic Recovery:** Users or administrators can inspect `localStorage` for keys starting with `${storageKey}:corrupted-backup:`, extract the raw JSON or text content, and recover user notes without data loss.

### Migration Policy
1. When schema revisions occur in future milestones (e.g. v1 to v2), dedicated, unidirectional, tested migration functions must be registered.
2. Older schemas must run a specific migration only when a verified migration path exists.
3. If no migration path is registered, the database **never** overwrites user data with seed data.

---

## 6. Atomic Mutation Semantics

All database updates pass through `MockDatabase.mutate()` using a transactional draft pattern:

```typescript
db.mutate((draft) => {
  // modify draft collections
});
```

### Transaction Lifecycle:
1. **Isolation:** The mutator executes against a deep clone of the current in-memory state.
2. **Integrity Validation:** The draft is validated against `validateDatabaseState(draft)`.
   - If validation fails, `DatabaseIntegrityError` is thrown with specific violation messages, and in-memory state is **not modified**.
3. **Persist Phase:** The driver attempts `persist(draft)`.
   - If persistence throws `StorageQuotaError` or `StorageWriteError`, in-memory state **remains completely unchanged** (rolls back to previous state), and the exception is re-thrown to the caller.
4. **Commit Phase:** Only upon successful driver persistence is `this.state = draft` committed.

---

## 7. Multi-User Isolation & Demo User Identities

User identity is strictly anchored to immutable UUIDs. Display names and emails are descriptive attributes and are never used to infer identity.

### UUID Validation Specification
- `isValidUUID()` validates canonical 128-bit hexadecimal structural formatting (`8-4-4-4-12` hex characters, case-insensitive).
- It intentionally validates structural format rather than restricting to RFC 4122 v4 nibbles, thereby preserving the approved deterministic fixed demo IDs.

### Documented Demo Users
- **Elena Rostova:** `00000000-0000-0000-0000-000000000001`
  - Email: `elena.rostova@example.com`
  - Focus: Architecture, principles, deep work, active checklist items.
- **Marcus Vance:** `00000000-0000-0000-0000-000000000002`
  - Email: `marcus.vance@example.com`
  - Focus: Backend architecture, FastAPI handoff, verification checklist items.

### Isolation Guarantees:
- `getNotes(ownerId)`, `getCategories(ownerId)`, `getTags(ownerId)`, `getChecklistItems(ownerId)` strictly filter by `owner_id`.
- Single-entity lookups (`getNoteById`, `getCategoryById`, `getTagById`, `getChecklistItemById`) verify that the entity's `owner_id` matches the requester, returning `null` if ownership does not match.
- Relational integrity rules prevent cross-user associations:
  - Note categories must share `owner_id` with the note.
  - `note_tags` joins must connect notes and tags with matching `owner_id`.
  - Checklist items must share `owner_id` with their parent note.
  - Checklist items cannot be attached to `text` notes.

---

## 8. Testing Strategy

The storage layer is verified by Vitest unit tests in `src/lib/api/storage/__tests__/`:

1. **`storage-drivers.test.ts`:**
   - Verifies scoped `clear()` preserves `vite-ui-theme` and unrelated origin keys while removing application keys.
   - Verifies collision-safe probe prevents overwriting or removing user keys.
   - Verifies that `QuotaExceededError` throws typed `StorageQuotaError` and updates status without silent swallowing.
   - Verifies that persistent write failures throw `StorageWriteError`.
   - Verifies explicit status reporting (`mode`, `isPersistent`).
2. **`seed-data.test.ts`:**
   - Verifies determinism, deep-copy factory independence, and zero validation errors.
   - Verifies canonical `Tag` schema (no `updated_at`) and canonical `ChecklistItem` schema (`owner_id` present).
   - Verifies cross-collection referential integrity and multi-user isolation between demo users.
3. **`mock-database.test.ts`:**
   - Verifies seed data initialization on missing storage.
   - Verifies that valid existing data is preserved across re-initialization (no destructive resets).
   - Verifies that unsupported newer schemas throw `UnsupportedSchemaVersionError` and leave stored strings completely unchanged.
   - Verifies non-destructive corrupted backups: successive corruptions generate unique backup keys without overwriting previous backups.
   - Verifies that when backup preservation fails, recovery halts with `StorageRecoveryError` and leaves the original corrupted key untouched.
   - Verifies that mutation rollbacks occur when driver persistence fails (`StorageQuotaError`).
   - Verifies rejection of cross-user associations, invalid note types, and malformed UUIDs/timestamps.
