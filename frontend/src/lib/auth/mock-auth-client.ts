/**
 * Mock Authentication Client for Thoughts with Smoke.
 * Implements AuthClient and MockAuthTestControls.
 *
 * Security and Architecture Guarantees:
 * 1. Mock credentials and tokens are strictly segregated from production authentication.
 *    Tokens use explicit 'mock-access-token-*' prefixes.
 * 2. Dynamically registered users are persisted via StorageDriver under
 *    'thoughts-with-smoke:mock-auth-users:v1' so session restoration works after reload.
 * 3. Active session is persisted under 'thoughts-with-smoke:mock-auth-session:v1'.
 * 4. Auth listeners are notified on state transitions (sign-in, sign-up, sign-out, switch).
 */

import type {
  AuthClient,
  MockAuthTestControls,
  AuthStateChangeCallback,
  UnsubscribeAuth,
} from './auth-client.interface';
import type {
  AuthUser,
  AuthSession,
  SignUpResult,
  SignInCredentials,
  SignUpCredentials,
} from './types';
import type { StorageDriver } from '../api/storage/storage-driver.interface';
import { LocalStorageDriver } from '../api/storage/local-storage-driver';
import {
  UnauthorizedError,
  ValidationError,
  ConflictError,
  NotFoundError,
} from '../api/errors';
import {
  DEMO_USERS,
  DEMO_USER_ELENA_ID,
  DEMO_USER_MARCUS_ID,
} from '../api/storage/seed-data';

export const MOCK_AUTH_USERS_KEY = 'thoughts-with-smoke:mock-auth-users:v1';
export const MOCK_AUTH_SESSION_KEY = 'thoughts-with-smoke:mock-auth-session:v1';

export const DEFAULT_DEMO_PASSWORD = 'password123';

/**
 * Private, immutable allowlist of safe ECMAScript built-in error names.
 * Kept private to prevent runtime modification by external consumers.
 */
const SAFE_BUILTIN_ERROR_NAMES: ReadonlySet<string> = Object.freeze(
  new Set([
    'Error',
    'EvalError',
    'RangeError',
    'ReferenceError',
    'SyntaxError',
    'TypeError',
    'URIError',
  ])
);

/**
 * Safely extracts a sanitized error classification name for diagnostic logging.
 *
 * Guarantees:
 * 1. Never throws under any circumstances (including hostile property getters or proxies).
 * 2. Returns only explicitly allowlisted ECMAScript built-in error names.
 * 3. Returns 'UnknownError' for custom, malformed, malicious, or non-error inputs.
 * 4. Never exposes raw error objects, messages, stack traces, or credentials.
 */
export function getSafeErrorType(err: unknown): string {
  try {
    if (err instanceof Error) {
      const name = err.name;
      if (typeof name === 'string' && SAFE_BUILTIN_ERROR_NAMES.has(name)) {
        return name;
      }
    }
  } catch {
    // Hostile getters, throwing proxies, or unusual objects fall back safely
  }
  return 'UnknownError';
}

interface MockStoredUser {
  user: AuthUser;
  password: string;
}

function generateMockUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export class MockAuthClient implements AuthClient, MockAuthTestControls {
  private readonly driver: StorageDriver;
  private users: Map<string, MockStoredUser> = new Map();
  private currentSession: AuthSession | null = null;
  private readonly listeners: Set<AuthStateChangeCallback> = new Set();
  private readonly requireEmailConfirmation: boolean;

  constructor(options?: {
    driver?: StorageDriver;
    defaultUserId?: string;
    requireEmailConfirmation?: boolean;
  }) {
    this.driver = options?.driver ?? new LocalStorageDriver();
    this.requireEmailConfirmation = options?.requireEmailConfirmation ?? false;

    this.loadUsers();
    this.loadSession(options?.defaultUserId);
  }

  // ==========================================
  // AuthClient Interface Implementation
  // ==========================================

  /**
   * Retrieves the current session if one exists and is valid.
   * Rejects and clears expired sessions, invalid in-memory expiration values
   * (undefined, NaN, Infinity, non-numeric), malformed user objects, or non-existent users.
   */
  async getSession(): Promise<AuthSession | null> {
    if (!this.currentSession) {
      return null;
    }

    const nowInSeconds = Math.floor(Date.now() / 1000);

    // Validate in-memory session integrity and expiration
    if (!this.isValidSession(this.currentSession, nowInSeconds)) {
      this.setSessionInternal(null);
      return null;
    }

    // Deep clone to prevent accidental outside mutation
    return JSON.parse(JSON.stringify(this.currentSession));
  }

  /**
   * Retrieves the currently authenticated user if one exists.
   */
  async getUser(): Promise<AuthUser | null> {
    const session = await this.getSession();
    return session ? session.user : null;
  }

  /**
   * Signs in with email and password credentials.
   */
  async signInWithPassword(credentials: SignInCredentials): Promise<AuthSession> {
    if (!credentials || typeof credentials !== 'object') {
      throw new ValidationError('Credentials payload must be provided.');
    }

    const email = (credentials.email || '').trim().toLowerCase();
    const password = credentials.password || '';

    if (!email) {
      throw new ValidationError('Email address is required.', [
        { field: 'email', message: 'Email address is required' },
      ]);
    }

    if (!password) {
      throw new ValidationError('Password is required.', [
        { field: 'password', message: 'Password is required' },
      ]);
    }

    // Lookup user by email (matching either exact email or alias)
    const stored = this.findUserByEmail(email);
    if (!stored || stored.password !== password) {
      throw new UnauthorizedError('Invalid login credentials.');
    }

    const session = this.createSessionForUser(stored.user);
    this.setSessionInternal(session);
    return JSON.parse(JSON.stringify(session));
  }

  /**
   * Signs up a new user account with credentials.
   * Supports Supabase Auth semantics: if confirmation is required, session is null.
   */
  async signUpWithPassword(credentials: SignUpCredentials): Promise<SignUpResult> {
    if (!credentials || typeof credentials !== 'object') {
      throw new ValidationError('Credentials payload must be provided.');
    }

    const email = (credentials.email || '').trim().toLowerCase();
    const password = credentials.password || '';

    if (!email) {
      throw new ValidationError('Email address is required.', [
        { field: 'email', message: 'Email address is required' },
      ]);
    }

    if (!email.includes('@') || !email.includes('.')) {
      throw new ValidationError('Invalid email address format.', [
        { field: 'email', message: 'Invalid email address format' },
      ]);
    }

    if (!password) {
      throw new ValidationError('Password is required.', [
        { field: 'password', message: 'Password is required' },
      ]);
    }

    if (password.length < 6) {
      throw new ValidationError('Password must be at least 6 characters.', [
        { field: 'password', message: 'Password must be at least 6 characters' },
      ]);
    }

    // Check for email collision
    if (this.findUserByEmail(email)) {
      throw new ConflictError('A user with this email address already exists.', {
        field: 'email',
      });
    }

    const displayName =
      (credentials.display_name || '').trim() || email.split('@')[0];

    const newUser: AuthUser = {
      id: generateMockUuid(),
      email,
      display_name: displayName,
      avatar_url: null,
    };

    // Persist new mock user so session restoration works after reload
    this.users.set(newUser.id, {
      user: newUser,
      password,
    });
    try {
      this.saveUsers();
    } catch (saveError) {
      // Rollback in-memory map on storage persistence failure
      this.users.delete(newUser.id);
      throw saveError;
    }

    let session: AuthSession | null = null;
    if (!this.requireEmailConfirmation) {
      session = this.createSessionForUser(newUser);
      this.setSessionInternal(session);
    }

    return {
      user: JSON.parse(JSON.stringify(newUser)),
      session: session ? JSON.parse(JSON.stringify(session)) : null,
    };
  }

  /**
   * Clears active session and signs out the user.
   * Safe and idempotent on repeated invocations.
   */
  async signOut(): Promise<void> {
    if (this.currentSession === null) {
      return;
    }
    this.setSessionInternal(null);
  }

  /**
   * Subscribes to authentication state changes.
   * Returns an idempotent unsubscribe function.
   */
  onAuthStateChange(callback: AuthStateChangeCallback): UnsubscribeAuth {
    this.listeners.add(callback);
    let unsubscribed = false;
    return () => {
      if (unsubscribed) return;
      unsubscribed = true;
      this.listeners.delete(callback);
    };
  }

  // ==========================================
  // MockAuthTestControls Interface Implementation
  // ==========================================

  /**
   * Switches active session to another user by ID for multi-user isolation testing.
   */
  async switchUser(userId: string): Promise<AuthSession> {
    const stored = this.users.get(userId);
    if (!stored) {
      throw new NotFoundError(`Mock user with ID "${userId}" does not exist.`);
    }

    const session = this.createSessionForUser(stored.user);
    this.setSessionInternal(session);
    return JSON.parse(JSON.stringify(session));
  }

  /**
   * Sets mock session state directly for testing.
   */
  setMockSession(session: AuthSession | null): void {
    this.setSessionInternal(session);
  }

  /**
   * Resets mock users back to the baseline demo users (Elena and Marcus).
   */
  resetMockUsers(): void {
    this.initializeBaselineUsers();
    this.saveUsers();

    // If current session user no longer exists, sign out
    if (this.currentSession && !this.users.has(this.currentSession.user.id)) {
      this.setSessionInternal(null);
    }
  }

  // ==========================================
  // Internal Helpers & Storage Persistence
  // ==========================================

  private initializeBaselineUsers(): void {
    this.users.clear();

    // Elena Rostova
    const elena = DEMO_USERS[DEMO_USER_ELENA_ID];
    if (elena) {
      this.users.set(elena.id, {
        user: { ...elena },
        password: DEFAULT_DEMO_PASSWORD,
      });
    }

    // Marcus Vance
    const marcus = DEMO_USERS[DEMO_USER_MARCUS_ID];
    if (marcus) {
      this.users.set(marcus.id, {
        user: { ...marcus },
        password: DEFAULT_DEMO_PASSWORD,
      });
    }
  }

  private loadUsers(): void {
    try {
      const raw = this.driver.getItem(MOCK_AUTH_USERS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          this.users.clear();
          for (const item of parsed) {
            if (item && item.user && typeof item.user.id === 'string' && typeof item.password === 'string') {
              this.users.set(item.user.id, {
                user: item.user,
                password: item.password,
              });
            }
          }
          // Ensure baseline demo accounts are present
          if (!this.users.has(DEMO_USER_ELENA_ID) && DEMO_USERS[DEMO_USER_ELENA_ID]) {
            this.users.set(DEMO_USER_ELENA_ID, {
              user: { ...DEMO_USERS[DEMO_USER_ELENA_ID] },
              password: DEFAULT_DEMO_PASSWORD,
            });
          }
          if (!this.users.has(DEMO_USER_MARCUS_ID) && DEMO_USERS[DEMO_USER_MARCUS_ID]) {
            this.users.set(DEMO_USER_MARCUS_ID, {
              user: { ...DEMO_USERS[DEMO_USER_MARCUS_ID] },
              password: DEFAULT_DEMO_PASSWORD,
            });
          }
          return;
        }
      }
    } catch (err) {
      const errorType = getSafeErrorType(err);
      console.warn(
        `[MockAuthClient] Unable to parse stored mock users from storage key "${MOCK_AUTH_USERS_KEY}". Falling back to baseline demo users. ErrorType: ${errorType}`
      );
    }

    this.initializeBaselineUsers();
    this.saveUsers();
  }

  private saveUsers(): void {
    const serialized = Array.from(this.users.values());
    this.driver.setItem(MOCK_AUTH_USERS_KEY, JSON.stringify(serialized));
  }

  private isValidSession(candidate: unknown, nowInSeconds: number): candidate is AuthSession {
    if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) {
      return false;
    }

    const session = candidate as Partial<AuthSession>;

    // 1. Access token validation (required string, non-empty)
    if (typeof session.access_token !== 'string' || session.access_token.trim().length === 0) {
      return false;
    }

    // 2. Expiration validation: numeric, finite, not NaN, strictly greater than current Unix timestamp
    if (
      typeof session.expires_at !== 'number' ||
      !Number.isFinite(session.expires_at) ||
      Number.isNaN(session.expires_at) ||
      session.expires_at <= nowInSeconds
    ) {
      return false;
    }

    // 3. User object validation (required AuthUser object)
    if (!session.user || typeof session.user !== 'object' || Array.isArray(session.user)) {
      return false;
    }

    const user = session.user as Partial<AuthUser>;

    // 4. Required user fields validation
    if (typeof user.id !== 'string' || user.id.trim().length === 0) {
      return false;
    }
    if (typeof user.email !== 'string' || user.email.trim().length === 0) {
      return false;
    }
    if (typeof user.display_name !== 'string' || user.display_name.trim().length === 0) {
      return false;
    }
    if (
      user.avatar_url !== undefined &&
      user.avatar_url !== null &&
      typeof user.avatar_url !== 'string'
    ) {
      return false;
    }

    // 5. User must exist in the mock users registry
    const registered = this.users.get(user.id);
    if (!registered) {
      return false;
    }

    // 6. Ensure restored user data is consistent with the registered user, rather than trusting arbitrary persisted display data
    if (user.email.trim().toLowerCase() !== registered.user.email.toLowerCase()) {
      return false;
    }
    if (user.display_name !== registered.user.display_name) {
      return false;
    }

    return true;
  }

  private loadSession(defaultUserId?: string): void {
    const nowInSeconds = Math.floor(Date.now() / 1000);

    try {
      const raw = this.driver.getItem(MOCK_AUTH_SESSION_KEY);
      if (raw !== null) {
        // Storage key exists! Check if it is an explicit signed-out state ("null")
        let parsed: unknown;
        try {
          parsed = JSON.parse(raw);
        } catch (jsonErr) {
          // Corrupted JSON payload: record explicit signed-out state
          this.currentSession = null;
          const errorType = getSafeErrorType(jsonErr);
          console.warn(
            `[MockAuthClient] Corrupted JSON detected in session storage key "${MOCK_AUTH_SESSION_KEY}". Resetting session state. ErrorType: ${errorType}`
          );
          try {
            this.driver.setItem(MOCK_AUTH_SESSION_KEY, JSON.stringify(null));
          } catch (sentinelErr) {
            const sentinelErrorType = getSafeErrorType(sentinelErr);
            console.warn(
              `[MockAuthClient] Unable to write signed-out sentinel to "${MOCK_AUTH_SESSION_KEY}" during recovery. ErrorType: ${sentinelErrorType}`
            );
          }
          return;
        }

        if (parsed === null) {
          // Intentional signed-out state: never auto-authenticate
          this.currentSession = null;
          return;
        }

        if (this.isValidSession(parsed, nowInSeconds)) {
          // Re-hydrate strictly using the registered user object to prevent trusting arbitrary or stale persisted display data
          const registered = this.users.get(parsed.user.id)!;
          this.currentSession = {
            access_token: parsed.access_token,
            expires_at: parsed.expires_at,
            user: { ...registered.user },
          };
          return;
        }

        // Stored session existed, but was invalid, incomplete, expired, or referenced a non-existent user.
        // Record explicit signed-out state and never auto-authenticate to a fallback user.
        this.currentSession = null;
        try {
          this.driver.setItem(MOCK_AUTH_SESSION_KEY, JSON.stringify(null));
        } catch (sentinelErr) {
          const sentinelErrorType = getSafeErrorType(sentinelErr);
          console.warn(
            `[MockAuthClient] Unable to write signed-out sentinel to "${MOCK_AUTH_SESSION_KEY}" for invalid stored session. ErrorType: ${sentinelErrorType}`
          );
        }
        return;
      }
    } catch (readErr) {
      // Storage read error or other exception
      this.currentSession = null;
      const errorType = getSafeErrorType(readErr);
      console.warn(
        `[MockAuthClient] Storage read error loading session from "${MOCK_AUTH_SESSION_KEY}". ErrorType: ${errorType}`
      );
      try {
        this.driver.setItem(MOCK_AUTH_SESSION_KEY, JSON.stringify(null));
      } catch (sentinelErr) {
        const sentinelErrorType = getSafeErrorType(sentinelErr);
        console.warn(
          `[MockAuthClient] Unable to write signed-out sentinel to "${MOCK_AUTH_SESSION_KEY}" after storage read error. ErrorType: ${sentinelErrorType}`
        );
      }
      return;
    }

    // Storage had NO session key stored at all (raw === null, genuinely fresh first-time installation).
    // Initialize default session for demo/dev convenience.
    const targetUserId = defaultUserId ?? DEMO_USER_ELENA_ID;
    const target = this.users.get(targetUserId);
    if (target) {
      this.currentSession = this.createSessionForUser(target.user);
      try {
        this.saveSession();
      } catch (saveErr) {
        const errorType = getSafeErrorType(saveErr);
        console.warn(
          `[MockAuthClient] Unable to persist initial demo session to "${MOCK_AUTH_SESSION_KEY}". Session will operate in-memory only. ErrorType: ${errorType}`
        );
      }
    } else {
      this.currentSession = null;
    }
  }

  private saveSession(): void {
    if (this.currentSession) {
      this.driver.setItem(
        MOCK_AUTH_SESSION_KEY,
        JSON.stringify(this.currentSession)
      );
    } else {
      // Persist explicit signed-out state so reloads do NOT revert to fresh-install auto-login
      this.driver.setItem(MOCK_AUTH_SESSION_KEY, JSON.stringify(null));
    }
  }

  private createSessionForUser(user: AuthUser): AuthSession {
    const issuedAt = Math.floor(Date.now() / 1000);
    return {
      user: { ...user },
      access_token: `mock-access-token-${user.id}-${Date.now()}`,
      expires_at: issuedAt + 3600, // 1 hour expiration
    };
  }

  private setSessionInternal(session: AuthSession | null): void {
    const prevSession = this.currentSession;
    this.currentSession = session;

    try {
      this.saveSession();
    } catch (saveError) {
      // Rollback in-memory state on persistence failure
      this.currentSession = prevSession;
      throw saveError;
    }

    // Notify auth subscribers only after successful state commitment
    const notificationPayload = session
      ? JSON.parse(JSON.stringify(session))
      : null;
    for (const listener of this.listeners) {
      try {
        listener(notificationPayload);
      } catch (err) {
        const errorType = getSafeErrorType(err);
        console.error(
          `[MockAuthClient] Listener callback invocation failed. ErrorType: ${errorType}`
        );
      }
    }
  }

  private findUserByEmail(email: string): MockStoredUser | null {
    const normalized = email.trim().toLowerCase();

    for (const stored of this.users.values()) {
      const storedEmail = stored.user.email.toLowerCase();
      if (storedEmail === normalized) {
        return stored;
      }
      // Demo email aliases for convenience
      if (
        stored.user.id === DEMO_USER_ELENA_ID &&
        (normalized === 'elena@example.com' ||
          normalized === 'elena.rostova@example.com' ||
          normalized === 'elena@thoughtswithsmoke.dev')
      ) {
        return stored;
      }
      if (
        stored.user.id === DEMO_USER_MARCUS_ID &&
        (normalized === 'marcus@example.com' ||
          normalized === 'marcus.vance@example.com' ||
          normalized === 'marcus@thoughtswithsmoke.dev')
      ) {
        return stored;
      }
    }

    return null;
  }
}
