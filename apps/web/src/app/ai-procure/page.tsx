'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Sparkles, Calculator } from 'lucide-react';
import type { HalalProduct } from '@/lib/halal-data';

function parseDestination(text: string): '迪拜' | '吉隆坡' | '利雅得' | '其他' {
  if (text.includes('迪拜') || text.toLowerCase().includes('dubai')) return '迪拜';
  if (text.includes('吉隆坡') || text.includes('马来')) return '吉隆坡';
  if (text.includes('利雅得') || text.includes('沙特')) return '利雅得';
  return '其他';
}

function parseQuantity(text: string): number {
  const m = text.match(/(\d+)\s*(?:kg|千克|箱|件|吨)?/i);
  return m ? Math.max(Number(m[1]), 1) : 100;
}

function calcCIF(price: number, qty: number, dest: string) {
  const fob = price * qty;
  const isDubai = dest === '迪拜';
  const freight = fob * (isDubai ? 0.12 : 0.08);
  const duty = fob * (isDubai ? 0.05 : 0.1);
  const margin = fob * 0.15;
  return {
    fob: fob.toFixed(2),
    freight: freight.toFixed(2),
    duty: duty.toFixed(2),
    margin: margin.toFixed(2),
    cif: (fob + freight + duty + margin).toFixed(2),
  };
}

export default function AiProcurePage() {
  const [prompt, setPrompt] = useState('清真冷冻牛肉 100kg 发迪拜');
  const [results, setResults] = useState<HalalProduct[]>([]);
  const [searched, setSearched] = useState(false);
  const [loading, setLoading] = useState(false);

  const dest = parseDestination(prompt);
  const qty = parseQuantity(prompt);

  const runProcure = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const keyword = prompt.includes('羊') ? '滩羊' : prompt.includes('奶') ? '奶粉' : prompt.includes('料') ? '香辛料' : '牛肉';
      const res = await fetch(`/api/products?q=${encodeURIComponent(keyword)}&direct=true`);
      const data = await res.json();
      const verified = (data.products || []).filter((p: HalalProduct) => !p.yellow_flag && p.sellable);
      setResults(verified);
      setSearched(true);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <div className="rounded-3xl border border-emerald-200 bg-white p-6 shadow-sm sm:p-8">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
          <Sparkles className="h-3.5 w-3.5" /> 一句话 AI 采购 & 透明 CIF 报价引擎
        </span>
        <h1 className="mt-3 text-2xl font-extrabold text-stone-900">输入采购需求，秒级核算到岸价 (CIF)</h1>
        <p className="mt-1 text-xs text-stone-500">仅匹配 yellow_flag=false 的自营合规清真商品，绝无隐藏费用（无 Gharar）。</p>

        <form onSubmit={runProcure} className="mt-5 flex flex-col gap-3 sm:flex-row">
          <input
            type="text"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="例如：清真冷冻牛肉 100kg 发迪拜"
            className="flex-1 rounded-xl border border-stone-200 px-4 py-3 text-sm outline-none focus:border-emerald-500"
          />
          <button
            type="submit"
            disabled={loading}
            className="rounded-xl bg-emerald-600 px-6 py-3 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
          >
            {loading ? '匹配中...' : '生成 CIF 报价'}
          </button>
        </form>

        <div className="mt-4 flex flex-wrap gap-3 text-xs text-stone-600">
          <span className="rounded-lg bg-stone-100 px-2.5 py-1">解析目的港：<strong>{dest}</strong></span>
          <span className="rounded-lg bg-stone-100 px-2.5 py-1">解析数量：<strong>{qty} 单位</strong></span>
        </div>
      </div>

      {searched && (
        <div className="mt-6 space-y-4">
          {results.length === 0 ? (
            <div className="rounded-2xl border border-stone-200 bg-white p-6 text-center text-sm text-stone-500">
              未匹配到符合目的港标准的自营商品，请提交 <Link href="/rfq" className="text-emerald-700 underline">定制询盘</Link>。
            </div>
          ) : (
            results.map((item) => {
              const quote = calcCIF(item.price_usd, qty, dest);
              return (
                <div key={item.id} className="rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                        {item.halal_certifier}
                      </span>
                      <h2 className="mt-2 text-lg font-bold text-stone-900">{item.name}</h2>
                      <p className="text-xs text-stone-500">单价 ${item.price_usd.toFixed(2)} · 产地 {item.origin_country}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs text-stone-500">CIF 到岸总价 ({dest})</p>
                      <p className="text-2xl font-extrabold text-emerald-700">${quote.cif}</p>
                    </div>
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-stone-50 p-3 text-xs sm:grid-cols-4">
                    <div><span className="text-stone-400">FOB 货值</span><p className="font-bold">${quote.fob}</p></div>
                    <div><span className="text-stone-400">冷链运费</span><p className="font-bold">${quote.freight}</p></div>
                    <div><span className="text-stone-400">目的港预估关税</span><p className="font-bold">${quote.duty}</p></div>
                    <div><span className="text-stone-400">MoR 平台服务费</span><p className="font-bold">${quote.margin}</p></div>
                  </div>

                  <div className="mt-4 flex justify-end gap-3">
                    <Link
                      href={`/products/${String(item.id)}`}
                      className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                    >
                      <Calculator className="h-3.5 w-3.5" /> 进入 AI 谈判 / 下单
                    </Link>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
