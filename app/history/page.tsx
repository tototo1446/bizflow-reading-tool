import Link from 'next/link';
import { FileText, Inbox, ShieldCheck } from 'lucide-react';
import { searchJournalEntries, type JournalEntryWithJoins } from '@/lib/bizflow/journal';
import { HistoryFilters } from '@/components/history/filters';

export const dynamic = 'force-dynamic';

interface Props {
  searchParams: {
    dateFrom?: string;
    dateTo?: string;
    vendor?: string;
    amountMin?: string;
    amountMax?: string;
    source?: string;
  };
}

export default async function HistoryPage({ searchParams }: Props) {
  const entries = await searchJournalEntries({
    dateFrom: searchParams.dateFrom || null,
    dateTo: searchParams.dateTo || null,
    vendor: searchParams.vendor || null,
    amountMin: parseIntOrNull(searchParams.amountMin),
    amountMax: parseIntOrNull(searchParams.amountMax),
    source: (searchParams.source as 'ocr' | 'manual' | 'bank-import') || null,
  });

  const totalAmount = entries.reduce((sum, e) => sum + (e.amount ?? 0), 0);

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10">
      <header className="mb-6">
        <h1 className="text-2xl font-semibold text-ink-primary">仕訳履歴</h1>
        <p className="mt-2 text-sm text-ink-secondary">
          BizFlow に投入済みの仕訳を、取引日 / 取引先 / 金額の3軸で検索できます（電帳法対応）。
        </p>
      </header>

      <div className="mb-6">
        <HistoryFilters />
      </div>

      <div className="mb-3 flex items-center justify-between text-sm text-ink-secondary">
        <span>
          {entries.length}件
          {entries.length === 100 && '（最大100件、絞り込みを推奨）'}
        </span>
        <span>
          合計: <span className="tabular-nums font-medium text-ink-primary">¥{totalAmount.toLocaleString('ja-JP')}</span>
        </span>
      </div>

      {entries.length === 0 ? (
        <EmptyState />
      ) : (
        <EntryTable entries={entries} />
      )}
    </main>
  );
}

function EntryTable({ entries }: { entries: JournalEntryWithJoins[] }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-border bg-surface">
      <table className="w-full text-sm">
        <thead className="border-b border-border bg-surface-muted text-xs uppercase tracking-wider text-ink-tertiary">
          <tr>
            <Th>取引日</Th>
            <Th>伝票No</Th>
            <Th>摘要</Th>
            <Th>借方</Th>
            <Th>貸方</Th>
            <Th className="text-right">金額</Th>
            <Th>状態</Th>
            <Th>証憑</Th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {entries.map((e) => (
            <tr key={e.id} className="hover:bg-surface-muted/40">
              <Td className="tabular-nums">{e.entry_date}</Td>
              <Td className="font-mono text-xs text-ink-secondary">{e.entry_no}</Td>
              <Td className="max-w-[280px] truncate" title={e.description ?? ''}>
                {e.description ?? '—'}
              </Td>
              <Td>
                {e.debit ? (
                  <span>
                    <span className="text-ink-tertiary">{e.debit.code}</span>{' '}
                    {e.debit.name}
                  </span>
                ) : '—'}
              </Td>
              <Td>
                {e.credit ? (
                  <span>
                    <span className="text-ink-tertiary">{e.credit.code}</span>{' '}
                    {e.credit.name}
                  </span>
                ) : '—'}
              </Td>
              <Td className="text-right tabular-nums font-medium">
                ¥{(e.amount ?? 0).toLocaleString('ja-JP')}
                {e.tax_rate != null && (
                  <span className="ml-1 text-[11px] text-ink-tertiary">({e.tax_rate}%)</span>
                )}
              </Td>
              <Td>
                <StatusBadge entry={e} />
              </Td>
              <Td>
                {e.evidence ? (
                  <Link
                    href={`/review/${e.evidence.id}`}
                    className="flex items-center gap-1 text-primary hover:underline"
                    title={`hash: ${e.evidence.file_hash ?? '—'}`}
                  >
                    <FileText className="h-3.5 w-3.5" />
                    <span className="max-w-[140px] truncate text-xs">
                      {e.evidence.file_name}
                    </span>
                    {e.evidence.file_hash && (
                      <ShieldCheck className="h-3 w-3 text-success" />
                    )}
                  </Link>
                ) : (
                  <span className="text-xs text-ink-tertiary">—</span>
                )}
              </Td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function StatusBadge({ entry }: { entry: JournalEntryWithJoins }) {
  const isOcr = entry.source === 'ocr';
  const isDraft = entry.status === 'draft';
  const tone = isDraft
    ? 'bg-warning/10 text-warning'
    : 'bg-success/10 text-success';
  const label = isDraft ? 'ドラフト' : '確定';
  return (
    <span className="flex items-center gap-1.5">
      <span className={`rounded px-1.5 py-0.5 text-[11px] font-medium ${tone}`}>
        {label}
      </span>
      {isOcr && (
        <span className="rounded bg-surface-muted px-1.5 py-0.5 text-[10px] text-ink-tertiary">
          OCR
        </span>
      )}
    </span>
  );
}

function Th({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <th className={`px-4 py-3 text-left font-semibold ${className}`}>{children}</th>;
}

function Td({ children, className = '', title }: { children: React.ReactNode; className?: string; title?: string }) {
  return (
    <td className={`px-4 py-3 align-top text-ink-primary ${className}`} title={title}>
      {children}
    </td>
  );
}

function EmptyState() {
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border-strong bg-surface px-6 py-16 text-center">
      <Inbox className="h-10 w-10 text-ink-tertiary" />
      <p className="text-sm font-medium text-ink-primary">該当する仕訳はありません</p>
      <p className="text-xs text-ink-secondary">条件を変更するか、リセットしてみてください</p>
    </div>
  );
}

function parseIntOrNull(value: string | undefined): number | null {
  if (!value) return null;
  const n = Number(value);
  return Number.isFinite(n) ? Math.trunc(n) : null;
}
