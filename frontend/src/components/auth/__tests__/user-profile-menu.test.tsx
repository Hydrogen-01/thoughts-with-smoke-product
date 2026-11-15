import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { UserProfileMenu } from '../UserProfileMenu';
import { AuthProvider } from '@/lib/auth/auth-provider';
import { MockAuthClient } from '@/lib/auth/mock-auth-client';
import { MemoryStorageDriver } from '@/lib/api/storage/memory-storage-driver';
import { NavigationProvider } from '@/components/router/AppRouter';

describe('UserProfileMenu Component Suite', () => {
  const renderUserProfileMenu = (options?: {
    mode?: 'mock' | 'supabase';
    client?: MockAuthClient;
    variant?: 'compact' | 'full' | 'drawer';
    defaultOpen?: boolean;
    open?: boolean;
  }) => {
    const memoryDriver = new MemoryStorageDriver();
    const client = options?.client ?? new MockAuthClient({ driver: memoryDriver });

    return render(
      <AuthProvider client={client} config={{ mode: options?.mode ?? 'mock' }}>
        <NavigationProvider initialHash="#/notes">
          <UserProfileMenu
            variant={options?.variant ?? 'compact'}
            defaultOpen={options?.defaultOpen}
            open={options?.open}
          />
        </NavigationProvider>
      </AuthProvider>
    );
  };

  it('renders compact variant displaying user initials', async () => {
    renderUserProfileMenu({ variant: 'compact' });

    await waitFor(() => {
      expect(screen.getByTestId('user-menu-trigger-compact')).toBeInTheDocument();
      expect(screen.getByTestId('user-avatar-initials')).toHaveTextContent('ER');
    });
  });

  it('renders full variant with display name and subtitle', async () => {
    renderUserProfileMenu({ variant: 'full' });

    await waitFor(() => {
      expect(screen.getByText('Elena Rostova')).toBeInTheDocument();
      expect(screen.getByText('Demo Persona')).toBeInTheDocument();
    });
  });

  it('renders persona switcher in dropdown menu in mode="mock"', async () => {
    renderUserProfileMenu({ variant: 'compact', mode: 'mock', defaultOpen: true });

    await waitFor(() => {
      expect(screen.getByTestId('persona-switch-group')).toBeInTheDocument();
      expect(screen.getByTestId('switch-to-marcus')).toBeInTheDocument();
      expect(screen.getByTestId('user-profile-signout-button')).toBeInTheDocument();
    });
  });

  it('excludes persona switcher from dropdown menu when mode="supabase"', async () => {
    renderUserProfileMenu({ variant: 'compact', mode: 'supabase', defaultOpen: true });

    await waitFor(() => {
      expect(screen.getByTestId('user-profile-signout-button')).toBeInTheDocument();
      expect(screen.queryByTestId('persona-switch-group')).not.toBeInTheDocument();
    });
  });

  it('switches persona when clicking another user in mock mode', async () => {
    const memoryDriver = new MemoryStorageDriver();
    const client = new MockAuthClient({ driver: memoryDriver });

    renderUserProfileMenu({ client, variant: 'compact', mode: 'mock', defaultOpen: true });

    await waitFor(() => {
      expect(screen.getByTestId('user-avatar-initials')).toHaveTextContent('ER');
      expect(screen.getByTestId('switch-to-marcus')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByTestId('switch-to-marcus'));

    await waitFor(() => {
      expect(screen.getByTestId('user-avatar-initials')).toHaveTextContent('MV');
    });
  });

  it('calls signOut and transitions when Sign out is clicked', async () => {
    const memoryDriver = new MemoryStorageDriver();
    const client = new MockAuthClient({ driver: memoryDriver });
    const signOutSpy = vi.spyOn(client, 'signOut');

    renderUserProfileMenu({ client, variant: 'compact', defaultOpen: true });

    await waitFor(() => {
      expect(screen.getByTestId('user-profile-signout-button')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByTestId('user-profile-signout-button'));

    await waitFor(() => {
      expect(signOutSpy).toHaveBeenCalled();
    });
  });
});
