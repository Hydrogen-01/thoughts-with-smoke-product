import { renderHook } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { AuthProvider, useAuth } from '@/lib/auth/auth-provider';
import { ConnectedApiProvider } from '../ConnectedApiProvider';
import { useApiClient } from '@/lib/api/api-provider';
import { MockAuthClient } from '@/lib/auth/mock-auth-client';
import { MemoryStorageDriver } from '@/lib/api/storage/memory-storage-driver';
import { MockApiAdapter } from '@/lib/api/mock-api-adapter';

describe('Provider Identity & Shared AuthClient Suite', () => {
  it('guarantees ApiProvider receives ApiClient wired to the exact AuthClient from AuthProvider', () => {
    const memoryDriver = new MemoryStorageDriver();
    const customAuthClient = new MockAuthClient({ driver: memoryDriver });

    const { result } = renderHook(
      () => ({
        auth: useAuth(),
        api: useApiClient(),
      }),
      {
        wrapper: ({ children }) => (
          <AuthProvider client={customAuthClient}>
            <ConnectedApiProvider>{children}</ConnectedApiProvider>
          </AuthProvider>
        ),
      }
    );

    // AuthProvider's client matches our customAuthClient
    expect(result.current.auth.client).toBe(customAuthClient);

    // The resolved ApiClient must be backed by that identical AuthClient instance
    const apiAdapter = result.current.api as MockApiAdapter;
    expect((apiAdapter as any).authClient).toBe(customAuthClient);
  });
});
