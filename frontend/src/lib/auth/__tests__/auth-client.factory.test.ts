/**
 * Auth Client Factory Test Suite
 *
 * Verifies singleton reuse, dimension-based caching, independent instances,
 * unsupported mode rejection, and cache reset observer lifecycle (OBS-1..4).
 */

import { describe, it, expect, beforeEach } from 'vitest';
import {
  getAuthClient,
  createAuthClient,
  resetAuthClientCache,
  registerAuthClientCacheResetListener,
  UnsupportedAuthModeError,
} from '../auth-client.factory';
import { MemoryStorageDriver } from '../../api/storage/memory-storage-driver';

describe('Auth Client Factory Suite', () => {
  beforeEach(() => {
    resetAuthClientCache();
  });

  it('FAC-1: reuses singleton instance for default configuration', () => {
    const c1 = getAuthClient();
    const c2 = getAuthClient({});
    expect(c1).toBe(c2);
  });

  it('FAC-2: creates distinct instances when meaningful dimensions differ', () => {
    const c1 = getAuthClient({ defaultUserId: 'user-a' });
    const c2 = getAuthClient({ defaultUserId: 'user-b' });
    const c3 = getAuthClient({ requireEmailConfirmation: true });

    expect(c1).not.toBe(c2);
    expect(c1).not.toBe(c3);
  });

  it('FAC-2B: creates distinct instances for distinct storage drivers', () => {
    const s1 = new MemoryStorageDriver();
    const s2 = new MemoryStorageDriver();

    const c1 = getAuthClient({ storageDriver: s1 });
    const c2 = getAuthClient({ storageDriver: s2 });

    expect(c1).not.toBe(c2);
  });

  it('FAC-8: throws UnsupportedAuthModeError when mode is supabase', () => {
    expect(() => getAuthClient({ mode: 'supabase' })).toThrow(UnsupportedAuthModeError);
    expect(() => createAuthClient({ mode: 'supabase' })).toThrow(UnsupportedAuthModeError);
  });

  it('createAuthClient always returns a new, independent instance', () => {
    const c1 = createAuthClient();
    const c2 = createAuthClient();
    expect(c1).not.toBe(c2);
  });

  it('resetAuthClientCache clears cached instances so next call produces new instance', () => {
    const c1 = getAuthClient();
    resetAuthClientCache();
    const c2 = getAuthClient();
    expect(c1).not.toBe(c2);
  });
});

describe('Auth Client Factory Observer Lifecycle Suite', () => {
  beforeEach(() => {
    resetAuthClientCache();
  });

  it('OBS-1: invokes registered listener exactly once on resetAuthClientCache', () => {
    let callCount = 0;
    const unsubscribe = registerAuthClientCacheResetListener(() => {
      callCount++;
    });

    try {
      expect(callCount).toBe(0);
      resetAuthClientCache();
      expect(callCount).toBe(1);
    } finally {
      unsubscribe();
    }
  });

  it('OBS-2: unregisters listener cleanly via returned unsubscribe function', () => {
    let callCount = 0;
    const unsubscribe = registerAuthClientCacheResetListener(() => {
      callCount++;
    });

    unsubscribe();
    resetAuthClientCache();
    expect(callCount).toBe(0);
  });

  it('OBS-3: executes multiple listeners in registration order', () => {
    const order: number[] = [];
    const u1 = registerAuthClientCacheResetListener(() => order.push(1));
    const u2 = registerAuthClientCacheResetListener(() => order.push(2));
    const u3 = registerAuthClientCacheResetListener(() => order.push(3));

    try {
      resetAuthClientCache();
      expect(order).toEqual([1, 2, 3]);
    } finally {
      u1();
      u2();
      u3();
    }
  });

  it('OBS-4: isolates throwing listener so remaining listeners still execute', () => {
    const order: number[] = [];
    const u1 = registerAuthClientCacheResetListener(() => {
      order.push(1);
      throw new Error('Hostile observer crashed!');
    });
    const u2 = registerAuthClientCacheResetListener(() => order.push(2));

    try {
      expect(() => resetAuthClientCache()).not.toThrow();
      expect(order).toEqual([1, 2]);
    } finally {
      u1();
      u2();
    }
  });
});
