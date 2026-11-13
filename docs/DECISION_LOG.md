# Decision Log — Thoughts with Smoke

This log records major technical and architectural decisions made throughout the project lifecycle.

---

## Decision 001: Frontend Build Tooling and Design System Architecture
* **Date:** 2026-11-14
* **Status:** Approved & Implemented (Task A.1)
* **Context:**
  The project requires a fast, modular, type-safe, and calm editorial interface following the "Thoughts with Smoke" design guidelines with zero coupling to backend implementations during Stage A.
* **Decision:**
  1. Selected **Vite + React 18 + TypeScript** with standard project configuration.
  2. Selected **Tailwind CSS v3** coupled with `@radix-ui` unstyled primitives following shadcn/ui conventions (`class-variance-authority`, `clsx`, `tailwind-merge`).
  3. Established official brand tokens:
     - Orange: `#F48037` (`--primary`, key accents, active states)
     - Light: `#F2F3F4` (`--background` in light mode)
     - Grey: `#5E6064` (`--muted-foreground`, borders, subtle details)
     - Charcoal: `#212121` (`--foreground` in light mode, `--background` in dark mode)
  4. Enforced strict separation between UI primitives and business logic.
* **Consequences:**
  - Fast builds (HMR < 100ms, production build ~2.2s).
  - High accessibility (WAI-ARIA compliant Dialogs, Dropdowns, Tooltips, keyboard focus rings).
  - Ready for mock API adapter layer in Task A.2 without rework.

---

## Decision 002: Separation of Authentication Client, Typed Domain ApiClient, and Enriched Read-Models
* **Date:** 2026-11-14
* **Status:** Approved & Implemented (Task A.2.2)
* **Context:**
  To guarantee that Track B can replace the FastAPI backend without altering frontend components or leaking Supabase client operations into domain queries, the client-side data access layer required strict separation of concerns.
* **Decision:**
  1. Separated authentication (`AuthClient` in `src/lib/auth/`) from business domain operations (`ApiClient` in `src/lib/api/`).
  2. Defined canonical domain models (`Note`, `Category`, `Tag`, `ChecklistItem`) matching `docs/DATABASE_AND_API.md` verbatim (including omitting `updated_at` on `Tag`).
  3. Defined `NoteWithRelations` as a dedicated read-model extension for enriched views carrying joined category, tags, and checklist items.
  4. Reconciled all MVP operations into `docs/DATABASE_AND_API.md`: permanent deletion (`DELETE /api/v1/notes/{id}/permanent`), tag update (`PATCH /api/v1/tags/{id}`), note-tag associations (`POST/DELETE /api/v1/notes/{id}/tags/{tag_id}`), and checklist operations (`GET .../checklist-items`, `POST .../reorder`).
  5. Refined `AuthClient.signUpWithPassword` to return `SignUpResult` (`{ user: AuthUser; session: AuthSession | null }`), safely supporting Supabase Auth email confirmation semantics.
  6. Refined `ApiError` hierarchy with dedicated `CancellationError`, sanitization of validation details (redacting sensitive fields), safe network failure detection, and diagnostic payload encapsulation.
* **Consequences:**
  - UI components interact with domain entities without dependency on auth provider implementation details.
  - Supabase Auth email confirmation flow is natively supported.
  - Intentional request cancellations (e.g. debounced autosave) are distinguished from network failures.
  - Canonical database column definitions and API routes remain pristine and Track B compatible.

---

## Decision 003: Storage Driver Abstraction, Transparent Persistence Status, and Deterministic Seed Database
* **Date:** 2026-11-14
* **Status:** Implemented (Task A.2.3 Review Correction Round)
* **Context:**
  The mock API adapter layer requires a robust client-side storage foundation that:
  - Distinguishes persistent storage from temporary memory storage with explicit status reporting (`getStatus()`).
  - Surfaces persistent write failures (`QuotaExceededError`, disk I/O errors) immediately to callers rather than silently falling back to memory and reporting false success.
  - Uses a versioned storage key (`thoughts-with-smoke:mock-db:v1`) to prevent schema conflicts.
  - Never destructively resets storage when encountering an unsupported newer schema (halts without overwriting).
  - Preserves raw corrupted payloads to a backup key (`${key}:corrupted-backup`) before recovering.
  - Provides deterministic, reproducible seed data for documented demo users (Elena Rostova and Marcus Vance).
  - Enforces transactional atomic mutations with rollback upon validation or persistence failure.
  - Prevents UI components from accessing `localStorage` directly for domain data.
