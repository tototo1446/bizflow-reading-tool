import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { cn } from '@/lib/utils';

interface Props {
  label: string;
  value: number | string;
  unit?: string;
  href?: string;
  tone?: 'default' | 'warning' | 'success' | 'danger';
  hint?: string;
  icon?: React.ReactNode;
}

export function StatCard({
  label,
  value,
  unit,
  href,
  tone = 'default',
  hint,
  icon,
}: Props) {
  const accentCls = {
    default: 'text-ink-primary',
    warning: 'text-warning',
    success: 'text-success',
    danger: 'text-danger',
  }[tone];

  const inner = (
    <div className="flex h-full flex-col justify-between rounded-xl border border-border bg-surface p-5 transition hover:border-border-strong">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium uppercase tracking-wider text-ink-tertiary">
          {label}
        </span>
        {icon && <span className="text-ink-tertiary">{icon}</span>}
      </div>
      <div className="mt-3 flex items-baseline gap-1">
        <span className={cn('tabular-nums text-3xl font-semibold', accentCls)}>
          {value}
        </span>
        {unit && (
          <span className="text-sm text-ink-tertiary">{unit}</span>
        )}
      </div>
      {hint && (
        <p className="mt-1 text-xs text-ink-tertiary">{hint}</p>
      )}
      {href && (
        <span className="mt-3 inline-flex items-center gap-1 text-xs text-primary">
          詳細を見る <ArrowRight className="h-3 w-3" />
        </span>
      )}
    </div>
  );

  if (href) {
    return <Link href={href}>{inner}</Link>;
  }
  return inner;
}
