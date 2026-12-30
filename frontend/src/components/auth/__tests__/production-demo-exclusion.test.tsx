import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { LoginForm } from '../LoginForm';
import { AuthProvider } from '@/lib/auth/auth-provider';
import { MockAuthClient } from '@/lib/auth/mock-auth-client';
import { MemoryStorageDriver } from '@/lib/api/storage/memory-storage-driver';
import { NavigationProvider } from '@/components/router/AppRouter';

describe('Production Mode Demo Exclusion Suite', () => {
  it('renders quick-fill demo pills in mode="mock"', () => {
    const memoryDriver = new MemoryStorageDriver();
    const client = new MockAuthClient({ driver: memoryDriver });

    render(
      <AuthProvider client={client} config={{ mode: 'mock' }}>
        <NavigationProvider initialHash="#/login">
          <LoginForm />
        </NavigationProvider>
      </AuthProvider>
    );

    expect(screen.getByTestId('demo-quick-fill-container')).toBeInTheDocument();
    expect(screen.getByTestId('quick-fill-elena')).toBeInTheDocument();
    expect(screen.getByTestId('quick-fill-marcus')).toBeInTheDocument();
  });

  it('excludes quick-fill demo pills from DOM when mode="supabase"', () => {
    const memoryDriver = new MemoryStorageDriver();
    const client = new MockAuthClient({ driver: memoryDriver });

    render(
      <AuthProvider client={client} config={{ mode: 'supabase' }}>
        <NavigationProvider initialHash="#/login">
          <LoginForm />
        </NavigationProvider>
      </AuthProvider>
    );

    expect(screen.queryByTestId('demo-quick-fill-container')).not.toBeInTheDocument();
    expect(screen.queryByTestId('quick-fill-elena')).not.toBeInTheDocument();
    expect(screen.queryByTestId('quick-fill-marcus')).not.toBeInTheDocument();
  });
});
