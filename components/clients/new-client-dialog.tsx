'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Dialog } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { T_NUMBER_REGEX } from '@/lib/account-mapping';
import type { Client } from '@/types/bizflow';

const Schema = z.object({
  name: z.string().min(1, '取引先名は必須').max(100),
  abbr: z.string().max(20).optional().or(z.literal('')),
  t_no: z
    .string()
    .optional()
    .or(z.literal(''))
    .refine((v) => !v || T_NUMBER_REGEX.test(v), 'T番号は "T" + 13桁数字'),
});

type FormValues = z.infer<typeof Schema>;

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialName: string;
  initialTNumber?: string | null;
  onCreated: (client: Client) => void;
}

export function NewClientDialog({
  open,
  onOpenChange,
  initialName,
  initialTNumber,
  onCreated,
}: Props) {
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const form = useForm<FormValues>({
    resolver: zodResolver(Schema),
    values: {
      name: initialName,
      abbr: '',
      t_no: initialTNumber ?? '',
    },
  });

  const onSubmit = form.handleSubmit(async (values) => {
    setSubmitting(true);
    setServerError(null);
    try {
      const res = await fetch('/api/clients', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          name: values.name,
          abbr: values.abbr || undefined,
          t_no: values.t_no || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? '登録失敗');
      onCreated(data.client);
      onOpenChange(false);
    } catch (err) {
      setServerError(err instanceof Error ? err.message : '登録失敗');
    } finally {
      setSubmitting(false);
    }
  });

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="新規取引先を登録"
      description="BizFlow の取引先マスタに追加します"
    >
      <form onSubmit={onSubmit} className="space-y-4">
        <div>
          <Label>取引先名 <span className="text-danger">*</span></Label>
          <Input {...form.register('name')} autoFocus />
          {form.formState.errors.name && (
            <p className="mt-1 text-xs text-danger">{form.formState.errors.name.message}</p>
          )}
        </div>

        <div>
          <Label>略称（任意）</Label>
          <Input {...form.register('abbr')} placeholder="未入力なら名前先頭4文字" />
          {form.formState.errors.abbr && (
            <p className="mt-1 text-xs text-danger">{form.formState.errors.abbr.message}</p>
          )}
        </div>

        <div>
          <Label>T番号（任意）</Label>
          <Input
            {...form.register('t_no')}
            placeholder="T1234567890123"
            className="font-mono"
          />
          {form.formState.errors.t_no && (
            <p className="mt-1 text-xs text-danger">{form.formState.errors.t_no.message}</p>
          )}
          <p className="mt-1 text-xs text-ink-tertiary">
            入力すると適格請求書発行事業者として登録されます
          </p>
        </div>

        {serverError && (
          <p className="rounded-md bg-danger/5 px-3 py-2 text-xs text-danger">{serverError}</p>
        )}

        <div className="flex items-center justify-end gap-2 pt-2">
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
            キャンセル
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting ? '登録中…' : '登録する'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
