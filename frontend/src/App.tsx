import { useEffect, useMemo } from 'react';
import { NavigationProvider, useNavigation } from '@/components/router/AppRouter';
import { AuthProvider, useAuth } from '@/lib/auth/auth-provider';
import type { AuthClient } from '@/lib/auth/auth-client.interface';
import type { AuthClientConfig } from '@/lib/auth/auth-client.factory';
import type { ApiClientConfig } from '@/lib/api/api-client.factory';
import { getRuntimeConfig } from '@/lib/config/runtime-config';
import { ConnectedApiProvider } from '@/components/auth/ConnectedApiProvider';
import { LoginForm } from '@/components/auth/LoginForm';
import { RegisterForm } from '@/components/auth/RegisterForm';
import { AuthLoadingSplash } from '@/components/auth/AuthLoadingSplash';
import { UserWorkspaceBoundary } from '@/components/auth/UserWorkspaceBoundary';
import { NotesWorkspace } from '@/components/notes/NotesWorkspace';

function AppContent() {
  const { user, isLoading, isAuthenticated } = useAuth();
  const { view, rawHash, navigate, setReturnTarget } = useNavigation();

  // If navigating to a protected route while unauthenticated, save return target safely in effect
  useEffect(() => {
    if (!isLoading && !isAuthenticated && view !== 'login' && view !== 'register') {
      setReturnTarget(rawHash);
    }
  }, [isLoading, isAuthenticated, view, rawHash, setReturnTarget]);

  // If already authenticated and accessing login/register, redirect to notes
  useEffect(() => {
    if (!isLoading && isAuthenticated && (view === 'login' || view === 'register')) {
      navigate('notes');
    }
  }, [isLoading, isAuthenticated, view, navigate]);

  // Zero-flash guarantee: while resolving session, render loading splash
  if (isLoading || (isAuthenticated && (view === 'login' || view === 'register'))) {
    return <AuthLoadingSplash />;
  }

  // Unauthenticated routing: render Register or Login form
  if (!isAuthenticated) {
    if (view === 'register') {
      return <RegisterForm />;
    }
    return <LoginForm />;
  }

  return (
    <UserWorkspaceBoundary key={user?.id ?? 'anonymous'} userId={user?.id ?? 'anonymous'}>
      <NotesWorkspace />
    </UserWorkspaceBoundary>
  );
}

export interface AppProps {
  authClient?: AuthClient;
  authConfig?: AuthClientConfig;
  apiConfig?: Omit<ApiClientConfig, 'authClient'>;
  initialHash?: string;
}

export default function App({ authClient, authConfig, apiConfig, initialHash }: AppProps = {}) {
  const runtime = useMemo(() => getRuntimeConfig(), []);

  const resolvedAuthConfig = useMemo<AuthClientConfig | undefined>(() => {
    if (authConfig) return authConfig;
    if (!runtime.useMockApi) {
      return {
        mode: 'supabase',
        supabaseUrl: runtime.supabaseUrl,
        supabaseAnonKey: runtime.supabaseAnonKey,
      };
    }
    return undefined;
  }, [authConfig, runtime]);

  const resolvedApiConfig = useMemo<Omit<ApiClientConfig, 'authClient'> | undefined>(() => {
    if (apiConfig) return apiConfig;
    if (!runtime.useMockApi) {
      return {
        mode: 'http',
        baseUrl: runtime.apiBaseUrl,
      };
    }
    return undefined;
  }, [apiConfig, runtime]);

  return (
    <AuthProvider client={authClient} config={resolvedAuthConfig}>
      <ConnectedApiProvider config={resolvedApiConfig}>
        <NavigationProvider initialHash={initialHash}>
          <AppContent />
        </NavigationProvider>
      </ConnectedApiProvider>
    </AuthProvider>
  );
}
