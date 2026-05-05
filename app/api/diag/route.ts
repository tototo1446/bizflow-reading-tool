import { NextResponse } from 'next/server';
import { getServerClient } from '@/lib/bizflow/client';

export const runtime = 'nodejs';

interface CheckResult {
  ok: boolean;
  detail?: string;
}

export async function GET() {
  const checks: Record<string, CheckResult> = {};

  // 1. 環境変数
  checks.env_supabase_url = {
    ok: !!process.env.NEXT_PUBLIC_SUPABASE_URL,
    detail: process.env.NEXT_PUBLIC_SUPABASE_URL
      ? 'set'
      : 'NEXT_PUBLIC_SUPABASE_URL が未設定',
  };
  checks.env_supabase_anon = {
    ok: !!process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    detail: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
      ? 'set'
      : 'NEXT_PUBLIC_SUPABASE_ANON_KEY が未設定',
  };
  checks.env_supabase_service = {
    ok: !!process.env.SUPABASE_SERVICE_ROLE_KEY,
    detail: process.env.SUPABASE_SERVICE_ROLE_KEY
      ? 'set'
      : 'SUPABASE_SERVICE_ROLE_KEY が未設定',
  };
  checks.env_google_api_key = {
    ok: !!process.env.GOOGLE_API_KEY,
    detail: process.env.GOOGLE_API_KEY
      ? 'set'
      : 'GOOGLE_API_KEY が未設定',
  };

  // Supabase 接続が成立する場合のみテーブル/バケット確認
  if (
    checks.env_supabase_url.ok &&
    checks.env_supabase_service.ok
  ) {
    const sb = getServerClient();

    // 2. evidences テーブル
    try {
      const { error } = await sb.from('evidences').select('id').limit(1);
      checks.table_evidences = {
        ok: !error,
        detail: error ? `${error.code ?? ''} ${error.message}` : 'OK',
      };
    } catch (e) {
      checks.table_evidences = {
        ok: false,
        detail: e instanceof Error ? e.message : String(e),
      };
    }

    // 3. accounts テーブル（既存）
    try {
      const { data, error } = await sb.from('accounts').select('id').limit(1);
      checks.table_accounts = {
        ok: !error && (data?.length ?? 0) > 0,
        detail: error
          ? `${error.code ?? ''} ${error.message}`
          : (data?.length ?? 0) > 0
            ? 'OK'
            : '空（seed未投入）',
      };
    } catch (e) {
      checks.table_accounts = {
        ok: false,
        detail: e instanceof Error ? e.message : String(e),
      };
    }

    // 4. journal_entries の OCR migration 反映
    try {
      const { error } = await sb
        .from('journal_entries')
        .select('id, source, status, evidence_id')
        .limit(1);
      checks.journal_entries_migrated = {
        ok: !error,
        detail: error
          ? `${error.code ?? ''} ${error.message}（migration未適用の可能性）`
          : 'OK',
      };
    } catch (e) {
      checks.journal_entries_migrated = {
        ok: false,
        detail: e instanceof Error ? e.message : String(e),
      };
    }

    // 5. Storage バケット
    try {
      const { data, error } = await sb.storage.listBuckets();
      const found = data?.some((b) => b.id === 'evidences');
      checks.storage_bucket_evidences = {
        ok: !!found,
        detail: error
          ? error.message
          : found
            ? 'OK'
            : "バケット 'evidences' が存在しない",
      };
    } catch (e) {
      checks.storage_bucket_evidences = {
        ok: false,
        detail: e instanceof Error ? e.message : String(e),
      };
    }
  }

  const allOk = Object.values(checks).every((c) => c.ok);
  return NextResponse.json(
    { ok: allOk, checks },
    { status: allOk ? 200 : 500 }
  );
}
