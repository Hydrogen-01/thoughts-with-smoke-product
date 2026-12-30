import { useMemo, type ReactNode } from 'react';
import { useAuth } from '@/lib/auth/auth-provider';
import { ApiProvider } from '@/lib/api/api-provider';
import { getApiClient, type ApiClientConfig } from '@/lib/api/api-client.factory';

export interface ConnectedApiProviderProps {
  config?: Omit<ApiClientConfig, 'authClient'>;
  children: ReactNode;
}

/**
 * ConnectedApiProvider bridges AuthProvider to ApiProvider.
 * Extracts the authoritative AuthClient instance from useAuth()
 * and guarantees ApiProvider receives an ApiClient wired to that exact instance.
 */
export function ConnectedApiProvider({ config, children }: ConnectedApiProviderProps) {
  const { client: authClient } = useAuth();

  const apiClient = useMemo(() => {
    return getApiClient({
      ...config,
      authClient,
    });
  }, [config, authClient]);

  return <ApiProvider client={apiClient}>{children}</ApiProvider>;
}
