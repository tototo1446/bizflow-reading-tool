'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useState, useTransition } from 'react';
import { Search, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';

export function HistoryFilters() {
  const router = useRouter();
  const sp = useSearchParams();
  const [pending, startTransition] = useTransition();

  const [form, setForm] = useState({
    dateFrom: sp.get('dateFrom') ?? '',
    dateTo: sp.get('dateTo') ?? '',
    vendor: sp.get('vendor') ?? '',
    amountMin: sp.get('amountMin') ?? '',
    amountMax: sp.get('amountMax') ?? '',
    source: sp.get('source') ?? '',
  });

  const apply = () => {
    const params = new URLSearchParams();
    Object.entries(form).forEach(([k, v]) => {
      if (v) params.set(k, v);
    });
    startTransition(() => {
      router.push(`/history?${params.toString()}`);
    });
  };

  const reset = () => {
    setForm({
      dateFrom: '',
      dateTo: '',
      vendor: '',
      amountMin: '',
      amountMax: '',
      source: '',
    });
    startTransition(() => router.push('/history'));
  };

  return (
    <div className="rounded-xl border border-border bg-surface p-5">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="grid grid-cols-2 gap-2">
          <div>
            <Label>取引日 from</Label>
            <Input
              type="date"
              value={form.dateFrom}
              onChange={(e) => setForm({ ...form, dateFrom: e.target.value })}
            />
          </div>
          <div>
            <Label>to</Label>
            <Input
              type="date"
              value={form.dateTo}
              onChange={(e) => setForm({ ...form, dateTo: e.target.value })}
            />
          </div>
        </div>

        <div>
          <Label>取引先・摘要</Label>
          <Input
            value={form.vendor}
            onChange={(e) => setForm({ ...form, vendor: e.target.value })}
            placeholder="部分一致"
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <Label>金額 min</Label>
            <Input
              type="number"
              inputMode="numeric"
              className="tabular-nums text-right"
              value={form.amountMin}
              onChange={(e) => setForm({ ...form, amountMin: e.target.value })}
            />
          </div>
          <div>
            <Label>金額 max</Label>
            <Input
              type="number"
              inputMode="numeric"
              className="tabular-nums text-right"
              value={form.amountMax}
              onChange={(e) => setForm({ ...form, amountMax: e.target.value })}
            />
          </div>
        </div>

        <div>
          <Label>ソース</Label>
          <Select
            value={form.source}
            onChange={(e) => setForm({ ...form, source: e.target.value })}
          >
            <option value="">すべて</option>
            <option value="ocr">OCR取込み</option>
            <option value="manual">手入力</option>
            <option value="bank-import">銀行取込み</option>
          </Select>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-end gap-2">
        <Button type="button" variant="ghost" onClick={reset}>
          <RotateCcw className="h-4 w-4" />
          リセット
        </Button>
        <Button type="button" onClick={apply} disabled={pending}>
          <Search className="h-4 w-4" />
          {pending ? '検索中…' : '検索'}
        </Button>
      </div>
    </div>
  );
}
