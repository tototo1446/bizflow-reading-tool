import type { Metadata } from 'next';
import './globals.css';
import { QueryProvider } from '@/components/providers/query-provider';
import { AppShell } from '@/components/layout/app-shell';

export const metadata: Metadata = {
  title: '証憑自動読み取りツール',
  description: 'AI-OCRで証憑を自動でデータ化し、BizFlowへ仕訳を連携',
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#1F3A5F',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ja">
      <body>
        <QueryProvider>
          <AppShell>{children}</AppShell>
        </QueryProvider>
      </body>
    </html>
  );
}
