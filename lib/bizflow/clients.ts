import { getBrowserClient, getServerClient } from './client';
import type { Client } from '@/types/bizflow';

// 取引先曖昧検索（name / abbr 部分一致）
export async function searchClients(query: string): Promise<Client[]> {
  if (!query.trim()) return [];
  const sb = getBrowserClient();
  const { data, error } = await sb
    .from('clients')
    .select('*')
    .or(`name.ilike.%${query}%,abbr.ilike.%${query}%`)
    .limit(10);
  if (error) throw error;
  return (data ?? []) as Client[];
}

export async function fetchAllClients(): Promise<Client[]> {
  const sb = getBrowserClient();
  const { data, error } = await sb
    .from('clients')
    .select('*')
    .order('name', { ascending: true });
  if (error) throw error;
  return (data ?? []) as Client[];
}

export interface NewClientInput {
  name: string;
  abbr?: string | null;
  t_no?: string | null;
  invoice_registered?: boolean;
}

// サーバー側で新規取引先登録
export async function createClient(input: NewClientInput): Promise<Client> {
  const sb = getServerClient();
  const { data, error } = await sb
    .from('clients')
    .insert({
      name: input.name,
      abbr: input.abbr ?? input.name.slice(0, 4),
      t_no: input.t_no ?? null,
      invoice_registered: input.invoice_registered ?? !!input.t_no,
      status: 'active',
      color: '#6B7280',
    })
    .select()
    .single();
  if (error) throw error;
  return data as Client;
}
