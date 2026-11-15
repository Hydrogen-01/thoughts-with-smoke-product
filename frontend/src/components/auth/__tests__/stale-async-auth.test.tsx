import { describe, it, expect, vi } from 'vitest';
import { render, screen, act } from '@testing-library/react';
import { AuthProvider, useAuth } from '@/lib/auth/auth-provider';
import type { AuthClient } from '@/lib/auth/auth-client.interface';
import type { AuthSession, AuthUser } from '@/lib/auth/types';

describe('Stale Async Auth Epoch Protection Suite', () => {
  it('discards out-of-order getSession resolution when user signs in before bootstrap completes', async () => {
    let resolveBootstrapSession: (session: AuthSession | null) => void;
    const delayedBootstrapPromise = new Promise<AuthSession | null>((resolve) => {
      resolveBootstrapSession = resolve;
    });

    const mockElena: AuthUser = {
      id: 'elena-id',
      email: 'elena@example.com',
      display_name: 'Elena Rostova',
    };

    const mockMarcus: AuthUser = {
      id: 'marcus-id',
      email: 'marcus@example.com',
      display_name: 'Marcus Vance',
    };

    const marcusSession: AuthSession = {
      access_token: 'marcus-token',
      expires_at: Math.floor(Date.now() / 1000) + 3600,
      user: mockMarcus,
    };

    const elenaSession: AuthSession = {
      access_token: 'elena-token',
      expires_at: Math.floor(Date.now() / 1000) + 3600,
      user: mockElena,
    };

    let authStateCallback: ((session: AuthSession | null) => void) | null = null;

    const mockClient: AuthClient = {
      getSession: vi.fn(() => delayedBootstrapPromise),
      getUser: vi.fn(async () => null),
      signInWithPassword: vi.fn(async () => {
        // When sign in succeeds, trigger auth state change to marcus
        if (authStateCallback) {
          authStateCallback(marcusSession);
        }
        return marcusSession;
      }),
      signUpWithPassword: vi.fn(),
      signOut: vi.fn(),
      onAuthStateChange: vi.fn((cb) => {
        authStateCallback = cb;
        return () => {
          authStateCallback = null;
        };
      }),
    };

    function TestConsumer() {
      const { user, isLoading, signInWithPassword } = useAuth();
      return (
        <div>
          <div data-testid="auth-loading">{String(isLoading)}</div>
          <div data-testid="user-email">{user?.email ?? 'none'}</div>
          <button
            type="button"
            data-testid="signin-btn"
            onClick={() =>
              signInWithPassword({
                email: 'marcus@example.com',
                password: 'password123',
              })
            }
          >
            Sign In Marcus
          </button>
        </div>
      );
    }

    render(
      <AuthProvider client={mockClient}>
        <TestConsumer />
      </AuthProvider>
    );

    // Initially loading, user is none
    expect(screen.getByTestId('auth-loading')).toHaveTextContent('true');
    expect(screen.getByTestId('user-email')).toHaveTextContent('none');

    // User signs in as Marcus BEFORE bootstrap getSession resolves
    await act(async () => {
      screen.getByTestId('signin-btn').click();
    });

    // Active user is now Marcus
    expect(screen.getByTestId('user-email')).toHaveTextContent('marcus@example.com');
    expect(screen.getByTestId('auth-loading')).toHaveTextContent('false');

    // Now, the delayed bootstrap session (Elena) finally resolves
    await act(async () => {
      resolveBootstrapSession!(elenaSession);
    });

    // The stale Elena session must be discarded because authEpochRef was incremented
    expect(screen.getByTestId('user-email')).toHaveTextContent('marcus@example.com');
  });
});
