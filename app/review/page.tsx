import Link from 'next/link';
import { FileText, Inbox } from 'lucide-react';
import { listEvidencesByStatus } from '@/lib/bizflow/evidences';
import type { Evidence, ParsedEvidence } from '@/types/bizflow';

export const dynamic = 'force-dynamic';

export default async function ReviewListPage() {
  const evidences = await listEvidencesByStatus('pending');

  return (
    <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-10">
      <header className="mb-8">
        <h1 className="text-2xl font-semibold text-ink-primary">確認待ち一覧</h1>
        <p className="mt-2 text-sm text-ink-secondary">
          OCRが完了し、内容確認とBizFlowへの仕訳投入を待っている証憑です。
        </p>
      </header>

      {evidences.length === 0 ? (
        <EmptyState />
      ) : (
        <ul className="space-y-2">
          {evidences.map((e) => (
            <EvidenceRow key={e.id} evidence={e} />
          ))}
        </ul>
      )}
    </main>
  );
}

function EvidenceRow({ evidence }: { evidence: Evidence }) {
  const parsed = evidence.parsed as ParsedEvidence | null;
  return (
    <li>
      <Link
        href={`/review/${evidence.id}`}
        className="flex items-center justify-between gap-4 rounded-lg border border-border bg-surface px-4 py-4 transition hover:border-border-strong"
      >
        <div className="flex min-w-0 items-center gap-3">
          <FileText className="h-5 w-5 shrink-0 text-ink-tertiary" />
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-ink-primary">
              {parsed?.vendor_name || evidence.file_name}
            </p>
            <p className="text-xs text-ink-tertiary">
              {parsed?.transaction_date ?? '日付未確定'} ・{' '}
              {parsed?.document_type ?? evidence.mime_type ?? 'unknown'} ・{' '}
              {new Date(evidence.uploaded_at).toLocaleString('ja-JP')}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          {parsed?.amount_total != null && (
            <span className="tabular-nums text-sm font-medium text-ink-primary">
              ¥{parsed.amount_total.toLocaleString('ja-JP')}
            </span>
          )}
          {parsed?.confidence != null && (
            <ConfidenceBadge value={parsed.confidence} />
          )}
        </div>
      </Link>
    </li>
  );
}

function ConfidenceBadge({ value }: { value: number }) {
  const pct = Math.round(value * 100);
  const tone =
    pct >= 80
      ? 'bg-success/10 text-success'
      : pct >= 60
        ? 'bg-warning/10 text-warning'
        : 'bg-danger/10 text-danger';
  return (
    <span
      className={`rounded-md px-2 py-0.5 text-[11px] font-medium tabular-nums ${tone}`}
    >
      {pct}%
    </span>
  );
}

function EmptyState() {
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border-strong bg-surface px-6 py-16 text-center">
      <Inbox className="h-10 w-10 text-ink-tertiary" />
      <p className="text-sm font-medium text-ink-primary">
        確認待ちの証憑はありません
      </p>
      <p className="text-xs text-ink-secondary">
        新しい証憑を <Link href="/upload" className="text-primary hover:underline">アップロード</Link> すると、ここに表示されます
      </p>
    </div>
  );
}
