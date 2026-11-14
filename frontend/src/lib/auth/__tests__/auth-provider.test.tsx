/**
 * AuthProvider and useAuth Integration & Lifecycle Test Suite
 *
 * Verifies AuthContext distribution (6..10), sign-up lifecycle (14A..E),
 * Suspense commit authority (19), cancellation contracts (27A & 27B),
 * and commit diagnostic failure isolation (DIAG-6).
 */

import React, { Suspense, useLayoutEffect } from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, act } from '@testing-library/react';
import { AuthProvider, useAuth, type AuthContextValue } from '../auth-provider';
import type { AuthSession } from '../types';
import { MockAuthClient, MOCK_AUTH_SESSION_KEY } from '../mock-auth-client';
import { MemoryStorageDriver } from '../../api/storage/memory-storage-driver';
import { CancellationError, ConflictError, ValidationError } from '../../api/errors';
import { createDeferred, withTimeout } from './test-helpers';
import type { AuthProviderTestHooks } from '../diagnostics';
import type { ClientCoordinator } from '../client-coordinator';

function AuthStateInspector() {
  const auth = useAuth();
  return (
    <div>
      <div data-testid="auth-loading">{auth.isLoading ? 'loading' : 'ready'}</div>
      <div data-testid="auth-status">{auth.isAuthenticated ? 'authenticated' : 'unauthenticated'}</div>
      <div data-testid="auth-email">{auth.user?.email ?? 'none'}</div>
      <div data-testid="auth-coord-id">{auth.coordinatorId}</div>
    </div>
  );
}

describe('AuthProvider & useAuth Core Context Suite (Tests 6..10)', () => {
  let driver: MemoryStorageDriver;
  let client: MockAuthClient;

  beforeEach(() => {
    driver = new MemoryStorageDriver();
    client = new MockAuthClient({ driver });
  });

  it('Test 6: throws when useAuth is consumed outside AuthProvider', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      expect(() => {
        render(<AuthStateInspector />);
      }).toThrow('useAuth must be used within an AuthProvider');
    } finally {
      errorSpy.mockRestore();
    }
  });

  it('Test 7: initializes unauthenticated when no session exists in storage', async () => {
    driver.setItem(MOCK_AUTH_SESSION_KEY, JSON.stringify(null));
    const unauthClient = new MockAuthClient({ driver });
    await act(async () => {
      render(
        <AuthProvider client={unauthClient}>
          <AuthStateInspector />
        </AuthProvider>
      );
    });

    expect(screen.getByTestId('auth-loading').textContent).toBe('ready');
    expect(screen.getByTestId('auth-status').textContent).toBe('unauthenticated');
    expect(screen.getByTestId('auth-email').textContent).toBe('none');
  });

  it('Test 8: signs in with password, sets user session, and updates state', async () => {
    let authContext!: AuthContextValue;

    function ActionComponent() {
      authContext = useAuth();
      return <AuthStateInspector />;
    }

    await act(async () => {
      render(
        <AuthProvider client={client}>
          <ActionComponent />
        </AuthProvider>
      );
    });

    await act(async () => {
      await authContext.signInWithPassword({
        email: 'elena.rostova@example.com',
        password: 'password123',
      });
    });

    expect(screen.getByTestId('auth-status').textContent).toBe('authenticated');
    expect(screen.getByTestId('auth-email').textContent).toBe('elena.rostova@example.com');
  });

  it('Test 9: signs out and clears session state', async () => {
    let authContext!: AuthContextValue;

    function ActionComponent() {
      authContext = useAuth();
      return <AuthStateInspector />;
    }

    await act(async () => {
      render(
        <AuthProvider client={client}>
          <ActionComponent />
        </AuthProvider>
      );
    });

    await act(async () => {
      await authContext.signInWithPassword({
        email: 'elena.rostova@example.com',
        password: 'password123',
      });
    });

    expect(screen.getByTestId('auth-status').textContent).toBe('authenticated');

    await act(async () => {
      await authContext.signOut();
    });

    expect(screen.getByTestId('auth-status').textContent).toBe('unauthenticated');
    expect(screen.getByTestId('auth-email').textContent).toBe('none');
  });

  it('Test 10: propagates external onAuthStateChange events to consumers', async () => {
    await act(async () => {
      render(
        <AuthProvider client={client}>
          <AuthStateInspector />
        </AuthProvider>
      );
    });

    await act(async () => {
      await client.signInWithPassword({
        email: 'marcus.vance@example.com',
        password: 'password123',
      });
    });

    expect(screen.getByTestId('auth-status').textContent).toBe('authenticated');
    expect(screen.getByTestId('auth-email').textContent).toBe('marcus.vance@example.com');
  });
});

