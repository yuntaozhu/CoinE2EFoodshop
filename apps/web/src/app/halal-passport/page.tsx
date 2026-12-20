'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ShieldCheck, AlertTriangle } from 'lucide-react';
import type { HalalProduct } from '@/lib/halal-data';

const TIMELINE = ['🏭 工厂直采', '🔪 阿訇宰杀', '📋 四要素认证', '⛓️ 链上存证', '🚢 3PL 冷链'];

export default function HalalPassportPage() {
  const [products, setProducts] = useState<HalalProduct[]>([]);
  const [filter, setFilter] = useState<'all' | 'verified' | 'pending'>('all');

  useEffect(() => {
    fetch('/api/products?limit=100')
      .then((r) => r.json())
      .then((d) => setProducts(d.products || []))
      .catch(() => setProducts([]));
  }, []);

  const filtered = products.filter((p) => {
    if (filter === 'verified') return !p.yellow_flag && p.halal_certified;
    if (filter === 'pending') return p.yellow_flag || !p.halal_certified;
    return true;
  });

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-stone-900">清真护照 · 动态证书溯源中心</h1>
          <p className="mt-1 text-sm text-stone-500">实时拉取商品库认证四要素，绝不展示任何伪造证书编号。</p>
        </div>

        <div className="flex gap-2">
          {[
            { key: 'all', label: '全部' },
            { key: 'verified', label: '✅ 已认证' },
            { key: 'pending', label: '⚠️ 待补证 (黄旗)' },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilter(tab.key as 'all' | 'verified' | 'pending')}
              className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
                filter === tab.key
                  ? 'bg-emerald-600 text-white'
                  : 'border border-stone-200 bg-white text-stone-700 hover:bg-stone-100'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2">
        {filtered.map((item) => {
          const verified = !item.yellow_flag && item.halal_certified;
          return (
            <div key={item.id} className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-xs text-stone-400">{item.brand} · {item.category_name}</span>
                  <h2 className="mt-1 text-base font-bold text-stone-900">{item.name}</h2>
                </div>
                {verified ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">
                    <ShieldCheck className="h-3.5 w-3.5" /> 已认证
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800">
                    <AlertTriangle className="h-3.5 w-3.5" /> 待补证
                  </span>
                )}
              </div>

              {verified ? (
                <div className="mt-4 space-y-1 rounded-xl bg-emerald-50/70 p-3 text-xs text-emerald-900">
                  <p>发证机构：<strong>{item.halal_certifier}</strong></p>
                  <p>证书编号：<strong>{item.halal_certificate_number}</strong></p>
                  <p>有效期至：<strong>{item.halal_certificate_expiry}</strong></p>
                  <p>目的港互认：<strong>{item.recognized_destinations.join(', ') || '通用标准'}</strong></p>
                </div>
              ) : (
                <div className="mt-4 rounded-xl bg-amber-50 p-3 text-xs text-amber-900">
                  该商品暂缺完整清真证书四要素，已标记黄旗预警（不可直接收款成交）。
                </div>
              )}

              <div className="mt-4 flex flex-wrap items-center gap-1.5 text-[11px] text-stone-500">
                {TIMELINE.map((step, i) => (
                  <span key={step} className="rounded-lg bg-stone-100 px-2 py-1">
                    {step}{i < TIMELINE.length - 1 ? '' : ''}
                  </span>
                ))}
              </div>

              <div className="mt-4 text-right">
                <Link href={`/products/${String(item.id)}`} className="text-xs font-bold text-emerald-700 hover:underline">
                  查看商品详情 →
                </Link>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
