/**
 * Storage and mock database error definitions for Thoughts with Smoke.
 */

/**
 * Base error for storage layer operations.
 */
export class StorageError extends Error {
  constructor(message: string, public readonly cause?: unknown) {
    super(message);
    this.name = 'StorageError';
  }
}

/**
 * Thrown when an underlying persistent storage driver encounters an unexpected write failure.
 */
export class StorageWriteError extends StorageError {
  constructor(message: string, cause?: unknown) {
    super(message, cause);
    this.name = 'StorageWriteError';
  }
}

/**
 * Thrown when an underlying persistent storage driver exceeds its allocation quota (QuotaExceededError).
 * Signals that data could not be saved to disk/localStorage.
 */
export class StorageQuotaError extends StorageWriteError {
  constructor(message: string, cause?: unknown) {
    super(message, cause);
    this.name = 'StorageQuotaError';
  }
}

/**
 * Thrown when stored mock database data has a schema version newer than or incompatible with
 * the currently running client application.
 *
 * Crucial guarantee: This error signals that storage was NOT modified or overwritten,
 * protecting future/user data from destructive resets.
 */
export class UnsupportedSchemaVersionError extends StorageError {
  constructor(
    message: string,
    public readonly foundVersion: unknown,
    public readonly supportedVersion: number
  ) {
    super(message);
    this.name = 'UnsupportedSchemaVersionError';
  }
}

/**
 * Thrown when an unrecoverable failure occurs while attempting storage recovery
 * (for example, when archiving a corrupted payload to a backup key fails).
 * Ensures that corrupted data is never silently overwritten without an intact backup.
 */
export class StorageRecoveryError extends StorageError {
  constructor(message: string, cause?: unknown) {
    super(message, cause);
    this.name = 'StorageRecoveryError';
  }
}

/**
 * Thrown when a mutation results in state that violates relational or schema integrity constraints
 * (e.g. cross-user associations, invalid UUIDs, or checklist items attached to text notes).
 */
export class DatabaseIntegrityError extends StorageError {
  constructor(message: string, public readonly validationErrors?: string[]) {
    super(message);
    this.name = 'DatabaseIntegrityError';
  }
}
