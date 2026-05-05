'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  UploadCloud,
  FileSearch,
  History,
  ScanLine,
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface NavItem {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  exact?: boolean;
}

const NAV: NavItem[] = [
  { href: '/', label: 'ダッシュボード', icon: LayoutDashboard, exact: true },
  { href: '/upload', label: 'アップロード', icon: UploadCloud },
  { href: '/review', label: '確認待ち', icon: FileSearch },
  { href: '/history', label: '仕訳履歴', icon: History },
];

interface Props {
  onNavigate?: () => void;
}

export function Sidebar({ onNavigate }: Props) {
  const pathname = usePathname();

  return (
    <nav className="flex h-full flex-col gap-1 bg-surface">
      <div className="mb-4 flex items-center gap-2 px-5 pb-1 pt-6">
        <div className="flex h-8 w-8 items-center justify-center rounded-md bg-primary text-white">
          <ScanLine className="h-4 w-4" />
        </div>
        <div>
          <div className="text-sm font-semibold tracking-tight text-ink-primary">
            証憑読み取り
          </div>
          <div className="text-[11px] text-ink-tertiary">BizFlow連携</div>
        </div>
      </div>

      <ul className="flex flex-1 flex-col gap-0.5 px-3">
        {NAV.map((item) => {
          const Icon = item.icon;
          const active = item.exact
            ? pathname === item.href
            : pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                onClick={onNavigate}
                className={cn(
                  'flex items-center gap-3 rounded-md px-3 py-2 text-sm transition',
                  active
                    ? 'bg-surface-muted font-medium text-ink-primary'
                    : 'text-ink-secondary hover:bg-surface-muted hover:text-ink-primary'
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>

      <div className="border-t border-border p-4">
        <p className="text-[11px] leading-relaxed text-ink-tertiary">
          AI-OCRで証憑を自動でデータ化し、BizFlow へ仕訳として連携します。
        </p>
      </div>
    </nav>
  );
}
