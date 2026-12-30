/**
 * Runtime environment configuration for switching cleanly between mock mode
 * (default / Track B compatible) and live Supabase + FastAPI mode.
 */

export interface RuntimeConfig {
  useMockApi: boolean;
  apiBaseUrl: string;
  supabaseUrl: string;
  supabaseAnonKey: string;
}

export function getRuntimeConfig(): RuntimeConfig {
  const env = import.meta.env;
  const apiBaseUrl = (env.VITE_API_BASE_URL ?? 'http://localhost:8000').trim();
  const supabaseUrl = (env.VITE_SUPABASE_URL ?? '').trim();
  const supabaseAnonKey = (env.VITE_SUPABASE_ANON_KEY ?? '').trim();

  const rawMockFlag = (env.VITE_USE_MOCK_API ?? '').trim().toLowerCase();
  const explicitlyReal = rawMockFlag === 'false' || rawMockFlag === '0';

  const hasSupabaseConfig = supabaseUrl.length > 0 && supabaseAnonKey.length > 0;
  const useMockApi = !explicitlyReal || !hasSupabaseConfig;

  return {
    useMockApi,
    apiBaseUrl,
    supabaseUrl,
    supabaseAnonKey,
  };
}
