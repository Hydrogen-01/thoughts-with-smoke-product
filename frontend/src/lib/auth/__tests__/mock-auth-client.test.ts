import { describe, it, expect, vi } from 'vitest';
import {
  MockAuthClient,
  MOCK_AUTH_USERS_KEY,
  MOCK_AUTH_SESSION_KEY,
  DEFAULT_DEMO_PASSWORD,
} from '../mock-auth-client';
import { MemoryStorageDriver } from '../../api/storage/memory-storage-driver';
import {
  DEMO_USER_ELENA_ID,
  DEMO_USER_MARCUS_ID,
  DEMO_USERS,
} from '../../api/storage/seed-data';
import {
  UnauthorizedError,
  ValidationError,
  ConflictError,
  NotFoundError,
} from '../../api/errors';

describe('MockAuthClient', () => {
  it('initializes with Elena Rostova as default session when storage is fresh', async () => {
    const driver = new MemoryStorageDriver();
    const authClient = new MockAuthClient({ driver });

    const session = await authClient.getSession();
    expect(session).not.toBeNull();
    expect(session!.user.id).toBe(DEMO_USER_ELENA_ID);
    expect(session!.user.email).toBe('elena.rostova@example.com');
    expect(session!.access_token).toMatch(/^mock-access-token-/);

    const user = await authClient.getUser();
    expect(user).not.toBeNull();
    expect(user!.id).toBe(DEMO_USER_ELENA_ID);
  });

  it('signs in demo users (Elena and Marcus) with valid credentials and supported aliases', async () => {
    const driver = new MemoryStorageDriver();
    const authClient = new MockAuthClient({ driver });

    // Sign in Marcus with exact email
    const marcusSession = await authClient.signInWithPassword({
      email: 'marcus.vance@example.com',
      password: DEFAULT_DEMO_PASSWORD,
    });
    expect(marcusSession.user.id).toBe(DEMO_USER_MARCUS_ID);
    expect(marcusSession.user.display_name).toBe('Marcus Vance');

    // Sign in Elena with short alias
    const elenaSession = await authClient.signInWithPassword({
      email: 'elena@example.com',
      password: DEFAULT_DEMO_PASSWORD,
    });
    expect(elenaSession.user.id).toBe(DEMO_USER_ELENA_ID);
  });

  it('rejects sign in with incorrect password with typed 401 UnauthorizedError', async () => {
    const driver = new MemoryStorageDriver();
    const authClient = new MockAuthClient({ driver });

    await expect(
      authClient.signInWithPassword({
        email: 'elena@example.com',
        password: 'wrong-password',
      })
    ).rejects.toThrow(UnauthorizedError);
  });

  it('rejects sign in with unknown email with typed 401 UnauthorizedError', async () => {
    const driver = new MemoryStorageDriver();
    const authClient = new MockAuthClient({ driver });

    await expect(
      authClient.signInWithPassword({
        email: 'nonexistent@example.com',
        password: DEFAULT_DEMO_PASSWORD,
      })
    ).rejects.toThrow(UnauthorizedError);
  });

  it('validates missing or empty email/password credentials with 400 ValidationError', async () => {
    const driver = new MemoryStorageDriver();
    const authClient = new MockAuthClient({ driver });

    await expect(
      authClient.signInWithPassword({ email: '', password: 'pwd' })
    ).rejects.toThrow(ValidationError);

    await expect(
      authClient.signInWithPassword({ email: 'test@example.com', password: '' })
    ).rejects.toThrow(ValidationError);
  });

  it('safeguard: persists dynamically registered mock users so session restoration works across simulated reload', async () => {
    // Shared memory driver simulating persistent browser storage
    const sharedDriver = new MemoryStorageDriver();

    // Session 1: Register new dynamic user
    const client1 = new MockAuthClient({ driver: sharedDriver });
    const signUpResult = await client1.signUpWithPassword({
      email: 'newuser@example.com',
      password: 'mypassword123',
      display_name: 'New User Display',
    });

    expect(signUpResult.user.email).toBe('newuser@example.com');
    expect(signUpResult.user.display_name).toBe('New User Display');
    expect(signUpResult.session).not.toBeNull();
    const createdUserId = signUpResult.user.id;

    // Verify raw user data was written to storage key
    const rawUsers = sharedDriver.getItem(MOCK_AUTH_USERS_KEY);
    expect(rawUsers).not.toBeNull();
    expect(rawUsers).toContain('newuser@example.com');

    // Verify session was persisted
    const rawSession = sharedDriver.getItem(MOCK_AUTH_SESSION_KEY);
    expect(rawSession).not.toBeNull();
    expect(rawSession).toContain(createdUserId);

    // Session 2: Instantiate new client simulating page reload
    const client2 = new MockAuthClient({ driver: sharedDriver });

    // Active session must restore to the registered user!
    const restoredSession = await client2.getSession();
    expect(restoredSession).not.toBeNull();
    expect(restoredSession!.user.id).toBe(createdUserId);
    expect(restoredSession!.user.email).toBe('newuser@example.com');

    // User can also sign in again with the credentials
    await client2.signOut();
    expect(await client2.getUser()).toBeNull();

    const signedIn = await client2.signInWithPassword({
      email: 'newuser@example.com',
      password: 'mypassword123',
    });
    expect(signedIn.user.id).toBe(createdUserId);
  });

  it('rejects registration of an already existing email with 409 ConflictError', async () => {
    const driver = new MemoryStorageDriver();
    const authClient = new MockAuthClient({ driver });

    await expect(
      authClient.signUpWithPassword({
        email: 'elena.rostova@example.com',
        password: 'password123',
      })
    ).rejects.toThrow(ConflictError);
  });

  it('supports Supabase Auth email confirmation semantics returning session: null', async () => {
    const driver = new MemoryStorageDriver();
    const authClient = new MockAuthClient({
      driver,
      requireEmailConfirmation: true,
    });

    const result = await authClient.signUpWithPassword({
      email: 'unconfirmed@example.com',
      password: 'password123',
    });

    expect(result.user.email).toBe('unconfirmed@example.com');
    expect(result.session).toBeNull();
  });

  it('signs out user, wipes active session from memory and persistent storage', async () => {
    const driver = new MemoryStorageDriver();
    const authClient = new MockAuthClient({ driver });

    expect(await authClient.getUser()).not.toBeNull();

    await authClient.signOut();

    expect(await authClient.getSession()).toBeNull();
    expect(await authClient.getUser()).toBeNull();
    expect(JSON.parse(driver.getItem(MOCK_AUTH_SESSION_KEY)!)).toBeNull();
  });

  it('notifies subscribers on onAuthStateChange and honors unsubscribe cleanup', async () => {
    const driver = new MemoryStorageDriver();
    const authClient = new MockAuthClient({ driver });

    const listener = vi.fn();
    const unsubscribe = authClient.onAuthStateChange(listener);

    // 1. Sign out -> fires listener with null
    await authClient.signOut();
    expect(listener).toHaveBeenCalledWith(null);

    // 2. Sign in -> fires listener with new session
    listener.mockClear();
    await authClient.signInWithPassword({
      email: 'marcus@example.com',
      password: DEFAULT_DEMO_PASSWORD,
    });
    expect(listener).toHaveBeenCalledWith(
      expect.objectContaining({
        user: expect.objectContaining({ id: DEMO_USER_MARCUS_ID }),
      })
    );

    // 3. Unsubscribe -> further actions do not call listener
    unsubscribe();
    listener.mockClear();
    await authClient.signOut();
    expect(listener).not.toHaveBeenCalled();
  });

  it('provides MockAuthTestControls to switch active user and reset mock users', async () => {
    const driver = new MemoryStorageDriver();
    const authClient = new MockAuthClient({ driver });

    // Switch user to Marcus
    const session = await authClient.switchUser(DEMO_USER_MARCUS_ID);
    expect(session.user.id).toBe(DEMO_USER_MARCUS_ID);

    // Switch to invalid user throws NotFoundError
    await expect(authClient.switchUser('non-existent-user-id')).rejects.toThrow(
      NotFoundError
    );

    // Register dynamic user, then resetMockUsers
    const reg = await authClient.signUpWithPassword({
      email: 'temp@example.com',
      password: 'password123',
    });
    expect(reg.user.id).toBeDefined();

    authClient.resetMockUsers();

    // Temp user should no longer be able to log in
    await expect(
      authClient.signInWithPassword({
        email: 'temp@example.com',
        password: 'password123',
      })
    ).rejects.toThrow(UnauthorizedError);

    // Baseline accounts still work
    const elena = await authClient.signInWithPassword({
      email: 'elena@example.com',
      password: DEFAULT_DEMO_PASSWORD,
    });
    expect(elena.user.id).toBe(DEMO_USER_ELENA_ID);
  });

  // =========================================================================
  // Gate 2 Final Audit Regression Tests
  // =========================================================================

  it('safeguard: rejects expired sessions and clears session state on access', async () => {
    const driver = new MemoryStorageDriver();
    const authClient = new MockAuthClient({ driver });

    // Manually inject an expired session (expired 10 seconds ago)
    const expiredSession = {
      user: {
        id: DEMO_USER_ELENA_ID,
        email: 'elena.rostova@example.com',
        display_name: 'Elena Rostova',
        avatar_url: null,
      },
      access_token: 'mock-access-token-expired',
      expires_at: Math.floor(Date.now() / 1000) - 10,
    };
    authClient.setMockSession(expiredSession);

    // getSession() must detect expiration and return null
    const session = await authClient.getSession();
    expect(session).toBeNull();

    // getUser() must also return null
    const user = await authClient.getUser();
    expect(user).toBeNull();

    // Persistent storage must have been cleared
    expect(JSON.parse(driver.getItem(MOCK_AUTH_SESSION_KEY)!)).toBeNull();
  });

  it('safeguard: discards stored sessions referencing a non-existent user without falling back to auto-login', async () => {
    const driver = new MemoryStorageDriver();

    // Pre-populate storage with a session referencing a ghost/deleted user
    const ghostSession = {
      user: {
        id: '99999999-9999-9999-9999-999999999999',
        email: 'ghost@example.com',
        display_name: 'Ghost User',
      },
      access_token: 'mock-access-token-ghost',
      expires_at: Math.floor(Date.now() / 1000) + 3600,
    };
    driver.setItem(MOCK_AUTH_SESSION_KEY, JSON.stringify(ghostSession));

    // When client starts up, it must NOT log in as the ghost and must NOT auto-authenticate as Elena!
    const authClient = new MockAuthClient({ driver });
    expect(await authClient.getSession()).toBeNull();
    expect(await authClient.getUser()).toBeNull();
    expect(JSON.parse(driver.getItem(MOCK_AUTH_SESSION_KEY)!)).toBeNull();
  });

  it('safeguard: handles corrupted or malformed stored sessions safely', async () => {
    const driver = new MemoryStorageDriver();
    driver.setItem(MOCK_AUTH_SESSION_KEY, '{ malformed-unparseable-json');

    const authClient = new MockAuthClient({ driver });
    expect(await authClient.getSession()).toBeNull();
    expect(await authClient.getUser()).toBeNull();
    expect(JSON.parse(driver.getItem(MOCK_AUTH_SESSION_KEY)!)).toBeNull();
  });

  it('safeguard: repeated signOut calls are idempotent and safe', async () => {
    const driver = new MemoryStorageDriver();
    const authClient = new MockAuthClient({ driver });

    const listener = vi.fn();
    authClient.onAuthStateChange(listener);

    // First signOut -> fires listener with null
    await authClient.signOut();
    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener).toHaveBeenCalledWith(null);

    // Second signOut -> idempotent no-op, does not re-fire listener
    listener.mockClear();
    await authClient.signOut();
    expect(listener).not.toHaveBeenCalled();
    expect(await authClient.getSession()).toBeNull();
  });

  it('safeguard: repeated unsubscribe calls are idempotent and safe', () => {
    const driver = new MemoryStorageDriver();
    const authClient = new MockAuthClient({ driver });

    const listener = vi.fn();
    const unsubscribe = authClient.onAuthStateChange(listener);

    // Call unsubscribe twice
    expect(() => {
      unsubscribe();
      unsubscribe();
    }).not.toThrow();
  });

  it('safeguard: duplicate email registration is case-insensitive', async () => {
    const driver = new MemoryStorageDriver();
    const authClient = new MockAuthClient({ driver });

    // Elena exists as 'elena.rostova@example.com'
    await expect(
      authClient.signUpWithPassword({
        email: 'ELENA.ROSTOVA@EXAMPLE.COM',
        password: 'newpassword123',
      })
    ).rejects.toThrow(ConflictError);
  });

  it('safeguard: rolls back in-memory user map when storage write fails during signUpWithPassword', async () => {
    let throwOnUsersKey = false;
    const failingDriver = new MemoryStorageDriver();
    const originalSetItem = failingDriver.setItem.bind(failingDriver);

    failingDriver.setItem = (key: string, val: string) => {
      if (throwOnUsersKey && key === MOCK_AUTH_USERS_KEY) {
        throw new Error('Storage write failed during user registration');
      }
      originalSetItem(key, val);
    };

    const authClient = new MockAuthClient({ driver: failingDriver });

    throwOnUsersKey = true;

    await expect(
      authClient.signUpWithPassword({
        email: 'rollback-user@example.com',
        password: 'password123',
      })
    ).rejects.toThrow('Storage write failed during user registration');

    // In-memory state must be rolled back: user cannot sign in
    throwOnUsersKey = false;
    await expect(
      authClient.signInWithPassword({
        email: 'rollback-user@example.com',
        password: 'password123',
      })
    ).rejects.toThrow(UnauthorizedError);
  });

  it('safeguard: rolls back in-memory session when storage write fails during session persistence', async () => {
    let throwOnSessionKey = false;
    const failingDriver = new MemoryStorageDriver();
    const originalSetItem = failingDriver.setItem.bind(failingDriver);

    failingDriver.setItem = (key: string, val: string) => {
      if (throwOnSessionKey && key === MOCK_AUTH_SESSION_KEY) {
        throw new Error('Storage write failed during session persistence');
      }
      originalSetItem(key, val);
    };

    const authClient = new MockAuthClient({ driver: failingDriver });
    const initialSession = await authClient.getSession();
    expect(initialSession?.user.id).toBe(DEMO_USER_ELENA_ID);

    // Attempt to switch user while storage throws
    throwOnSessionKey = true;

    await expect(authClient.switchUser(DEMO_USER_MARCUS_ID)).rejects.toThrow(
      'Storage write failed during session persistence'
    );

    // In-memory session must be rolled back to Elena
    const rolledBackSession = await authClient.getSession();
    expect(rolledBackSession?.user.id).toBe(DEMO_USER_ELENA_ID);
  });

  it('safeguard: intentional sign-out persists across client reloads and does not revert to auto-authenticating Elena', async () => {
    // 1. Create MockAuthClient with a persistent MemoryStorageDriver
    const driver = new MemoryStorageDriver();
    const client1 = new MockAuthClient({ driver });

    // 2. Sign in as Marcus
    const marcusSession = await client1.signInWithPassword({
      email: 'marcus.vance@example.com',
      password: DEFAULT_DEMO_PASSWORD,
    });
    expect(marcusSession.user.id).toBe(DEMO_USER_MARCUS_ID);

    // 3. Sign out
    await client1.signOut();
    expect(await client1.getSession()).toBeNull();
    expect(await client1.getUser()).toBeNull();

    // 4. Create a new MockAuthClient using the same driver (simulating browser reload)
    const client2 = new MockAuthClient({ driver });

    // 5. Verify getSession() and getUser() both return null
    expect(await client2.getSession()).toBeNull();
    expect(await client2.getUser()).toBeNull();

    // 6. Verify the new instance does not automatically authenticate Elena
    const sessionAfterReload = await client2.getSession();
    expect(sessionAfterReload).toBeNull();
    const userAfterReload = await client2.getUser();
    expect(userAfterReload).toBeNull();
  });

  it('safeguard: genuinely fresh first-time installation initializes Elena demo session', async () => {
    // Empty storage with zero keys
    const freshDriver = new MemoryStorageDriver();
    expect(freshDriver.getItem(MOCK_AUTH_SESSION_KEY)).toBeNull();

    const freshClient = new MockAuthClient({ driver: freshDriver });
    const session = await freshClient.getSession();
    expect(session).not.toBeNull();
    expect(session!.user.id).toBe(DEMO_USER_ELENA_ID);
    expect(session!.user.email).toBe('elena.rostova@example.com');

    const user = await freshClient.getUser();
    expect(user).not.toBeNull();
    expect(user!.id).toBe(DEMO_USER_ELENA_ID);

    // Stored key must now exist
    expect(freshDriver.getItem(MOCK_AUTH_SESSION_KEY)).not.toBeNull();
  });

  it('safeguard: getUser() cannot return an authenticated user from an expired session', async () => {
    const driver = new MemoryStorageDriver();
    const authClient = new MockAuthClient({ driver });

    // Inject expired session
    const expiredSession = {
      user: {
        id: DEMO_USER_ELENA_ID,
        email: 'elena.rostova@example.com',
        display_name: 'Elena Rostova',
        avatar_url: null,
      },
      access_token: 'mock-access-token-expired',
      expires_at: Math.floor(Date.now() / 1000) - 100,
    };
    authClient.setMockSession(expiredSession);

    // Both getUser() and getSession() must return null
    expect(await authClient.getUser()).toBeNull();
    expect(await authClient.getSession()).toBeNull();
  });

  describe('Strict Stored and In-Memory Session Validation', () => {
    it('safeguard: rejects stored session missing expires_at', async () => {
      const driver = new MemoryStorageDriver();
      const invalid = {
        user: {
          id: DEMO_USER_ELENA_ID,
          email: 'elena.rostova@example.com',
          display_name: 'Elena Rostova',
        },
        access_token: 'mock-tok',
      };
      driver.setItem(MOCK_AUTH_SESSION_KEY, JSON.stringify(invalid));

      const client = new MockAuthClient({ driver });
      expect(await client.getSession()).toBeNull();
      expect(await client.getUser()).toBeNull();
      expect(JSON.parse(driver.getItem(MOCK_AUTH_SESSION_KEY)!)).toBeNull();
    });

    it('safeguard: rejects stored session with string expires_at', async () => {
      const driver = new MemoryStorageDriver();
      const invalid = {
        user: {
          id: DEMO_USER_ELENA_ID,
          email: 'elena.rostova@example.com',
          display_name: 'Elena Rostova',
        },
        access_token: 'mock-tok',
        expires_at: '2099-01-01T00:00:00Z',
      };
      driver.setItem(MOCK_AUTH_SESSION_KEY, JSON.stringify(invalid));

      const client = new MockAuthClient({ driver });
      expect(await client.getSession()).toBeNull();
      expect(await client.getUser()).toBeNull();
      expect(JSON.parse(driver.getItem(MOCK_AUTH_SESSION_KEY)!)).toBeNull();
    });

    it('safeguard: rejects stored session with NaN expires_at', async () => {
      const driver = new MemoryStorageDriver();
      // In JSON, NaN serializes to null
      const invalid = {
        user: {
          id: DEMO_USER_ELENA_ID,
          email: 'elena.rostova@example.com',
          display_name: 'Elena Rostova',
        },
        access_token: 'mock-tok',
        expires_at: null,
      };
      driver.setItem(MOCK_AUTH_SESSION_KEY, JSON.stringify(invalid));

      const client = new MockAuthClient({ driver });
      expect(await client.getSession()).toBeNull();
      expect(await client.getUser()).toBeNull();
      expect(JSON.parse(driver.getItem(MOCK_AUTH_SESSION_KEY)!)).toBeNull();
    });

    it('safeguard: rejects stored session with infinite or overflowed expires_at', async () => {
      const driver = new MemoryStorageDriver();
      // Overflow float in JSON parses to Infinity in JS
      const rawJson = JSON.stringify({
        user: {
          id: DEMO_USER_ELENA_ID,
          email: 'elena.rostova@example.com',
          display_name: 'Elena Rostova',
        },
        access_token: 'mock-tok',
      }).replace('}', ',"expires_at":1e309}');
      driver.setItem(MOCK_AUTH_SESSION_KEY, rawJson);

      const client = new MockAuthClient({ driver });
      expect(await client.getSession()).toBeNull();
      expect(await client.getUser()).toBeNull();
      expect(JSON.parse(driver.getItem(MOCK_AUTH_SESSION_KEY)!)).toBeNull();
    });

    it('safeguard: rejects stored session with malformed user object', async () => {
      const driver = new MemoryStorageDriver();
      const invalid = {
        user: {
          id: '', // Empty user ID
          email: 'elena.rostova@example.com',
        },
        access_token: 'mock-tok',
        expires_at: Math.floor(Date.now() / 1000) + 3600,
      };
      driver.setItem(MOCK_AUTH_SESSION_KEY, JSON.stringify(invalid));

      const client = new MockAuthClient({ driver });
      expect(await client.getSession()).toBeNull();
      expect(await client.getUser()).toBeNull();
      expect(JSON.parse(driver.getItem(MOCK_AUTH_SESSION_KEY)!)).toBeNull();
    });

    it('safeguard: rejects stored session that is already expired', async () => {
      const driver = new MemoryStorageDriver();
      const expired = {
        user: {
          id: DEMO_USER_ELENA_ID,
          email: 'elena.rostova@example.com',
          display_name: 'Elena Rostova',
        },
        access_token: 'mock-tok',
        expires_at: Math.floor(Date.now() / 1000) - 60,
      };
      driver.setItem(MOCK_AUTH_SESSION_KEY, JSON.stringify(expired));

      const client = new MockAuthClient({ driver });
      expect(await client.getSession()).toBeNull();
      expect(await client.getUser()).toBeNull();
      expect(JSON.parse(driver.getItem(MOCK_AUTH_SESSION_KEY)!)).toBeNull();
    });

    it('safeguard: getSession() rejects in-memory sessions with invalid expiration values (undefined, NaN, Infinity, non-numeric)', async () => {
      const driver = new MemoryStorageDriver();
      const client = new MockAuthClient({ driver });

      const baseUser = {
        id: DEMO_USER_ELENA_ID,
        email: 'elena.rostova@example.com',
        display_name: 'Elena Rostova',
        avatar_url: null,
      };

      // 1. undefined expires_at
      client.setMockSession({
        user: baseUser,
        access_token: 'tok-1',
        expires_at: undefined as unknown as number,
      });
      expect(await client.getSession()).toBeNull();
      expect(await client.getUser()).toBeNull();

      // 2. NaN expires_at
      client.setMockSession({
        user: baseUser,
        access_token: 'tok-2',
        expires_at: NaN,
      });
      expect(await client.getSession()).toBeNull();
      expect(await client.getUser()).toBeNull();

      // 3. Infinity expires_at
      client.setMockSession({
        user: baseUser,
        access_token: 'tok-3',
        expires_at: Infinity,
      });
      expect(await client.getSession()).toBeNull();
      expect(await client.getUser()).toBeNull();

      // 4. Non-numeric string expires_at
      client.setMockSession({
        user: baseUser,
        access_token: 'tok-4',
        expires_at: 'never' as unknown as number,
      });
      expect(await client.getSession()).toBeNull();
      expect(await client.getUser()).toBeNull();
    });

    it('safeguard: rejects stored session missing access_token or with empty access_token', async () => {
      const driver = new MemoryStorageDriver();
      const nowInSeconds = Math.floor(Date.now() / 1000);

      // 1. Missing access_token
      const missingToken = {
        user: { ...DEMO_USERS[DEMO_USER_ELENA_ID] },
        expires_at: nowInSeconds + 3600,
      };
      driver.setItem(MOCK_AUTH_SESSION_KEY, JSON.stringify(missingToken));
      const client1 = new MockAuthClient({ driver });
      expect(await client1.getSession()).toBeNull();
      expect(await client1.getUser()).toBeNull();
      expect(JSON.parse(driver.getItem(MOCK_AUTH_SESSION_KEY)!)).toBeNull();

      // 2. Empty string access_token
      const emptyToken = {
        user: { ...DEMO_USERS[DEMO_USER_ELENA_ID] },
        access_token: '   ',
        expires_at: nowInSeconds + 3600,
      };
      driver.setItem(MOCK_AUTH_SESSION_KEY, JSON.stringify(emptyToken));
      const client2 = new MockAuthClient({ driver });
      expect(await client2.getSession()).toBeNull();
      expect(await client2.getUser()).toBeNull();
      expect(JSON.parse(driver.getItem(MOCK_AUTH_SESSION_KEY)!)).toBeNull();
    });

    it('safeguard: rejects stored session missing user property or required user fields', async () => {
      const driver = new MemoryStorageDriver();
      const nowInSeconds = Math.floor(Date.now() / 1000);

      // 1. Missing user property entirely
      const missingUser = {
        access_token: 'mock-tok',
        expires_at: nowInSeconds + 3600,
      };
      driver.setItem(MOCK_AUTH_SESSION_KEY, JSON.stringify(missingUser));
      const client1 = new MockAuthClient({ driver });
      expect(await client1.getSession()).toBeNull();
      expect(await client1.getUser()).toBeNull();
      expect(JSON.parse(driver.getItem(MOCK_AUTH_SESSION_KEY)!)).toBeNull();

      // 2. User missing email
      const userMissingEmail = {
        user: {
          id: DEMO_USER_ELENA_ID,
          display_name: 'Elena Rostova',
        },
        access_token: 'mock-tok',
        expires_at: nowInSeconds + 3600,
      };
      driver.setItem(MOCK_AUTH_SESSION_KEY, JSON.stringify(userMissingEmail));
      const client2 = new MockAuthClient({ driver });
      expect(await client2.getSession()).toBeNull();
      expect(await client2.getUser()).toBeNull();
      expect(JSON.parse(driver.getItem(MOCK_AUTH_SESSION_KEY)!)).toBeNull();

      // 3. User missing display_name
      const userMissingDisplayName = {
        user: {
          id: DEMO_USER_ELENA_ID,
          email: 'elena.rostova@example.com',
        },
        access_token: 'mock-tok',
        expires_at: nowInSeconds + 3600,
      };
      driver.setItem(MOCK_AUTH_SESSION_KEY, JSON.stringify(userMissingDisplayName));
      const client3 = new MockAuthClient({ driver });
      expect(await client3.getSession()).toBeNull();
      expect(await client3.getUser()).toBeNull();
      expect(JSON.parse(driver.getItem(MOCK_AUTH_SESSION_KEY)!)).toBeNull();
    });

    it('safeguard: rejects stored session whose user ID exists but email conflicts with registered user', async () => {
      const driver = new MemoryStorageDriver();
      const nowInSeconds = Math.floor(Date.now() / 1000);

      const conflictingEmail = {
        user: {
          id: DEMO_USER_ELENA_ID,
          email: 'imposter@example.com', // Registered email is 'elena.rostova@example.com'
          display_name: 'Elena Rostova',
          avatar_url: null,
        },
        access_token: 'mock-access-token-conflicting',
        expires_at: nowInSeconds + 3600,
      };
      driver.setItem(MOCK_AUTH_SESSION_KEY, JSON.stringify(conflictingEmail));

      const client = new MockAuthClient({ driver });
      expect(await client.getSession()).toBeNull();
      expect(await client.getUser()).toBeNull();
      // Must not auto-authenticate to Elena either
      expect(JSON.parse(driver.getItem(MOCK_AUTH_SESSION_KEY)!)).toBeNull();
    });

    it('safeguard: rejects stored session whose user ID exists but display name conflicts with registered user', async () => {
      const driver = new MemoryStorageDriver();
      const nowInSeconds = Math.floor(Date.now() / 1000);

      const conflictingDisplayName = {
        user: {
          id: DEMO_USER_ELENA_ID,
          email: 'elena.rostova@example.com',
          display_name: 'Imposter Elena', // Registered display name is 'Elena Rostova'
          avatar_url: null,
        },
        access_token: 'mock-access-token-conflicting',
        expires_at: nowInSeconds + 3600,
      };
      driver.setItem(MOCK_AUTH_SESSION_KEY, JSON.stringify(conflictingDisplayName));

      const client = new MockAuthClient({ driver });
      expect(await client.getSession()).toBeNull();
      expect(await client.getUser()).toBeNull();
      // Must not auto-authenticate to Elena either
      expect(JSON.parse(driver.getItem(MOCK_AUTH_SESSION_KEY)!)).toBeNull();
    });

    it('safeguard: re-hydrates restored user data from authoritative user registry rather than trusting stale persisted display data', async () => {
      const driver = new MemoryStorageDriver();
      const nowInSeconds = Math.floor(Date.now() / 1000);

      // Valid session matching Elena
      const validStored = {
        user: {
          id: DEMO_USER_ELENA_ID,
          email: 'elena.rostova@example.com',
          display_name: 'Elena Rostova',
          avatar_url: null,
        },
        access_token: 'mock-access-token-valid',
        expires_at: nowInSeconds + 3600,
      };
      driver.setItem(MOCK_AUTH_SESSION_KEY, JSON.stringify(validStored));

      const client = new MockAuthClient({ driver });
      const restored = await client.getSession();
      expect(restored).not.toBeNull();
      expect(restored!.user.id).toBe(DEMO_USER_ELENA_ID);
      expect(restored!.user.email).toBe('elena.rostova@example.com');
      expect(restored!.user.display_name).toBe('Elena Rostova');
    });
  });
});