describe('AuthProvider Dedicated Sign-Up Suite (Tests 14A..14E)', () => {
  let driver: MemoryStorageDriver;

  beforeEach(() => {
    driver = new MemoryStorageDriver();
  });

  it('Test 14A: creates account and authenticates when email confirmation is disabled', async () => {
    const client = new MockAuthClient({ driver, requireEmailConfirmation: false });
    let authContext!: AuthContextValue;

    function ActionComponent() {
      authContext = useAuth();
      return <AuthStateInspector />;
    }

    await act(async () => {
      render(
        <AuthProvider client={client}>
          <ActionComponent />
        </AuthProvider>
      );
    });

    await act(async () => {
      const res = await authContext.signUpWithPassword({
        email: 'newuser@example.com',
        password: 'SecurePassword123!',
        display_name: 'New User',
      });
      expect(res.user.email).toBe('newuser@example.com');
      expect(res.session).not.toBeNull();
    });

    expect(screen.getByTestId('auth-status').textContent).toBe('authenticated');
    expect(screen.getByTestId('auth-email').textContent).toBe('newuser@example.com');
  });

  it('Test 14B: creates user without active session when email confirmation is enabled', async () => {
    driver.setItem(MOCK_AUTH_SESSION_KEY, JSON.stringify(null));
    const client = new MockAuthClient({ driver, requireEmailConfirmation: true });
    let authContext!: AuthContextValue;

    function ActionComponent() {
      authContext = useAuth();
      return <AuthStateInspector />;
    }

    await act(async () => {
      render(
        <AuthProvider client={client}>
          <ActionComponent />
        </AuthProvider>
      );
    });

    await act(async () => {
      const res = await authContext.signUpWithPassword({
        email: 'confirm.user@example.com',
        password: 'SecurePassword123!',
      });
      expect(res.user.email).toBe('confirm.user@example.com');
      expect(res.session).toBeNull();
    });

    // Still unauthenticated because confirmation is required
    expect(screen.getByTestId('auth-status').textContent).toBe('unauthenticated');
  });

  it('Test 14C: duplicate email sign up rejects with ConflictError', async () => {
    const client = new MockAuthClient({ driver });
    let authContext!: AuthContextValue;

    function ActionComponent() {
      authContext = useAuth();
      return <AuthStateInspector />;
    }

    await act(async () => {
      render(
        <AuthProvider client={client}>
          <ActionComponent />
        </AuthProvider>
      );
    });

    // Existing demo user
    await expect(
      authContext.signUpWithPassword({
        email: 'elena.rostova@example.com',
        password: 'password123',
      })
    ).rejects.toThrow(ConflictError);
  });

  it('Test 14D: invalid credentials on sign up reject with ValidationError', async () => {
    const client = new MockAuthClient({ driver });
    let authContext!: AuthContextValue;

    function ActionComponent() {
      authContext = useAuth();
      return <AuthStateInspector />;
    }

    await act(async () => {
      render(
        <AuthProvider client={client}>
          <ActionComponent />
        </AuthProvider>
      );
    });

    // Missing email
    await expect(
      authContext.signUpWithPassword({
        email: '',
        password: 'password123',
      })
    ).rejects.toThrow(ValidationError);
  });

  it('Test 14E: unmounting provider during active sign up cleanly cancels coordinator', async () => {
    const client = new MockAuthClient({ driver });
    const gate = createDeferred<void>();
    const originalSignUp = client.signUpWithPassword.bind(client);

    vi.spyOn(client, 'signUpWithPassword').mockImplementation(async (creds) => {
      await gate.promise;
      return originalSignUp(creds);
    });

    let authContext!: AuthContextValue;
    function ActionComponent() {
      authContext = useAuth();
      return <AuthStateInspector />;
    }

    let unmountFn!: () => void;
    await act(async () => {
      const res = render(
        <AuthProvider client={client}>
          <ActionComponent />
        </AuthProvider>
      );
      unmountFn = res.unmount;
    });

    let observedError: unknown = null;
    const signUpPromise = authContext.signUpWithPassword({
      email: 'unmount.test@example.com',
      password: 'password123',
    });
    signUpPromise.catch((err) => {
      observedError = err;
    });

    // Unmount before gate opens
    await act(async () => {
      unmountFn();
    });

    await expect(signUpPromise).rejects.toThrow(CancellationError);
    expect(observedError).toBeInstanceOf(CancellationError);

    gate.resolve();
  });
});

