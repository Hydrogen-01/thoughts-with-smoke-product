import type { StorageDriver, StorageStatus } from './storage-driver.interface';

/**
 * Isolated in-memory storage driver.
 * Uses an internal Map<string, string> to provide zero-side-effect storage
 * for unit tests, ephemeral sessions, and fallback environments.
 *
 * Persistence status is explicitly marked as non-persistent (`isPersistent: false`).
 */
export class MemoryStorageDriver implements StorageDriver {
  readonly isPersistent = false;
  private readonly store: Map<string, string>;

  constructor(initialData?: Record<string, string>) {
    this.store = new Map<string, string>();
    if (initialData) {
      for (const [key, value] of Object.entries(initialData)) {
        this.store.set(key, value);
      }
    }
  }

  getStatus(): StorageStatus {
    return {
      mode: 'memory',
      isPersistent: false,
      quotaExceeded: false,
      lastError: null,
    };
  }

  getItem(key: string): string | null {
    return this.store.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.store.set(key, value);
  }

  removeItem(key: string): void {
    this.store.delete(key);
  }

  clear(): void {
    this.store.clear();
  }

  /**
   * Returns the count of keys currently stored.
   * Useful for test assertions without inspecting private properties.
   */
  get size(): number {
    return this.store.size;
  }

  /**
   * Returns a snapshot of all stored keys.
   */
  keys(): string[] {
    return Array.from(this.store.keys());
  }
}
