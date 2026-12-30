/**
 * Authentication types and credentials for Thoughts with Smoke.
 * Separated from the API domain entities.
 */

/**
 * Authentication mode discriminant.
 * - 'mock': In-memory and LocalStorage mock auth client with seeded demo personas.
 * - 'supabase': Production Supabase Auth integration.
 */
export type AuthMode = 'mock' | 'supabase';

/**
 * Representation of an authenticated user identity.
 */
export interface AuthUser {
  id: string;                      // UUID matching auth identity
  email: string;
  display_name: string;
  avatar_url?: string | null;
}

/**
 * Session state containing active user and access token.
 */
export interface AuthSession {
  user: AuthUser;
  access_token: string;
  expires_at: number;              // Unix timestamp in seconds
}

/**
 * Result returned upon account registration.
 * Supports Supabase Auth semantics where email confirmation may be required:
 * - If email confirmation is enabled: session is null, user must confirm email.
 * - If email confirmation is disabled: session contains active session and token.
 */
export interface SignUpResult {
  user: AuthUser;
  session: AuthSession | null;
}

/**
 * Input credentials for signing into an existing account.
 */
export interface SignInCredentials {
  email: string;
  password: string;                // Required for password authentication
}

/**
 * Input credentials for registering a new account.
 */
export interface SignUpCredentials {
  email: string;
  password: string;                // Required for account registration
  display_name?: string;
}
