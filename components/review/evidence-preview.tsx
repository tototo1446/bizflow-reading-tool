'use client';

interface Props {
  src: string;
  mimeType: string;
  fileName: string;
}

export function EvidencePreview({ src, mimeType, fileName }: Props) {
  const isPdf = mimeType === 'application/pdf';

  return (
    <div className="h-fit rounded-xl border border-border bg-surface p-4 lg:sticky lg:top-6">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-semibold text-ink-primary">プレビュー</h2>
        <a
          href={src}
          target="_blank"
          rel="noopener noreferrer"
          className="text-xs text-primary hover:underline"
        >
          別タブで開く
        </a>
      </div>
      {isPdf ? (
        <iframe
          src={src}
          title={fileName}
          className="h-[50vh] w-full rounded-lg border border-border lg:h-[70vh]"
        />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt={fileName}
          className="max-h-[50vh] w-full rounded-lg border border-border object-contain lg:max-h-[70vh]"
        />
      )}
    </div>
  );
}
