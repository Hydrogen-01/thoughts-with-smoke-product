import type { StorageDriver, StorageStatus, StorageMode } from './storage-driver.interface';
import { APPLICATION_STORAGE_PREFIX } from './storage-driver.interface';
import { MemoryStorageDriver } from './memory-storage-driver';
import { StorageQuotaError, StorageWriteError, StorageError } from './storage-errors';

/**
 * Browser localStorage driver with explicit persistence reporting.
 *
 * Persistence Guarantees:
 * 1. Persistent writes never fail silently. If `localStorage.setItem` throws (e.g. QuotaExceededError),
 *    the error is surfaced immediately to the caller as a typed `StorageQuotaError` or `StorageWriteError`.
 * 2. It will NEVER silently discard or redirect a user's write to volatile memory while reporting success.
 * 3. Scoped clear: `clear()` removes ONLY application-owned keys starting with `APPLICATION_STORAGE_PREFIX`
 *    ('thoughts-with-smoke:'). It never calls global `localStorage.clear()` and preserves unrelated keys
 *    such as `vite-ui-theme`.
 * 4. Collision-safe probe: Probing storage writable state verifies that the generated probe key does not
 *    already exist before writing, retrying if a collision occurs, preventing accidental overwriting or
 *    deletion of user data.
 * 5. Memory fallback is ONLY utilized when explicitly constructed for memory mode or when running
 *    in an unsupported environment (SSR/Node or browser where localStorage is blocked at startup),
 *    in which case `isPersistent` is false and diagnostic warnings are logged.
 */
export class LocalStorageDriver implements StorageDriver {
  readonly isPersistent: boolean;
  private readonly mode: StorageMode;
  private readonly storageTarget: Storage | null;
  private readonly memoryFallback: MemoryStorageDriver | null;
  private quotaExceeded: boolean = false;
  private lastError: Error | null = null;

  constructor(customStorage?: Storage, forceMemoryMode: boolean = false) {
    if (forceMemoryMode) {
      this.mode = 'memory';
      this.isPersistent = false;
      this.storageTarget = null;
      this.memoryFallback = new MemoryStorageDriver();
      return;
    }

    if (customStorage !== undefined) {
      this.storageTarget = customStorage;
      this.mode = 'persistent';
      this.isPersistent = true;
      this.memoryFallback = null;
      return;
    }

    // Attempt to resolve browser localStorage
    const resolved = this.resolveLocalStorage();
    if (resolved) {
      this.storageTarget = resolved;
      this.mode = 'persistent';
      this.isPersistent = true;
      this.memoryFallback = null;
    } else {
      // Inaccessible storage (e.g. Node/SSR or strict private browsing startup block)
      this.storageTarget = null;
      this.mode = 'memory';
      this.isPersistent = false;
      this.memoryFallback = new MemoryStorageDriver();
    }
  }

  /**
   * Safely probes storage writable state with guaranteed key uniqueness.
   * Checks whether the candidate probe key already exists before writing; retries if a collision occurs.
   * Ensures pre-existing data is never overwritten or removed.
   */
  static probeStorage(storage: Storage): boolean {
    try {
      let probeKey = '';
      let attempts = 0;
      const maxAttempts = 10;

      do {
        probeKey = `__tws_probe_${Date.now()}_${Math.random().toString(36).slice(2, 9)}__`;
        attempts++;
      } while (storage.getItem(probeKey) !== null && attempts < maxAttempts);

      if (storage.getItem(probeKey) !== null) {
        console.warn('[LocalStorageDriver] Unable to generate an unused storage probe key after maximum attempts.');
        return false;
      }

      storage.setItem(probeKey, 'ok');
      storage.removeItem(probeKey);
      return true;
    } catch {
      return false;
    }
  }

  private resolveLocalStorage(): Storage | null {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const isWritable = LocalStorageDriver.probeStorage(window.localStorage);
        if (isWritable) {
          return window.localStorage;
        }
        console.warn(
          '[LocalStorageDriver] Local storage probe failed or storage is unwritable. Operating in temporary memory fallback mode.'
        );
      }
    } catch (error) {
      console.warn(
        '[LocalStorageDriver] Local storage is inaccessible on startup. Operating in temporary memory fallback mode (data will NOT persist across reloads).',
        error
      );
    }
    return null;
  }

  /**
   * Diagnostic status reporting for active storage driver instances.
   */
  getStatus(): StorageStatus {
    return {
      mode: this.mode,
      isPersistent: this.isPersistent,
      quotaExceeded: this.quotaExceeded,
      lastError: this.lastError,
    };
  }

  getItem(key: string): string | null {
    if (this.mode === 'memory') {
      return this.memoryFallback!.getItem(key);
    }

    try {
      return this.storageTarget!.getItem(key);
    } catch (error) {
      this.lastError = error instanceof Error ? error : new Error(String(error));
      throw new StorageError(
        `[LocalStorageDriver] Failed to read key "${key}" from persistent storage.`,
        error
      );
    }
  }

  setItem(key: string, value: string): void {
    if (this.mode === 'memory') {
      this.memoryFallback!.setItem(key, value);
      return;
    }

    try {
      this.storageTarget!.setItem(key, value);
      this.lastError = null;
      this.quotaExceeded = false;
    } catch (error) {
      const isQuota = this.isQuotaError(error);
      this.quotaExceeded = isQuota;

      if (isQuota) {
        this.lastError = new StorageQuotaError(
          `[LocalStorageDriver] Quota exceeded while writing key "${key}". Data was NOT persisted.`,
          error
        );
        throw this.lastError;
      }

      this.lastError = new StorageWriteError(
        `[LocalStorageDriver] Persistent write failed for key "${key}".`,
        error
      );
      throw this.lastError;
    }
  }

  removeItem(key: string): void {
    if (this.mode === 'memory') {
      this.memoryFallback!.removeItem(key);
      return;
    }

    try {
      this.storageTarget!.removeItem(key);
    } catch (error) {
      this.lastError = error instanceof Error ? error : new Error(String(error));
      throw new StorageError(
        `[LocalStorageDriver] Failed to remove key "${key}" from persistent storage.`,
        error
      );
    }
  }

  /**
   * Clears application-owned entries from storage.
   *
   * Crucial safety guarantee: Never calls `storageTarget.clear()`.
   * Only keys matching `APPLICATION_STORAGE_PREFIX` ('thoughts-with-smoke:') are removed,
   * strictly preserving theme preferences (`vite-ui-theme`) and all other origin keys.
   */
  clear(): void {
    if (this.mode === 'memory') {
      this.memoryFallback!.clear();
      return;
    }

    try {
      const keysToRemove: string[] = [];
      const len = this.storageTarget!.length;
      for (let i = 0; i < len; i++) {
        const key = this.storageTarget!.key(i);
        if (key && key.startsWith(APPLICATION_STORAGE_PREFIX)) {
          keysToRemove.push(key);
        }
      }
      for (const key of keysToRemove) {
        this.storageTarget!.removeItem(key);
      }
    } catch (error) {
      this.lastError = error instanceof Error ? error : new Error(String(error));
      throw new StorageError(
        '[LocalStorageDriver] Failed to clear application storage keys.',
        error
      );
    }
  }

  private isQuotaError(error: unknown): boolean {
    if (!error || typeof error !== 'object') return false;
    const err = error as Record<string, unknown>;

    return (
      err.name === 'QuotaExceededError' ||
      err.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
      err.code === 22 ||
      err.code === 1014 ||
      (typeof err.message === 'string' &&
        err.message.toLowerCase().includes('quota'))
    );
  }
}
