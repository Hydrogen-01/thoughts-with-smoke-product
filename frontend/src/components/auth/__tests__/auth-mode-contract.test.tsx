import { renderHook, waitFor } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { AuthProvider, useAuth } from '@/lib/auth/auth-provider';
import { MockAuthClient } from '@/lib/auth/mock-auth-client';
import { MemoryStorageDriver } from '@/lib/api/storage/memory-storage-driver';

describe('AuthMode Contract Suite', () => {
  it('exposes mode="mock" by default on useAuth() when mode is not specified', async () => {
    const memoryDriver = new MemoryStorageDriver();
    const mockClient = new MockAuthClient({ driver: memoryDriver });

    const { result } = renderHook(() => useAuth(), {
      wrapper: ({ children }) => (
        <AuthProvider client={mockClient}>{children}</AuthProvider>
      ),
    });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.mode).toBe('mock');
  });

  it('exposes mode="supabase" when explicitly provided in AuthProvider config', async () => {
    const memoryDriver = new MemoryStorageDriver();
    const mockClient = new MockAuthClient({ driver: memoryDriver });

    const { result } = renderHook(() => useAuth(), {
      wrapper: ({ children }) => (
        <AuthProvider client={mockClient} config={{ mode: 'supabase' }}>
          {children}
        </AuthProvider>
      ),
    });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.mode).toBe('supabase');
  });
});
