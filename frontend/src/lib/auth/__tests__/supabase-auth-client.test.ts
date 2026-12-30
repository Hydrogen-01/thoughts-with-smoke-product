import { describe, it, expect, vi } from 'vitest';
import { SupabaseAuthClient, SUPABASE_SESSION_STORAGE_KEY } from '../supabase-auth-client';
import { MemoryStorageDriver } from '../../api/storage/memory-storage-driver';

describe('SupabaseAuthClient', () => {
  it('signs in, persists session, notifies listeners, and signs out cleanly', async () => {
    const driver = new MemoryStorageDriver();
    const fetchFn = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            access_token: 'supabase-jwt',
            refresh_token: 'supabase-refresh',
            expires_in: 3600,
            user: {
              id: '00000000-0000-0000-0000-000000000001',
              email: 'elena@example.com',
              user_metadata: { display_name: 'Elena Rostova' },
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      )
      .mockResolvedValueOnce(new Response(null, { status: 204 }));

    const client = new SupabaseAuthClient({
      supabaseUrl: 'https://proj.supabase.co',
      supabaseAnonKey: 'anon-key',
      driver,
      fetchFn,
    });

    const states: Array<string | null> = [];
    client.onAuthStateChange((s) => states.push(s?.access_token ?? null));

    const session = await client.signInWithPassword({
      email: 'elena@example.com',
      password: 'password123',
    });
    expect(session.access_token).toBe('supabase-jwt');
    expect(session.user.display_name).toBe('Elena Rostova');
    expect(driver.getItem(SUPABASE_SESSION_STORAGE_KEY)).toContain('supabase-jwt');
    expect(states).toEqual(['supabase-jwt']);

    await client.signOut();
    expect(await client.getSession()).toBeNull();
    expect(driver.getItem(SUPABASE_SESSION_STORAGE_KEY)).toBeNull();
    expect(states).toEqual(['supabase-jwt', null]);
  });

  it('supports email-confirmation signup returning session: null', async () => {
    const fetchFn = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          id: '00000000-0000-0000-0000-000000000099',
          email: 'new@example.com',
          user_metadata: { display_name: 'New User' },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );

    const client = new SupabaseAuthClient({
      supabaseUrl: 'https://proj.supabase.co',
      supabaseAnonKey: 'anon-key',
      driver: new MemoryStorageDriver(),
      fetchFn,
    });

    const result = await client.signUpWithPassword({
      email: 'new@example.com',
      password: 'strong-password',
      display_name: 'New User',
    });
    expect(result.session).toBeNull();
    expect(result.user.email).toBe('new@example.com');
  });

  it('refreshes an expired session automatically using refresh_token', async () => {
    const driver = new MemoryStorageDriver();
    const expiredAt = Math.floor(Date.now() / 1000) - 60;
    driver.setItem(
      SUPABASE_SESSION_STORAGE_KEY,
      JSON.stringify({
        access_token: 'old-jwt',
        refresh_token: 'refresh-1',
        expires_at: expiredAt,
        user: { id: '00000000-0000-0000-0000-000000000001', email: 'elena@example.com' },
      })
    );

    const fetchFn = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          access_token: 'new-jwt',
          refresh_token: 'refresh-2',
          expires_in: 3600,
          user: { id: '00000000-0000-0000-0000-000000000001', email: 'elena@example.com' },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );

    const client = new SupabaseAuthClient({
      supabaseUrl: 'https://proj.supabase.co',
      supabaseAnonKey: 'anon-key',
      driver,
      fetchFn,
    });

    const refreshed = await client.getSession();
    expect(refreshed?.access_token).toBe('new-jwt');
    expect(fetchFn.mock.calls[0][0]).toContain('grant_type=refresh_token');
  });

  it('hydrates session from OAuth redirect hash and scrubs tokens from the URL', async () => {
    window.location.hash = '#access_token=google-jwt&refresh_token=google-refresh&expires_in=3600&token_type=bearer';
    const driver = new MemoryStorageDriver();
    const fetchFn = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          id: '00000000-0000-0000-0000-000000000077',
          email: 'sudip@gmail.com',
          user_metadata: { full_name: 'Sudip Saha' },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );

    const client = new SupabaseAuthClient({
      supabaseUrl: 'https://proj.supabase.co',
      supabaseAnonKey: 'anon-key',
      driver,
      fetchFn,
    });

    const session = await client.getSession();
    expect(session?.access_token).toBe('google-jwt');
    expect(session?.user.display_name).toBe('Sudip Saha');
    expect(window.location.hash).toBe('#/notes');
    expect(driver.getItem(SUPABASE_SESSION_STORAGE_KEY)).toContain('google-refresh');
  });
});
