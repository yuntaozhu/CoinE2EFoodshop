'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ShieldCheck, Upload, CheckCircle2, DollarSign, Database } from 'lucide-react';
import { useAuth } from '@/app/ClientProviders';
import type { HalalProduct } from '@/lib/halal-data';
import type { MorOrderRecord } from '@/lib/mor-engine';

interface DbStatus {
  db_configured: boolean;
  schema_ready: boolean;
  message?: string;
  counts?: { products: number; mor_orders: number; users: number };
}

export default function AdminDashboardPage() {
  const { user, authLoading } = useAuth();
  const [tab, setTab] = useState<'certs' | 'approvals' | 'pnl'>('certs');
  const [products, setProducts] = useState<HalalProduct[]>([]);
  const [orders, setOrders] = useState<MorOrderRecord[]>([]);
  const [dbStatus, setDbStatus] = useState<DbStatus | null>(null);
  const [feedback, setFeedback] = useState('');

  // 补证表单状态
  const [selectedProductId, setSelectedProductId] = useState<number>(4);
  const [certifier, setCertifier] = useState('宁夏伊协清真认证中心');
  const [certNumber, setCertNumber] = useState('NX-HALAL-2026-9901');
  const [expiry, setExpiry] = useState('2027-12-31');
  const [fileUrl, setFileUrl] = useState('');
  const [uploading, setUploading] = useState(false);

  // 背靠背采购单价与 PnL
  const [supplierPriceMap, setSupplierPriceMap] = useState<Record<number, string>>({});
  const [pnlResult, setPnlResult] = useState<Record<number, { sale_total_usd: number; purchase_total_usd: number; gross_margin_usd: number }>>({});

  const loadAll = async () => {
    const [pRes, oRes, dbRes] = await Promise.all([
      fetch('/api/products?limit=100'),
      fetch('/api/mor/orders?site_id=halal'),
      fetch('/api/admin/db-status'),
    ]);
    if (pRes.ok) {
      const pData = await pRes.json();
      setProducts(pData.products || []);
    }
    if (oRes.ok) {
      const oData = await oRes.json();
      setOrders(oData.orders || []);
    }
    if (dbRes.ok) {
      setDbStatus(await dbRes.json());
    }
  };

  useEffect(() => {
    if (user?.role === 'admin') {
      loadAll();
    }
  }, [user]);

  if (authLoading) {
    return <div className="mx-auto max-w-5xl px-4 py-12 text-center text-sm text-stone-500">正在校验运营权限...</div>;
  }

  if (!user || user.role !== 'admin') {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <div className="rounded-3xl border border-amber-200 bg-white p-8 shadow-sm">
          <h1 className="text-xl font-extrabold text-stone-900">需要平台运营管理员权限</h1>
          <p className="mt-2 text-xs text-stone-500">
            清真补证激活、MoR 双人结算审批与背靠背采购毛利看板仅对 role=admin 开放。
          </p>
          <Link
            href="/auth"
            className="mt-5 inline-block rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-emerald-700"
          >
            前往注册 / 登录管理员账号
          </Link>
        </div>
      </div>
    );
  }

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setFeedback('');
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/upload', { method: 'POST', body: fd });
      const data = await res.json();
      if (res.ok && data.url) {
        setFileUrl(data.url);
        setFeedback(`✅ 证书文件上传成功 (${data.storage})`);
      } else {
        setFeedback(`⚠️ 上传失败：${data.message}`);
      }
    } finally {
      setUploading(false);
    }
  };

  const handleActivateCert = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback('');
    const res = await fetch('/api/admin/products', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        product_id: selectedProductId,
        halal_certifier: certifier,
        halal_certificate_number: certNumber,
        halal_certificate_expiry: expiry,
        halal_certificate_file_url: fileUrl,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setFeedback(`⚠️ ${data.message}`);
      return;
    }
    setFeedback(`✅ 商品 #${selectedProductId} 已补齐四要素并激活可售 (sellable=${data.product?.sellable})`);
    loadAll();
  };

  const handleTransition = async (order: MorOrderRecord, toState: string, actorId: number) => {
    setFeedback('');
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
    loadAll();
  };

  const handleCreatePurchase = async (saleOrder: MorOrderRecord) => {
    setFeedback('');
    const price = Number(supplierPriceMap[saleOrder.id] || saleOrder.unit_price_usd * 0.78);
    const res = await fetch(`/api/mor/orders/${saleOrder.id}/purchase`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ supplier_unit_price_usd: price, actor_id: Number(user.sub || 202) }),
    });
    const data = await res.json();
    if (!res.ok) {
      setFeedback(`⚠️ ${data.message}`);
      return;
    }
    setFeedback(`✅ 已生成背靠背采购单 ${data.purchase_order.order_no}，毛利 $${data.gross_margin_usd}`);

    const pnlRes = await fetch(`/api/mor/orders/${saleOrder.id}/pnl`);
    if (pnlRes.ok) {
      const pnlData = await pnlRes.json();
      setPnlResult((prev) => ({ ...prev, [saleOrder.id]: pnlData.pnl }));
    }
    loadAll();
  };

  const handleInitDb = async () => {
    setFeedback('');
    const res = await fetch('/api/admin/db-init', { method: 'POST' });
    const data = await res.json();
    if (!res.ok) {
      setFeedback(`⚠️ 初始化失败：${data.message}`);
      return;
    }
    setFeedback(`✅ ${data.message}（商品 ${data.products_count} 条）`);
    loadAll();
  };

  const pendingProducts = products.filter((p) => !p.sellable || p.yellow_flag);
  const saleOrders = orders.filter((o) => o.order_type === 'sale');

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-stone-900">HALAITRADE 运营合规与审批后台</h1>
          <p className="mt-1 text-xs text-stone-500">当前管理员：{user.phone} (ID: {user.sub})</p>
        </div>

        {dbStatus && (
          <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-white px-4 py-2 text-xs">
            <Database className="h-4 w-4 text-emerald-600" />
            {dbStatus.schema_ready ? (
              <span className="font-semibold text-emerald-800">
                Neon 已就绪 · 商品 {dbStatus.counts?.products} / 订单 {dbStatus.counts?.mor_orders} / 用户 {dbStatus.counts?.users}
              </span>
            ) : (
              <div className="flex items-center gap-2">
                <span className="font-semibold text-amber-700">
                  {dbStatus.message || 'Neon 表未初始化'}
                </span>
                <button
                  type="button"
                  onClick={handleInitDb}
                  className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-700"
                >
                  一键初始化 Neon
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {feedback && (
        <div className="mt-4 rounded-xl border border-emerald-200 bg-white px-4 py-2.5 text-xs font-semibold text-stone-800 shadow-sm">
          {feedback}
        </div>
      )}

      <div className="mt-6 flex flex-wrap gap-2">
        {[
          { key: 'certs', label: `清真补证审核 (${pendingProducts.length})`, icon: ShieldCheck },
          { key: 'approvals', label: `MoR 双人审批台 (${saleOrders.length})`, icon: CheckCircle2 },
          { key: 'pnl', label: '背靠背采购与毛利 (PnL)', icon: DollarSign },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key as 'certs' | 'approvals' | 'pnl')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold ${
                tab === item.key ? 'bg-emerald-600 text-white' : 'border border-stone-200 bg-white text-stone-700'
              }`}
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </button>
          );
        })}
      </div>

      <div className="mt-6 rounded-3xl border border-stone-200 bg-white p-6 shadow-sm">
        {tab === 'certs' && (
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
            <div>
              <h2 className="text-sm font-bold text-stone-900">待补证 / 黄旗商品列表</h2>
              <div className="mt-3 space-y-2.5">
                {pendingProducts.length === 0 ? (
                  <p className="rounded-xl bg-emerald-50 p-4 text-xs text-emerald-800">所有商品均已通过清真四要素核验。</p>
                ) : (
                  pendingProducts.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setSelectedProductId(p.id)}
                      className={`w-full rounded-xl border p-3 text-left text-xs transition ${
                        selectedProductId === p.id ? 'border-emerald-500 bg-emerald-50/50' : 'border-stone-200'
                      }`}
                    >
                      <p className="font-bold text-stone-900">#{p.id} {p.name}</p>
                      <p className="mt-1 text-amber-700">状态：yellow_flag={String(p.yellow_flag)} · sellable={String(p.sellable)}</p>
                    </button>
                  ))
                )}
              </div>
            </div>

            <form onSubmit={handleActivateCert} className="space-y-3 rounded-2xl bg-stone-50 p-5">
              <h3 className="text-sm font-bold text-stone-900">补录四要素并激活可售 (#{selectedProductId})</h3>
              <label className="block text-xs font-semibold text-stone-600">
                发证机构
                <select value={certifier} onChange={(e) => setCertifier(e.target.value)} className="mt-1 w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm">
                  <option value="宁夏伊协清真认证中心">宁夏伊协清真认证中心</option>
                  <option value="JAKIM Malaysia">JAKIM Malaysia</option>
                  <option value="MUI / BPJPH Indonesia">MUI / BPJPH Indonesia</option>
                </select>
              </label>
              <label className="block text-xs font-semibold text-stone-600">
                证书编号
                <input required value={certNumber} onChange={(e) => setCertNumber(e.target.value)} className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm" />
              </label>
              <label className="block text-xs font-semibold text-stone-600">
                证书有效期
                <input required type="date" value={expiry} onChange={(e) => setExpiry(e.target.value)} className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm" />
              </label>
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-stone-600">上传证书扫描件 (Vercel Blob)</label>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-emerald-300 bg-white px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-50">
                  <Upload className="h-3.5 w-3.5" />
                  {uploading ? '上传中...' : '选择证书文件'}
                  <input type="file" onChange={handleFileUpload} className="hidden" />
                </label>
                <input
                  required
                  value={fileUrl}
                  onChange={(e) => setFileUrl(e.target.value)}
                  placeholder="上传后自动填入 URL，或填入已存证链接"
                  className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-xs"
                />
              </div>
              <button type="submit" className="w-full rounded-xl bg-emerald-600 py-2.5 text-xs font-bold text-white hover:bg-emerald-700">
                保存四要素并激活可售
              </button>
            </form>
          </div>
        )}

        {tab === 'approvals' && (
          <div className="space-y-3">
            {saleOrders.map((o) => (
              <div key={o.id} className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-stone-200 p-4 text-xs">
                <div>
                  <p className="font-bold text-emerald-800">{o.order_no} · {o.product_name}</p>
                  <p className="mt-1 text-stone-500">
                    总额 ${o.total_amount_usd.toFixed(2)} · 发起人 ID: {o.created_by} · 当前状态: <strong>{o.status}</strong>
                  </p>
                </div>
                <div className="flex gap-2">
                  {o.status === 'inspection' && (
                    <button type="button" onClick={() => handleTransition(o, 'shipped', Number(user.sub))} className="rounded-lg bg-emerald-600 px-3 py-1.5 font-semibold text-white">
                      MS1500 通过 → 发货
                    </button>
                  )}
                  {o.status === 'shipped' && (
                    <button type="button" onClick={() => handleTransition(o, 'received', Number(user.sub))} className="rounded-lg bg-emerald-600 px-3 py-1.5 font-semibold text-white">
                      确认签收
                    </button>
                  )}
                  {o.status === 'received' && (
                    <button type="button" onClick={() => handleTransition(o, 'approval_pending', Number(user.sub))} className="rounded-lg bg-emerald-600 px-3 py-1.5 font-semibold text-white">
                      提交双人结算审批
                    </button>
                  )}
                  {o.status === 'approval_pending' && (
                    <button type="button" onClick={() => handleTransition(o, 'settled', Number(user.sub))} className="rounded-lg bg-amber-600 px-3 py-1.5 font-semibold text-white">
                      批准放款结算 (审批人 {user.sub})
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {tab === 'pnl' && (
          <div className="space-y-4">
            {saleOrders.map((s) => {
              const pnl = pnlResult[s.id];
              return (
                <div key={s.id} className="rounded-2xl border border-stone-200 p-4 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="font-bold text-stone-900">{s.order_no} · {s.product_name}</p>
                      <p className="mt-1 text-stone-500">销售单价 ${s.unit_price_usd} × {s.quantity} = <strong>${s.total_amount_usd}</strong></p>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        step="0.1"
                        placeholder={String((s.unit_price_usd * 0.78).toFixed(2))}
                        value={supplierPriceMap[s.id] || ''}
                        onChange={(e) => setSupplierPriceMap((prev) => ({ ...prev, [s.id]: e.target.value }))}
                        className="w-28 rounded-lg border border-stone-200 px-2.5 py-1.5 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => handleCreatePurchase(s)}
                        className="rounded-lg bg-emerald-600 px-3 py-1.5 font-semibold text-white hover:bg-emerald-700"
                      >
                        生成背靠背采购单
                      </button>
                    </div>
                  </div>
                  {pnl && (
                    <div className="mt-3 flex gap-6 rounded-xl bg-emerald-50 px-3 py-2 text-emerald-900">
                      <span>销售收入: <strong>${pnl.sale_total_usd}</strong></span>
                      <span>采购成本: <strong>${pnl.purchase_total_usd}</strong></span>
                      <span>MoR 净毛利: <strong>${pnl.gross_margin_usd}</strong></span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
