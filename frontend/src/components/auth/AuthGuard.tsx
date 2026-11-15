import { useEffect, type ReactNode } from 'react';
import { useAuth } from '@/lib/auth/auth-provider';
import { useNavigation, sanitizeReturnTarget } from '@/components/router/AppRouter';
import { AuthLoadingSplash } from './AuthLoadingSplash';

export interface AuthGuardProps {
  children: ReactNode;
  fallback?: ReactNode;
}

export function AuthGuard({ children, fallback }: AuthGuardProps) {
  const { isLoading, isAuthenticated } = useAuth();
  const { view, rawHash, setReturnTarget, navigate } = useNavigation();

  useEffect(() => {
    if (isLoading) return;

    if (!isAuthenticated) {
      // If user attempted to access a protected view, preserve the validated target
      if (view !== 'login' && view !== 'register') {
        const sanitized = sanitizeReturnTarget(rawHash);
        if (sanitized) {
          setReturnTarget(sanitized);
        }
        navigate('login');
      }
    } else {
      // Redirect authenticated users from login or register to notes workspace
      if (view === 'login' || view === 'register') {
        navigate('notes');
      }
    }
  }, [isLoading, isAuthenticated, view, rawHash, setReturnTarget, navigate]);

  // Zero-flash guarantee: resolve session loading before mounting either view
  if (isLoading) {
    return <AuthLoadingSplash />;
  }

  if (!isAuthenticated) {
    return fallback ? <>{fallback}</> : null;
  }

  return <>{children}</>;
}