describe('Suspense Commit Authority Suite (Test 19)', () => {
  it('Test 19: proves uncommitted suspended render does not publish authority and committed provider remains authoritative', async () => {
    const driverA = new MemoryStorageDriver();
    const driverB = new MemoryStorageDriver();
    const clientA = new MockAuthClient({ driver: driverA });
    const clientB = new MockAuthClient({ driver: driverB });

    let coordinatorAId = '';
    let coordinatorBId = '';

    const testHooksA: AuthProviderTestHooks = {
      onCoordinatorCommitted: (coord) => {
        coordinatorAId = (coord as ClientCoordinator).getId();
      },
    };

    const testHooksB: AuthProviderTestHooks = {
      onCoordinatorCommitted: (coord) => {
        coordinatorBId = (coord as ClientCoordinator).getId();
      },
    };

    const suspendGate = createDeferred<void>();
    let capturedAuthA: AuthContextValue | null = null;
    let capturedAuthB: AuthContextValue | null = null;

    function ConsumerChild({
      shouldSuspend,
      onCommittedAuth,
    }: {
      shouldSuspend: boolean;
      onCommittedAuth: (auth: AuthContextValue) => void;
    }) {
      const auth = useAuth();

      // Render phase: if shouldSuspend, throw the promise without mutating external state
      if (shouldSuspend) {
        throw suspendGate.promise;
      }

      // Commit phase: only runs when render completes and commits
      useLayoutEffect(() => {
        onCommittedAuth(auth);
      }, [auth, onCommittedAuth]);

      return (
        <div>
          <span data-testid="active-coord-id">{auth.coordinatorId}</span>
        </div>
      );
    }

    function TestHarness({
      client,
      testHooks,
      shouldSuspend,
      onCommittedAuth,
    }: {
      client: MockAuthClient;
      testHooks: AuthProviderTestHooks;
      shouldSuspend: boolean;
      onCommittedAuth: (auth: AuthContextValue) => void;
    }) {
      return (
        <Suspense fallback={<div data-testid="suspense-fallback">Loading fallback...</div>}>
          <AuthProvider client={client} __testHooks={testHooks}>
            <ConsumerChild shouldSuspend={shouldSuspend} onCommittedAuth={onCommittedAuth} />
          </AuthProvider>
        </Suspense>
      );
    }

    // Phase 1: Mount with Provider A
    let rerenderFn!: (ui: React.ReactElement) => void;
    await act(async () => {
      const result = render(
        <TestHarness
          client={clientA}
          testHooks={testHooksA}
          shouldSuspend={false}
          onCommittedAuth={(auth) => {
            capturedAuthA = auth;
          }}
        />
      );
      rerenderFn = result.rerender;
    });

    expect(coordinatorAId).toBeTruthy();
    expect(capturedAuthA).not.toBeNull();
    expect(screen.getByTestId('active-coord-id').textContent).toBe(coordinatorAId);

    // Phase 2: Rerender with Provider B in suspended state
    await act(async () => {
      rerenderFn(
        <TestHarness
          client={clientB}
          testHooks={testHooksB}
          shouldSuspend={true}
          onCommittedAuth={(auth) => {
            capturedAuthB = auth;
          }}
        />
      );
    });

    // Provider B suspended -> fallback is displayed
    expect(screen.getByTestId('suspense-fallback')).toBeTruthy();
    // B has NOT committed because render threw before commit
    expect(coordinatorBId).toBe('');
    expect(capturedAuthB).toBeNull();

    // Phase 3: Resolve Suspense gate and rerender Provider B without suspension
    suspendGate.resolve();

    await act(async () => {
      rerenderFn(
        <TestHarness
          client={clientB}
          testHooks={testHooksB}
          shouldSuspend={false}
          onCommittedAuth={(auth) => {
            capturedAuthB = auth;
          }}
        />
      );
    });

    // Provider B now successfully committed
    expect(coordinatorBId).toBeTruthy();
    expect(coordinatorBId).not.toBe(coordinatorAId);
    expect(capturedAuthB).not.toBeNull();
    expect(screen.getByTestId('active-coord-id').textContent).toBe(coordinatorBId);
  });
});

