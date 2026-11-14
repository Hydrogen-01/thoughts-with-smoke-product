import { describe, it, expect, vi } from 'vitest';
import { MemoryStorageDriver } from '../memory-storage-driver';
import { LocalStorageDriver } from '../local-storage-driver';
import { APPLICATION_STORAGE_PREFIX } from '../storage-driver.interface';
import { StorageQuotaError, StorageWriteError } from '../storage-errors';

describe('MemoryStorageDriver', () => {
  it('reports non-persistent memory status', () => {
    const driver = new MemoryStorageDriver();
    expect(driver.isPersistent).toBe(false);
    expect(driver.getStatus()).toEqual({
      mode: 'memory',
      isPersistent: false,
      quotaExceeded: false,
      lastError: null,
    });
  });

  it('initializes empty by default and reports size 0', () => {
    const driver = new MemoryStorageDriver();
    expect(driver.size).toBe(0);
    expect(driver.keys()).toEqual([]);
    expect(driver.getItem('any-key')).toBeNull();
  });

  it('can initialize with preloaded data', () => {
    const driver = new MemoryStorageDriver({ foo: 'bar', baz: 'qux' });
    expect(driver.size).toBe(2);
    expect(driver.getItem('foo')).toBe('bar');
    expect(driver.getItem('baz')).toBe('qux');
  });

  it('performs basic CRUD operations (get, set, remove, clear)', () => {
    const driver = new MemoryStorageDriver();

    driver.setItem('test-key', 'test-value');
    expect(driver.getItem('test-key')).toBe('test-value');
    expect(driver.size).toBe(1);
    expect(driver.keys()).toEqual(['test-key']);

    driver.setItem('test-key', 'updated-value');
    expect(driver.getItem('test-key')).toBe('updated-value');

    driver.removeItem('test-key');
    expect(driver.getItem('test-key')).toBeNull();
    expect(driver.size).toBe(0);

    driver.setItem('a', '1');
    driver.setItem('b', '2');
    expect(driver.size).toBe(2);

    driver.clear();
    expect(driver.size).toBe(0);
    expect(driver.getItem('a')).toBeNull();
    expect(driver.getItem('b')).toBeNull();
  });

  it('guarantees complete isolation between different driver instances', () => {
    const driverA = new MemoryStorageDriver();
    const driverB = new MemoryStorageDriver();

    driverA.setItem('shared-key', 'value-in-A');
    expect(driverA.getItem('shared-key')).toBe('value-in-A');
    expect(driverB.getItem('shared-key')).toBeNull();

    driverB.setItem('shared-key', 'value-in-B');
    expect(driverA.getItem('shared-key')).toBe('value-in-A');
    expect(driverB.getItem('shared-key')).toBe('value-in-B');

    driverA.clear();
    expect(driverA.getItem('shared-key')).toBeNull();
    expect(driverB.getItem('shared-key')).toBe('value-in-B');
  });
});

