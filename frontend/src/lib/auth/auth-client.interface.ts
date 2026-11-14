/**
 * Authentication Client interface for Thoughts with Smoke.
 * Separates authentication concerns from domain API operations.
 * Future real integration will use Supabase Auth client.
 */

import type {
  AuthUser,
  AuthSession,
  SignUpResult,
  SignInCredentials,
  SignUpCredentials,
} from './types';

export type AuthStateChangeCallback = (session: AuthSession | null) => void;
export type UnsubscribeAuth = () => void;

/**
 * Production authentication contract used by UI and application providers.
 */
export interface AuthClient {
  /**
   * Retrieves the current session if one exists and is valid.
   */
  getSession(): Promise<AuthSession | null>;

  /**
   * Retrieves the currently authenticated user if one exists.
   */
  getUser(): Promise<AuthUser | null>;

  /**
   * Signs in with email and password credentials.
   */
  signInWithPassword(credentials: SignInCredentials): Promise<AuthSession>;

  /**
   * Signs up a new user account with credentials.
   * Returns a SignUpResult containing the created user and an optional session
   * (session will be null if email confirmation is required).
   */
  signUpWithPassword(credentials: SignUpCredentials): Promise<SignUpResult>;

  /**
   * Clears active session and signs out the user.
   */
  signOut(): Promise<void>;

  /**
   * Subscribes to authentication state changes (sign in, sign out, token refresh).
   * Returns an unsubscribe function.
   */
  onAuthStateChange(callback: AuthStateChangeCallback): UnsubscribeAuth;
}

/**
 * Test-only utility interface for mock authentication manipulation.
 * Kept strictly outside the production AuthClient contract.
 */
export interface MockAuthTestControls {
  switchUser(userId: string): Promise<AuthSession>;
  setMockSession(session: AuthSession | null): void;
  resetMockUsers(): void;
}
