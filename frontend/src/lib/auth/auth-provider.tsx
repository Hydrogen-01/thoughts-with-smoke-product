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

    effectiveClient
      .getSession()
      .then((initialSession) => {
        if (isSubscribed) {
          setSession(initialSession);
          setIsLoading(false);
        }
      })
      .catch(() => {
        if (isSubscribed) {
          setSession(null);
          setIsLoading(false);
        }
      });

    const unsubscribe = effectiveClient.onAuthStateChange((newSession) => {
      if (isSubscribed) {
        setSession(newSession);
        setIsLoading(false);
      }
    });

    return () => {
      isSubscribed = false;
      unsubscribe();
    };
  }, [effectiveClient]);

  // Complete coordinator cancellation on unmount
  useEffect(() => {
    return () => {
      coordinator.cancel();
    };
  }, [coordinator]);

  // Route mutations through coordinator for strict FIFO concurrency
  const signInWithPassword = useMemo(() => {
    return (credentials: SignInCredentials) => {
      return coordinator.enqueueMutation('signInWithPassword', () => {
        return effectiveClient.signInWithPassword(credentials);
      });
    };
  }, [coordinator, effectiveClient]);

  const signUpWithPassword = useMemo(() => {
    return (credentials: SignUpCredentials) => {
      return coordinator.enqueueMutation('signUpWithPassword', () => {
        return effectiveClient.signUpWithPassword(credentials);
      });
    };
  }, [coordinator, effectiveClient]);

  const signOut = useMemo(() => {
    return () => {
      return coordinator.enqueueMutation('signOut', () => {
        return effectiveClient.signOut();
      });
    };
  }, [coordinator, effectiveClient]);

  const contextValue = useMemo<AuthContextValue>(() => ({
    user: session?.user ?? null,
    session,
    isLoading,
    isAuthenticated: session !== null,
    client: effectiveClient,
    coordinatorId: coordinator.getId(),
    signInWithPassword,
    signUpWithPassword,
    signOut,
  }), [session, isLoading, effectiveClient, coordinator, signInWithPassword, signUpWithPassword, signOut]);

  return <AuthContext.Provider value={contextValue}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
