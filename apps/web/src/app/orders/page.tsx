'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/app/ClientProviders';
import type { LiveMorOrder } from '@/app/api/orders/route';
import type { CompanyQuote } from '@/app/api/company/quotes/route';

const NEXT_STEP_MAP: Record<string, { label: string; to: string }> = {
  ordered: { label: '推进至待支付', to: 'pending_payment' },
  pending_payment: { label: '确认资金托管', to: 'escrowed' },
  escrowed: { label: '通知工厂备货', to: 'sourcing' },
  sourcing: { label: '进入 3PL 验货', to: 'inspection' },
  inspection: { label: 'MS1500 验货通过 → 发货', to: 'shipped' },
  shipped: { label: '确认买家签收', to: 'received' },
  received: { label: '提交双人结算审批', to: 'approval_pending' },
  approval_pending: { label: '第二管理员批准结算', to: 'settled' },
};

export default function OrdersPage() {
  const { user } = useAuth();
  const [orders, setOrders] = useState<LiveMorOrder[]>([]);
  const [quotes, setQuotes] = useState<CompanyQuote[]>([]);
  const [hideCrypto, setHideCrypto] = useState(false);
  const [feedback, setFeedback] = useState('');

  const loadOrders = async () => {
    const [res, qRes] = await Promise.all([fetch('/api/orders'), fetch('/api/company/quotes')]);
    const data = await res.json();
    setOrders(data.orders || []);
    setHideCrypto(Boolean(data.hide_crypto));
    if (qRes.ok) {
      const qData = await qRes.json();
      setQuotes(qData.quotes || []);
    }
  };

  const approveCompanyQuote = async (quoteId: number) => {
    setFeedback('');
    const res = await fetch('/api/company/quotes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'approve', quote_id: quoteId }),
    });
    const data = await res.json();
    if (!res.ok) {
      setFeedback(`⚠️ ${data.message}`);
      return;
    }
    setFeedback(`✅ 企业报价单已批准，生成 MoR 销售单 ${data.order?.order_no}`);
    loadOrders();
  };

  useEffect(() => {
    loadOrders();
  }, []);

  const advanceOrder = async (order: LiveMorOrder, toState: string, actorId: number) => {
    setFeedback('');
    if (toState === 'escrowed') {
      const payRes = await fetch('/api/payment/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId: order.id,
          orderAmount: order.total_amount_usd,
          method: hideCrypto ? 'fiat_card' : order.currency,
        }),
      });
      const payData = await payRes.json();
      if (!payRes.ok) {
        setFeedback(`⚠️ 支付拦截：${payData.message}`);
        return;
      }
    }

    const res = await fetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'transition', order_id: order.id, to_state: toState, actor_id: actorId }),
    });
    const data = await res.json();
    if (!res.ok) {
      setFeedback(`⚠️ ${data.message}`);
      return;
    }
    setFeedback(`✅ 订单 ${order.order_no} 已推进至 ${toState}`);
    loadOrders();
  };

  const currentActorId = user?.sub ? Number(user.sub) : 202;

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-stone-900">MoR 买家订单中心</h1>
          <p className="text-xs text-stone-500">
            10 态 + 2 终态全流程追踪 · 大额订单（≥$1000）及结算受双人审批保护
            {user ? ` · 当前登录：${user.phone}` : ''}
            {hideCrypto ? ' · 当前地区仅显示企业法币结算' : ''}
          </p>
        </div>
        <Link href="/ai-procure" className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white">
          新建 AI 采购
        </Link>
      </div>

      {feedback && (
        <div className="mt-4 rounded-xl border border-emerald-200 bg-white px-4 py-2.5 text-xs font-semibold text-stone-800 shadow-sm">
          {feedback}
        </div>
      )}

      <div className="mt-6 space-y-4">
        {quotes.length > 0 && (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-5">
            <h2 className="text-sm font-extrabold text-emerald-900">企业团队采购报价审批（采购专员 → 主管批准落单）</h2>
            <div className="mt-3 space-y-2.5">
              {quotes.map((q) => (
                <div key={q.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white p-3.5 text-xs shadow-sm">
                  <div>
                    <p className="font-bold text-stone-900">{q.quote_no} · {q.product_name}</p>
                    <p className="mt-0.5 text-stone-500">
                      {q.company_name}（{q.requester_name}）· {q.quantity} 单位 × ${q.unit_price_usd} = <strong>${q.total_usd}</strong>
                    </p>
                  </div>
                  {q.status === 'pending_company_approval' ? (
                    <button
                      type="button"
                      onClick={() => approveCompanyQuote(q.id)}
                      className="rounded-lg bg-emerald-600 px-3 py-1.5 font-bold text-white hover:bg-emerald-700"
                    >
                      主管批准并生成 MoR 订单
                    </button>
                  ) : (
                    <span className="rounded-full bg-emerald-100 px-3 py-1 font-bold text-emerald-800">
                      已批准 ({q.mor_order_no})
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {orders.map((o) => {
          const next = NEXT_STEP_MAP[o.status];
          return (
            <div key={o.id} className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-emerald-700">{o.order_no}</span>
                    {o.requires_manual_review && (
                      <span className="rounded bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                        大额人工复核
                      </span>
                    )}
                  </div>
                  <h2 className="mt-1 text-base font-bold text-stone-900">{o.product_name}</h2>
                  <p className="mt-1 text-xs text-stone-500">
                    数量：{o.quantity} · 目的港：{o.destination_country} · 结算通道：{o.currency}
                  </p>
                </div>

                <div className="text-right">
                  <p className="text-lg font-extrabold text-stone-900">${o.total_amount_usd.toFixed(2)}</p>
                  <span className="mt-1 inline-block rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
                    {o.status}
                  </span>
                </div>
              </div>

              {next && (
                <div className="mt-4 flex flex-wrap justify-end gap-2 border-t border-stone-100 pt-3">
                  {o.status === 'approval_pending' && (
                    <button
                      type="button"
                      onClick={() => advanceOrder(o, next.to, o.created_by)}
                      className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100"
                    >
                      测试同人审批拦截 (Actor {o.created_by})
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => advanceOrder(o, next.to, currentActorId === o.created_by ? 202 : currentActorId)}
                    className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    {next.label}
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
