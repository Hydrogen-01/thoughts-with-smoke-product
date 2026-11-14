/**
 * Storage driver abstraction and status reporting for Thoughts with Smoke.
 * Decouples the mock database layer from direct browser localStorage access,
 * enabling pluggable storage implementations (browser localStorage, in-memory test driver)
 * while providing explicit transparency about persistence capabilities and write statuses.
 */

export type StorageMode = 'persistent' | 'memory';

/**
 * Universal key prefix for all entries owned and managed by Thoughts with Smoke.
 * Protects foreign or unrelated origin storage keys (e.g. vite-ui-theme) from being cleared.
 */
export const APPLICATION_STORAGE_PREFIX = 'thoughts-with-smoke:';

/**
 * Diagnostic status reporting for active storage driver instances.
 */
export interface StorageStatus {
  /**
   * Active operational mode.
   * 'persistent' indicates data survives browser page reloads.
   * 'memory' indicates data is held in volatile memory only.
   */
  mode: StorageMode;

  /**
   * Whether the active driver commits to durable, persistent storage.
   */
  isPersistent: boolean;

  /**
   * Indicates whether the underlying storage quota has been breached.
   */
  quotaExceeded?: boolean;

  /**
   * Details of the last encountered storage driver error, if any.
   */
  lastError?: Error | null;
}

export interface StorageDriver {
  /**
   * Indicates whether this driver persists data across browser reloads.
   */
  readonly isPersistent: boolean;

  /**
   * Retrieves the current diagnostic operational status of the driver.
   */
  getStatus(): StorageStatus;

  /**
   * Retrieves an item from storage by key.
   * Returns null if key does not exist.
   *
   * In persistent mode: Throws StorageError if the underlying persistent storage read fails (e.g. SecurityError).
   */
  getItem(key: string): string | null;

  /**
   * Stores a key-value pair in storage.
   *
   * In persistent mode: Throws StorageQuotaError or StorageWriteError on failure.
   * A persistent write must NEVER silently fail or silently redirect to memory while reporting success.
   */
  setItem(key: string, value: string): void;

  /**
   * Removes an item from storage by key.
   */
  removeItem(key: string): void;

  /**
   * Clears application-owned entries managed by this driver.
   * Never calls global localStorage.clear() and preserves unrelated keys (e.g. vite-ui-theme).
   */
  clear(): void;
}
