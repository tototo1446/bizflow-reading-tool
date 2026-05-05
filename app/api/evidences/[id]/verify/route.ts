import { NextResponse } from 'next/server';
import {
  downloadEvidenceFile,
  fetchEvidence,
} from '@/lib/bizflow/evidences';
import { sha256 } from '@/lib/hash';

export const runtime = 'nodejs';

interface Params {
  params: { id: string };
}

export async function POST(_req: Request, { params }: Params) {
  const id = Number(params.id);
  if (!Number.isFinite(id) || id <= 0) {
    return NextResponse.json({ error: 'invalid id' }, { status: 400 });
  }

  const evidence = await fetchEvidence(id);
  if (!evidence) {
    return NextResponse.json({ error: 'evidence not found' }, { status: 404 });
  }

  const expectedHash = evidence.file_hash;
  if (!expectedHash) {
    return NextResponse.json({
      verified: false,
      reason: '元のハッシュが記録されていません',
      expected: null,
      actual: null,
    });
  }

  try {
    const buffer = await downloadEvidenceFile(evidence.storage_path);
    const actualHash = sha256(buffer);
    const verified = actualHash === expectedHash;
    return NextResponse.json({
      verified,
      reason: verified ? null : 'ハッシュが一致しません（改ざんの可能性）',
      expected: expectedHash,
      actual: actualHash,
      verified_at: new Date().toISOString(),
    });
  } catch (err) {
    console.error('[verify] error', err);
    return NextResponse.json(
      {
        verified: false,
        reason: err instanceof Error ? err.message : 'ファイル取得失敗',
        expected: expectedHash,
        actual: null,
      },
      { status: 500 }
    );
  }
}
