import { useRef, useEffect, useLayoutEffect, useCallback } from 'react';
import { useAuth } from './auth-provider';

/**
 * Hook providing identity-bound async request protection.
 * Ensures that asynchronous API responses (both success and failure)
 * initiated under one user identity cannot update the UI if the user
 * signs out or switches to another identity before the request resolves.
 */
export function useIdentityBoundRequest() {
  const { user } = useAuth();
  const currentUserIdRef = useRef(user?.id ?? null);
  const requestGenRef = useRef(0);
  const isMountedRef = useRef(true);

  // Synchronize active user ID ref synchronously during layout
  useLayoutEffect(() => {
    currentUserIdRef.current = user?.id ?? null;
  }, [user?.id]);

  // Manage component mount lifecycle and invalidate generation on unmount or user change
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      requestGenRef.current++;
    };
  }, [user?.id]);

  /**
   * Executes an asynchronous request safely.
   * If the component unmounts, the identity changes, or a newer request starts
   * before settlement, the response or error is silently discarded and returns null.
   */
  const executeProtected = useCallback(
    async <T>(requestFn: () => Promise<T>): Promise<T | null> => {
      const activeUserId = currentUserIdRef.current;
      const requestGen = ++requestGenRef.current;

      try {
        const result = await requestFn();
        // Check if unmounted, identity switched, or generation invalidated
        if (
          !isMountedRef.current ||
          currentUserIdRef.current !== activeUserId ||
          requestGenRef.current !== requestGen
        ) {
          return null;
        }
        return result;
      } catch (error) {
        // Discard delayed errors from prior identities or unmounted trees
        if (
          !isMountedRef.current ||
          currentUserIdRef.current !== activeUserId ||
          requestGenRef.current !== requestGen
        ) {
          return null;
        }
        throw error;
      }
    },
    []
  );

  return { executeProtected };
}
