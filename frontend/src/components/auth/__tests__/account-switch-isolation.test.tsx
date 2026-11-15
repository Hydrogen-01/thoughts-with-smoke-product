import { useState, useEffect } from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { AuthProvider, useAuth } from '@/lib/auth/auth-provider';
import { MockAuthClient } from '@/lib/auth/mock-auth-client';
import { MemoryStorageDriver } from '@/lib/api/storage/memory-storage-driver';
import { NavigationProvider } from '@/components/router/AppRouter';
import { UserWorkspaceBoundary } from '../UserWorkspaceBoundary';
import { DEMO_USER_ELENA_ID, DEMO_USER_MARCUS_ID } from '@/lib/api/storage/seed-data';

interface TestWorkspaceContentProps {
  onMount?: (userId: string) => void;
  onUnmount?: (userId: string) => void;
}

function TestWorkspaceContent({ onMount, onUnmount }: TestWorkspaceContentProps) {
  const { user } = useAuth();
  const [localSearch, setLocalSearch] = useState('');

  useEffect(() => {
    if (user?.id && onMount) {
      onMount(user.id);
    }
    return () => {
      if (user?.id && onUnmount) {
        onUnmount(user.id);
      }
    };
  }, [user?.id, onMount, onUnmount]);

  return (
    <div data-testid={`workspace-view-${user?.id}`}>
      <span data-testid="active-user-name">{user?.display_name}</span>
      <input
        type="text"
        placeholder="Search notes..."
        value={localSearch}
        onChange={(e) => setLocalSearch(e.target.value)}
        data-testid="local-search-input"
      />
    </div>
  );
}

function TestApp({
  onMount,
  onUnmount,
}: {
  onMount: (userId: string) => void;
  onUnmount: (userId: string) => void;
}) {
  const { user, signInWithPassword } = useAuth();

  return (
    <div>
      <div className="flex gap-2 mb-4">
        <button
          type="button"
          onClick={() =>
            signInWithPassword({
              email: 'elena@thoughtswithsmoke.dev',
              password: 'password123',
            })
          }
          data-testid="switch-btn-elena"
        >
          Switch to Elena
        </button>
        <button
          type="button"
          onClick={() =>
            signInWithPassword({
              email: 'marcus@thoughtswithsmoke.dev',
              password: 'password123',
            })
          }
          data-testid="switch-btn-marcus"
        >
          Switch to Marcus
        </button>
      </div>

      {user && (
        <UserWorkspaceBoundary key={user.id} userId={user.id}>
          <TestWorkspaceContent onMount={onMount} onUnmount={onUnmount} />
        </UserWorkspaceBoundary>
      )}
    </div>
  );
}

describe('Account-Switch UI Isolation Suite', () => {
  it('guarantees Elena → Marcus → Elena switching unmounts previous tree and resets component state', async () => {
    const memoryDriver = new MemoryStorageDriver();
    const client = new MockAuthClient({ driver: memoryDriver });

    const onMount = vi.fn();
    const onUnmount = vi.fn();

    render(
      <AuthProvider client={client} config={{ mode: 'mock' }}>
        <NavigationProvider initialHash="#/notes">
          <TestApp onMount={onMount} onUnmount={onUnmount} />
        </NavigationProvider>
      </AuthProvider>
    );

    // 1. Initial mount as Elena
    await waitFor(() => {
      expect(screen.getByTestId('active-user-name')).toHaveTextContent('Elena Rostova');
    });
    expect(onMount).toHaveBeenCalledWith(DEMO_USER_ELENA_ID);

    // Type into local state input under Elena
    const searchInput = screen.getByTestId('local-search-input');
    fireEvent.change(searchInput, { target: { value: 'architecture' } });
    expect(searchInput).toHaveValue('architecture');

    // 2. Switch to Marcus
    fireEvent.click(screen.getByTestId('switch-btn-marcus'));

    // Assert Elena's unmount cleanup was called
    await waitFor(() => {
      expect(onUnmount).toHaveBeenCalledWith(DEMO_USER_ELENA_ID);
    });

    // Assert Marcus's workspace mounted with clean initial state (input reset to empty)
    await waitFor(() => {
      expect(screen.getByTestId('active-user-name')).toHaveTextContent('Marcus Vance');
      expect(screen.getByTestId('local-search-input')).toHaveValue('');
    });
    expect(onMount).toHaveBeenCalledWith(DEMO_USER_MARCUS_ID);

    // Type into local state input under Marcus
    fireEvent.change(screen.getByTestId('local-search-input'), {
      target: { value: 'systems-engineering' },
    });
    expect(screen.getByTestId('local-search-input')).toHaveValue('systems-engineering');

    // 3. Switch back to Elena
    fireEvent.click(screen.getByTestId('switch-btn-elena'));

    // Assert Marcus's unmount cleanup was called
    await waitFor(() => {
      expect(onUnmount).toHaveBeenCalledWith(DEMO_USER_MARCUS_ID);
    });

    // Assert Elena's workspace mounted afresh with clean state (Marcus's state destroyed, Elena's previous state wiped)
    await waitFor(() => {
      expect(screen.getByTestId('active-user-name')).toHaveTextContent('Elena Rostova');
      expect(screen.getByTestId('local-search-input')).toHaveValue('');
    });
  });
});
