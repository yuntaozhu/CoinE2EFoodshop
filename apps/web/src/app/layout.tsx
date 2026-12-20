import type { Metadata } from 'next';
import './globals.css';
import ClientProviders from './ClientProviders';
import Navbar from '@/components/Navbar';

export const metadata: Metadata = {
  title: 'HALAITRADE — 清真食品跨境 B2B MoR 直营平台',
  description: 'MoR 零库存直营、清真认证四要素强校验、AI 双代理谈判与 3PL 冷链 IoT 全链路履约。',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN">
      <body className="bg-stone-50 text-stone-800 antialiased">
        <ClientProviders>
          <Navbar />
          <main className="flex-1">{children}</main>
          <footer className="border-t border-stone-200 bg-white py-8 text-center text-xs text-stone-500">
            <p>© {new Date().getFullYear()} HALAITRADE · 清真食品 B2B 跨境直营平台 (MoR + 3PL Cold-Chain)</p>
          </footer>
        </ClientProviders>
      </body>
    </html>
  );
}