describe('Cancellation Scenarios (Tests 27A & 27B)', () => {
  it('Test 27A: Scenario A — in-flight cancellation rejects caller immediately while late result reconciles safely', async () => {
    const driver = new MemoryStorageDriver();
    const client = new MockAuthClient({ driver });

    const m1Gate = createDeferred<void>();
    const m1Started = createDeferred<void>();
    const originalSignIn = client.signInWithPassword.bind(client);

    vi.spyOn(client, 'signInWithPassword').mockImplementation(async (creds) => {
      m1Started.resolve();
      await m1Gate.promise;
      return originalSignIn(creds);
    });

    let lateResultProcessed = false;
    let drainFinalized = false;
    let capturedCoordinator!: ClientCoordinator;

    const testHooks: AuthProviderTestHooks = {
      onCoordinatorCommitted: (coord) => {
        capturedCoordinator = coord as ClientCoordinator;
      },
      onLateResultProcessed: () => {
        lateResultProcessed = true;
      },
      onDrainFinalized: () => {
        drainFinalized = true;
      },
    };

    let authContext!: AuthContextValue;
    function ActionComponent() {
      authContext = useAuth();
      return <AuthStateInspector />;
    }

    await act(async () => {
      render(
        <AuthProvider client={client} __testHooks={testHooks}>
          <ActionComponent />
        </AuthProvider>
      );
    });

    // Start in-flight mutation
    const m1Promise = authContext.signInWithPassword({
      email: 'elena.rostova@example.com',
      password: 'password123',
    });
    m1Promise.catch(() => {});

    await withTimeout(m1Started.promise, 1000);
    expect(capturedCoordinator.hasActiveMutation()).toBe(true);

    // Cancel coordinator while physically in-flight
    capturedCoordinator.cancel();

    // Caller promise rejects immediately with CancellationError
    await expect(m1Promise).rejects.toThrow(CancellationError);

    // Release gate so physical operation completes
    m1Gate.resolve();

    // Verify late result reconciliation occurred
    await act(async () => {
      await new Promise((r) => setTimeout(r, 10));
    });

    expect(lateResultProcessed).toBe(true);
    expect(drainFinalized).toBe(true);
    expect(capturedCoordinator.getIsDrainingMutations()).toBe(false);
    expect(capturedCoordinator.hasActiveMutation()).toBe(false);
  });

  it('Test 27B: Scenario B — cancellation before physical start rejects immediately and NEVER runs physical operation', async () => {
    const driver = new MemoryStorageDriver();
    const client = new MockAuthClient({ driver });

    const m1Gate = createDeferred<void>();
    const m1Started = createDeferred<void>();
    const m2Started = createDeferred<void>();
    const originalSignIn = client.signInWithPassword.bind(client);

    vi.spyOn(client, 'signInWithPassword').mockImplementation(async (creds) => {
      if (creds.email === 'm1@example.com') {
        m1Started.resolve();
        await m1Gate.promise;
        return originalSignIn(creds);
      }
      if (creds.email === 'm2@example.com') {
        m2Started.resolve();
        return originalSignIn(creds);
      }
      return originalSignIn(creds);
    });

    let capturedCoordinator!: ClientCoordinator;
    const testHooks: AuthProviderTestHooks = {
      onCoordinatorCommitted: (coord) => {
        capturedCoordinator = coord as ClientCoordinator;
      },
    };

    let authContext!: AuthContextValue;
    function ActionComponent() {
      authContext = useAuth();
      return <AuthStateInspector />;
    }

    await act(async () => {
      render(
        <AuthProvider client={client} __testHooks={testHooks}>
          <ActionComponent />
        </AuthProvider>
      );
    });

    // Enqueue M1 (starts and holds queue)
    const m1Promise = authContext.signInWithPassword({
      email: 'm1@example.com',
      password: 'password123',
    });
    m1Promise.catch(() => {});

    // Enqueue M2 behind M1 (queued, NOT started physically)
    const m2Promise = authContext.signInWithPassword({
      email: 'm2@example.com',
      password: 'password123',
    });
    m2Promise.catch(() => {});

    await withTimeout(m1Started.promise, 1000);

    // Cancel coordinator while M2 is queued before physical start
    capturedCoordinator.cancel();

    // Both caller promises reject immediately
    await expect(m1Promise).rejects.toThrow(CancellationError);
    await expect(m2Promise).rejects.toThrow(CancellationError);

    // Release M1 gate
    m1Gate.resolve();

    await act(async () => {
      await new Promise((r) => setTimeout(r, 10));
    });

    // Invariant: M2 NEVER started physically
    expect(m2Started.isSettled).toBe(false);
    expect(capturedCoordinator.getQueueLength()).toBe(0);
    expect(capturedCoordinator.getActiveMutationCount()).toBe(0);
  });
});

