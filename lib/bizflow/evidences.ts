import { getServerClient } from './client';
import type { Evidence, EvidenceInsert, ParsedEvidence } from '@/types/bizflow';

const BUCKET = 'evidences';

export async function uploadEvidenceFile(
  file: Buffer | Blob,
  fileName: string,
  contentType: string
): Promise<{ path: string }> {
  const sb = getServerClient();
  const path = `${new Date().toISOString().slice(0, 10)}/${Date.now()}-${fileName}`;
  const { error } = await sb.storage.from(BUCKET).upload(path, file, {
    contentType,
    upsert: false,
  });
  if (error) throw error;
  return { path };
}

export async function findEvidenceByHash(hash: string): Promise<Evidence | null> {
  const sb = getServerClient();
  const { data, error } = await sb
    .from('evidences')
    .select('*')
    .eq('file_hash', hash)
    .maybeSingle();
  if (error) throw error;
  return (data as Evidence) ?? null;
}

export async function createEvidence(input: EvidenceInsert): Promise<Evidence> {
  const sb = getServerClient();
  const { data, error } = await sb
    .from('evidences')
    .insert(input)
    .select()
    .single();
  if (error) throw error;
  return data as Evidence;
}

export async function updateEvidence(
  id: number,
  patch: Partial<{
    parsed: ParsedEvidence;
    status: Evidence['status'];
    ocr_raw: unknown;
  }>
): Promise<Evidence> {
  const sb = getServerClient();
  const { data, error } = await sb
    .from('evidences')
    .update(patch)
    .eq('id', id)
    .select()
    .single();
  if (error) throw error;
  return data as Evidence;
}

export async function fetchEvidence(id: number): Promise<Evidence | null> {
  const sb = getServerClient();
  const { data, error } = await sb
    .from('evidences')
    .select('*')
    .eq('id', id)
    .maybeSingle();
  if (error) throw error;
  return (data as Evidence) ?? null;
}

export async function listEvidencesByStatus(
  status: Evidence['status']
): Promise<Evidence[]> {
  const sb = getServerClient();
  const { data, error } = await sb
    .from('evidences')
    .select('*')
    .eq('status', status)
    .order('uploaded_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as Evidence[];
}

export async function getSignedUrl(
  storagePath: string,
  expiresInSec = 3600
): Promise<string> {
  const sb = getServerClient();
  const { data, error } = await sb.storage
    .from(BUCKET)
    .createSignedUrl(storagePath, expiresInSec);
  if (error) throw error;
  return data.signedUrl;
}

export async function downloadEvidenceFile(
  storagePath: string
): Promise<Buffer> {
  const sb = getServerClient();
  const { data, error } = await sb.storage.from(BUCKET).download(storagePath);
  if (error) throw error;
  const arrayBuffer = await data.arrayBuffer();
  return Buffer.from(arrayBuffer);
}
