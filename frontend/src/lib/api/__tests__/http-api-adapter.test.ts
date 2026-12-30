import { describe, it, expect, vi } from 'vitest';
import { HttpApiAdapter } from '../http-api-adapter';
import { HttpHealthClient } from '../http-health-client';
import { NotFoundError, UnauthorizedError, ConflictError, NetworkError } from '../errors';
import type { AuthClient } from '../../auth/auth-client.interface';
import type { AuthSession } from '../../auth/types';

function makeAuthClient(token: string | null = 'jwt-token-123'): AuthClient {
  const session: AuthSession | null = token
    ? {
        access_token: token,
        expires_at: Math.floor(Date.now() / 1000) + 3600,
        user: {
          id: '00000000-0000-0000-0000-000000000001',
          email: 'elena@example.com',
          display_name: 'Elena Rostova',
        },
      }
    : null;

  return {
    getSession: vi.fn().mockResolvedValue(session),
    getUser: vi.fn().mockResolvedValue(session?.user ?? null),
    signInWithPassword: vi.fn(),
    signUpWithPassword: vi.fn(),
    signOut: vi.fn(),
    onAuthStateChange: vi.fn(() => () => {}),
  };
}

describe('HttpApiAdapter & HttpHealthClient', () => {
  it('attaches Bearer token and serializes listNotes query params including category_id=null', async () => {
    const fetchFn = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ items: [], next_cursor: null, has_more: false, total_count: 0 }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );

    const api = new HttpApiAdapter({
      baseUrl: 'http://localhost:8000/',
      authClient: makeAuthClient('my-jwt'),
      fetchFn,
    });

    await api.listNotes({ query: 'smoke', category_id: null, pinned: true, limit: 10 });

    expect(fetchFn).toHaveBeenCalledTimes(1);
    const [url, init] = fetchFn.mock.calls[0];
    expect(url).toContain('http://localhost:8000/api/v1/notes?');
    expect(url).toContain('query=smoke');
    expect(url).toContain('category_id=null');
    expect(url).toContain('pinned=true');
    expect(url).toContain('limit=10');
    expect(init.headers.Authorization).toBe('Bearer my-jwt');
  });

  it('throws UnauthorizedError without calling fetch when session is missing', async () => {
    const fetchFn = vi.fn();
    const api = new HttpApiAdapter({
      baseUrl: 'http://localhost:8000',
      authClient: makeAuthClient(null),
      fetchFn,
    });

    await expect(api.listNotes()).rejects.toBeInstanceOf(UnauthorizedError);
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it('handles 204 No Content for permanentDeleteNote', async () => {
    const fetchFn = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    const api = new HttpApiAdapter({
      baseUrl: 'http://localhost:8000',
      authClient: makeAuthClient(),
      fetchFn,
    });

    await expect(api.permanentDeleteNote('note-1')).resolves.toBeUndefined();
    const [url, init] = fetchFn.mock.calls[0];
    expect(url).toBe('http://localhost:8000/api/v1/notes/note-1/permanent');
    expect(init.method).toBe('DELETE');
  });

  it('maps 404, 409, and network failures to typed ApiError subclasses', async () => {
    const api404 = new HttpApiAdapter({
      baseUrl: 'http://localhost:8000',
      authClient: makeAuthClient(),
      fetchFn: vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ message: 'Note not found', code: 'NOT_FOUND', status: 404 }), {
          status: 404,
          headers: { 'Content-Type': 'application/json' },
        })
      ),
    });
    await expect(api404.getNote('missing')).rejects.toBeInstanceOf(NotFoundError);

    const api409 = new HttpApiAdapter({
      baseUrl: 'http://localhost:8000',
      authClient: makeAuthClient(),
      fetchFn: vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ message: 'Duplicate tag', code: 'CONFLICT', status: 409 }), {
          status: 409,
          headers: { 'Content-Type': 'application/json' },
        })
      ),
    });
    await expect(api409.createTag({ name: 'dup' })).rejects.toBeInstanceOf(ConflictError);

    const apiNet = new HttpApiAdapter({
      baseUrl: 'http://localhost:8000',
      authClient: makeAuthClient(),
      fetchFn: vi.fn().mockRejectedValue(new TypeError('Failed to fetch')),
    });
    await expect(apiNet.listCategories()).rejects.toBeInstanceOf(NetworkError);
  });

  it('fetches GET /health without requiring auth', async () => {
    const fetchFn = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ status: 'ok', timestamp: '2026-12-30T10:00:00Z' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );

    const health = new HttpHealthClient({ baseUrl: 'http://localhost:8000/', fetchFn });
    const res = await health.getHealth();
    expect(res).toEqual({ status: 'ok', timestamp: '2026-12-30T10:00:00Z' });
    expect(fetchFn.mock.calls[0][0]).toBe('http://localhost:8000/health');
  });
});
