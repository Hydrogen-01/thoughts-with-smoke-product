/**
 * API Client Factory Test Suite
 *
 * Verifies multi-dimensional caching, storage normalization, custom client preservation,
 * selective invalidation on auth reset (FAC-1..8, FAC-6B, OBS-5, OBS-6), and unsupported mode rejection.
 */

import { describe, it, expect, beforeEach } from 'vitest';
import {
  getApiClient,
  createApiClient,
  resetApiClientCache,
  evictApiClientByAuthClient,
  UnsupportedApiModeError,
} from '../api-client.factory';
import {
  getAuthClient,
  createAuthClient,
  resetAuthClientCache,
} from '../../auth/auth-client.factory';
import { MockDatabase } from '../storage/mock-database';
import { MemoryStorageDriver } from '../storage/memory-storage-driver';

describe('API Client Factory Suite', () => {
  beforeEach(() => {
    resetApiClientCache();
    resetAuthClientCache();
  });

  it('FAC-1: reuses singleton instance for identical effective identities', () => {
    const c1 = getApiClient();
    const c2 = getApiClient({});
    expect(c1).toBe(c2);
  });

  it('FAC-2: creates distinct instance on meaningful dimension change (latency)', () => {
    const c1 = getApiClient({ latencyMs: 50 });
    const c2 = getApiClient({ latencyMs: 0 });
    expect(c1).not.toBe(c2);
  });

  it('FAC-3: normalizes storageDriver when database is explicitly supplied', () => {
    const db = new MockDatabase();
    const s1 = new MemoryStorageDriver();
    const s2 = new MemoryStorageDriver();

    const c1 = getApiClient({ database: db, storageDriver: s1 });
    const c2 = getApiClient({ database: db, storageDriver: s2 });

    expect(c1).toBe(c2);
  });

  it('FAC-4: isolates instances by storageDriver when database is omitted', () => {
    const s1 = new MemoryStorageDriver();
    const s2 = new MemoryStorageDriver();

    const c1 = getApiClient({ storageDriver: s1 });
    const c2 = getApiClient({ storageDriver: s2 });

    expect(c1).not.toBe(c2);
  });

  it('FAC-5: produces ApiClient wired to new default AuthClient after resetAuthClientCache', () => {
    const initialDefaultAuth = getAuthClient();
    const initialApi = getApiClient();

    resetAuthClientCache();

    const newDefaultAuth = getAuthClient();
    const newApi = getApiClient();

    expect(newDefaultAuth).not.toBe(initialDefaultAuth);
    expect(newApi).not.toBe(initialApi);
  });

  it('FAC-6 & OBS-5: preserves ApiClient with custom injected AuthClient on resetAuthClientCache', () => {
    const customAuth = createAuthClient();
    const customApi1 = getApiClient({ authClient: customAuth });

    resetAuthClientCache();

    const customApi2 = getApiClient({ authClient: customAuth });
    expect(customApi2).toBe(customApi1);
  });

  it('FAC-6B: evictApiClientByAuthClient returns exact count of evicted individual instances', () => {
    const customAuth = createAuthClient();
    getApiClient({ authClient: customAuth, latencyMs: 0 });
    getApiClient({ authClient: customAuth, latencyMs: 10 });
    getApiClient({ authClient: customAuth, latencyMs: 20 });

    const evictedCount = evictApiClientByAuthClient(customAuth);
    expect(evictedCount).toBe(3);

    // Subsequent eviction for the same client finds 0
    expect(evictApiClientByAuthClient(customAuth)).toBe(0);
  });

  it('FAC-7: throws UnsupportedApiModeError when mode is http', () => {
    expect(() => getApiClient({ mode: 'http' })).toThrow(UnsupportedApiModeError);
    expect(() => createApiClient({ mode: 'http' })).toThrow(UnsupportedApiModeError);
  });

  it('OBS-6: prunes empty trie branches when all client instances under a key are evicted', () => {
    const customAuth = createAuthClient();
    getApiClient({ authClient: customAuth });

    const count = evictApiClientByAuthClient(customAuth);
    expect(count).toBe(1);

    // Calling evict again verifies branch was cleanly removed
    expect(evictApiClientByAuthClient(customAuth)).toBe(0);
  });

  it('createApiClient always returns a new, independent instance', () => {
    const c1 = createApiClient();
    const c2 = createApiClient();
    expect(c1).not.toBe(c2);
  });
});
