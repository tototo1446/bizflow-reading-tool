import { randomUUID } from 'node:crypto';
import { getServerClient } from './client';
import type {
  Account,
  Evidence,
  JournalEntry,
  JournalEntryInsert,
} from '@/types/bizflow';

// JE-OCR-YYYY-XXXXXXXX 形式で発番（UUID 末尾8桁で衝突回避）
export function generateOcrEntryNo(date = new Date()): string {
  const year = date.getFullYear();
  const suffix = randomUUID().replace(/-/g, '').slice(-8);
  return `JE-OCR-${year}-${suffix}`;
}

export async function insertJournalEntry(
  input: JournalEntryInsert
): Promise<JournalEntry> {
  const sb = getServerClient();
  const { data, error } = await sb
    .from('journal_entries')
    .insert(input)
    .select()
    .single();
  if (error) throw error;
  return data as JournalEntry;
}

// 履歴画面用 — 結合付きの仕訳行
export interface JournalEntryWithJoins extends JournalEntry {
  debit?: Account | null;
  credit?: Account | null;
  evidence?: Evidence | null;
}

export interface SearchJournalParams {
  dateFrom?: string | null; // YYYY-MM-DD
  dateTo?: string | null;
  vendor?: string | null; // description 部分一致
  amountMin?: number | null;
  amountMax?: number | null;
  source?: 'manual' | 'ocr' | 'bank-import' | null;
  limit?: number;
}

export async function searchJournalEntries(
  params: SearchJournalParams
): Promise<JournalEntryWithJoins[]> {
  const sb = getServerClient();
  let query = sb
    .from('journal_entries')
    .select(
      'id, entry_date, entry_no, description, amount, created_at, source, status, confidence, evidence_id, tax_rate, tax_amount, debit_account_id, credit_account_id, debit:debit_account_id(id, code, name, category), credit:credit_account_id(id, code, name, category), evidence:evidence_id(id, file_name, file_hash, storage_path, mime_type, status, uploaded_at)'
    )
    .order('entry_date', { ascending: false })
    .order('id', { ascending: false })
    .limit(params.limit ?? 100);

  if (params.dateFrom) query = query.gte('entry_date', params.dateFrom);
  if (params.dateTo) query = query.lte('entry_date', params.dateTo);
  if (params.amountMin != null) query = query.gte('amount', params.amountMin);
  if (params.amountMax != null) query = query.lte('amount', params.amountMax);
  if (params.source) query = query.eq('source', params.source);

  if (params.vendor && params.vendor.trim()) {
    const escaped = params.vendor.trim().replace(/[\\%_]/g, (ch) => `\\${ch}`);
    query = query.ilike('description', `%${escaped}%`);
  }

  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as unknown as JournalEntryWithJoins[];
}
