import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getServerClient } from '@/lib/bizflow/client';
import { T_NUMBER_REGEX } from '@/lib/account-mapping';

export const runtime = 'nodejs';

const Schema = z.object({
  name: z.string().min(1, '取引先名は必須').max(100),
  abbr: z.string().max(20).optional(),
  t_no: z
    .string()
    .optional()
    .refine((v) => !v || T_NUMBER_REGEX.test(v), 'T番号は "T" + 13桁数字'),
});

export async function POST(req: NextRequest) {
  try {
    const json = await req.json();
    const input = Schema.parse(json);

    const sb = getServerClient();
    const { data, error } = await sb
      .from('clients')
      .insert({
        name: input.name,
        abbr: input.abbr ?? input.name.slice(0, 4),
        t_no: input.t_no ?? null,
        invoice_registered: !!input.t_no,
        status: 'active',
        color: '#6B7280',
      })
      .select()
      .single();

    if (error) throw error;
    return NextResponse.json({ client: data }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'バリデーション失敗', issues: error.issues },
        { status: 400 }
      );
    }
    console.error('[clients] error', error);
    const message = error instanceof Error ? error.message : '取引先登録に失敗しました';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
