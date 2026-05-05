'use client';

import { useCallback, useMemo, useState } from 'react';
import { useDropzone } from 'react-dropzone';
import { useRouter } from 'next/navigation';
import {
  UploadCloud,
  FileText,
  Camera,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Trash2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

type FileStatus = 'queued' | 'uploading' | 'done' | 'duplicate' | 'error';

interface QueuedFile {
  file: File;
  status: FileStatus;
  evidenceId?: number;
  error?: string;
}

const PARALLELISM = 3;

export function UploadDropzone() {
  const router = useRouter();
  const [files, setFiles] = useState<QueuedFile[]>([]);
  const [running, setRunning] = useState(false);

  const onDrop = useCallback((accepted: File[]) => {
    setFiles((prev) => [
      ...prev,
      ...accepted.map((file) => ({ file, status: 'queued' as FileStatus })),
    ]);
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'image/jpeg': ['.jpg', '.jpeg'],
      'image/png': ['.png'],
      'application/pdf': ['.pdf'],
    },
    maxSize: 10 * 1024 * 1024,
  });

  const updateAt = (idx: number, patch: Partial<QueuedFile>) => {
    setFiles((prev) => prev.map((f, i) => (i === idx ? { ...f, ...patch } : f)));
  };

  const startUpload = useCallback(async () => {
    setRunning(true);
    const queue: number[] = files
      .map((f, i) => (f.status === 'queued' ? i : -1))
      .filter((i) => i >= 0);

    const worker = async () => {
      while (queue.length > 0) {
        const idx = queue.shift();
        if (idx == null) break;
        updateAt(idx, { status: 'uploading' });

        const item = files[idx];
        const fd = new FormData();
        fd.append('file', item.file);

        try {
          const res = await fetch('/api/ocr', { method: 'POST', body: fd });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error ?? '不明なエラー');

          updateAt(idx, {
            status: data.duplicate ? 'duplicate' : 'done',
            evidenceId: data.evidence_id,
          });
        } catch (err) {
          updateAt(idx, {
            status: 'error',
            error: err instanceof Error ? err.message : 'エラー',
          });
        }
      }
    };

    await Promise.all(Array.from({ length: PARALLELISM }, () => worker()));
    setRunning(false);
  }, [files]);

  const removeAt = (idx: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== idx));
  };

  const clearDone = () => {
    setFiles((prev) =>
      prev.filter((f) => f.status !== 'done' && f.status !== 'duplicate')
    );
  };

  const goReview = useCallback(
    (id: number) => router.push(`/review/${id}`),
    [router]
  );

  const counts = useMemo(() => {
    const c = { queued: 0, uploading: 0, done: 0, duplicate: 0, error: 0 };
    files.forEach((f) => {
      c[f.status] += 1;
    });
    return c;
  }, [files]);

  const total = files.length;
  const completed = counts.done + counts.duplicate + counts.error;
  const progressPct = total === 0 ? 0 : Math.round((completed / total) * 100);

  return (
    <div className="space-y-6">
      <div
        {...getRootProps()}
        className={cn(
          'flex cursor-pointer flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed bg-surface px-6 py-16 text-center transition-colors',
          isDragActive
            ? 'border-primary bg-surface-muted'
            : 'border-border-strong hover:border-primary'
        )}
      >
        <input {...getInputProps()} />
        <UploadCloud className="h-10 w-10 text-ink-tertiary" />
        <div>
          <p className="text-base font-semibold text-ink-primary">
            ここに証憑をドラッグ&ドロップ
          </p>
          <p className="mt-1 text-sm text-ink-secondary">
            または タップ/クリックして選択（PDF / JPG / PNG ・最大10MB）
          </p>
        </div>
      </div>

      {/* モバイル用カメラ撮影 */}
      <div className="sm:hidden">
        <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-border-strong bg-surface px-4 py-3 text-sm font-medium text-ink-primary hover:bg-surface-muted">
          <Camera className="h-4 w-4" />
          カメラで撮影
          <input
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onDrop([f]);
              e.target.value = '';
            }}
          />
        </label>
        <p className="mt-2 px-1 text-[11px] leading-relaxed text-ink-tertiary">
          📸 撮影のコツ: <strong>明るい場所</strong>で、紙全体が枠内に収まるように・<strong>ピント</strong>を合わせ・なるべく<strong>真上から</strong>撮影してください
        </p>
      </div>

      {files.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-ink-primary">
              アップロード対象（{total}件）
            </h2>
            <div className="flex items-center gap-2">
              {(counts.done > 0 || counts.duplicate > 0) && (
                <Button type="button" variant="ghost" size="sm" onClick={clearDone}>
                  <Trash2 className="h-3.5 w-3.5" />
                  完了分をクリア
                </Button>
              )}
              <Button onClick={startUpload} disabled={counts.queued === 0 || running}>
                {running
                  ? `処理中… ${completed}/${total}`
                  : counts.queued > 0
                    ? `${counts.queued}件をOCR開始`
                    : '全て完了'}
              </Button>
            </div>
          </div>

          {/* 進捗バー */}
          {running && (
            <div className="space-y-1">
              <div className="h-1.5 overflow-hidden rounded-full bg-surface-muted">
                <div
                  className="h-full bg-primary transition-all"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              <p className="text-right text-xs text-ink-tertiary tabular-nums">
                {progressPct}% （並列度 {PARALLELISM}）
              </p>
            </div>
          )}

          {/* 結果サマリ */}
          {!running && completed > 0 && (
            <div className="flex flex-wrap gap-2 text-xs">
              {counts.done > 0 && (
                <Tag tone="success">完了 {counts.done}</Tag>
              )}
              {counts.duplicate > 0 && (
                <Tag tone="warning">重複 {counts.duplicate}</Tag>
              )}
              {counts.error > 0 && (
                <Tag tone="danger">失敗 {counts.error}</Tag>
              )}
            </div>
          )}

          <ul className="space-y-2">
            {files.map((f, i) => (
              <FileRow
                key={i}
                item={f}
                onReview={goReview}
                onRemove={() => removeAt(i)}
              />
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function Tag({
  tone,
  children,
}: {
  tone: 'success' | 'warning' | 'danger';
  children: React.ReactNode;
}) {
  const cls = {
    success: 'bg-success/10 text-success',
    warning: 'bg-warning/10 text-warning',
    danger: 'bg-danger/10 text-danger',
  }[tone];
  return (
    <span className={`rounded-md px-2 py-1 font-medium ${cls}`}>{children}</span>
  );
}

function FileRow({
  item,
  onReview,
  onRemove,
}: {
  item: QueuedFile;
  onReview: (id: number) => void;
  onRemove: () => void;
}) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-surface px-4 py-3">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <FileText className="h-5 w-5 shrink-0 text-ink-tertiary" />
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-ink-primary">
            {item.file.name}
          </p>
          <p className="text-xs text-ink-tertiary">
            {(item.file.size / 1024).toFixed(0)} KB
          </p>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <StatusBadge status={item.status} error={item.error} />
        {(item.status === 'done' || item.status === 'duplicate') && item.evidenceId && (
          <Button size="sm" variant="secondary" onClick={() => onReview(item.evidenceId!)}>
            確認する
          </Button>
        )}
        {item.status === 'queued' && (
          <button
            type="button"
            onClick={onRemove}
            className="rounded p-1 text-ink-tertiary hover:bg-surface-muted hover:text-ink-primary"
            aria-label="削除"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {item.status === 'error' && item.error && (
        <p className="mt-1 w-full whitespace-pre-wrap break-words rounded-md bg-danger/5 px-3 py-2 text-xs text-danger">
          {item.error}
        </p>
      )}
    </li>
  );
}

function StatusBadge({ status, error }: { status: FileStatus; error?: string }) {
  switch (status) {
    case 'queued':
      return <span className="text-xs text-ink-tertiary">待機中</span>;
    case 'uploading':
      return (
        <span className="flex items-center gap-1 text-xs text-primary">
          <Loader2 className="h-3 w-3 animate-spin" />
          解析中
        </span>
      );
    case 'done':
      return (
        <span className="flex items-center gap-1 text-xs text-success">
          <CheckCircle2 className="h-3 w-3" />
          解析完了
        </span>
      );
    case 'duplicate':
      return (
        <span className="flex items-center gap-1 text-xs text-warning">
          <AlertCircle className="h-3 w-3" />
          重複（既存）
        </span>
      );
    case 'error':
      return (
        <span className="flex items-center gap-1 text-xs text-danger" title={error}>
          <AlertCircle className="h-3 w-3" />
          失敗
        </span>
      );
  }
}
