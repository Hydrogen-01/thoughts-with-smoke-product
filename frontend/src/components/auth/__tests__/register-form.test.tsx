import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { RegisterForm } from '../RegisterForm';
import { AuthProvider } from '@/lib/auth/auth-provider';
import { MockAuthClient } from '@/lib/auth/mock-auth-client';
import { MemoryStorageDriver } from '@/lib/api/storage/memory-storage-driver';
import { NavigationProvider } from '@/components/router/AppRouter';

describe('RegisterForm Component Suite', () => {
  const renderRegisterForm = (options?: {
    client?: MockAuthClient;
    onSuccess?: () => void;
  }) => {
    const memoryDriver = new MemoryStorageDriver();
    const client = options?.client ?? new MockAuthClient({ driver: memoryDriver });

    return render(
      <AuthProvider client={client} config={{ mode: 'mock' }}>
        <NavigationProvider initialHash="#/register">
          <RegisterForm onSuccess={options?.onSuccess} />
        </NavigationProvider>
      </AuthProvider>
    );
  };

  it('renders registration form fields cleanly', () => {
    renderRegisterForm();

    expect(screen.getByRole('heading', { level: 1, name: /create an account/i })).toBeInTheDocument();
    expect(screen.getByTestId('register-display-name-input')).toBeInTheDocument();
    expect(screen.getByTestId('register-email-input')).toBeInTheDocument();
    expect(screen.getByTestId('register-password-input')).toBeInTheDocument();
    expect(screen.getByTestId('register-confirm-password-input')).toBeInTheDocument();
    expect(screen.getByTestId('register-submit-button')).toBeInTheDocument();
  });

  it('validates required fields, password length, and password match', async () => {
    renderRegisterForm();

    // 1. Submit empty
    fireEvent.click(screen.getByTestId('register-submit-button'));
    await waitFor(() => {
      expect(screen.getByText(/email address is required\./i)).toBeInTheDocument();
      expect(screen.getByText(/password is required\./i)).toBeInTheDocument();
    });

    // 2. Short password (< 6 chars)
    fireEvent.change(screen.getByTestId('register-email-input'), {
      target: { value: 'newuser@example.com' },
    });
    fireEvent.change(screen.getByTestId('register-password-input'), {
      target: { value: '123' },
    });
    fireEvent.change(screen.getByTestId('register-confirm-password-input'), {
      target: { value: '123' },
    });
    fireEvent.click(screen.getByTestId('register-submit-button'));

    await waitFor(() => {
      expect(screen.getByText(/password must be at least 6 characters\./i)).toBeInTheDocument();
    });

    // 3. Password mismatch
    fireEvent.change(screen.getByTestId('register-password-input'), {
      target: { value: 'password123' },
    });
    fireEvent.change(screen.getByTestId('register-confirm-password-input'), {
      target: { value: 'different-password' },
    });
    fireEvent.click(screen.getByTestId('register-submit-button'));

    await waitFor(() => {
      expect(screen.getByText(/passwords do not match\./i)).toBeInTheDocument();
    });
  });

  it('submits valid registration and invokes onSuccess callback', async () => {
    const memoryDriver = new MemoryStorageDriver();
    const client = new MockAuthClient({ driver: memoryDriver });
    const onSuccess = vi.fn();

    renderRegisterForm({ client, onSuccess });

    fireEvent.change(screen.getByTestId('register-display-name-input'), {
      target: { value: 'Test Persona' },
    });
    fireEvent.change(screen.getByTestId('register-email-input'), {
      target: { value: 'newperson@example.com' },
    });
    fireEvent.change(screen.getByTestId('register-password-input'), {
      target: { value: 'secure-pass-123' },
    });
    fireEvent.change(screen.getByTestId('register-confirm-password-input'), {
      target: { value: 'secure-pass-123' },
    });

    fireEvent.click(screen.getByTestId('register-submit-button'));

    await waitFor(() => {
      expect(onSuccess).toHaveBeenCalled();
    });
  });

  it('displays ConflictError when registering with an existing email', async () => {
    const memoryDriver = new MemoryStorageDriver();
    const client = new MockAuthClient({ driver: memoryDriver });

    renderRegisterForm({ client });

    // Elena already exists in mock client seed data
    fireEvent.change(screen.getByTestId('register-email-input'), {
      target: { value: 'elena@thoughtswithsmoke.dev' },
    });
    fireEvent.change(screen.getByTestId('register-password-input'), {
      target: { value: 'password123' },
    });
    fireEvent.change(screen.getByTestId('register-confirm-password-input'), {
      target: { value: 'password123' },
    });

    fireEvent.click(screen.getByTestId('register-submit-button'));

    await waitFor(() => {
      const alert = screen.getByRole('alert');
      expect(alert).toBeInTheDocument();
      expect(alert).toHaveTextContent(/already exists/i);
    });
  });
});
