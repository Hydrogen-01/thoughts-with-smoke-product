/**
 * Supabase Auth Client (GoTrue REST adapter).
 *
 * Implements the AuthClient interface against Supabase Auth's public REST API
 * using only VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY (never service-role keys).
 */

import type {
  AuthClient,
  AuthStateChangeCallback,
  UnsubscribeAuth,
} from './auth-client.interface';
import type {
  AuthSession,
  AuthUser,
  SignInCredentials,
  SignUpCredentials,
  SignUpResult,
} from './types';
import { LocalStorageDriver } from '../api/storage/local-storage-driver';
import type { StorageDriver } from '../api/storage/storage-driver.interface';

export const SUPABASE_SESSION_STORAGE_KEY = 'thoughts-with-smoke:supabase-session:v1';

interface GoTrueUser {
  id: string;
  email?: string;
  user_metadata?: {
    display_name?: string;
    full_name?: string;
    avatar_url?: string;
    [key: string]: unknown;
  };
}

interface GoTrueSessionPayload {
  access_token: string;
  refresh_token?: string;
  expires_at?: number;
  expires_in?: number;
  user: GoTrueUser;
}

interface GoTrueErrorPayload {
  msg?: string;
  message?: string;
  error_description?: string;
  error?: string;
}

export interface SupabaseAuthClientConfig {
  supabaseUrl: string;
  supabaseAnonKey: string;
  driver?: StorageDriver;
  fetchFn?: typeof fetch;
}

const EXPIRY_BUFFER_SECONDS = 30;

function mapGoTrueUser(user: GoTrueUser): AuthUser {
  const meta = user.user_metadata ?? {};
  const email = user.email ?? '';
  const fallbackName = email.includes('@') ? email.split('@')[0] : 'User';
  return {
    id: user.id,
    email,
    display_name:
      typeof meta.display_name === 'string' && meta.display_name.trim()
        ? meta.display_name.trim()
        : typeof meta.full_name === 'string' && meta.full_name.trim()
          ? meta.full_name.trim()
          : fallbackName,
    avatar_url: typeof meta.avatar_url === 'string' ? meta.avatar_url : null,
  };
}

interface StoredSupabaseRecord {
  session: AuthSession;
  refresh_token?: string;
}

function mapGoTrueRecord(payload: GoTrueSessionPayload): StoredSupabaseRecord {
  const nowSeconds = Math.floor(Date.now() / 1000);
  const expiresAt =
    typeof payload.expires_at === 'number'
      ? payload.expires_at
      : typeof payload.expires_in === 'number'
        ? nowSeconds + payload.expires_in
        : nowSeconds + 3600;

  return {
    session: {
      access_token: payload.access_token,
      expires_at: expiresAt,
      user: mapGoTrueUser(payload.user),
    },
    refresh_token: payload.refresh_token,
  };
}

function extractGoTrueError(payload: unknown, fallback: string): string {
  if (payload && typeof payload === 'object') {
    const p = payload as GoTrueErrorPayload;
    return p.msg || p.message || p.error_description || p.error || fallback;
  }
  return fallback;
}

export class SupabaseAuthClient implements AuthClient {
  private readonly authBaseUrl: string;
  private readonly anonKey: string;
  private readonly driver: StorageDriver;
  private readonly fetchFn: typeof fetch;
  private readonly listeners = new Set<AuthStateChangeCallback>();
  private currentRecord: StoredSupabaseRecord | null = null;
  private refreshPromise: Promise<AuthSession | null> | null = null;
  private oauthCallbackPromise: Promise<AuthSession | null> | null = null;

  constructor(config: SupabaseAuthClientConfig) {
    this.authBaseUrl = `${config.supabaseUrl.replace(/\/+$/, '')}/auth/v1`;
    this.anonKey = config.supabaseAnonKey;
    this.driver = config.driver ?? new LocalStorageDriver();
    this.fetchFn = config.fetchFn ?? fetch.bind(globalThis);
    this.currentRecord = this.readPersistedRecord();
  }

