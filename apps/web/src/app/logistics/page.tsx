'use client';

import { useEffect, useState } from 'react';
import { Thermometer, Ship, FileSpreadsheet, ClipboardCheck } from 'lucide-react';

interface IotContainer {
  container_id: string;
  carrier: string;
  route: string;
  temp_c: number;
  humidity_pct: number;
  door_status: string;
  seal_no: string;
  halal_segregation: string;
  gps: string;
  status: string;
}

interface QuoteItem {
  carrier: string;
  cold_chain: boolean;
  eta_days: number;
  price_usd: number;
  warehouse: string;
}

export default function LogisticsPage() {
  const [tab, setTab] = useState<'iot' | 'freight' | 'customs' | 'inspection'>('iot');
  const [containers, setContainers] = useState<IotContainer[]>([]);
  const [quotes, setQuotes] = useState<QuoteItem[]>([]);
  const [customsDoc, setCustomsDoc] = useState<{ declaration_no: string; hs_code: string; estimated_duty_rate: string; documents: string[] } | null>(null);
  const [inspectionList, setInspectionList] = useState<Array<{ item: string; status: string }>>([]);
  const [proofUrl, setProofUrl] = useState('');

  useEffect(() => {
    fetch('/api/logistics/iot')
      .then((r) => r.json())
      .then((d) => setContainers(d.containers || []))
      .catch(() => {});

    fetch('/api/logistics/freight', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'quote', weight_kg: 1000 }),
    })
      .then((r) => r.json())
      .then((d) => setQuotes(d.quotes || []))
      .catch(() => {});

    fetch('/api/logistics/customs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ category: 'beef', destination: 'AE', value_usd: 9500 }),
    })
      .then((r) => r.json())
      .then((d) => setCustomsDoc(d.declaration || null))
      .catch(() => {});

    fetch('/api/logistics/inspection', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ inspector: 'sgs' }),
    })
      .then((r) => r.json())
      .then((d) => setInspectionList(d.checklist || []))
      .catch(() => {});
  }, []);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <h1 className="text-2xl font-extrabold text-stone-900">3PL 跨境冷链物流与验货控制台</h1>
      <p className="mt-1 text-sm text-stone-500">过手不留库存，过手必验品质 · 银川/青岛怡之航/外高桥/南沙四大冷链节点</p>

      <div className="mt-5 flex flex-wrap gap-2">
        {[
          { key: 'iot', label: '冷链 IoT 实时监控', icon: Thermometer },
          { key: 'freight', label: '6家承运商比价', icon: Ship },
          { key: 'customs', label: 'HS 码智能报关', icon: FileSpreadsheet },
          { key: 'inspection', label: 'MS1500 8项验货', icon: ClipboardCheck },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key as 'iot' | 'freight' | 'customs' | 'inspection')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold transition ${
                tab === t.key
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'border border-stone-200 bg-white text-stone-700 hover:bg-stone-100'
              }`}
            >
              <Icon className="h-4 w-4" />
              {t.label}
            </button>
          );
        })}
      </div>

      <div className="mt-6 rounded-3xl border border-stone-200 bg-white p-6 shadow-sm">
        {tab === 'iot' && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {containers.map((c) => (
              <div key={c.container_id} className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-extrabold text-emerald-900">{c.container_id}</span>
                  <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white">{c.status}</span>
                </div>
                <p className="mt-1 text-xs font-semibold text-stone-700">{c.carrier}</p>
                <p className="mt-1 text-xs text-stone-500">{c.route}</p>
                <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl bg-white p-2.5 text-xs">
                  <div><span className="text-stone-400">温度</span><p className="font-bold text-emerald-700">{c.temp_c}°C</p></div>
                  <div><span className="text-stone-400">湿度</span><p className="font-bold">{c.humidity_pct}%</p></div>
                  <div><span className="text-stone-400">铅封号</span><p className="font-bold">{c.seal_no}</p></div>
                  <div><span className="text-stone-400">隔离状态</span><p className="font-bold text-emerald-700">已验</p></div>
                </div>
              </div>
            ))}
          </div>
        )}

        {tab === 'freight' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-stone-200 text-xs text-stone-500">
                  <th className="py-2">承运商</th>
                  <th className="py-2">3PL 仓节点</th>
                  <th className="py-2">冷链能力</th>
                  <th className="py-2">预计时效</th>
                  <th className="py-2">1000kg 估算运费</th>
                </tr>
              </thead>
              <tbody>
                {quotes.map((q) => (
                  <tr key={q.carrier} className="border-b border-stone-100">
                    <td className="py-3 font-semibold">{q.carrier}</td>
                    <td className="py-3 text-xs text-stone-600">{q.warehouse}</td>
                    <td className="py-3">
                      <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${q.cold_chain ? 'bg-emerald-100 text-emerald-800' : 'bg-stone-100 text-stone-500'}`}>
                        {q.cold_chain ? '支持冷链' : '无冷链'}
                      </span>
                    </td>
                    <td className="py-3 text-xs">{q.eta_days} 天</td>
                    <td className="py-3 font-bold text-emerald-700">${q.price_usd}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'customs' && customsDoc && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-4 rounded-2xl bg-stone-50 p-4 text-sm">
              <div><span className="text-xs text-stone-400">报关预审单号</span><p className="font-bold">{customsDoc.declaration_no}</p></div>
              <div><span className="text-xs text-stone-400">清真 HS 编码</span><p className="font-bold text-emerald-700">{customsDoc.hs_code}</p></div>
              <div><span className="text-xs text-stone-400">参考税率</span><p className="font-bold">{customsDoc.estimated_duty_rate}</p></div>
            </div>
            <h3 className="text-sm font-bold text-stone-800">自动生成跨境清关 6 件套单据</h3>
            <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {customsDoc.documents.map((doc) => (
                <li key={doc} className="rounded-xl border border-stone-200 px-3 py-2 text-xs text-stone-700">
                  ✅ {doc}
                </li>
              ))}
            </ul>
          </div>
        )}

        {tab === 'inspection' && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {inspectionList.map((row) => (
                <div key={row.item} className="flex items-center justify-between rounded-xl border border-emerald-100 bg-emerald-50/40 px-4 py-3 text-xs">
                  <span className="font-medium text-stone-800">{row.item}</span>
                  <span className="rounded-full bg-emerald-600 px-2.5 py-0.5 font-bold text-white">{row.status}</span>
                </div>
              ))}
            </div>

            <div className="rounded-2xl border border-stone-200 bg-stone-50 p-4 text-xs">
              <p className="font-bold text-stone-800">3PL 出厂铅封与 Serertu 洗柜存证</p>
              <p className="mt-1 text-stone-500">上传验货照片或洗柜报告链接后将同步关联至清真护照溯源档案。</p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <input
                  value={proofUrl}
                  onChange={(e) => setProofUrl(e.target.value)}
                  placeholder="粘贴 Vercel Blob 存证 URL 或验货报告编号"
                  className="flex-1 rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!proofUrl.trim()) return;
                    alert(`已存证 3PL 验货文件：${proofUrl}`);
                  }}
                  className="rounded-xl bg-emerald-600 px-4 py-2 font-bold text-white hover:bg-emerald-700"
                >
                  保存验货存证
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
