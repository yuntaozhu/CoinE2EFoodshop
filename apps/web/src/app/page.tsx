'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Search, ShieldCheck, Truck, FileText, Thermometer, BadgeCheck, ArrowRight } from 'lucide-react';
import type { HalalProduct } from '@/lib/halal-data';
import { useLang } from '@/app/ClientProviders';
import { UI_TEXT } from '@/lib/i18n';

const CATEGORIES = [
  { label: '全部清真品类', q: '' },
  { label: '🥩 清真肉类', q: '牛肉' },
  { label: '🐑 清真滩羊', q: '滩羊' },
  { label: '🧀 清真乳制品', q: '奶粉' },
  { label: '🌶️ 清真调味品', q: '香辛料' },
  { label: '🍪 清真零食', q: '零食' },
];

const FIVE_PORTALS = [
  { href: '/ai-procure', title: 'JIT AI 采购', desc: '一句话解析需求，透明 CIF 报价', icon: Search, color: 'bg-emerald-50 text-emerald-700' },
  { href: '/logistics', title: '3PL 跨境物流', desc: '6家冷链比价 · HS报关 · MS1500验货', icon: Truck, color: 'bg-emerald-50 text-emerald-700' },
  { href: '/contract', title: 'MoR 电子合同', desc: '平台即法律卖方 · 3步签章生效', icon: FileText, color: 'bg-emerald-50 text-emerald-700' },
  { href: '/logistics?iot=active', title: 'IoT 冷链监控', desc: '-18°C 实时温度 · 铅封/GPS追踪', icon: Thermometer, color: 'bg-amber-50 text-amber-700' },
  { href: '/halal-passport', title: '清真护照', desc: '四要素证书查验 · 目的港互认', icon: BadgeCheck, color: 'bg-emerald-50 text-emerald-700' },
];

export default function HomePage() {
  const { lang } = useLang();
  const t = UI_TEXT[lang];
  const [query, setQuery] = useState('');
  const [products, setProducts] = useState<HalalProduct[]>([]);
  const [loading, setLoading] = useState(true);

  const handleSearch = async (searchTerm: string) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/international-products?search=${encodeURIComponent(searchTerm)}`);
      const data = await res.json();
      setProducts(data.products || []);
    } catch {
      setProducts([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    handleSearch('');
  }, []);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      {/* Hero */}
      <section className="rounded-3xl border border-emerald-200 bg-gradient-to-br from-emerald-700 via-emerald-600 to-emerald-800 p-8 text-white shadow-lg sm:p-12">
        <div className="max-w-3xl">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-medium text-emerald-50 backdrop-blur">
            <ShieldCheck className="h-4 w-4 text-amber-300" />
            {t.heroBadge}
          </span>
          <h1 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-4xl">
            {t.heroTitle}
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-emerald-100 sm:text-base">
            {t.heroDesc}
          </p>

          {/* Search Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSearch(query);
            }}
            className="mt-6 flex flex-col gap-2 rounded-2xl bg-white p-2 text-stone-800 shadow-md sm:flex-row sm:items-center"
          >
            <select
              aria-label="品类筛选"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                handleSearch(e.target.value);
              }}
              className="rounded-xl border border-stone-200 bg-stone-50 px-3 py-2.5 text-sm font-medium outline-none focus:border-emerald-500"
            >
              {CATEGORIES.map((cat) => (
                <option key={cat.label} value={cat.q}>
                  {cat.label}
                </option>
              ))}
            </select>

            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜索清真牛肉、滩羊、驼奶粉、香辛料..."
              className="flex-1 px-3 py-2 text-sm outline-none"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700"
            >
              <Search className="h-4 w-4" />
              {t.searchBtn}
            </button>
          </form>
        </div>
      </section>

      {/* 五大核心入口 */}
      <section className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {FIVE_PORTALS.map((portal) => {
          const Icon = portal.icon;
          return (
            <Link
              key={portal.title}
              href={portal.href}
              className="group rounded-2xl border border-stone-200 bg-white p-5 shadow-sm transition hover:border-emerald-300 hover:shadow-md"
            >
              <div className={`inline-flex h-10 w-10 items-center justify-center rounded-xl ${portal.color}`}>
                <Icon className="h-5 w-5" />
              </div>
              <h2 className="mt-3 text-base font-bold text-stone-900 group-hover:text-emerald-700">
                {portal.title}
              </h2>
              <p className="mt-1 text-xs text-stone-500">{portal.desc}</p>
            </Link>
          );
        })}
      </section>

      {/* 商品列表 */}
      <section className="mt-10">
        <div className="mb-5 flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-stone-900">清真直营与合规货源</h2>
            <p className="text-xs text-stone-500">
              仅四要素齐全且未临期的自营商品可触发 AI 谈判与直接锁单
            </p>
          </div>
          <Link
            href="/products"
            className="inline-flex items-center gap-1 text-sm font-semibold text-emerald-700 hover:text-emerald-800"
          >
            查看全部 <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-64 animate-pulse rounded-2xl border border-stone-200 bg-white p-4" />
            ))}
          </div>
        ) : products.length === 0 ? (
          <div className="rounded-2xl border border-stone-200 bg-white p-10 text-center text-sm text-stone-500">
            未找到匹配的清真商品，请尝试更换关键词或前往 <Link href="/rfq" className="text-emerald-700 underline">大宗询盘 (RFQ)</Link>。
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {products.map((item) => (
              <div
                key={item.id}
                className="flex flex-col overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm transition hover:border-emerald-300"
              >
                <div className="relative h-44 bg-stone-100">
                  <img
                    src={item.image_url}
                    alt={item.name}
                    className="h-full w-full object-cover"
                  />
                  <span
                    className={`absolute left-3 top-3 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                      item.sellable
                        ? 'bg-emerald-600 text-white'
                        : 'bg-amber-500 text-white'
                    }`}
                  >
                    {item.sellable ? '✅ 已认证·可直采' : '⚠️ 待补证·仅意向'}
                  </span>
                </div>

                <div className="flex flex-1 flex-col p-5">
                  <div className="flex items-center justify-between text-xs text-stone-500">
                    <span>{item.category_icon} {item.category_name}</span>
                    <span>{item.origin_country}</span>
                  </div>
                  <h3 className="mt-1.5 line-clamp-2 text-base font-bold text-stone-900">
                    {item.name}
                  </h3>
                  <p className="mt-1 text-xs text-stone-500">
                    品牌：{item.brand} · MOQ {item.moq}
                  </p>

                  <div className="mt-auto flex items-center justify-between pt-4">
                    <div>
                      <span className="text-lg font-extrabold text-emerald-700">${item.price_usd.toFixed(2)}</span>
                      <span className="text-xs text-stone-400"> / 单位</span>
                    </div>
                    <Link
                      href={`/products/${String(item.id)}`}
                      className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      查看详情 →
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
