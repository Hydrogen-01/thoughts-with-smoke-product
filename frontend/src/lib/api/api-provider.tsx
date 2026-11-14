/**
 * API Client React Context & Provider
 */

import { createContext, useContext, useMemo, type ReactNode } from 'react';
import type { ApiClient } from './client.interface';
import { getApiClient, type ApiClientConfig } from './api-client.factory';

export interface ApiContextValue {
  client: ApiClient;
}

export const ApiContext = createContext<ApiContextValue | null>(null);

export interface ApiProviderProps {
  client?: ApiClient;
  config?: ApiClientConfig;
  children: ReactNode;
}

export function ApiProvider({ client, config, children }: ApiProviderProps) {
  const resolvedClient = useMemo(() => {
    return client ?? getApiClient(config);
  }, [client, config]);

  const value = useMemo<ApiContextValue>(() => ({
    client: resolvedClient,
  }), [resolvedClient]);

  return <ApiContext.Provider value={value}>{children}</ApiContext.Provider>;
}

export function useApiClient(): ApiClient {
  const context = useContext(ApiContext);
  if (!context) {
    throw new Error('useApiClient must be used within an ApiProvider');
  }
  return context.client;
}
