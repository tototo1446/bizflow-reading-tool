import { getBrowserClient } from './client';
import type { Account } from '@/types/bizflow';

export async function fetchAccounts(): Promise<Account[]> {
  const sb = getBrowserClient();
  const { data, error } = await sb
    .from('accounts')
    .select('*')
    .order('sort_order', { ascending: true });
  if (error) throw error;
  return (data ?? []) as Account[];
}
