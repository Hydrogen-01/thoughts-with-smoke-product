/**
 * API Client Factory
 *
 * Implements deterministic multi-dimensional trie caching, instance lifecycle isolation,
 * selective cache invalidation on AuthClient reset, and unsupported mode enforcement.
 */

import type { ApiClient } from './client.interface';
import { MockApiAdapter } from './mock-api-adapter';
import { HttpApiAdapter } from './http-api-adapter';
import { MockDatabase } from './storage/mock-database';
import type { StorageDriver } from './storage/storage-driver.interface';
import type { AuthClient } from '../auth/auth-client.interface';
import {
  getAuthClient,
  registerAuthClientCacheResetListener,
} from '../auth/auth-client.factory';

export class UnsupportedApiModeError extends Error {
  constructor(mode: string) {
    super(
      `Unsupported api mode: '${mode}'. Provide 'baseUrl' when using 'http' mode, or use 'mock' mode.`
    );
    this.name = 'UnsupportedApiModeError';
  }
}

export interface ApiClientConfig {
  mode?: 'mock' | 'http';
  baseUrl?: string;
  apiPrefix?: string;
  database?: MockDatabase;
  storageDriver?: StorageDriver;
  authClient?: AuthClient;
  latencyMs?: number;
  simulatedLatencyMs?: number;
}

// Module-local sentinels for cache normalization (strictly acyclic)
const API_DEFAULT_DB_SENTINEL = Symbol('API_DEFAULT_DB');
const API_DEFAULT_STORAGE_SENTINEL = Symbol('API_DEFAULT_STORAGE');
const UNUSED_STORAGE_SENTINEL = Symbol('UNUSED_STORAGE');

// 5-level trie: mode -> database -> storageDriver -> authClient -> latencyMs -> ApiClient
type TrieLevel4 = Map<number, ApiClient>;
type TrieLevel3 = Map<AuthClient, TrieLevel4>;
type TrieLevel2 = Map<StorageDriver | symbol, TrieLevel3>;
type TrieLevel1 = Map<MockDatabase | symbol, TrieLevel2>;
type TrieLevel0 = Map<string, TrieLevel1>;

const apiClientTrie: TrieLevel0 = new Map();
let lastDefaultAuthClient: AuthClient | null = null;

// Register selective eviction listener on AuthClient factory reset
registerAuthClientCacheResetListener(() => {
  if (lastDefaultAuthClient) {
    evictApiClientByAuthClient(lastDefaultAuthClient);
    lastDefaultAuthClient = null;
  }
});

export function createApiClient(config?: ApiClientConfig): ApiClient {
  const mode = config?.mode ?? 'mock';
  if (mode === 'http') {
    if (!config?.baseUrl) {
      throw new UnsupportedApiModeError(mode);
    }
    const effectiveAuthClient = config.authClient ?? getAuthClient();
    return new HttpApiAdapter({
      baseUrl: config.baseUrl,
      apiPrefix: config.apiPrefix,
      authClient: effectiveAuthClient,
    });
  }
  if (mode !== 'mock') {
    throw new UnsupportedApiModeError(mode);
  }

  const effectiveAuthClient = config?.authClient ?? getAuthClient();
  const effectiveDatabase = config?.database ?? new MockDatabase(config?.storageDriver);
  const latency = config?.latencyMs ?? config?.simulatedLatencyMs ?? 0;

  return new MockApiAdapter({
    db: effectiveDatabase,
    authClient: effectiveAuthClient,
    latencyMs: latency,
  });
}

export function getApiClient(config?: ApiClientConfig): ApiClient {
  const mode = config?.mode ?? 'mock';
  if (mode === 'http') {
    if (!config?.baseUrl) {
      throw new UnsupportedApiModeError(mode);
    }
    const effectiveAuthClient = config.authClient ?? getAuthClient();
    const dbKey = `${config.baseUrl.replace(/\/+$/, '')}${config.apiPrefix ?? '/api/v1'}`;
    let l1 = apiClientTrie.get(mode);
    if (!l1) {
      l1 = new Map();
      apiClientTrie.set(mode, l1);
    }
    let l2 = l1.get(dbKey as unknown as symbol);
    if (!l2) {
      l2 = new Map();
      l1.set(dbKey as unknown as symbol, l2);
    }
    let l3 = l2.get(UNUSED_STORAGE_SENTINEL);
    if (!l3) {
      l3 = new Map();
      l2.set(UNUSED_STORAGE_SENTINEL, l3);
    }
    let l4 = l3.get(effectiveAuthClient);
    if (!l4) {
      l4 = new Map();
      l3.set(effectiveAuthClient, l4);
    }
    let client = l4.get(0);
    if (!client) {
      client = new HttpApiAdapter({
        baseUrl: config.baseUrl,
        apiPrefix: config.apiPrefix,
        authClient: effectiveAuthClient,
      });
      l4.set(0, client);
    }
    return client;
  }
  if (mode !== 'mock') {
    throw new UnsupportedApiModeError(mode);
  }

  const isDefaultAuth = !config?.authClient;
  const effectiveAuthClient = config?.authClient ?? getAuthClient();
  if (isDefaultAuth) {
    lastDefaultAuthClient = effectiveAuthClient;
  }

  const dbKey: MockDatabase | symbol = config?.database ?? API_DEFAULT_DB_SENTINEL;
  // If database is provided, storageDriver is ignored/normalized
  const storageKey: StorageDriver | symbol = config?.database
    ? UNUSED_STORAGE_SENTINEL
    : (config?.storageDriver ?? API_DEFAULT_STORAGE_SENTINEL);
  const authKey: AuthClient = effectiveAuthClient;
  const latencyKey: number = config?.latencyMs ?? config?.simulatedLatencyMs ?? 0;

  let l1 = apiClientTrie.get(mode);
  if (!l1) {
    l1 = new Map();
    apiClientTrie.set(mode, l1);
  }

  let l2 = l1.get(dbKey);
  if (!l2) {
    l2 = new Map();
    l1.set(dbKey, l2);
  }

  let l3 = l2.get(storageKey);
  if (!l3) {
    l3 = new Map();
    l2.set(storageKey, l3);
  }

  let l4 = l3.get(authKey);
  if (!l4) {
    l4 = new Map();
    l3.set(authKey, l4);
  }

  let client = l4.get(latencyKey);
  if (!client) {
    // When constructing a cached client where database was omitted,
    // we want a shared database for the same dbKey / storageKey
    const database = config?.database ?? new MockDatabase(config?.storageDriver);
    client = new MockApiAdapter({
      db: database,
      authClient: effectiveAuthClient,
      latencyMs: latencyKey,
    });
    l4.set(latencyKey, client);
  }

  return client;
}

export function evictApiClientByAuthClient(targetAuthClient: AuthClient): number {
  let evictedCount = 0;

  for (const [mode, l1] of apiClientTrie.entries()) {
    for (const [dbKey, l2] of l1.entries()) {
      for (const [storageKey, l3] of l2.entries()) {
        const l4 = l3.get(targetAuthClient);
        if (l4) {
          evictedCount += l4.size;
          l3.delete(targetAuthClient);
        }
        if (l3.size === 0) {
          l2.delete(storageKey);
        }
      }
      if (l2.size === 0) {
        l1.delete(dbKey);
      }
    }
    if (l1.size === 0) {
      apiClientTrie.delete(mode);
    }
  }

  return evictedCount;
}

export function resetApiClientCache(): void {
  apiClientTrie.clear();
  lastDefaultAuthClient = null;
}
