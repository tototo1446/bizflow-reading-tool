'use client';

import { useEffect, useMemo, useState } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { CheckCircle2, AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { ClientCombobox } from '@/components/clients/client-combobox';
import { NewClientDialog } from '@/components/clients/new-client-dialog';
import { TNumberCheck } from '@/components/review/t-number-check';
import { fetchAccounts } from '@/lib/bizflow/accounts';
import { T_NUMBER_REGEX } from '@/lib/account-mapping';
import type { Evidence } from '@/types/bizflow';

const FormSchema = z.object({
  entry_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, '日付形式が不正です'),
  vendor_name: z.string().max(100).optional().or(z.literal('')),
  t_number: z
    .string()
    .optional()
    .refine(
      (v) => !v || T_NUMBER_REGEX.test(v),
      'T番号は "T" + 13桁数字'
    ),
  amount: z
    .union([z.string(), z.number()])
    .transform((v) => Number(v))
    .pipe(z.number().int().nonnegative('0以上の整数')),
  tax_rate: z
    .union([z.literal('0'), z.literal('8'), z.literal('10'), z.literal('')])
    .optional(),
  tax_amount: z
    .union([z.string(), z.number()])
    .transform((v) => (v === '' || v == null ? null : Number(v)))
    .pipe(z.number().int().nullable())
    .optional(),
  description: z.string().max(200).optional().or(z.literal('')),
  debit_account_id: z
    .union([z.string(), z.number()])
    .transform((v) => Number(v))
    .pipe(z.number().int().positive('借方科目を選択')),
  credit_account_id: z
    .union([z.string(), z.number()])
    .transform((v) => Number(v))
    .pipe(z.number().int().positive('貸方科目を選択')),
});

type FormValues = z.infer<typeof FormSchema>;

interface Props {
  evidence: Evidence;
}

