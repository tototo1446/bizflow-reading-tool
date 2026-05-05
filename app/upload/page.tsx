import { UploadDropzone } from '@/components/upload/dropzone';

export default function UploadPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-10">
      <header className="mb-8">
        <h1 className="text-2xl font-semibold text-ink-primary">
          証憑アップロード
        </h1>
        <p className="mt-2 text-sm text-ink-secondary">
          領収書・請求書・通帳明細の画像 / PDF をアップロードすると、AIが自動で読み取ります。
        </p>
      </header>

      <UploadDropzone />
    </main>
  );
}