  private readPersistedRecord(): StoredSupabaseRecord | null {
    try {
      const raw = this.driver.getItem(SUPABASE_SESSION_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as Partial<StoredSupabaseRecord & AuthSession> | null;
      if (!parsed) return null;
      if (parsed.session && typeof parsed.session.access_token === 'string' && parsed.session.user?.id) {
        return {
          session: parsed.session,
          refresh_token: typeof parsed.refresh_token === 'string' ? parsed.refresh_token : undefined,
        };
      }
      if (typeof parsed.access_token === 'string' && parsed.user?.id && typeof parsed.expires_at === 'number') {
        return {
          session: {
            access_token: parsed.access_token,
            expires_at: parsed.expires_at,
            user: parsed.user,
          },
          refresh_token: typeof parsed.refresh_token === 'string' ? parsed.refresh_token : undefined,
        };
      }
      return null;
    } catch {
      return null;
    }
  }

  private persistRecord(record: StoredSupabaseRecord | null): void {
    this.currentRecord = record;
    try {
      if (record) {
        this.driver.setItem(SUPABASE_SESSION_STORAGE_KEY, JSON.stringify(record));
      } else {
        this.driver.removeItem(SUPABASE_SESSION_STORAGE_KEY);
      }
    } catch {
      // Avoid breaking auth state transitions if storage quota is exhausted
    }
    this.notifyListeners(record?.session ?? null);
  }

  private notifyListeners(session: AuthSession | null): void {
    for (const listener of Array.from(this.listeners)) {
      try {
        listener(session);
      } catch {
        // Isolate listener failures
      }
    }
  }

  private buildHeaders(accessToken?: string): Record<string, string> {
    const headers: Record<string, string> = {
      apikey: this.anonKey,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    };
    if (accessToken) {
      headers.Authorization = `Bearer ${accessToken}`;
    }
    return headers;
  }

  private isExpired(session: AuthSession): boolean {
    if (typeof session.expires_at !== 'number') return false;
    const nowSeconds = Math.floor(Date.now() / 1000);
    return session.expires_at <= nowSeconds + EXPIRY_BUFFER_SECONDS;
  }

  private async refreshSession(refreshToken: string): Promise<AuthSession | null> {
    if (this.refreshPromise) {
      return this.refreshPromise;
    }

    this.refreshPromise = (async () => {
      try {
        const res = await this.fetchFn(`${this.authBaseUrl}/token?grant_type=refresh_token`, {
          method: 'POST',
          headers: this.buildHeaders(),
          body: JSON.stringify({ refresh_token: refreshToken }),
        });
        if (!res.ok) {
          this.persistRecord(null);
          return null;
        }
        const payload = (await res.json()) as GoTrueSessionPayload;
        const record = mapGoTrueRecord(payload);
        this.persistRecord(record);
        return record.session;
      } catch {
        return null;
      } finally {
        this.refreshPromise = null;
      }
    })();

    return this.refreshPromise;
  }

  private consumeOAuthCallback(): Promise<AuthSession | null> | null {
    if (typeof window === 'undefined' || !window.location.hash) {
      return null;
    }
    const rawHash = window.location.hash.replace(/^#/, '');
    if (!rawHash.includes('access_token=')) {
      return null;
    }
    if (this.oauthCallbackPromise) {
      return this.oauthCallbackPromise;
    }

    const params = new URLSearchParams(rawHash);
    const accessToken = params.get('access_token');
    if (!accessToken) {
      return null;
    }

    const refreshToken = params.get('refresh_token') ?? undefined;
    const expiresInRaw = Number(params.get('expires_in'));
    const expiresAtRaw = Number(params.get('expires_at'));
    const nowSeconds = Math.floor(Date.now() / 1000);
    const expiresAt = Number.isFinite(expiresAtRaw) && expiresAtRaw > 0
      ? expiresAtRaw
      : Number.isFinite(expiresInRaw) && expiresInRaw > 0
        ? nowSeconds + expiresInRaw
        : nowSeconds + 3600;

    // Immediately scrub OAuth tokens from browser URL/history
    if (typeof window.history?.replaceState === 'function') {
      window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}#/notes`);
    }

    this.oauthCallbackPromise = (async () => {
      try {
        const res = await this.fetchFn(`${this.authBaseUrl}/user`, {
          method: 'GET',
          headers: this.buildHeaders(accessToken),
        });
        if (!res.ok) {
          return null;
        }
        const userPayload = (await res.json()) as GoTrueUser;
        if (!userPayload?.id) {
          return null;
        }
        const record: StoredSupabaseRecord = {
          session: {
            access_token: accessToken,
            expires_at: expiresAt,
            user: mapGoTrueUser(userPayload),
          },
          refresh_token: refreshToken,
        };
        this.persistRecord(record);
        return record.session;
      } catch {
        return null;
      } finally {
        this.oauthCallbackPromise = null;
      }
    })();

    return this.oauthCallbackPromise;
  }

  async getSession(): Promise<AuthSession | null> {
    const oauthPending = this.consumeOAuthCallback();
    if (oauthPending) {
      const oauthSession = await oauthPending;
      if (oauthSession) return oauthSession;
    }
    if (!this.currentRecord) {
      return null;
    }
    if (this.isExpired(this.currentRecord.session)) {
      if (this.currentRecord.refresh_token) {
        return this.refreshSession(this.currentRecord.refresh_token);
      }
      this.persistRecord(null);
      return null;
    }
    return this.currentRecord.session;
  }

  async getUser(): Promise<AuthUser | null> {
    const session = await this.getSession();
    return session?.user ?? null;
  }

  async signInWithPassword(credentials: SignInCredentials): Promise<AuthSession> {
    const res = await this.fetchFn(`${this.authBaseUrl}/token?grant_type=password`, {
      method: 'POST',
      headers: this.buildHeaders(),
      body: JSON.stringify({
        email: credentials.email.trim(),
        password: credentials.password,
      }),
    });

    const payload = await res.json().catch(() => null);
    if (!res.ok || !payload?.access_token || !payload?.user) {
      throw new Error(extractGoTrueError(payload, 'Invalid email or password.'));
    }

    const record = mapGoTrueRecord(payload as GoTrueSessionPayload);
    this.persistRecord(record);
    return record.session;
  }

  async signUpWithPassword(credentials: SignUpCredentials): Promise<SignUpResult> {
    const res = await this.fetchFn(`${this.authBaseUrl}/signup`, {
      method: 'POST',
      headers: this.buildHeaders(),
      body: JSON.stringify({
        email: credentials.email.trim(),
        password: credentials.password,
        data: credentials.display_name ? { display_name: credentials.display_name.trim() } : undefined,
      }),
    });

    const payload = await res.json().catch(() => null);
    if (!res.ok || !payload) {
      throw new Error(extractGoTrueError(payload, 'Could not create account.'));
    }

    // If email confirmation is enabled, Supabase returns user without access_token
    if (payload.access_token && payload.user) {
      const record = mapGoTrueRecord(payload as GoTrueSessionPayload);
      this.persistRecord(record);
      return { user: record.session.user, session: record.session };
    }

    const userCandidate = (payload.user ?? payload) as GoTrueUser;
    return {
      user: mapGoTrueUser(userCandidate),
      session: null,
    };
  }

  async signOut(): Promise<void> {
    const token = this.currentRecord?.session.access_token;
    if (token) {
      try {
        await this.fetchFn(`${this.authBaseUrl}/logout`, {
          method: 'POST',
          headers: this.buildHeaders(token),
        });
      } catch {
        // Always clear local session even if remote logout request fails
      }
    }
    this.persistRecord(null);
  }

  onAuthStateChange(callback: AuthStateChangeCallback): UnsubscribeAuth {
    this.listeners.add(callback);
    return () => {
      this.listeners.delete(callback);
    };
  }
}
