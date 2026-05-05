import { NextRequest, NextResponse } from 'next/server';
import { lookupByTNumber } from '@/lib/nta-invoice';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  const t = req.nextUrl.searchParams.get('t')?.trim() ?? '';
  if (!t) {
    return NextResponse.json({ error: 'クエリ t が必要です' }, { status: 400 });
  }
  try {
    const result = await lookupByTNumber(t);
    return NextResponse.json(result);
  } catch (error) {
    console.error('[invoice-check] error', error);
    const message = error instanceof Error ? error.message : '照合に失敗しました';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
