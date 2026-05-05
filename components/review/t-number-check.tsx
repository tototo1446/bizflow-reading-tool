'use client';

import { useQuery } from '@tanstack/react-query';
import { CheckCircle2, AlertTriangle, Loader2, XCircle, Info } from 'lucide-react';
import { useDebounced } from '@/lib/use-debounced';
import { T_NUMBER_REGEX } from '@/lib/account-mapping';
import type { NtaLookupResult } from '@/lib/nta-invoice';

interface Props {
  // 入力中のT番号
  tNumber: string;
  // OCR/フォームから取れている取引先名（突合に使う）
  vendorName?: string;
}

export function TNumberCheck({ tNumber, vendorName }: Props) {
  const debounced = useDebounced(tNumber, 400);
  const valid = T_NUMBER_REGEX.test(debounced);

  const { data, isFetching, error } = useQuery<NtaLookupResult>({
    queryKey: ['nta-lookup', debounced],
    queryFn: async () => {
      const res = await fetch(`/api/invoice-check?t=${encodeURIComponent(debounced)}`);
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.error ?? '照合失敗');
      }
      return res.json();
    },
    enabled: valid,
    staleTime: 5 * 60_000,
  });

  if (!debounced) return null;

  if (!valid) {
    return (
      <Status tone="warn" icon={<AlertTriangle className="h-3 w-3" />}>
        T番号は &quot;T&quot; + 13桁数字で入力してください
      </Status>
    );
  }

  if (isFetching) {
    return (
      <Status tone="info" icon={<Loader2 className="h-3 w-3 animate-spin" />}>
        国税庁データベースで照合中…
      </Status>
    );
  }

  if (error) {
    return (
      <Status tone="warn" icon={<AlertTriangle className="h-3 w-3" />}>
        照合エラー: {error instanceof Error ? error.message : '不明'}
      </Status>
    );
  }

  if (!data?.found || !data.issuer) {
    return (
      <Status tone="error" icon={<XCircle className="h-3 w-3" />}>
        該当する登録事業者が見つかりません
      </Status>
    );
  }

  const issuer = data.issuer;
  const nameMatch = vendorName && issuer.name.includes(vendorName.trim());
  const vendorMatchOk = !vendorName || nameMatch;

  return (
    <div className="space-y-1.5">
      {issuer.mocked && (
        <Status tone="info" icon={<Info className="h-3 w-3" />}>
          {data.message}
        </Status>
      )}

      {issuer.isActive ? (
        <Status tone="success" icon={<CheckCircle2 className="h-3 w-3" />}>
          適格事業者: <strong className="font-semibold">{issuer.name}</strong>
          {issuer.registrationDate && (
            <span className="ml-1 text-ink-tertiary">（登録: {issuer.registrationDate}）</span>
          )}
        </Status>
      ) : (
        <Status tone="error" icon={<XCircle className="h-3 w-3" />}>
          現在は無効: {issuer.name}
          {issuer.disposalDate && <> ・取消 {issuer.disposalDate}</>}
          {issuer.expireDate && <> ・失効 {issuer.expireDate}</>}
        </Status>
      )}

      {vendorName && !vendorMatchOk && (
        <Status tone="warn" icon={<AlertTriangle className="h-3 w-3" />}>
          取引先名「{vendorName}」と公表名「{issuer.name}」が一致しません
        </Status>
      )}
    </div>
  );
}

function Status({
  tone,
  icon,
  children,
}: {
  tone: 'success' | 'warn' | 'error' | 'info';
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  const cls = {
    success: 'text-success',
    warn: 'text-warning',
    error: 'text-danger',
    info: 'text-ink-secondary',
  }[tone];
  return (
    <p className={`flex items-start gap-1 text-xs ${cls}`}>
      <span className="mt-0.5">{icon}</span>
      <span>{children}</span>
    </p>
  );
}
