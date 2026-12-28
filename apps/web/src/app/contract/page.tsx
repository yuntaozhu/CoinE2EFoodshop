'use client';

import { useState } from 'react';
import { FileSignature, CheckCircle2 } from 'lucide-react';

interface ContractData {
  contract_no: string;
  status: string;
  seller_entity: string;
  buyer_name?: string;
  product_name?: string;
  total_usd?: number;
  incoterms?: string;
  halal_clause?: string;
}

export default function ContractPage() {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [buyerName, setBuyerName] = useState('Al-Noor Food Trading LLC (Dubai)');
  const [productName, setProductName] = useState('清真冷冻盐池滩羊分割肉');
  const [totalUsd, setTotalUsd] = useState('6400');
  const [contract, setContract] = useState<ContractData | null>(null);

  const generateContract = async () => {
    const res = await fetch('/api/contract', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'generate', buyer_name: buyerName, product_name: productName, total_usd: Number(totalUsd) }),
    });
    const data = await res.json();
    setContract(data.contract);
    setStep(2);
  };

  const signContract = async () => {
    if (!contract) return;
    const res = await fetch('/api/contract', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'sign', contract_no: contract.contract_no }),
    });
    const data = await res.json();
    setContract((prev) => (prev ? { ...prev, ...data.contract } : data.contract));
    setStep(3);
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <h1 className="text-2xl font-extrabold text-stone-900">MoR 电子合同签署中心</h1>
      <p className="mt-1 text-sm text-stone-500">3 步闭环：生成合同 → 买方/平台数字签名 → 合同生效进入托管</p>

      <div className="mt-6 flex items-center gap-3 text-xs font-bold">
        <span className={`rounded-full px-3 py-1 ${step >= 1 ? 'bg-emerald-600 text-white' : 'bg-stone-200'}`}>1. 生成合同</span>
        <span className={`rounded-full px-3 py-1 ${step >= 2 ? 'bg-emerald-600 text-white' : 'bg-stone-200'}`}>2. 数字签名</span>
        <span className={`rounded-full px-3 py-1 ${step >= 3 ? 'bg-emerald-600 text-white' : 'bg-stone-200'}`}>3. 合同生效</span>
      </div>

      <div className="mt-6 rounded-3xl border border-stone-200 bg-white p-6 shadow-sm">
        {step === 1 && (
          <div className="space-y-4">
            <label className="block text-xs font-semibold text-stone-600">
              买方企业名称
              <input value={buyerName} onChange={(e) => setBuyerName(e.target.value)} className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm" />
            </label>
            <label className="block text-xs font-semibold text-stone-600">
              清真标的货物
              <input value={productName} onChange={(e) => setProductName(e.target.value)} className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm" />
            </label>
            <label className="block text-xs font-semibold text-stone-600">
              合同总金额 (USD)
              <input value={totalUsd} onChange={(e) => setTotalUsd(e.target.value)} type="number" className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm" />
            </label>
            <button type="button" onClick={generateContract} className="w-full rounded-xl bg-emerald-600 py-3 text-sm font-bold text-white hover:bg-emerald-700">
              生成 MoR 销售合同草稿
            </button>
          </div>
        )}

        {step === 2 && contract && (
          <div className="space-y-4">
            <div className="rounded-2xl bg-stone-50 p-4 text-xs leading-relaxed text-stone-700">
              <p><strong>合同号：</strong>{contract.contract_no}</p>
              <p><strong>法律卖方：</strong>{contract.seller_entity}</p>
              <p><strong>买方：</strong>{contract.buyer_name}</p>
              <p><strong>货物与金额：</strong>{contract.product_name} · ${contract.total_usd}</p>
              <p className="mt-2 text-emerald-800">{contract.halal_clause}</p>
            </div>
            <button type="button" onClick={signContract} className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 text-sm font-bold text-white hover:bg-emerald-700">
              <FileSignature className="h-4 w-4" /> 确认并完成买方数字签名
            </button>
          </div>
        )}

        {step === 3 && contract && (
          <div className="py-6 text-center">
            <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
            <h2 className="mt-3 text-lg font-extrabold text-stone-900">合同已正式生效</h2>
            <p className="mt-1 text-xs text-stone-500">合同编号 {contract.contract_no} · 状态 {contract.status}</p>
            <div className="mt-4 rounded-2xl bg-stone-50 p-4 text-left text-xs text-stone-700">
              <p><strong>法律卖方：</strong>{contract.seller_entity}</p>
              <p><strong>买方：</strong>{contract.buyer_name}</p>
              <p><strong>标的：</strong>{contract.product_name} · ${contract.total_usd}</p>
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="mt-5 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-emerald-700 print:hidden"
            >
              打印 / 导出正式 MoR 合同 PDF
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
