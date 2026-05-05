import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { generateOcrEntryNo, insertJournalEntry } from '@/lib/bizflow/journal';
import { updateEvidence } from '@/lib/bizflow/evidences';

const Schema = z.object({
  entry_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, '日付形式が不正です'),
  description: z.string().max(200).nullable().optional(),
  debit_account_id: z.number().int().positive(),
  credit_account_id: z.number().int().positive(),
  amount: z.number().int().nonnegative(),
  tax_rate: z.union([z.literal(0), z.literal(8), z.literal(10)]).nullable().optional(),
  tax_amount: z.number().int().nonnegative().nullable().optional(),
  evidence_id: z.number().int().positive().optional(),
  confidence: z.number().min(0).max(1).nullable().optional(),
  status: z.enum(['draft', 'confirmed']).default('draft'),
});

export async function POST(req: NextRequest) {
  try {
    const json = await req.json();
    const input = Schema.parse(json);

    const entry = await insertJournalEntry({
      entry_date: input.entry_date,
      entry_no: generateOcrEntryNo(new Date(input.entry_date)),
      description: input.description ?? null,
      debit_account_id: input.debit_account_id,
      credit_account_id: input.credit_account_id,
      amount: input.amount,
      source: 'ocr',
      status: input.status,
      tax_rate: input.tax_rate ?? null,
      tax_amount: input.tax_amount ?? null,
      evidence_id: input.evidence_id ?? null,
      confidence: input.confidence ?? null,
    });

    if (input.evidence_id) {
      await updateEvidence(input.evidence_id, { status: 'linked' });
    }

    return NextResponse.json({ entry });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'バリデーション失敗', issues: error.issues },
        { status: 400 }
      );
    }
    console.error('[journal] error', error);
    const message = error instanceof Error ? error.message : '仕訳投入に失敗しました';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
