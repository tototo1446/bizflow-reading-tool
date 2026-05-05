import { NextRequest, NextResponse } from 'next/server';
import { extractFromEvidence } from '@/lib/gemini';
import {
  createEvidence,
  findEvidenceByHash,
  uploadEvidenceFile,
  updateEvidence,
} from '@/lib/bizflow/evidences';
import { sha256 } from '@/lib/hash';

export const runtime = 'nodejs';
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get('file');

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: 'file フィールドが必要です' },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const hash = sha256(buffer);

    // 重複チェック
    const existing = await findEvidenceByHash(hash);
    if (existing) {
      return NextResponse.json({
        evidence_id: existing.id,
        duplicate: true,
        parsed: existing.parsed,
      });
    }

    // ストレージにアップロード
    const { path } = await uploadEvidenceFile(buffer, file.name, file.type);

    // 先に evidence レコードを pending で作る
    const evidence = await createEvidence({
      file_name: file.name,
      file_hash: hash,
      storage_path: path,
      mime_type: file.type,
      size_bytes: file.size,
      status: 'pending',
    });

    // Gemini で OCR
    try {
      const parsed = await extractFromEvidence({
        data: buffer,
        mimeType: file.type,
      });
      await updateEvidence(evidence.id, {
        parsed,
        ocr_raw: parsed,
        status: 'pending',
      });
      return NextResponse.json({
        evidence_id: evidence.id,
        duplicate: false,
        parsed,
      });
    } catch (ocrError) {
      await updateEvidence(evidence.id, { status: 'failed' });
      throw ocrError;
    }
  } catch (error) {
    console.error('[ocr] error', error);
    const message = error instanceof Error ? error.message : 'OCR処理に失敗しました';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
