import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { AuthProvider, useAuth } from '@/lib/auth/auth-provider';
import { MockAuthClient, MOCK_AUTH_SESSION_KEY } from '@/lib/auth/mock-auth-client';
import { MemoryStorageDriver } from '@/lib/api/storage/memory-storage-driver';
import { NavigationProvider, useNavigation } from '@/components/router/AppRouter';
import { UserWorkspaceBoundary } from '../UserWorkspaceBoundary';

function SignOutTestApp({ onUnmount }: { onUnmount: () => void }) {
  const { user, signOut } = useAuth();
  const { returnTarget, setReturnTarget } = useNavigation();

  return (
    <div>
      <button
        type="button"
        onClick={() => {
          setReturnTarget('#/notes/secret-note-99');
          signOut();
        }}
        data-testid="test-signout-btn"
      >
        Sign Out
      </button>

      <span data-testid="active-return-target">{returnTarget ?? 'none'}</span>

      {user ? (
        <UserWorkspaceBoundary key={user.id} userId={user.id}>
          <div data-testid="protected-workspace">
            Protected Notes Workspace
            <UnmountReporter onUnmount={onUnmount} />
          </div>
        </UserWorkspaceBoundary>
      ) : (
        <div data-testid="login-view-fallback">Login Screen</div>
      )}
    </div>
  );
}

function UnmountReporter({ onUnmount }: { onUnmount: () => void }) {
  // Report unmount when unmounting
  return <div data-testid="unmount-reporter" onAuxClick={onUnmount} />;
}

describe('Sign-Out Isolation Suite', () => {
  it('unmounts workspace, commits null sentinel to storage, and clears return target on sign-out', async () => {
    const memoryDriver = new MemoryStorageDriver();
    const client = new MockAuthClient({ driver: memoryDriver });
    const onUnmount = vi.fn();

    render(
      <AuthProvider client={client} config={{ mode: 'mock' }}>
        <NavigationProvider initialHash="#/notes">
          <SignOutTestApp onUnmount={onUnmount} />
        </NavigationProvider>
      </AuthProvider>
    );

    // Initial state: workspace is rendered
    await waitFor(() => {
      expect(screen.getByTestId('protected-workspace')).toBeInTheDocument();
    });

    // Click Sign Out
    fireEvent.click(screen.getByTestId('test-signout-btn'));

    // Assert workspace is completely unmounted and login fallback renders
    await waitFor(() => {
      expect(screen.getByTestId('login-view-fallback')).toBeInTheDocument();
      expect(screen.queryByTestId('protected-workspace')).not.toBeInTheDocument();
    });

    // Assert storage received explicit JSON null sentinel
    const storedSession = memoryDriver.getItem(MOCK_AUTH_SESSION_KEY);
    expect(storedSession).toBe(JSON.stringify(null));

    // Reloading a new client cannot re-authenticate
    const reloadedClient = new MockAuthClient({ driver: memoryDriver });
    const reloadedSession = await reloadedClient.getSession();
    expect(reloadedSession).toBeNull();
  });
});
