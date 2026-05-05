import { getServerClient } from './client';
import type { Evidence, JournalEntry } from '@/types/bizflow';

export interface DashboardStats {
  // 件数
  pendingCount: number;       // OCR完了/確認待ち（evidences.status='pending'）
  failedCount: number;        // OCR失敗
  linkedCount: number;        // BizFlow投入済（evidences.status='linked'）
  ocrEntriesCount: number;    // OCR由来の仕訳数
  draftCount: number;         // OCR由来かつ status='draft'
  // 金額
  ocrTotalAmount: number;     // OCR由来仕訳の合計金額
  // 最近のアクティビティ
  recentEvidences: Pick<Evidence, 'id' | 'file_name' | 'status' | 'uploaded_at' | 'parsed'>[];
  recentEntries: Pick<JournalEntry, 'id' | 'entry_no' | 'entry_date' | 'description' | 'amount' | 'status'>[];
  // 月別推移（直近6ヶ月、OCR由来）
  monthly: { month: string; count: number; amount: number }[];
}

export async function fetchDashboardStats(): Promise<DashboardStats> {
  const sb = getServerClient();

  // counts: evidences
  const [pendingRes, failedRes, linkedRes] = await Promise.all([
    sb.from('evidences').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
    sb.from('evidences').select('id', { count: 'exact', head: true }).eq('status', 'failed'),
    sb.from('evidences').select('id', { count: 'exact', head: true }).eq('status', 'linked'),
  ]);

  // counts: journal_entries (OCR)
  const [ocrEntriesRes, draftRes] = await Promise.all([
    sb.from('journal_entries').select('id', { count: 'exact', head: true }).eq('source', 'ocr'),
    sb.from('journal_entries').select('id', { count: 'exact', head: true }).eq('source', 'ocr').eq('status', 'draft'),
  ]);

  // 直近6ヶ月のOCR由来仕訳（金額・件数集計）
  const sixMonthsAgo = new Date();
  sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 5);
  sixMonthsAgo.setDate(1);
  const fromDate = sixMonthsAgo.toISOString().slice(0, 10);

  const { data: monthlyRows } = await sb
    .from('journal_entries')
    .select('entry_date, amount')
    .eq('source', 'ocr')
    .gte('entry_date', fromDate)
    .order('entry_date', { ascending: true });

  const monthly = aggregateMonthly(monthlyRows ?? []);
  const ocrTotalAmount = (monthlyRows ?? []).reduce((s, r) => s + (r.amount ?? 0), 0);

  // 最近のアクティビティ
  const { data: recentEvidences } = await sb
    .from('evidences')
    .select('id, file_name, status, uploaded_at, parsed')
    .order('uploaded_at', { ascending: false })
    .limit(5);

  const { data: recentEntries } = await sb
    .from('journal_entries')
    .select('id, entry_no, entry_date, description, amount, status')
    .eq('source', 'ocr')
    .order('id', { ascending: false })
    .limit(5);

  return {
    pendingCount: pendingRes.count ?? 0,
    failedCount: failedRes.count ?? 0,
    linkedCount: linkedRes.count ?? 0,
    ocrEntriesCount: ocrEntriesRes.count ?? 0,
    draftCount: draftRes.count ?? 0,
    ocrTotalAmount,
    recentEvidences: (recentEvidences ?? []) as DashboardStats['recentEvidences'],
    recentEntries: (recentEntries ?? []) as DashboardStats['recentEntries'],
    monthly,
  };
}

function aggregateMonthly(
  rows: { entry_date: string; amount: number | null }[]
): { month: string; count: number; amount: number }[] {
  const map = new Map<string, { count: number; amount: number }>();

  // 直近6ヶ月の月を初期化
  const now = new Date();
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    map.set(key, { count: 0, amount: 0 });
  }

  for (const row of rows) {
    const key = row.entry_date.slice(0, 7);
    const cur = map.get(key) ?? { count: 0, amount: 0 };
    cur.count += 1;
    cur.amount += row.amount ?? 0;
    map.set(key, cur);
  }

  return Array.from(map.entries()).map(([month, v]) => ({ month, ...v }));
}
