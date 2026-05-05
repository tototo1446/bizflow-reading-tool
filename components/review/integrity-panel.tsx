'use client';

import { useState } from 'react';
import { ShieldCheck, ShieldAlert, Loader2, FileDigit } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { Evidence } from '@/types/bizflow';

interface VerifyResult {
  verified: boolean;
  reason: string | null;
  expected: string | null;
  actual: string | null;
  verified_at?: string;
}

interface Props {
  evidence: Evidence;
}

export function IntegrityPanel({ evidence }: Props) {
  const [verifying, setVerifying] = useState(false);
  const [result, setResult] = useState<VerifyResult | null>(null);

  const onVerify = async () => {
    setVerifying(true);
    try {
      const res = await fetch(`/api/evidences/${evidence.id}/verify`, {
        method: 'POST',
      });
      const data = (await res.json()) as VerifyResult;
      setResult(data);
    } catch (err) {
      setResult({
        verified: false,
        reason: err instanceof Error ? err.message : '通信失敗',
        expected: evidence.file_hash,
        actual: null,
      });
    } finally {
      setVerifying(false);
    }
  };

  const hash = evidence.file_hash;

  return (
    <div className="rounded-xl border border-border bg-surface p-4">
      <h3 className="mb-3 flex items-center gap-1.5 text-sm font-semibold text-ink-primary">
        <FileDigit className="h-4 w-4 text-ink-secondary" />
        ファイル情報・整合性
      </h3>

      <dl className="space-y-2 text-xs">
        <Row label="ファイル名">
          <span className="break-all">{evidence.file_name}</span>
        </Row>
        <Row label="サイズ">
          <span className="tabular-nums">
            {evidence.size_bytes != null
              ? `${(evidence.size_bytes / 1024).toFixed(1)} KB`
              : '—'}
          </span>
        </Row>
        <Row label="形式">{evidence.mime_type ?? '—'}</Row>
        <Row label="アップロード">
          <span className="tabular-nums">
            {new Date(evidence.uploaded_at).toLocaleString('ja-JP')}
          </span>
        </Row>
        <Row label="SHA-256">
          <code className="break-all font-mono text-[10px] text-ink-secondary">
            {hash ?? '—'}
          </code>
        </Row>
      </dl>

      <div className="mt-4 border-t border-border pt-3">
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={onVerify}
          disabled={verifying || !hash}
        >
          {verifying ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              照合中…
            </>
          ) : (
            <>
              <ShieldCheck className="h-4 w-4" />
              整合性を再確認
            </>
          )}
        </Button>

        {result && (
          <div className="mt-3 rounded-md p-3 text-xs">
            {result.verified ? (
              <div className="flex items-start gap-2 rounded-md bg-success/5 p-3 text-success">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <p className="font-medium">改ざん未検知</p>
                  {result.verified_at && (
                    <p className="mt-0.5 text-[11px] opacity-80">
                      検証日時: {new Date(result.verified_at).toLocaleString('ja-JP')}
                    </p>
                  )}
                </div>
              </div>
            ) : (
              <div className="flex items-start gap-2 rounded-md bg-danger/5 p-3 text-danger">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <p className="font-medium">{result.reason ?? '検証失敗'}</p>
                  {result.actual && result.expected && (
                    <div className="mt-1 space-y-0.5 font-mono text-[10px] opacity-80">
                      <p>expected: {result.expected.slice(0, 24)}…</p>
                      <p>actual:   {result.actual.slice(0, 24)}…</p>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3">
      <dt className="w-24 shrink-0 text-ink-tertiary">{label}</dt>
      <dd className="min-w-0 flex-1 text-ink-primary">{children}</dd>
    </div>
  );
}
