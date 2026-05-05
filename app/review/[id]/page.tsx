import { notFound } from 'next/navigation';
import { fetchEvidence, getSignedUrl } from '@/lib/bizflow/evidences';
import { ReviewForm } from '@/components/review/review-form';
import { EvidencePreview } from '@/components/review/evidence-preview';
import { IntegrityPanel } from '@/components/review/integrity-panel';

export const dynamic = 'force-dynamic';

interface Props {
  params: { id: string };
}

export default async function ReviewPage({ params }: Props) {
  const id = Number(params.id);
  if (!Number.isFinite(id) || id <= 0) notFound();

  const evidence = await fetchEvidence(id);
  if (!evidence) notFound();

  const signedUrl = await getSignedUrl(evidence.storage_path, 3600);

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <header className="mb-6">
        <h1 className="text-2xl font-semibold text-ink-primary">
          OCR結果の確認
        </h1>
        <p className="mt-1 text-sm text-ink-secondary">
          {evidence.file_name} ・ ステータス:{' '}
          <span className="font-medium">{evidence.status}</span>
        </p>
      </header>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4">
          <EvidencePreview
            src={signedUrl}
            mimeType={evidence.mime_type ?? ''}
            fileName={evidence.file_name}
          />
          <IntegrityPanel evidence={evidence} />
        </div>
        <ReviewForm evidence={evidence} />
      </div>
    </main>
  );
}
