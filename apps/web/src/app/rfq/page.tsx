'use client';

import { useState } from 'react';

export default function RfqPage() {
  const [submitted, setSubmitted] = useState(false);
  const [company, setCompany] = useState('');
  const [details, setDetails] = useState('');

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
      <div className="rounded-3xl border border-stone-200 bg-white p-6 shadow-sm sm:p-8">
        <h1 className="text-2xl font-extrabold text-stone-900">大宗询盘与认证文件索取 (RFQ)</h1>
        <p className="mt-1 text-xs text-stone-500">适用于待补证商品意向登记、定制规格采购或整柜冷链拼单。</p>

        {submitted ? (
          <div className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-sm text-emerald-900">
            ✅ 您的采购意向已登记至 HALAITRADE 审核队列，合规专员将在 24 小时内匹配证书并与您联系。
          </div>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setSubmitted(true);
            }}
            className="mt-6 space-y-4"
          >
            <label className="block text-xs font-semibold text-stone-600">
              采购企业 / 联系人
              <input
                required
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-xs font-semibold text-stone-600">
              需求详情（品类、目的港、认证标准要求、目标数量）
              <textarea
                required
                rows={4}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
              />
            </label>
            <button type="submit" className="w-full rounded-xl bg-emerald-600 py-3 text-sm font-bold text-white hover:bg-emerald-700">
              提交合规询盘
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
