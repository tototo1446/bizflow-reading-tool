import { cn } from '@/lib/utils';

interface Props {
  data: { month: string; count: number; amount: number }[];
}

export function MonthlyChart({ data }: Props) {
  const maxAmount = Math.max(1, ...data.map((d) => d.amount));

  return (
    <div className="rounded-xl border border-border bg-surface p-6">
      <h2 className="mb-4 text-sm font-semibold text-ink-primary">
        月別 OCR取込み推移（直近6ヶ月）
      </h2>

      <div className="flex items-end justify-between gap-3 pt-4">
        {data.map((d) => {
          const heightPct = (d.amount / maxAmount) * 100;
          return (
            <div key={d.month} className="flex flex-1 flex-col items-center gap-2">
              <div className="flex h-32 w-full items-end justify-center">
                <div
                  className={cn(
                    'w-full max-w-[36px] rounded-t bg-primary/20 transition-all',
                    d.amount > 0 && 'bg-primary'
                  )}
                  style={{ height: `${Math.max(heightPct, d.amount > 0 ? 4 : 0)}%` }}
                  title={`¥${d.amount.toLocaleString('ja-JP')} / ${d.count}件`}
                />
              </div>
              <div className="text-center">
                <div className="tabular-nums text-xs text-ink-secondary">
                  {d.count > 0 ? `¥${formatCompact(d.amount)}` : '—'}
                </div>
                <div className="text-[11px] text-ink-tertiary">
                  {formatMonth(d.month)}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function formatMonth(ym: string): string {
  const [, m] = ym.split('-');
  return `${Number(m)}月`;
}

function formatCompact(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return n.toLocaleString('ja-JP');
}
