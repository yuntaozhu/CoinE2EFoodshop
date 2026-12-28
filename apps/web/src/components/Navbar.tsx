'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Menu, X, ShieldCheck, Globe, LogOut, ShieldAlert } from 'lucide-react';
import { useLang, useAuth, Lang } from '@/app/ClientProviders';
import { UI_TEXT } from '@/lib/i18n';

export default function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { lang, setLang } = useLang();
  const { user, logout } = useAuth();
  const t = UI_TEXT[lang];

  const navLinks = [
    { href: '/direct', label: t.direct },
    { href: '/ai-procure', label: t.aiProcure },
    { href: '/halal-passport', label: t.passport },
    { href: '/logistics', label: t.logistics },
    { href: '/contract', label: t.contract },
    { href: '/orders', label: t.orders },
    { href: '/blog', label: t.blog },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-emerald-100 bg-stone-50/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
        <Link href="/" className="flex items-center gap-2 font-bold text-emerald-800">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm">
            <ShieldCheck className="h-5 w-5" />
          </span>
          <div className="leading-tight">
            <span className="block text-base tracking-tight">HALAITRADE</span>
            <span className="block text-[11px] font-medium text-emerald-600">{t.subtitle}</span>
          </div>
        </Link>

        <nav className="hidden items-center gap-5 lg:flex">
          {navLinks.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="text-sm font-medium text-stone-700 transition hover:text-emerald-700"
            >
              {item.label}
            </Link>
          ))}
          {user?.role === 'admin' && (
            <Link
              href="/admin"
              className="inline-flex items-center gap-1 rounded-lg bg-amber-100 px-2.5 py-1 text-xs font-bold text-amber-900 hover:bg-amber-200"
            >
              <ShieldAlert className="h-3.5 w-3.5" /> 运营审批台
            </Link>
          )}
        </nav>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 rounded-lg border border-stone-200 bg-white px-2 py-1 text-xs">
            <Globe className="h-3.5 w-3.5 text-emerald-600" />
            <select
              aria-label="Language"
              value={lang}
              onChange={(e) => setLang(e.target.value as Lang)}
              className="bg-transparent text-stone-700 outline-none"
            >
              <option value="zh">中文</option>
              <option value="en">EN</option>
              <option value="ar">العربية (RTL)</option>
            </select>
          </div>

          <Link
            href="/wallet"
            className="hidden rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 sm:inline-block"
          >
            {t.wallet}
          </Link>

          {user ? (
            <div className="flex items-center gap-1.5">
              <span className="hidden rounded-lg bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-800 sm:inline-block">
                {user.role === 'admin' ? '管理员 ' : ''}
                {user.phone.slice(-4)}
              </span>
              <button
                type="button"
                onClick={logout}
                className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-stone-600 hover:bg-stone-100"
                title="退出登录"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">退出</span>
              </button>
            </div>
          ) : (
            <Link
              href="/auth"
              className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              {t.auth}
            </Link>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen(!mobileOpen)}
            className="rounded-lg p-2 text-stone-700 hover:bg-stone-200 lg:hidden"
            aria-label="Toggle Menu"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="border-t border-stone-200 bg-white px-4 py-3 lg:hidden">
          <div className="grid grid-cols-2 gap-2">
            {navLinks.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="rounded-lg px-3 py-2 text-sm font-medium text-stone-700 hover:bg-emerald-50 hover:text-emerald-700"
              >
                {item.label}
              </Link>
            ))}
            {user?.role === 'admin' && (
              <Link
                href="/admin"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg bg-amber-50 px-3 py-2 text-sm font-bold text-amber-800"
              >
                运营审批台
              </Link>
            )}
            <Link
              href="/wallet"
              onClick={() => setMobileOpen(false)}
              className="rounded-lg px-3 py-2 text-sm font-medium text-emerald-700 hover:bg-emerald-50"
            >
              {t.wallet}
            </Link>
            <Link
              href="/rfq"
              onClick={() => setMobileOpen(false)}
              className="rounded-lg px-3 py-2 text-sm font-medium text-amber-700 hover:bg-amber-50"
            >
              大宗询盘 (RFQ)
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
