import { getRuntimeConfig } from '@/lib/config/runtime-config';

export interface PackStatePayload {
  smoked_count: number;
  total_smoked: number;
  pack_capacity: number;
}

/**
 * Fetches persisted pack count from FastAPI (/api/v1/pack) when running in live mode.
 * Silently returns null in mock mode or if the API is temporarily unreachable so the
 * ritual UI keeps working smoothly from localStorage fallback.
 */
export async function fetchRemotePackState(
  accessToken: string | undefined
): Promise<PackStatePayload | null> {
  const runtime = getRuntimeConfig();
  if (runtime.useMockApi || !runtime.apiBaseUrl || !accessToken) return null;

  try {
    const res = await fetch(`${runtime.apiBaseUrl.replace(/\/+$/, '')}/api/v1/pack`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: 'application/json',
      },
    });
    if (!res.ok) return null;
    return (await res.json()) as PackStatePayload;
  } catch {
    return null;
  }
}

/**
 * Sends an ash or refill mutation to FastAPI (/api/v1/pack) when running in live mode.
 */
export async function patchRemotePackState(
  accessToken: string | undefined,
  action: 'ash' | 'refill'
): Promise<PackStatePayload | null> {
  const runtime = getRuntimeConfig();
  if (runtime.useMockApi || !runtime.apiBaseUrl || !accessToken) return null;

  try {
    const res = await fetch(`${runtime.apiBaseUrl.replace(/\/+$/, '')}/api/v1/pack`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ action }),
    });
    if (!res.ok) return null;
    return (await res.json()) as PackStatePayload;
  } catch {
    return null;
  }
}