describe('Diagnostic Callback Isolation Suite (DIAG-6)', () => {
  it('DIAG-6: isolates throwing onCoordinatorCommitted callback so provider context remains available to consumers', async () => {
    const driver = new MemoryStorageDriver();
    const client = new MockAuthClient({ driver });

    let unmountFn!: () => void;
    await act(async () => {
      const result = render(
        <AuthProvider
          client={client}
          hookConfig={{ id: 'hook-diag-6' }}
          __testHooks={{
            onCoordinatorCommitted: () => {
              throw new Error('Hostile provider committed failure!');
            },
          }}
        >
          <AuthStateInspector />
        </AuthProvider>
      );
      unmountFn = result.unmount;
    });

    // Child consumer rendered and received valid coordinator ID despite throwing callback
    expect(screen.getByTestId('auth-coord-id').textContent).toBeTruthy();

    // Unmount completes without throwing
    await act(async () => {
      expect(() => unmountFn()).not.toThrow();
    });
  });
});

describe('Auth Bootstrap Race & Stale Reconciliation Invariants', () => {
  it('RACE-1: delayed initial getSession() cannot overwrite a newer successful sign-in', async () => {
    const driver = new MemoryStorageDriver();
    driver.setItem(MOCK_AUTH_SESSION_KEY, JSON.stringify(null));
    const client = new MockAuthClient({ driver });

    const getSessionGate = createDeferred<AuthSession | null>();
    const getSessionStarted = createDeferred<void>();

    client.getSession = async () => {
      getSessionStarted.resolve();
      return getSessionGate.promise;
    };

    let authContext!: AuthContextValue;
    function Consumer() {
      authContext = useAuth();
      return <AuthStateInspector />;
    }

    await act(async () => {
      render(
        <AuthProvider client={client}>
          <Consumer />
        </AuthProvider>
      );
    });

    await getSessionStarted.promise;
    expect(screen.getByTestId('auth-loading').textContent).toBe('loading');

    // Newer sign-in arrives while getSession is in flight
    await act(async () => {
      await authContext.signInWithPassword({
        email: 'elena.rostova@example.com',
        password: 'password123',
      });
    });

    expect(screen.getByTestId('auth-status').textContent).toBe('authenticated');
    expect(screen.getByTestId('auth-email').textContent).toBe('elena.rostova@example.com');
    expect(screen.getByTestId('auth-loading').textContent).toBe('ready');

    // Delayed initial getSession resolves with null (older state)
    await act(async () => {
      getSessionGate.resolve(null);
    });

    // Invariant: newer sign-in is NOT overwritten
    expect(screen.getByTestId('auth-status').textContent).toBe('authenticated');
    expect(screen.getByTestId('auth-email').textContent).toBe('elena.rostova@example.com');
    expect(screen.getByTestId('auth-loading').textContent).toBe('ready');
  });

  it('RACE-2: delayed initial getSession() cannot overwrite a newer sign-out', async () => {
    const driver = new MemoryStorageDriver();
    const client = new MockAuthClient({ driver });
    const initialSession = await client.signInWithPassword({
      email: 'elena.rostova@example.com',
      password: 'password123',
    });
    expect(initialSession).not.toBeNull();

    const getSessionGate = createDeferred<AuthSession | null>();
    const getSessionStarted = createDeferred<void>();

    client.getSession = async () => {
      getSessionStarted.resolve();
      return getSessionGate.promise;
    };

    let authContext!: AuthContextValue;
    function Consumer() {
      authContext = useAuth();
      return <AuthStateInspector />;
    }

    await act(async () => {
      render(
        <AuthProvider client={client}>
          <Consumer />
        </AuthProvider>
      );
    });

    await getSessionStarted.promise;

    // User signs out while initial getSession is in flight
    await act(async () => {
      await authContext.signOut();
    });

    expect(screen.getByTestId('auth-status').textContent).toBe('unauthenticated');
    expect(screen.getByTestId('auth-email').textContent).toBe('none');

    // Delayed initial getSession resolves with old Elena session
    await act(async () => {
      getSessionGate.resolve(initialSession);
    });

    // Invariant: newer signed-out state is NOT overwritten
    expect(screen.getByTestId('auth-status').textContent).toBe('unauthenticated');
    expect(screen.getByTestId('auth-email').textContent).toBe('none');
    expect(screen.getByTestId('auth-loading').textContent).toBe('ready');
  });

  it('RACE-3: delayed initial getSession() cannot overwrite an external auth state-change event', async () => {
    const driver = new MemoryStorageDriver();
    driver.setItem(MOCK_AUTH_SESSION_KEY, JSON.stringify(null));
    const client = new MockAuthClient({ driver });

    const getSessionGate = createDeferred<AuthSession | null>();
    const getSessionStarted = createDeferred<void>();

    client.getSession = async () => {
      getSessionStarted.resolve();
      return getSessionGate.promise;
    };

    await act(async () => {
      render(
        <AuthProvider client={client}>
          <AuthStateInspector />
        </AuthProvider>
      );
    });

    await getSessionStarted.promise;

    // External login occurs on client directly (e.g. cross-tab or token refresh)
    await act(async () => {
      await client.signInWithPassword({
        email: 'marcus.vance@example.com',
        password: 'password123',
      });
    });

    expect(screen.getByTestId('auth-status').textContent).toBe('authenticated');
    expect(screen.getByTestId('auth-email').textContent).toBe('marcus.vance@example.com');

    // Delayed initial getSession resolves with null
    await act(async () => {
      getSessionGate.resolve(null);
    });

    // Invariant: external event is NOT overwritten
    expect(screen.getByTestId('auth-status').textContent).toBe('authenticated');
    expect(screen.getByTestId('auth-email').textContent).toBe('marcus.vance@example.com');
  });

  it('RACE-4: a stale bootstrap rejection cannot overwrite a newer authentication state', async () => {
    const driver = new MemoryStorageDriver();
    driver.setItem(MOCK_AUTH_SESSION_KEY, JSON.stringify(null));
    const client = new MockAuthClient({ driver });

    const getSessionGate = createDeferred<AuthSession | null>();
    const getSessionStarted = createDeferred<void>();

    client.getSession = async () => {
      getSessionStarted.resolve();
      return getSessionGate.promise;
    };

    let authContext!: AuthContextValue;
    function Consumer() {
      authContext = useAuth();
      return <AuthStateInspector />;
    }

    await act(async () => {
      render(
        <AuthProvider client={client}>
          <Consumer />
        </AuthProvider>
      );
    });

    await getSessionStarted.promise;

    // User signs in while getSession is pending
    await act(async () => {
      await authContext.signInWithPassword({
        email: 'elena.rostova@example.com',
        password: 'password123',
      });
    });

    expect(screen.getByTestId('auth-status').textContent).toBe('authenticated');

    // Delayed initial getSession rejects with an error
    await act(async () => {
      getSessionGate.reject(new Error('Storage failure'));
    });

    // Invariant: rejection does NOT reset authenticated state to null
    expect(screen.getByTestId('auth-status').textContent).toBe('authenticated');
    expect(screen.getByTestId('auth-email').textContent).toBe('elena.rostova@example.com');
    expect(screen.getByTestId('auth-loading').textContent).toBe('ready');
  });

  it('RACE-5: provider replacement and unmount prevent stale asynchronous updates', async () => {
    const driverA = new MemoryStorageDriver();
    const driverB = new MemoryStorageDriver();
    driverA.setItem(MOCK_AUTH_SESSION_KEY, JSON.stringify(null));
    driverB.setItem(MOCK_AUTH_SESSION_KEY, JSON.stringify(null));

    const clientA = new MockAuthClient({ driver: driverA });
    const clientB = new MockAuthClient({ driver: driverB });

    const gateA = createDeferred<AuthSession | null>();
    const startedA = createDeferred<void>();
    clientA.getSession = async () => {
      startedA.resolve();
      return gateA.promise;
    };

    const gateB = createDeferred<AuthSession | null>();
    const startedB = createDeferred<void>();
    clientB.getSession = async () => {
      startedB.resolve();
      return gateB.promise;
    };

    let rerenderFn!: (ui: React.ReactElement) => void;
    let unmountFn!: () => void;

    await act(async () => {
      const res = render(
        <AuthProvider client={clientA}>
          <AuthStateInspector />
        </AuthProvider>
      );
      rerenderFn = res.rerender;
      unmountFn = res.unmount;
    });

    await startedA.promise;

    // Replace provider client with Client B
    await act(async () => {
      rerenderFn(
        <AuthProvider client={clientB}>
          <AuthStateInspector />
        </AuthProvider>
      );
    });

    await startedB.promise;

    // Resolve Client A's gate with Elena session: must be IGNORED because Client A is cleaned up
    const elenaUser = { id: 'usr_elena_001', email: 'elena@example.com', display_name: 'Elena Rostova' };
    const elenaSession: AuthSession = { user: elenaUser, access_token: 'tok_a', expires_at: Date.now() + 3600 };
    await act(async () => {
      gateA.resolve(elenaSession);
    });

    expect(screen.getByTestId('auth-email').textContent).toBe('none');

    // Resolve Client B's gate with Marcus session: must be APPLIED
    const marcusUser = { id: 'usr_marcus_002', email: 'marcus@example.com', display_name: 'Marcus Vance' };
    const marcusSession: AuthSession = { user: marcusUser, access_token: 'tok_b', expires_at: Date.now() + 3600 };
    await act(async () => {
      gateB.resolve(marcusSession);
    });

    expect(screen.getByTestId('auth-email').textContent).toBe('marcus@example.com');
    expect(screen.getByTestId('auth-status').textContent).toBe('authenticated');

    // Unmount provider
    await act(async () => {
      unmountFn();
    });
  });

  it('RACE-6: loading state settles correctly when initial bootstrap resolves without intermediate events', async () => {
    const driver = new MemoryStorageDriver();
    driver.setItem(MOCK_AUTH_SESSION_KEY, JSON.stringify(null));
    const client = new MockAuthClient({ driver });

    const gate = createDeferred<AuthSession | null>();
    const started = createDeferred<void>();

    client.getSession = async () => {
      started.resolve();
      return gate.promise;
    };

    await act(async () => {
      render(
        <AuthProvider client={client}>
          <AuthStateInspector />
        </AuthProvider>
      );
    });

    await started.promise;
    expect(screen.getByTestId('auth-loading').textContent).toBe('loading');

    await act(async () => {
      gate.resolve(null);
    });

    expect(screen.getByTestId('auth-loading').textContent).toBe('ready');
    expect(screen.getByTestId('auth-status').textContent).toBe('unauthenticated');
  });
});
