import Link from 'next/link';
import {
  ArrowRight,
  FileSearch,
  CircleAlert,
  CircleCheck,
  ClipboardList,
  FileText,
} from 'lucide-react';
import { fetchDashboardStats } from '@/lib/bizflow/stats';
import { StatCard } from '@/components/dashboard/stat-card';
import { MonthlyChart } from '@/components/dashboard/monthly-chart';

export const dynamic = 'force-dynamic';

export default async function DashboardPage() {
  const stats = await fetchDashboardStats();

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
      <header className="mb-8 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-ink-primary">ダッシュボード</h1>
          <p className="mt-2 text-sm text-ink-secondary">
            OCR取込みとBizFlow連携の状況
          </p>
        </div>
        <Link
          href="/upload"
          className="inline-flex items-center gap-1 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-dark"
        >
          証憑をアップロード <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </header>

      <section className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="確認待ち"
          value={stats.pendingCount}
          unit="件"
          href="/review"
          tone={stats.pendingCount > 0 ? 'warning' : 'default'}
          icon={<FileSearch className="h-4 w-4" />}
          hint="OCR完了・要レビュー"
        />
        <StatCard
          label="ドラフト仕訳"
          value={stats.draftCount}
          unit="件"
          href="/history?source=ocr"
          tone={stats.draftCount > 0 ? 'warning' : 'default'}
          icon={<ClipboardList className="h-4 w-4" />}
          hint="BizFlowで確定待ち"
        />
        <StatCard
          label="連携済み"
          value={stats.linkedCount}
          unit="件"
          href="/history"
          tone="success"
          icon={<CircleCheck className="h-4 w-4" />}
          hint="仕訳投入済み"
        />
        <StatCard
          label="OCR失敗"
          value={stats.failedCount}
          unit="件"
          tone={stats.failedCount > 0 ? 'danger' : 'default'}
          icon={<CircleAlert className="h-4 w-4" />}
          hint="再アップロードが必要"
        />
      </section>

      <section className="mb-8">
        <MonthlyChart data={stats.monthly} />
        <p className="mt-2 text-right text-xs text-ink-tertiary">
          OCR由来仕訳の合計:{' '}
          <span className="tabular-nums">
            ¥{stats.ocrTotalAmount.toLocaleString('ja-JP')}
          </span>
        </p>
      </section>

      <section className="grid gap-6 lg:grid-cols-2">
        <RecentEvidences items={stats.recentEvidences} />
        <RecentEntries items={stats.recentEntries} />
      </section>
    </main>
  );
}

function RecentEvidences({
  items,
}: {
  items: Awaited<ReturnType<typeof fetchDashboardStats>>['recentEvidences'];
}) {
  return (
    <div className="rounded-xl border border-border bg-surface p-5">
      <h2 className="mb-3 flex items-center justify-between text-sm font-semibold text-ink-primary">
        最近アップロードされた証憑
        <Link href="/review" className="text-xs font-normal text-primary hover:underline">
          すべて見る
        </Link>
      </h2>
      {items.length === 0 ? (
        <EmptyHint>まだ証憑がありません</EmptyHint>
      ) : (
        <ul className="divide-y divide-border">
          {items.map((e) => (
            <li key={e.id}>
              <Link
                href={`/review/${e.id}`}
                className="flex items-center justify-between gap-3 py-2.5 text-sm hover:bg-surface-muted/40"
              >
                <span className="flex min-w-0 items-center gap-2">
                  <FileText className="h-3.5 w-3.5 shrink-0 text-ink-tertiary" />
                  <span className="truncate text-ink-primary">
                    {e.parsed?.vendor_name || e.file_name}
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-2">
                  <StatusChip status={e.status} />
                  <span className="text-xs text-ink-tertiary">
                    {new Date(e.uploaded_at).toLocaleDateString('ja-JP', {
                      month: 'numeric',
                      day: 'numeric',
                    })}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function RecentEntries({
  items,
}: {
  items: Awaited<ReturnType<typeof fetchDashboardStats>>['recentEntries'];
}) {
  return (
    <div className="rounded-xl border border-border bg-surface p-5">
      <h2 className="mb-3 flex items-center justify-between text-sm font-semibold text-ink-primary">
        最近の仕訳
        <Link href="/history" className="text-xs font-normal text-primary hover:underline">
          すべて見る
        </Link>
      </h2>
      {items.length === 0 ? (
        <EmptyHint>まだ仕訳がありません</EmptyHint>
      ) : (
        <ul className="divide-y divide-border">
          {items.map((e) => (
            <li
              key={e.id}
              className="flex items-center justify-between gap-3 py-2.5 text-sm"
            >
              <span className="min-w-0">
                <span className="block truncate text-ink-primary">
                  {e.description ?? '—'}
                </span>
                <span className="block font-mono text-[11px] text-ink-tertiary">
                  {e.entry_no} ・ {e.entry_date}
                </span>
              </span>
              <span className="shrink-0 tabular-nums text-sm font-medium text-ink-primary">
                ¥{(e.amount ?? 0).toLocaleString('ja-JP')}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function StatusChip({ status }: { status: string }) {
  const tone =
    {
      pending: 'bg-warning/10 text-warning',
      linked: 'bg-success/10 text-success',
      failed: 'bg-danger/10 text-danger',
      reviewed: 'bg-primary/10 text-primary',
    }[status] ?? 'bg-surface-muted text-ink-tertiary';

  const label =
    {
      pending: '確認待ち',
      linked: '連携済み',
      failed: '失敗',
      reviewed: '確認済み',
    }[status] ?? status;

  return (
    <span className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${tone}`}>
      {label}
    </span>
  );
}

function EmptyHint({ children }: { children: React.ReactNode }) {
  return <p className="py-6 text-center text-xs text-ink-tertiary">{children}</p>;
}
