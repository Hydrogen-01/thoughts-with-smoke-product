import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { LoginForm } from '../LoginForm';
import { AuthProvider } from '@/lib/auth/auth-provider';
import { MockAuthClient } from '@/lib/auth/mock-auth-client';
import { MemoryStorageDriver } from '@/lib/api/storage/memory-storage-driver';
import { NavigationProvider } from '@/components/router/AppRouter';

describe('LoginForm Component Suite', () => {
  const renderLoginForm = (options?: {
    mode?: 'mock' | 'supabase';
    client?: MockAuthClient;
    initialHash?: string;
    onSuccess?: () => void;
  }) => {
    const memoryDriver = new MemoryStorageDriver();
    const client = options?.client ?? new MockAuthClient({ driver: memoryDriver });

    return render(
      <AuthProvider client={client} config={{ mode: options?.mode ?? 'mock' }}>
        <NavigationProvider initialHash={options?.initialHash ?? '#/login'}>
          <LoginForm onSuccess={options?.onSuccess} />
        </NavigationProvider>
      </AuthProvider>
    );
  };

  it('renders initial form fields and submit button cleanly', async () => {
    renderLoginForm();

    expect(screen.getByRole('heading', { level: 1, name: /welcome back/i })).toBeInTheDocument();
    expect(screen.getByTestId('login-email-input')).toBeInTheDocument();
    expect(screen.getByTestId('login-password-input')).toBeInTheDocument();
    expect(screen.getByTestId('login-submit-button')).toBeInTheDocument();
  });

  it('validates empty email and password on submission', async () => {
    renderLoginForm();

    fireEvent.click(screen.getByTestId('login-submit-button'));

    await waitFor(() => {
      expect(screen.getByText(/email address is required\./i)).toBeInTheDocument();
      expect(screen.getByText(/password is required\./i)).toBeInTheDocument();
    });
  });

  it('populates credentials when demo quick-fill pills are clicked in mock mode', async () => {
    renderLoginForm({ mode: 'mock' });

    const elenaPill = screen.getByTestId('quick-fill-elena');
    const marcusPill = screen.getByTestId('quick-fill-marcus');

    expect(elenaPill).toBeInTheDocument();
    expect(marcusPill).toBeInTheDocument();

    fireEvent.click(elenaPill);
    expect(screen.getByTestId('login-email-input')).toHaveValue('elena@thoughtswithsmoke.dev');
    expect(screen.getByTestId('login-password-input')).toHaveValue('password123');

    fireEvent.click(marcusPill);
    expect(screen.getByTestId('login-email-input')).toHaveValue('marcus@thoughtswithsmoke.dev');
    expect(screen.getByTestId('login-password-input')).toHaveValue('password123');
  });

  it('submits valid credentials and calls signInWithPassword', async () => {
    const memoryDriver = new MemoryStorageDriver();
    const client = new MockAuthClient({ driver: memoryDriver });
    const onSuccess = vi.fn();

    renderLoginForm({ client, onSuccess });

    fireEvent.click(screen.getByTestId('quick-fill-elena'));
    fireEvent.click(screen.getByTestId('login-submit-button'));

    await waitFor(() => {
      expect(onSuccess).toHaveBeenCalled();
    });
  });

  it('displays accessible error banner on invalid credentials', async () => {
    const memoryDriver = new MemoryStorageDriver();
    const client = new MockAuthClient({ driver: memoryDriver });

    renderLoginForm({ client });

    fireEvent.change(screen.getByTestId('login-email-input'), {
      target: { value: 'elena@thoughtswithsmoke.dev' },
    });
    fireEvent.change(screen.getByTestId('login-password-input'), {
      target: { value: 'wrong-password-999' },
    });

    fireEvent.click(screen.getByTestId('login-submit-button'));

    await waitFor(() => {
      const errorAlert = screen.getByRole('alert');
      expect(errorAlert).toBeInTheDocument();
      expect(errorAlert).toHaveTextContent(/invalid login credentials/i);
    });
  });

  it('disables submit button and shows loading state while submitting', async () => {
    const memoryDriver = new MemoryStorageDriver();
    const client = new MockAuthClient({ driver: memoryDriver });

    // Mock slow response
    vi.spyOn(client, 'signInWithPassword').mockImplementation(
      () => new Promise((resolve) => setTimeout(resolve, 300))
    );

    renderLoginForm({ client });

    fireEvent.click(screen.getByTestId('quick-fill-elena'));
    fireEvent.click(screen.getByTestId('login-submit-button'));

    expect(screen.getByTestId('login-submit-button')).toBeDisabled();
    expect(screen.getByText(/signing in\.\.\./i)).toBeInTheDocument();
  });
});
