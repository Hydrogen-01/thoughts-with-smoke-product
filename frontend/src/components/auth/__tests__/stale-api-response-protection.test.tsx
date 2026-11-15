import { useState } from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { AuthProvider, useAuth } from '@/lib/auth/auth-provider';
import { MockAuthClient } from '@/lib/auth/mock-auth-client';
import { MemoryStorageDriver } from '@/lib/api/storage/memory-storage-driver';
import { NavigationProvider } from '@/components/router/AppRouter';
import { UserWorkspaceBoundary } from '../UserWorkspaceBoundary';
import { useIdentityBoundRequest } from '@/lib/auth/use-identity-bound-request';

interface AsyncComponentProps {
  delayedData: string;
  delayMs: number;
  shouldFail?: boolean;
}

function AsyncDataConsumer({ delayedData, delayMs, shouldFail }: AsyncComponentProps) {
  const { user } = useAuth();
  const { executeProtected } = useIdentityBoundRequest();
  const [loadedData, setLoadedData] = useState<string>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const triggerRequest = () => {
    setLoadedData('loading...');
    setErrorMessage(null);

    executeProtected(
      () =>
        new Promise<string>((resolve, reject) => {
          setTimeout(() => {
            if (shouldFail) {
              reject(new Error(`Delayed Error from ${user?.display_name}`));
            } else {
              resolve(delayedData);
            }
          }, delayMs);
        })
    )
      .then((res) => {
        if (res !== null) {
          setLoadedData(res);
        }
      })
      .catch((err: Error) => {
        setErrorMessage(err.message);
      });
  };

  return (
    <div data-testid={`async-consumer-${user?.id}`}>
      <span data-testid="consumer-user">{user?.display_name}</span>
      <span data-testid="data-display">{loadedData}</span>
      {errorMessage && <span role="alert">{errorMessage}</span>}
      <button type="button" onClick={triggerRequest} data-testid="trigger-request-btn">
        Trigger Request
      </button>
    </div>
  );
}

function TestRig({
  delayedData,
  delayMs,
  shouldFail,
}: {
  delayedData: string;
  delayMs: number;
  shouldFail?: boolean;
}) {
  const { user, signInWithPassword, signOut } = useAuth();

  return (
    <div>
      <div className="flex gap-2 mb-4">
        <button
          type="button"
          onClick={() =>
            signInWithPassword({
              email: 'marcus@thoughtswithsmoke.dev',
              password: 'password123',
            })
          }
          data-testid="switch-to-marcus-btn"
        >
          Switch to Marcus
        </button>
        <button type="button" onClick={() => signOut()} data-testid="sign-out-btn">
          Sign out
        </button>
      </div>

      {user ? (
        <UserWorkspaceBoundary key={user.id} userId={user.id}>
          <AsyncDataConsumer
            delayedData={delayedData}
            delayMs={delayMs}
            shouldFail={shouldFail}
          />
        </UserWorkspaceBoundary>
      ) : (
        <div data-testid="login-view-fallback">Login View</div>
      )}
    </div>
  );
}

describe('Stale API Response Protection Suite', () => {
  it('discards delayed success response when user switches account during in-flight request', async () => {
    const memoryDriver = new MemoryStorageDriver();
    const client = new MockAuthClient({ driver: memoryDriver });

    render(
      <AuthProvider client={client} config={{ mode: 'mock' }}>
        <NavigationProvider initialHash="#/notes">
          <TestRig delayedData="ELENA PRIVATE ARCHITECTURE NOTES" delayMs={200} />
        </NavigationProvider>
      </AuthProvider>
    );

    // Initial user: Elena
    await waitFor(() => {
      expect(screen.getByTestId('consumer-user')).toHaveTextContent('Elena Rostova');
    });

    // 1. Elena triggers a delayed async API call
    fireEvent.click(screen.getByTestId('trigger-request-btn'));
    expect(screen.getByTestId('data-display')).toHaveTextContent('loading...');

    // 2. Before response arrives (at 200ms), user switches to Marcus
    fireEvent.click(screen.getByTestId('switch-to-marcus-btn'));

    // Assert Marcus workspace mounts cleanly
    await waitFor(() => {
      expect(screen.getByTestId('consumer-user')).toHaveTextContent('Marcus Vance');
      expect(screen.getByTestId('data-display')).toHaveTextContent('idle');
    });

    // Wait past the 200ms delay for Elena's original promise to resolve
    await new Promise((r) => setTimeout(r, 250));

    // Assert Elena's delayed response NEVER appeared in Marcus's workspace
    expect(screen.getByTestId('consumer-user')).toHaveTextContent('Marcus Vance');
    expect(screen.getByTestId('data-display')).toHaveTextContent('idle');
    expect(screen.queryByText(/elena private architecture notes/i)).not.toBeInTheDocument();
  });

  it('discards delayed failure error when user signs out during in-flight request', async () => {
    const memoryDriver = new MemoryStorageDriver();
    const client = new MockAuthClient({ driver: memoryDriver });

    render(
      <AuthProvider client={client} config={{ mode: 'mock' }}>
        <NavigationProvider initialHash="#/notes">
          <TestRig
            delayedData="irrelevant"
            delayMs={200}
            shouldFail={true}
          />
        </NavigationProvider>
      </AuthProvider>
    );

    // Initial user: Elena
    await waitFor(() => {
      expect(screen.getByTestId('consumer-user')).toHaveTextContent('Elena Rostova');
    });

    // 1. Elena triggers request that will fail in 200ms
    fireEvent.click(screen.getByTestId('trigger-request-btn'));

    // 2. User signs out immediately
    fireEvent.click(screen.getByTestId('sign-out-btn'));

    // Assert transitioned to login view fallback
    await waitFor(() => {
      expect(screen.getByTestId('login-view-fallback')).toBeInTheDocument();
    });

    // Wait past the 200ms delay for the failure rejection to settle
    await new Promise((r) => setTimeout(r, 250));

    // Assert error alert is never displayed on login screen
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.queryByText(/delayed error/i)).not.toBeInTheDocument();
  });
});
