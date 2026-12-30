/**
 * Auth Client Factory
 *
 * Implements deterministic trie caching, instance lifecycle isolation,
 * unsupported mode rejection, and cache reset notification registry.
 */

import type { AuthClient } from './auth-client.interface';
import { MockAuthClient } from './mock-auth-client';
import { SupabaseAuthClient } from './supabase-auth-client';
import type { StorageDriver } from '../api/storage/storage-driver.interface';

export class UnsupportedAuthModeError extends Error {
  constructor(mode: string) {
    super(
      `Unsupported auth mode: '${mode}'. Provide 'supabaseUrl' and 'supabaseAnonKey' for 'supabase' mode, or use 'mock' mode.`
    );
    this.name = 'UnsupportedAuthModeError';
  }
}

export interface AuthClientConfig {
  mode?: 'mock' | 'supabase';
  supabaseUrl?: string;
  supabaseAnonKey?: string;
  storageDriver?: StorageDriver;
  defaultUserId?: string;
  requireEmailConfirmation?: boolean;
}

// Module-local sentinels for cache normalization (strictly acyclic)
const AUTH_DEFAULT_STORAGE_SENTINEL = Symbol('AUTH_DEFAULT_STORAGE');
const AUTH_DEFAULT_USER_SENTINEL = Symbol('AUTH_DEFAULT_USER');

type CacheResetListener = () => void;
const resetListeners = new Set<CacheResetListener>();

// 4-level trie: mode -> storageDriver -> defaultUserId -> requireEmailConfirmation -> AuthClient
type TrieLevel3 = Map<boolean, AuthClient>;
type TrieLevel2 = Map<string | symbol, TrieLevel3>;
type TrieLevel1 = Map<StorageDriver | symbol, TrieLevel2>;
type TrieLevel0 = Map<string, TrieLevel1>;

const authClientTrie: TrieLevel0 = new Map();

export function createAuthClient(config?: AuthClientConfig): AuthClient {
  const mode = config?.mode ?? 'mock';
  if (mode === 'supabase') {
    if (!config?.supabaseUrl || !config?.supabaseAnonKey) {
      throw new UnsupportedAuthModeError(mode);
    }
    return new SupabaseAuthClient({
      supabaseUrl: config.supabaseUrl,
      supabaseAnonKey: config.supabaseAnonKey,
      driver: config.storageDriver,
    });
  }
  if (mode !== 'mock') {
    throw new UnsupportedAuthModeError(mode);
  }

  return new MockAuthClient({
    driver: config?.storageDriver,
    defaultUserId: config?.defaultUserId,
    requireEmailConfirmation: config?.requireEmailConfirmation,
  });
}

export function getAuthClient(config?: AuthClientConfig): AuthClient {
  const mode = config?.mode ?? 'mock';
  if (mode === 'supabase') {
    if (!config?.supabaseUrl || !config?.supabaseAnonKey) {
      throw new UnsupportedAuthModeError(mode);
    }
  } else if (mode !== 'mock') {
    throw new UnsupportedAuthModeError(mode);
  }

  const storageKey: StorageDriver | symbol = config?.storageDriver ?? AUTH_DEFAULT_STORAGE_SENTINEL;
  const userKey: string | symbol =
    mode === 'supabase'
      ? `${config?.supabaseUrl ?? ''}`
      : (config?.defaultUserId ?? AUTH_DEFAULT_USER_SENTINEL);
  const emailConfirmationKey: boolean = config?.requireEmailConfirmation ?? false;

  let l1 = authClientTrie.get(mode);
  if (!l1) {
    l1 = new Map();
    authClientTrie.set(mode, l1);
  }

  let l2 = l1.get(storageKey);
  if (!l2) {
    l2 = new Map();
    l1.set(storageKey, l2);
  }

  let l3 = l2.get(userKey);
  if (!l3) {
    l3 = new Map();
    l2.set(userKey, l3);
  }

  let client = l3.get(emailConfirmationKey);
  if (!client) {
    client = createAuthClient(config);
    l3.set(emailConfirmationKey, client);
  }

  return client;
}

export function resetAuthClientCache(): void {
  authClientTrie.clear();

  for (const listener of Array.from(resetListeners)) {
    try {
      listener();
    } catch {
      // Diagnostic/listener failure isolation
    }
  }
}

export function registerAuthClientCacheResetListener(listener: CacheResetListener): () => void {
  resetListeners.add(listener);
  return () => {
    resetListeners.delete(listener);
  };
}
