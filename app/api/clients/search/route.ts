import { NextRequest, NextResponse } from 'next/server';
import { getServerClient } from '@/lib/bizflow/client';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get('q')?.trim() ?? '';
  if (!q) return NextResponse.json({ items: [] });

  // SQL Injection 対策: ilike パターン文字 (%, _) をエスケープ
  const escaped = q.replace(/[\\%_]/g, (ch) => `\\${ch}`);
  const pattern = `%${escaped}%`;

  const sb = getServerClient();
  const { data, error } = await sb
    .from('clients')
    .select('id, name, abbr, t_no, invoice_registered, status')
    .or(`name.ilike.${pattern},abbr.ilike.${pattern}`)
    .limit(10);

  if (error) {
    console.error('[clients/search]', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ items: data ?? [] });
}