describe('LocalStorageDriver', () => {
  function createMockStorage(initialEntries?: Record<string, string>): Storage {
    const map = new Map<string, string>();
    if (initialEntries) {
      for (const [k, v] of Object.entries(initialEntries)) {
        map.set(k, v);
      }
    }
    return {
      get length() {
        return map.size;
      },
      key(index: number) {
        return Array.from(map.keys())[index] ?? null;
      },
      getItem(key: string) {
        return map.get(key) ?? null;
      },
      setItem(key: string, value: string) {
        map.set(key, value);
      },
      removeItem(key: string) {
        map.delete(key);
      },
      clear() {
        map.clear();
      },
    };
  }

  it('reports persistent status when initialized with working storage target', () => {
    const mockStorage = createMockStorage();
    const driver = new LocalStorageDriver(mockStorage);

    expect(driver.isPersistent).toBe(true);
    expect(driver.getStatus()).toEqual({
      mode: 'persistent',
      isPersistent: true,
      quotaExceeded: false,
      lastError: null,
    });
  });

  it('persists and retrieves entries via custom Storage target', () => {
    const mockStorage = createMockStorage();
    const driver = new LocalStorageDriver(mockStorage);

    driver.setItem('test-key', 'test-value');
    expect(driver.getItem('test-key')).toBe('test-value');
    expect(mockStorage.getItem('test-key')).toBe('test-value');

    driver.removeItem('test-key');
    expect(driver.getItem('test-key')).toBeNull();
    expect(mockStorage.getItem('test-key')).toBeNull();

    driver.setItem(`${APPLICATION_STORAGE_PREFIX}k1`, 'v1');
    driver.setItem(`${APPLICATION_STORAGE_PREFIX}k2`, 'v2');
    driver.clear();
    expect(driver.getItem(`${APPLICATION_STORAGE_PREFIX}k1`)).toBeNull();
    expect(mockStorage.getItem(`${APPLICATION_STORAGE_PREFIX}k1`)).toBeNull();
  });

  it('safeguard: clear() removes ONLY application-owned keys and strictly preserves unrelated keys (e.g. vite-ui-theme)', () => {
    const mockStorage = createMockStorage({
      [`${APPLICATION_STORAGE_PREFIX}db:v1`]: '{"version":1}',
      [`${APPLICATION_STORAGE_PREFIX}cache`]: 'cached-data',
      'vite-ui-theme': 'dark',
      'unrelated-origin-key': 'preserve-me',
    });

    const driver = new LocalStorageDriver(mockStorage);
    driver.clear();

    // Application keys must be removed
    expect(mockStorage.getItem(`${APPLICATION_STORAGE_PREFIX}db:v1`)).toBeNull();
    expect(mockStorage.getItem(`${APPLICATION_STORAGE_PREFIX}cache`)).toBeNull();

    // Foreign and origin-level keys MUST be preserved intact
    expect(mockStorage.getItem('vite-ui-theme')).toBe('dark');
    expect(mockStorage.getItem('unrelated-origin-key')).toBe('preserve-me');
  });

  it('safeguard: resolveLocalStorage uses collision-safe probe without overwriting existing data', () => {
    const mockStorage = createMockStorage({
      __tws_storage_probe__: 'legacy-probe-content-should-not-be-deleted',
    });

    const driver = new LocalStorageDriver(mockStorage);
    expect(driver.isPersistent).toBe(true);

    expect(mockStorage.getItem('__tws_storage_probe__')).toBe('legacy-probe-content-should-not-be-deleted');
  });

  it('safeguard: probeStorage deterministically retries when probe key collides with existing key', () => {
    const mockStorage = createMockStorage();
    const fixedTimestamp = 1700000000000;
    vi.spyOn(Date, 'now').mockReturnValue(fixedTimestamp);

    const suffix1 = (0.1).toString(36).slice(2, 9);
    const suffix2 = (0.2).toString(36).slice(2, 9);

    // Pre-populate colliding key using suffix1
    const collidingKey = `__tws_probe_${fixedTimestamp}_${suffix1}__`;
    mockStorage.setItem(collidingKey, 'critical-pre-existing-value');

    // First random returns 0.1 (producing suffix1, which collides), second returns 0.2 (producing suffix2, which is free)
    let callCount = 0;
    vi.spyOn(Math, 'random').mockImplementation(() => {
      callCount++;
      return callCount === 1 ? 0.1 : 0.2;
    });

    const success = LocalStorageDriver.probeStorage(mockStorage);

    expect(success).toBe(true);
    // Verifies retry loop occurred (2 calls to Math.random)
    expect(callCount).toBe(2);
    // Verifies the pre-existing colliding key was NOT overwritten or removed
    expect(mockStorage.getItem(collidingKey)).toBe('critical-pre-existing-value');
    // Verifies the second probe key was cleanly removed
    expect(mockStorage.getItem(`__tws_probe_${fixedTimestamp}_${suffix2}__`)).toBeNull();

    vi.restoreAllMocks();
  });

  it('throws StorageQuotaError and updates status when persistent storage quota is exceeded', () => {
    const quotaError = new Error('QuotaExceededError: DOM Exception 22');
    quotaError.name = 'QuotaExceededError';

    const throwingStorage: Storage = {
      length: 0,
      key: () => null,
      getItem: () => null,
      setItem: () => {
        throw quotaError;
      },
      removeItem: () => {},
      clear: () => {},
    };

    const driver = new LocalStorageDriver(throwingStorage);

    // Must NOT silently succeed or redirect to memory
    expect(() => {
      driver.setItem('large-item', 'payload');
    }).toThrow(StorageQuotaError);

    const status = driver.getStatus();
    expect(status.mode).toBe('persistent');
    expect(status.isPersistent).toBe(true);
    expect(status.quotaExceeded).toBe(true);
    expect(status.lastError).toBeInstanceOf(StorageQuotaError);
  });

  it('throws StorageWriteError on general persistent write failures without silent fallback', () => {
    const writeError = new Error('Disk I/O failure');

    const throwingStorage: Storage = {
      length: 0,
      key: () => null,
      getItem: () => null,
      setItem: () => {
        throw writeError;
      },
      removeItem: () => {},
      clear: () => {},
    };

    const driver = new LocalStorageDriver(throwingStorage);

    expect(() => {
      driver.setItem('failed-item', 'value');
    }).toThrow(StorageWriteError);

    const status = driver.getStatus();
    expect(status.quotaExceeded).toBe(false);
    expect(status.lastError).toBeInstanceOf(StorageWriteError);
  });

  it('communicates non-persistent memory mode when forced or when window is unavailable', () => {
    const memoryDriver = new LocalStorageDriver(undefined, true);
    expect(memoryDriver.isPersistent).toBe(false);
    expect(memoryDriver.getStatus().mode).toBe('memory');

    memoryDriver.setItem('ephemeral-key', 'temp-value');
    expect(memoryDriver.getItem('ephemeral-key')).toBe('temp-value');
    memoryDriver.removeItem('ephemeral-key');
    expect(memoryDriver.getItem('ephemeral-key')).toBeNull();
  });
});
