import { render, screen, waitFor } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { AuthGuard } from '../AuthGuard';
import { AuthProvider } from '@/lib/auth/auth-provider';
import { MockAuthClient } from '@/lib/auth/mock-auth-client';
import { MemoryStorageDriver } from '@/lib/api/storage/memory-storage-driver';
import { NavigationProvider } from '@/components/router/AppRouter';
import { DEMO_USERS, DEMO_USER_ELENA_ID } from '@/lib/api/storage/seed-data';

describe('Zero-Flash Bootstrap Suite', () => {
  it('renders AuthLoadingSplash while session is resolving on authenticated reload', async () => {
    const memoryDriver = new MemoryStorageDriver();
    const client = new MockAuthClient({ driver: memoryDriver });
    const elena = DEMO_USERS[DEMO_USER_ELENA_ID];

    // Intentionally delay getSession
    let resolveSession: () => void = () => {};
    vi.spyOn(client, 'getSession').mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveSession = () => {
            resolve({
              user: { ...elena },
              access_token: 'mock-token',
              expires_at: Math.floor(Date.now() / 1000) + 3600,
            });
          };
        })
    );

    render(
      <AuthProvider client={client} config={{ mode: 'mock' }}>
        <NavigationProvider initialHash="#/notes">
          <AuthGuard fallback={<div data-testid="login-view">Login View</div>}>
            <div data-testid="protected-workspace">Protected Notes Content</div>
          </AuthGuard>
        </NavigationProvider>
      </AuthProvider>
    );

    // Initial render MUST be the loading splash
    expect(screen.getByTestId('auth-loading-splash')).toBeInTheDocument();
    expect(screen.queryByTestId('protected-workspace')).not.toBeInTheDocument();
    expect(screen.queryByTestId('login-view')).not.toBeInTheDocument();

    // Now resolve session
    resolveSession();

    // Settles to protected workspace cleanly
    await waitFor(() => {
      expect(screen.getByTestId('protected-workspace')).toBeInTheDocument();
      expect(screen.queryByTestId('auth-loading-splash')).not.toBeInTheDocument();
      expect(screen.queryByTestId('login-view')).not.toBeInTheDocument();
    });
  });

  it('renders AuthLoadingSplash while session is resolving on unauthenticated reload', async () => {
    const memoryDriver = new MemoryStorageDriver();
    const client = new MockAuthClient({ driver: memoryDriver });

    // Explicitly sign out so session is null
    await client.signOut();

    let resolveSession: () => void = () => {};
    vi.spyOn(client, 'getSession').mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveSession = () => resolve(null);
        })
    );

    render(
      <AuthProvider client={client} config={{ mode: 'mock' }}>
        <NavigationProvider initialHash="#/notes">
          <AuthGuard fallback={<div data-testid="login-view">Login View</div>}>
            <div data-testid="protected-workspace">Protected Notes Content</div>
          </AuthGuard>
        </NavigationProvider>
      </AuthProvider>
    );

    // Initial render MUST be the loading splash
    expect(screen.getByTestId('auth-loading-splash')).toBeInTheDocument();
    expect(screen.queryByTestId('protected-workspace')).not.toBeInTheDocument();
    expect(screen.queryByTestId('login-view')).not.toBeInTheDocument();

    // Now resolve session
    resolveSession();

    // Settles to login view cleanly with zero flash of protected content
    await waitFor(() => {
      expect(screen.getByTestId('login-view')).toBeInTheDocument();
      expect(screen.queryByTestId('protected-workspace')).not.toBeInTheDocument();
      expect(screen.queryByTestId('auth-loading-splash')).not.toBeInTheDocument();
    });
  });
});