* **Decision:**
  1. Introduced `StorageDriver` interface with `isPersistent`, `getStatus()`, `getItem`, `setItem`, `removeItem`, and `clear`.
  2. Implemented `MemoryStorageDriver` using internal `Map<string, string>` reporting `mode: 'memory'`, `isPersistent: false`.
  3. Implemented `LocalStorageDriver` with explicit status reporting. In persistent mode, write failures throw typed `StorageQuotaError` or `StorageWriteError` without silent swallowing. Memory fallback is restricted to explicit unsupported-environment startup modes.
  4. Established `MockDatabaseState` schema with comprehensive field validation, UUID/ISO timestamp format checking, and referential integrity enforcement (`isValidDatabaseState`, `validateDatabaseState`).
  5. Implemented `createInitialSeedData()` factory generating deep-cloned, deterministic domain fixtures for demo users Elena Rostova (`00000000-0000-0000-0000-000000000001`) and Marcus Vance (`00000000-0000-0000-0000-000000000002`).
  6. Implemented `MockDatabase` manager with safe non-destructive initialization, corrupted JSON backup preservation, unsupported newer schema preservation (`UnsupportedSchemaVersionError`), atomic mutations with rollback, and owner-scoped query accessors.
  7. Documented complete persistence architecture in `docs/STORAGE_ARCHITECTURE.md`.
* **Consequences:**
  - UI components and API callers receive immediate transparency on storage failures (no silent data loss).
  - Test suites execute rapidly in memory with full isolation.
  - Newer or incompatible schemas are protected from catastrophic overwrites.
  - Transactional rollback guarantees in-memory database consistency when storage operations fail.
  - Multi-user isolation is enforced at the database layer prior to API adapter handling.

---

## Decision 004: Mock API Adapter, Authentication Client, and Information Leak Prevention
* **Date:** 2026-11-14
* **Status:** Approved & Implemented (Task A.2.4)
* **Context:**
  The frontend requires a complete, deterministic reference implementation of `ApiClient`, `AuthClient`, and `HealthClient` for Track A development and testing, without coupling to live backend infrastructure or Supabase services.
* **Decision:**
  1. Implemented `MockAuthClient` implementing `AuthClient` and `MockAuthTestControls`:
     - Strictly separates mock credentials and tokens from production auth (`mock-access-token-*`).
     - Preconfigures demo accounts Elena Rostova (`00000000-0000-0000-0000-000000000001`) and Marcus Vance (`00000000-0000-0000-0000-000000000002`).
     - Persists dynamically registered mock users under `thoughts-with-smoke:mock-auth-users:v1` and active session under `thoughts-with-smoke:mock-auth-session:v1` via `StorageDriver`, ensuring dynamic users and sessions survive page reloads.
     - Implements `onAuthStateChange` subscription pattern with idempotent unsubscribe functions.
  2. Implemented `MockApiAdapter` implementing `ApiClient` backed by `MockDatabase` and `AuthClient`:
     - Every user-scoped operation derives `owner_id` strictly from the authenticated session; client-provided `owner_id` is never accepted or trusted.
     - Enforces strict multi-user isolation: attempts to access, mutate, or associate foreign resources owned by another user return `404 NotFoundError` (never `403` or revealing existence).
     - Full notes CRUD: text and checklist types, title normalization for empty input ("Untitled Note"), soft deletion, trash recovery, and permanent purge cascading to note_tags and checklist items.
     - Deterministic keyset pagination ordering by `(updated_at DESC, id DESC)` with Base64 cursor `{ t, id }`, documenting that concurrent mutations between requests may shift items across subsequent pages.
     - Categories and tags management with unique name constraints per owner (`409 ConflictError`) and cascading association cleanups on deletion.
     - Checklist items management and reordering.
  3. Implemented `MockHealthClient` implementing `HealthClient`, returning documented `{ status: 'ok', timestamp }`.
* **Consequences:**
  - Track A UI development proceeds against a fully functional, type-safe API adapter with zero backend dependencies.
  - Multi-user boundaries and authorization rules are verified prior to backend development.
  - Keyset pagination and search filtering semantics match the frozen API specification.