export function ReviewForm({ evidence }: Props) {
  const router = useRouter();
  const parsed = evidence.parsed;

  const { data: accounts } = useQuery({
    queryKey: ['accounts'],
    queryFn: fetchAccounts,
  });

  const accountByCode = useMemo(() => {
    const map = new Map<string, number>();
    accounts?.forEach((a) => map.set(a.code, a.id));
    return map;
  }, [accounts]);

  const defaultDebitId =
    parsed?.suggested_debit_code != null
      ? accountByCode.get(parsed.suggested_debit_code) ?? 0
      : 0;
  const defaultCreditId =
    parsed?.suggested_credit_code != null
      ? accountByCode.get(parsed.suggested_credit_code) ?? 0
      : 0;

  const form = useForm<FormValues>({
    resolver: zodResolver(FormSchema),
    defaultValues: {
      entry_date: parsed?.transaction_date ?? new Date().toISOString().slice(0, 10),
      vendor_name: parsed?.vendor_name ?? '',
      t_number: parsed?.t_number ?? '',
      amount: parsed?.amount_total ?? 0,
      tax_rate: parsed?.tax_rate != null ? (String(parsed.tax_rate) as '0' | '8' | '10') : '',
      tax_amount: parsed?.tax_amount ?? undefined,
      description: parsed?.description ?? '',
      debit_account_id: defaultDebitId,
      credit_account_id: defaultCreditId,
    },
  });

  // accounts が後から来た場合に推定値を反映
  useEffect(() => {
    if (!accounts) return;
    if (form.getValues('debit_account_id') === 0 && defaultDebitId) {
      form.setValue('debit_account_id', defaultDebitId);
    }
    if (form.getValues('credit_account_id') === 0 && defaultCreditId) {
      form.setValue('credit_account_id', defaultCreditId);
    }
  }, [accounts, defaultDebitId, defaultCreditId, form]);

  // 取引先連携
  const [newClientOpen, setNewClientOpen] = useState(false);
  const [newClientInitial, setNewClientInitial] = useState('');

  const onSubmit = form.handleSubmit(async (values) => {
    const res = await fetch('/api/journal', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        entry_date: values.entry_date,
        description: composeDescription(values.vendor_name, values.description),
        debit_account_id: values.debit_account_id,
        credit_account_id: values.credit_account_id,
        amount: values.amount,
        tax_rate: values.tax_rate ? (Number(values.tax_rate) as 0 | 8 | 10) : null,
        tax_amount: values.tax_amount ?? null,
        evidence_id: evidence.id,
        confidence: parsed?.confidence ?? null,
        status: 'draft',
      }),
    });

    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      alert(`仕訳投入失敗: ${data.error ?? res.statusText}`);
      return;
    }

    router.push('/upload');
  });

  const confidence = parsed?.confidence ?? null;
  const tNumberValue = form.watch('t_number');

  return (
    <form onSubmit={onSubmit} className="space-y-5 rounded-xl border border-border bg-surface p-6">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold text-ink-primary">OCR結果</h2>
        {confidence != null && <ConfidenceBadge value={confidence} />}
      </div>

      <Field label="取引日" error={form.formState.errors.entry_date?.message}>
        <Input type="date" {...form.register('entry_date')} />
      </Field>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="取引先名" error={form.formState.errors.vendor_name?.message}>
          <Controller
            control={form.control}
            name="vendor_name"
            render={({ field }) => (
              <ClientCombobox
                value={field.value ?? ''}
                onChange={field.onChange}
                onCreateRequest={(name) => {
                  setNewClientInitial(name);
                  setNewClientOpen(true);
                }}
                tNumberHint={tNumberValue || null}
              />
            )}
          />
        </Field>
        <Field label="T番号" error={form.formState.errors.t_number?.message}>
          <Input
            {...form.register('t_number')}
            placeholder="T1234567890123"
            className="font-mono"
          />
          <div className="mt-1.5">
            <TNumberCheck
              tNumber={tNumberValue ?? ''}
              vendorName={form.watch('vendor_name') ?? ''}
            />
          </div>
        </Field>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        <Field label="金額（税込）" error={form.formState.errors.amount?.message}>
          <Input
            type="number"
            inputMode="numeric"
            className="tabular-nums text-right"
            {...form.register('amount')}
          />
        </Field>
        <Field label="税率" error={form.formState.errors.tax_rate?.message}>
          <Select {...form.register('tax_rate')}>
            <option value="">未指定</option>
            <option value="0">非課税</option>
            <option value="8">8%</option>
            <option value="10">10%</option>
          </Select>
        </Field>
        <Field label="税額" error={form.formState.errors.tax_amount?.message}>
          <Input
            type="number"
            inputMode="numeric"
            className="tabular-nums text-right"
            {...form.register('tax_amount')}
          />
        </Field>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="借方科目" error={form.formState.errors.debit_account_id?.message}>
          <Controller
            control={form.control}
            name="debit_account_id"
            render={({ field }) => (
              <Select
                value={field.value ?? 0}
                onChange={(e) => field.onChange(Number(e.target.value))}
              >
                <option value={0}>選択してください</option>
                {accounts?.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.code} {a.name}
                  </option>
                ))}
              </Select>
            )}
          />
        </Field>
        <Field label="貸方科目" error={form.formState.errors.credit_account_id?.message}>
          <Controller
            control={form.control}
            name="credit_account_id"
            render={({ field }) => (
              <Select
                value={field.value ?? 0}
                onChange={(e) => field.onChange(Number(e.target.value))}
              >
                <option value={0}>選択してください</option>
                {accounts?.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.code} {a.name}
                  </option>
                ))}
              </Select>
            )}
          />
        </Field>
      </div>

      <Field label="摘要" error={form.formState.errors.description?.message}>
        <Textarea {...form.register('description')} placeholder="例: 文房具購入" />
      </Field>

      {parsed?.notes && (
        <div className="flex items-start gap-2 rounded-lg bg-warning/5 px-3 py-2 text-sm text-warning">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{parsed.notes}</span>
        </div>
      )}

      <div className="flex items-center justify-end gap-3 border-t border-border pt-4">
        <Button type="button" variant="ghost" onClick={() => router.back()}>
          キャンセル
        </Button>
        <Button type="submit" disabled={form.formState.isSubmitting}>
          {form.formState.isSubmitting ? '送信中…' : 'BizFlowに送信'}
        </Button>
      </div>

      <NewClientDialog
        open={newClientOpen}
        onOpenChange={setNewClientOpen}
        initialName={newClientInitial}
        initialTNumber={tNumberValue || null}
        onCreated={(client) => {
          form.setValue('vendor_name', client.name);
          if (client.t_no) form.setValue('t_number', client.t_no);
        }}
      />
    </form>
  );
}

function Field({
  label,
  error,
  children,
}: {
  label: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <Label>{label}</Label>
      {children}
      {error && <p className="mt-1 text-xs text-danger">{error}</p>}
    </div>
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
    <span className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium ${tone}`}>
      <CheckCircle2 className="h-3 w-3" />
      確信度 {pct}%
    </span>
  );
}

function composeDescription(vendor?: string, desc?: string): string {
  const v = vendor?.trim();
  const d = desc?.trim();
  if (v && d) return `${v} ${d}`;
  return v || d || '';
}
