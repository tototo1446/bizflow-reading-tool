// BizFlow Supabase の型定義（手書き — supabase gen types で生成置換可）

export type AccountCategory =
  | 'asset'
  | 'liability'
  | 'equity'
  | 'revenue'
  | 'expense';

export interface Account {
  id: number;
  code: string;
  name: string;
  category: AccountCategory;
  sort_order: number;
}

export interface Client {
  id: number;
  name: string;
  abbr: string | null;
  industry: string | null;
  contact: string | null;
  phone: string | null;
  revenue: number | null;
  status: 'active' | 'inactive';
  color: string | null;
  t_no: string | null;
  invoice_registered: boolean | null;
}

export interface JournalEntry {
  id: number;
  entry_date: string;
  entry_no: string;
  description: string | null;
  debit_account_id: number;
  credit_account_id: number;
  amount: number;
  created_at: string;
  // OCR migration で追加されるカラム
  source: 'manual' | 'ocr' | 'bank-import' | null;
  status: 'draft' | 'confirmed' | null;
  confidence: number | null;
  evidence_id: number | null;
  tax_rate: 0 | 8 | 10 | null;
  tax_amount: number | null;
}

export interface JournalEntryInsert {
  entry_date: string;
  entry_no: string;
  description?: string | null;
  debit_account_id: number;
  credit_account_id: number;
  amount: number;
  source?: 'manual' | 'ocr' | 'bank-import';
  status?: 'draft' | 'confirmed';
  confidence?: number | null;
  evidence_id?: number | null;
  tax_rate?: 0 | 8 | 10 | null;
  tax_amount?: number | null;
}

export interface Evidence {
  id: number;
  file_name: string;
  file_hash: string | null;
  storage_path: string;
  mime_type: string | null;
  size_bytes: number | null;
  uploaded_at: string;
  ocr_raw: unknown | null;
  parsed: ParsedEvidence | null;
  status: 'pending' | 'reviewed' | 'linked' | 'failed';
}

export interface EvidenceInsert {
  file_name: string;
  file_hash?: string | null;
  storage_path: string;
  mime_type?: string | null;
  size_bytes?: number | null;
  ocr_raw?: unknown | null;
  parsed?: ParsedEvidence | null;
  status?: 'pending' | 'reviewed' | 'linked' | 'failed';
}

// Gemini が返す構造化データの型
export interface ParsedEvidence {
  document_type: 'receipt' | 'invoice' | 'bank_statement' | 'unknown';
  transaction_date: string | null; // YYYY-MM-DD
  vendor_name: string | null;
  t_number: string | null; // T で始まる13桁
  amount_total: number | null; // 税込
  amount_subtotal: number | null; // 税抜
  tax_amount: number | null;
  tax_rate: 0 | 8 | 10 | null;
  description: string | null;
  suggested_debit_code: string | null; // accounts.code 例: "550"
  suggested_credit_code: string | null;
  confidence: number; // 0.0-1.0
  notes: string | null;
}
