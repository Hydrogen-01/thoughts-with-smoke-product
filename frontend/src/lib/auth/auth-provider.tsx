/**
 * Auth React Context & Provider
 *
 * Implements authoritative commit tracking, synchronous hook identity reconciliation,
 * strict FIFO mutation serialization through ClientCoordinator, and complete unmount teardown.
 */

import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { AuthClient } from './auth-client.interface';
import type {
  AuthMode,
  AuthUser,
  AuthSession,
  SignInCredentials,
  SignUpCredentials,
  SignUpResult,
} from './types';
import { getAuthClient, type AuthClientConfig } from './auth-client.factory';
import { ClientCoordinator } from './client-coordinator';
import type { HookConfig } from './coordinator.types';
import { safeInvokeDiagnostic, type AuthProviderTestHooks } from './diagnostics';

export interface AuthContextValue {
  user: AuthUser | null;
  session: AuthSession | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  mode: AuthMode;
  client: AuthClient;
  coordinatorId: string;
  signInWithPassword: (credentials: SignInCredentials) => Promise<AuthSession>;
  signUpWithPassword: (credentials: SignUpCredentials) => Promise<SignUpResult>;
  signOut: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export interface AuthProviderProps {
  client?: AuthClient;
  config?: AuthClientConfig;
  hookConfig?: HookConfig;
  __testHooks?: AuthProviderTestHooks;
  children: ReactNode;
}

export function AuthProvider({
  client,
  config,
  hookConfig,
  __testHooks,
  children,
}: AuthProviderProps) {
  const effectiveClient = useMemo(() => {
    return client ?? getAuthClient(config);
  }, [client, config]);

  const [session, setSession] = useState<AuthSession | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const authEpochRef = useRef(0);

  // Recreate coordinator when effective client changes; previous coordinator cancelled in effect cleanup
  const coordinator = useMemo(() => {
    return new ClientCoordinator({
      defaultHookConfig: hookConfig,
      __testHooks,
    });
  }, [effectiveClient]);

  // Track committed authority in layout phase
  const committedCoordinatorIdRef = useRef<string | null>(null);
  const committedHookIdRef = useRef<string | null>(null);

  useLayoutEffect(() => {
    committedCoordinatorIdRef.current = coordinator.getId();
    committedHookIdRef.current = hookConfig?.id ?? null;

    safeInvokeDiagnostic(
      'onCoordinatorCommitted',
      __testHooks?.onCoordinatorCommitted,
      coordinator,
      hookConfig?.id ?? ''
    );
  }, [coordinator, hookConfig?.id, __testHooks]);

  // Synchronize hook configuration changes to coordinator
  useEffect(() => {
    if (hookConfig) {
      coordinator.setHookConfig(hookConfig);
    }
  }, [coordinator, hookConfig]);

  // Initial session restoration and auth state change subscription
  useEffect(() => {
    let isSubscribed = true;
    const bootstrapEpoch = authEpochRef.current;

    effectiveClient
      .getSession()
      .then((initialSession) => {
        if (isSubscribed) {
          if (authEpochRef.current === bootstrapEpoch) {
            setSession(initialSession);
          }
          setIsLoading(false);
        }
      })
      .catch(() => {
        if (isSubscribed) {
          if (authEpochRef.current === bootstrapEpoch) {
            setSession(null);
          }
          setIsLoading(false);
        }
      });

    const unsubscribe = effectiveClient.onAuthStateChange((newSession) => {
      if (isSubscribed) {
        authEpochRef.current++;
        setSession(newSession);
        setIsLoading(false);
      }
    });

    return () => {
      isSubscribed = false;
      unsubscribe();
    };
  }, [effectiveClient]);

  // Complete coordinator cancellation on unmount; restore if remounted (React 18 StrictMode)
  useEffect(() => {
    coordinator.isCancelled = false;
    return () => {
      coordinator.cancel();
    };
  }, [coordinator]);

  // Route mutations through coordinator for strict FIFO concurrency
  const signInWithPassword = useMemo(() => {
    return (credentials: SignInCredentials) => {
      return coordinator.enqueueMutation('signInWithPassword', async () => {
        const session = await effectiveClient.signInWithPassword(credentials);
        authEpochRef.current++;
        return session;
      });
    };
  }, [coordinator, effectiveClient]);

  const signUpWithPassword = useMemo(() => {
    return (credentials: SignUpCredentials) => {
      return coordinator.enqueueMutation('signUpWithPassword', async () => {
        const result = await effectiveClient.signUpWithPassword(credentials);
        if (result.session) {
          authEpochRef.current++;
        }
        return result;
      });
    };
  }, [coordinator, effectiveClient]);

  const signOut = useMemo(() => {
    return () => {
      return coordinator.enqueueMutation('signOut', async () => {
        await effectiveClient.signOut();
        authEpochRef.current++;
      });
    };
  }, [coordinator, effectiveClient]);

  const effectiveMode: AuthMode = config?.mode ?? 'mock';

  const contextValue = useMemo<AuthContextValue>(() => ({
    user: session?.user ?? null,
    session,
    isLoading,
    isAuthenticated: session !== null,
    mode: effectiveMode,
    client: effectiveClient,
    coordinatorId: coordinator.getId(),
    signInWithPassword,
    signUpWithPassword,
    signOut,
  }), [session, isLoading, effectiveMode, effectiveClient, coordinator, signInWithPassword, signUpWithPassword, signOut]);

  // Expose mock auth controls on window in mock mode for test & browser verification
  useEffect(() => {
    if (typeof window !== 'undefined' && effectiveMode === 'mock') {
      (window as any).__tws_auth__ = contextValue;
    }
  }, [contextValue, effectiveMode]);

  return <AuthContext.Provider value={contextValue}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
