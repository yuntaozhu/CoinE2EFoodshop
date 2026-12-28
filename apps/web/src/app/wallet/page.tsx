'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Wallet, ShieldAlert } from 'lucide-react';
import { useAuth } from '@/app/ClientProviders';

export default function WalletPage() {
  const { user } = useAuth();
  const [localAddress, setLocalAddress] = useState<string | null>(null);

  useEffect(() => {
    setLocalAddress(localStorage.getItem('halal_wallet'));
  }, []);

  const address = user?.wallet_address || localAddress;

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <div className="rounded-3xl border border-emerald-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
            <Wallet className="h-6 w-6" />
          </span>
          <div>
            <h1 className="text-xl font-extrabold text-stone-900">企业支付与 Conflux eSpace 钱包</h1>
            <p className="text-xs text-stone-500">法币企业通道（TT/L/C/卡）为主 · Conflux USDT 托管为可选补充通道</p>
          </div>
        </div>

        <div className="mt-6 rounded-2xl bg-stone-50 p-4">
          <p className="text-xs text-stone-500">
            当前绑定 Conflux eSpace (Chain ID 1030) 地址
            {user ? `（已认证用户 ${user.phone}）` : ''}
          </p>
          <p className="mt-1 break-all font-mono text-sm font-bold text-emerald-800">
            {address || '尚未绑定（完成买家注册后将自动生成 0x 钱包地址）'}
          </p>
        </div>

        <div className="mt-4 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            合规提示：中国大陆 IP 访问时自动隐藏加密稳定币支付入口，仅开放合规企业法币结算。所有托管释放均须具备真实链上 tx_hash 与双人审批记录。
          </p>
        </div>

        {!address && (
          <div className="mt-5">
            <Link href="/auth" className="inline-block rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white">
              前往注册并自动生成钱包
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
