import { createClient, SupabaseClient } from '@supabase/supabase-js';

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

function assertEnv(value: string | undefined, name: string): string {
  if (!value) {
    throw new Error(
      `環境変数 ${name} が未設定。.env.local を確認してください。`
    );
  }
  return value;
}

let _browserClient: SupabaseClient | null = null;

// ブラウザ用（anon key）
export function getBrowserClient(): SupabaseClient {
  if (_browserClient) return _browserClient;
  _browserClient = createClient(
    assertEnv(SUPABASE_URL, 'NEXT_PUBLIC_SUPABASE_URL'),
    assertEnv(SUPABASE_ANON_KEY, 'NEXT_PUBLIC_SUPABASE_ANON_KEY')
  );
  return _browserClient;
}

// サーバー用（Service Role Key — RLS bypass）
export function getServerClient(): SupabaseClient {
  return createClient(
    assertEnv(SUPABASE_URL, 'NEXT_PUBLIC_SUPABASE_URL'),
    assertEnv(SUPABASE_SERVICE_ROLE_KEY, 'SUPABASE_SERVICE_ROLE_KEY'),
    {
      auth: { persistSession: false, autoRefreshToken: false },
    }
  );
}
