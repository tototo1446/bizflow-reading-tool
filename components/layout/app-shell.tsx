'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { Menu, X, ScanLine } from 'lucide-react';
import { Sidebar } from './sidebar';
import { cn } from '@/lib/utils';

const SIDEBAR_W = 'w-60';

export function AppShell({ children }: { children: React.ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const pathname = usePathname();

  // ルート遷移時にモバイルドロワーを閉じる
  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  // ESCで閉じる + スクロールロック
  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [mobileOpen]);

  return (
    <div className="min-h-screen bg-bg">
      {/* デスクトップ: 固定サイドバー */}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-30 hidden border-r border-border lg:block',
          SIDEBAR_W
        )}
      >
        <Sidebar />
      </aside>

      {/* モバイル: トップバー */}
      <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-border bg-surface px-4 lg:hidden">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-md bg-primary text-white">
            <ScanLine className="h-3.5 w-3.5" />
          </div>
          <span className="text-sm font-semibold text-ink-primary">
            証憑読み取り
          </span>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          className="rounded-md p-2 text-ink-secondary hover:bg-surface-muted"
          aria-label="メニューを開く"
        >
          <Menu className="h-5 w-5" />
        </button>
      </header>

      {/* モバイル: ドロワー */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div
            className="absolute inset-0 bg-ink-primary/30"
            onClick={() => setMobileOpen(false)}
          />
          <aside
            className={cn(
              'absolute inset-y-0 left-0 border-r border-border bg-surface shadow-lg',
              SIDEBAR_W
            )}
          >
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-3 rounded p-1.5 text-ink-tertiary hover:bg-surface-muted"
              aria-label="閉じる"
            >
              <X className="h-4 w-4" />
            </button>
            <Sidebar onNavigate={() => setMobileOpen(false)} />
          </aside>
        </div>
      )}

      {/* メインコンテンツ */}
      <div className="lg:pl-60">
        {children}
      </div>
    </div>
  );
}
