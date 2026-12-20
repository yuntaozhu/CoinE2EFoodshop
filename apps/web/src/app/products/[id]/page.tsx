'use client';

import { useEffect, useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { ShieldCheck, AlertTriangle, Bot, ArrowLeft, FileCheck2 } from 'lucide-react';
import type { HalalProduct } from '@/lib/halal-data';

interface NegMessage {
  role: 'system' | 'buyer_agent' | 'platform_agent';
  speaker: string;
  content: string;
  offer?: { price: number; quantity: number };
}

export default function ProductDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const id = params?.id;

  const [product, setProduct] = useState<HalalProduct | null>(null);
  const [loading, setLoading] = useState(true);
  const [showNegModal, setShowNegModal] = useState(false);
  const [negLoading, setNegLoading] = useState(false);
  const [msgs, setMsgs] = useState<NegMessage[]>([]);
  const [dealReached, setDealReached] = useState(false);
  const [showIntentNotice, setShowIntentNotice] = useState(false);
  const [targetPrice, setTargetPrice] = useState('');
  const [quantity, setQuantity] = useState('');
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    fetch('/api/international-products?limit=100')
      .then((r) => r.json())
      .then((d) => {
        const found = (d.products || []).find((x: HalalProduct) => String(x.id) === String(id)) || null;
        setProduct(found);
        if (found) {
          setTargetPrice(String(Number((found.price_usd * 0.9).toFixed(2))));
          setQuantity(String(found.moq));
        }
      })
      .catch(() => setProduct(null))
      .finally(() => setLoading(false));
  }, [id]);

  // 闸门：sellable 字段缺失时按 false 处理 (fail-closed)
  const isSellable = product?.sellable === true;

  const startNegotiation = async () => {
    if (!product || !isSellable) return;
    setShowNegModal(true);
    setNegLoading(true);
    setMsgs([]);
    setDealReached(false);

    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const timeoutId = setTimeout(() => controller.abort(), 75000);

    try {
      const res = await fetch('/api/negotiate/fast', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          product: {
            name: product.name,
            brand: product.brand,
            price_usd: product.price_usd,
            cost_price_usd: product.floor_price_usd,
            moq: product.moq,
            specs: product.specs_json,
          },
          buyerPosition: {
            quantity: Number(quantity || product.moq),
            targetPrice: Number(targetPrice || product.price_usd * 0.9),
            maxPrice: product.price_usd,
            notes: '标准冷链交付，需提供 MS1500 验货报告',
          },
          rounds: 2,
        }),
      });
      const data = await res.json();
      if (!data?.messages?.length) {
        setMsgs([{ role: 'system', speaker: '系统提示', content: 'AI 谈判返回为空，请稍后重试。' }]);
      } else {
        setMsgs(data.messages);
        setDealReached(Boolean(data.dealReached));
      }
    } catch (err: unknown) {
      const isAbort = err instanceof Error && err.name === 'AbortError';
      setMsgs([
        {
          role: 'system',
          speaker: '系统提示',
          content: isAbort ? 'AI 谈判响应超时（75秒），请调整目标价后重试。' : '网络请求异常，请稍后重试。',
        },
      ]);
    } finally {
      clearTimeout(timeoutId);
      setNegLoading(false);
    }
  };

  const confirmDeal = async () => {
    if (!product) return;
    const lastOffer = [...msgs].reverse().find((m) => m.offer)?.offer;
    const finalQty = lastOffer?.quantity || product.moq;
    const finalPrice = lastOffer?.price || product.price_usd;

    try {
      // 1. 生成 MoR 销售订单（通过 sellable 闸门）
      const orderRes = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          product_id: product.id,
          quantity: finalQty,
          unit_price_usd: finalPrice,
          destination_country: 'AE',
          currency: 'fiat_card',
        }),
      });
      const orderData = await orderRes.json();

      // 2. 背靠背生成工厂采购单
      const procRes = await fetch('/api/procurement', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          product_id: product.id,
          quantity: finalQty,
          unit_price: finalPrice,
          status: 'pending_iot',
        }),
      });
      const procData = await procRes.json();
      if (procRes.ok && procData.order) {
        const orderQuery = orderRes.ok && orderData.order ? `&order_id=${orderData.order.id}` : '';
        router.push(`/logistics?procurement_id=${procData.order.id}${orderQuery}&iot=active`);
      } else {
        console.warn('需平台审核激活:', procData.message);
        setShowIntentNotice(true);
      }
    } catch {
      setShowIntentNotice(true);
    }
  };

  if (loading) {
    return <div className="mx-auto max-w-5xl px-4 py-12 text-center text-sm text-stone-500">正在加载清真商品档案...</div>;
  }

  if (!product) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <h1 className="text-xl font-bold text-stone-900">未找到该清真产品</h1>
        <p className="mt-2 text-sm text-stone-500">该商品可能已下架或不符合清真目录规范。</p>
        <Link href="/" className="mt-5 inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white">
          <ArrowLeft className="h-4 w-4" /> 返回首页
        </Link>
      </div>
    );
  }

  const specEntries = Object.entries(product.specs_json || {});

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <Link href="/" className="inline-flex items-center gap-1 text-sm text-emerald-700 hover:underline">
        <ArrowLeft className="h-4 w-4" /> 返回商品列表
      </Link>

      <div className="mt-5 grid grid-cols-1 gap-8 lg:grid-cols-2">
        <div className="overflow-hidden rounded-3xl border border-stone-200 bg-white">
          <img src={product.image_url} alt={product.name} className="h-96 w-full object-cover" />
        </div>

        <div className="flex flex-col rounded-3xl border border-stone-200 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
              {product.category_icon} {product.category_name}
            </span>
            {isSellable ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-3 py-1 text-xs font-semibold text-white">
                <ShieldCheck className="h-3.5 w-3.5" /> 已认证 · 四要素齐全
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-500 px-3 py-1 text-xs font-semibold text-white">
                <AlertTriangle className="h-3.5 w-3.5" /> 待补证（合规闸门拦截报价）
              </span>
            )}
          </div>

          <h1 className="mt-3 text-2xl font-extrabold text-stone-900">{product.name}</h1>
          <p className="mt-1 text-sm text-stone-500">
            品牌：{product.brand} · 产地：{product.origin_country} · 最小起订量：{product.moq}
          </p>

          <div className="mt-5 rounded-2xl bg-stone-50 p-4">
            <p className="text-xs text-stone-500">MoR 平台直营参考价</p>
            <p className="mt-1 text-3xl font-extrabold text-emerald-700">${product.price_usd.toFixed(2)}</p>
            {product.halal_certified && (
              <p className="mt-2 text-xs text-emerald-700">
                认证机构：{product.halal_certifier} · 证书号：{product.halal_certificate_number} · 有效期至 {product.halal_certificate_expiry}
              </p>
            )}
            {product.recognized_destinations.length > 0 && (
              <p className="mt-1 text-xs text-stone-500">
                目的港互认支持：{product.recognized_destinations.join(' / ')}
              </p>
            )}
          </div>

          {/* 规格参数（已过滤内部标记） */}
          <div className="mt-5">
            <h2 className="text-sm font-bold text-stone-800">规格参数</h2>
            {specEntries.length === 0 ? (
              <p className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">
                暂无规格参数（待供应商补证）
              </p>
            ) : (
              <dl className="mt-2 grid grid-cols-2 gap-2 text-xs">
                {specEntries.map(([k, v]) => (
                  <div key={k} className="rounded-xl border border-stone-100 bg-stone-50 p-2.5">
                    <dt className="text-stone-400">{k}</dt>
                    <dd className="mt-0.5 font-semibold text-stone-800">{v}</dd>
                  </div>
                ))}
              </dl>
            )}
          </div>

          {/* 闸门动作区 */}
          <div className="mt-6 border-t border-stone-100 pt-5">
            {isSellable ? (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <label className="text-xs text-stone-600">
                    采购数量
                    <input
                      type="number"
                      min={product.moq}
                      value={quantity}
                      onChange={(e) => setQuantity(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
                    />
                  </label>
                  <label className="text-xs text-stone-600">
                    买方目标单价 (USD)
                    <input
                      type="number"
                      step="0.1"
                      value={targetPrice}
                      onChange={(e) => setTargetPrice(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
                    />
                  </label>
                </div>

                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={startNegotiation}
                    className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-bold text-white hover:bg-emerald-700"
                  >
                    <Bot className="h-4 w-4" />
                    开始 AI 谈判
                  </button>
                  <Link
                    href={`/contract?product=${encodeURIComponent(product.name)}&amount=${(product.price_usd * product.moq).toFixed(2)}`}
                    className="flex items-center justify-center gap-1.5 rounded-xl border border-emerald-600 px-4 py-3 text-sm font-bold text-emerald-700 hover:bg-emerald-50"
                  >
                    <FileCheck2 className="h-4 w-4" />
                    直接签约
                  </Link>
                </div>
              </div>
            ) : (
              <div className="space-y-3 rounded-2xl border border-amber-200 bg-amber-50 p-4">
                <p className="text-xs leading-relaxed text-amber-900">
                  该商品清真证书四要素尚未补齐，依据合规红线暂不开放线上报价与收款入口。
                </p>
                <div className="flex gap-3">
                  <Link
                    href={`/rfq?product_id=${product.id}&type=cert`}
                    className="flex-1 rounded-xl bg-amber-600 px-4 py-2.5 text-center text-xs font-bold text-white hover:bg-amber-700"
                  >
                    索取清真认证文件
                  </Link>
                  <Link
                    href={`/rfq?product_id=${product.id}&type=intent`}
                    className="flex-1 rounded-xl border border-amber-600 bg-white px-4 py-2.5 text-center text-xs font-bold text-amber-800 hover:bg-amber-50"
                  >
                    登记采购意向
                  </Link>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* AI 谈判弹窗 */}
      {showNegModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="flex max-h-[85vh] w-full max-w-xl flex-col overflow-hidden rounded-3xl bg-stone-50 shadow-2xl">
            <div className="flex items-center justify-between bg-emerald-700 px-5 py-4 text-white">
              <div>
                <h3 className="text-base font-bold">MoR AI 双代理实时谈判</h3>
                <p className="text-xs text-emerald-100">买家AGENT (蓝) vs 平台AGENT (绿)</p>
              </div>
              <button
                type="button"
                onClick={() => setShowNegModal(false)}
                className="rounded-lg px-2 py-1 text-xs hover:bg-emerald-800"
              >
                关闭
              </button>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto p-5 text-sm">
              {negLoading ? (
                <div className="rounded-2xl border border-emerald-200 bg-white p-6 text-center">
                  <p className="font-bold text-emerald-700">🤖 买家代理 与 🏢 平台AGENT 正在协商价格...</p>
                  <p className="mt-2 text-xs text-stone-500">（AI响应较慢，预计20-40秒，请稍候）</p>
                </div>
              ) : (
                msgs.map((m, i) => (
                  <div
                    key={i}
                    className={`rounded-2xl border p-3.5 ${
                      m.role === 'buyer_agent'
                        ? 'border-blue-200 bg-blue-50 text-blue-950'
                        : m.role === 'platform_agent'
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-950'
                        : 'border-stone-200 bg-white text-stone-700'
                    }`}
                  >
                    <p className="text-xs font-bold">{m.speaker}</p>
                    <p className="mt-1">{m.content}</p>
                  </div>
                ))
              )}

              {showIntentNotice && (
                <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
                  需平台审核激活后才可下达采购单，已为您记录采购意向。
                </div>
              )}
            </div>

            {!negLoading && dealReached && (
              <div className="flex justify-end gap-3 border-t border-stone-200 bg-white px-5 py-3">
                <button
                  type="button"
                  onClick={confirmDeal}
                  className="rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-700"
                >
                  确认成交并进入 IoT 冷链 →
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
