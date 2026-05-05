'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Building2, Plus, Check, AlertTriangle, ChevronDown } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { useDebounced } from '@/lib/use-debounced';
import { cn } from '@/lib/utils';
import type { Client } from '@/types/bizflow';

interface Props {
  // 表示中の取引先名（フリーテキスト）
  value: string;
  onChange: (value: string) => void;
  // 既存clientとマッチした場合に通知（T番号突合などに使う）
  onMatchedClient?: (client: Client | null) => void;
  // 新規登録ボタンが押された
  onCreateRequest?: (initialName: string) => void;
  // 入力中の参考T番号（突合警告用）
  tNumberHint?: string | null;
}

interface SearchResult {
  items: Pick<Client, 'id' | 'name' | 'abbr' | 't_no' | 'invoice_registered' | 'status'>[];
}

export function ClientCombobox({
  value,
  onChange,
  onMatchedClient,
  onCreateRequest,
  tNumberHint,
}: Props) {
  const [open, setOpen] = useState(false);
  const [matchedClient, setMatchedClient] = useState<Client | null>(null);
  const debounced = useDebounced(value, 250);
  const containerRef = useRef<HTMLDivElement>(null);

  const { data, isFetching } = useQuery<SearchResult>({
    queryKey: ['clients-search', debounced],
    queryFn: async () => {
      if (!debounced.trim()) return { items: [] };
      const res = await fetch(`/api/clients/search?q=${encodeURIComponent(debounced)}`);
      if (!res.ok) throw new Error('検索失敗');
      return res.json();
    },
    enabled: !!debounced.trim(),
    staleTime: 30_000,
  });

  // 完全一致の検出
  useEffect(() => {
    const items = data?.items ?? [];
    const exact =
      items.find((c) => c.name === value.trim()) ??
      items.find((c) => c.abbr === value.trim()) ??
      null;
    setMatchedClient((exact as Client) ?? null);
    onMatchedClient?.((exact as Client) ?? null);
    // intentionally exclude onMatchedClient from deps to avoid loops
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, value]);

  // 外側クリックで閉じる
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  const items = data?.items ?? [];

  const tNumberMismatch = useMemo(() => {
    if (!matchedClient || !tNumberHint) return false;
    return !!matchedClient.t_no && matchedClient.t_no !== tNumberHint;
  }, [matchedClient, tNumberHint]);

  return (
    <div ref={containerRef} className="relative">
      <div className="relative">
        <Input
          value={value}
          onChange={(e) => {
            onChange(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          placeholder="〇〇商事"
          autoComplete="off"
        />
        <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-tertiary" />
      </div>

      {/* 突合警告 */}
      {tNumberMismatch && (
        <p className="mt-1 flex items-center gap-1 text-xs text-warning">
          <AlertTriangle className="h-3 w-3" />
          既存取引先のT番号（{matchedClient?.t_no}）と入力されたT番号が異なります
        </p>
      )}

      {/* マッチ済みバッジ */}
      {matchedClient && !tNumberMismatch && (
        <p className="mt-1 flex items-center gap-1 text-xs text-success">
          <Check className="h-3 w-3" />
          既存取引先と一致
          {matchedClient.invoice_registered && (
            <span className="ml-1 rounded bg-success/10 px-1.5 py-0.5 text-[10px] font-medium">
              適格
            </span>
          )}
        </p>
      )}

      {open && (items.length > 0 || value.trim()) && (
        <div className="absolute z-20 mt-1 max-h-64 w-full overflow-auto rounded-lg border border-border bg-surface py-1 shadow-[0_8px_24px_rgba(16,24,40,0.08)]">
          {isFetching && (
            <div className="px-3 py-2 text-xs text-ink-tertiary">検索中…</div>
          )}
          {items.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => {
                onChange(c.name);
                setOpen(false);
              }}
              className={cn(
                'flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm hover:bg-surface-muted',
                value.trim() === c.name && 'bg-surface-muted'
              )}
            >
              <span className="flex items-center gap-2">
                <Building2 className="h-3.5 w-3.5 text-ink-tertiary" />
                <span className="text-ink-primary">{c.name}</span>
                {c.abbr && c.abbr !== c.name && (
                  <span className="text-xs text-ink-tertiary">({c.abbr})</span>
                )}
              </span>
              {c.invoice_registered ? (
                <span className="rounded bg-success/10 px-1.5 py-0.5 text-[10px] font-medium text-success">
                  適格
                </span>
              ) : (
                <span className="rounded bg-surface-muted px-1.5 py-0.5 text-[10px] font-medium text-ink-tertiary">
                  免税
                </span>
              )}
            </button>
          ))}

          {value.trim() && !matchedClient && (
            <button
              type="button"
              onClick={() => {
                onCreateRequest?.(value.trim());
                setOpen(false);
              }}
              className="flex w-full items-center gap-2 border-t border-border px-3 py-2 text-left text-sm text-primary hover:bg-surface-muted"
            >
              <Plus className="h-3.5 w-3.5" />
              「{value.trim()}」を新規登録
            </button>
          )}
        </div>
      )}
    </div>
  );
}
