'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/app/ClientProviders';

export default function AuthPage() {
  const router = useRouter();
  const { user, refreshUser } = useAuth();
  const [mode, setMode] = useState<'register' | 'login'>('register');
  const [role, setRole] = useState<'buyer' | 'admin'>('buyer');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [country, setCountry] = useState('AE');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const justAuth = useRef(false);

  useEffect(() => {
    if (justAuth.current) {
      justAuth.current = false;
      return;
    }
    if (user) {
      router.push(user.role === 'admin' ? '/admin' : '/orders');
    }
  }, [user, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    const cleanPhone = phone.replace(/\s+/g, '');

    try {
      const endpoint = mode === 'register' ? '/api/auth/register' : '/api/auth/login';
      const payload =
        mode === 'register'
          ? { phone: cleanPhone, password, role, full_name: fullName || (role === 'admin' ? '运营审批员' : '清真采购商'), country }
          : { phone: cleanPhone, password };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setError(data.message || '认证失败，请检查手机号与密码');
        return;
      }

      if (data.user?.wallet_address) {
        localStorage.setItem('halal_wallet', data.user.wallet_address);
      }
      justAuth.current = true;
      await refreshUser();

      if (data.user?.role === 'admin') {
        router.push('/admin');
      } else {
        router.push(mode === 'register' ? '/' : '/orders');
      }
    } catch {
      setError('网络请求异常，请稍后重试');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <div className="rounded-3xl border border-emerald-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex gap-2 rounded-xl bg-stone-100 p-1 text-xs font-bold">
          <button
            type="button"
            onClick={() => setMode('register')}
            className={`flex-1 rounded-lg py-2 ${mode === 'register' ? 'bg-emerald-600 text-white' : 'text-stone-600'}`}
          >
            注册账号
          </button>
          <button
            type="button"
            onClick={() => setMode('login')}
            className={`flex-1 rounded-lg py-2 ${mode === 'login' ? 'bg-emerald-600 text-white' : 'text-stone-600'}`}
          >
            账号登录
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <label className="block text-xs font-semibold text-stone-600">
            手机号（7-15位数字，不含空格）
            <input
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="例如 13800138000"
              className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2.5 text-sm outline-none focus:border-emerald-500"
            />
          </label>

          <label className="block text-xs font-semibold text-stone-600">
            密码（至少 6 位）
            <input
              required
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2.5 text-sm outline-none focus:border-emerald-500"
            />
          </label>

          {mode === 'register' && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <label className="block text-xs font-semibold text-stone-600">
                  账号角色
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as 'buyer' | 'admin')}
                    className="mt-1 w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm"
                  >
                    <option value="buyer">采购商 (Buyer)</option>
                    <option value="admin">平台合规运营 (Admin)</option>
                  </select>
                </label>
                <label className="block text-xs font-semibold text-stone-600">
                  国家/地区
                  <select
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm"
                  >
                    <option value="AE">阿联酋 (AE)</option>
                    <option value="MY">马来西亚 (MY)</option>
                    <option value="SA">沙特 (SA)</option>
                    <option value="CN">中国 (CN)</option>
                  </select>
                </label>
              </div>

              <label className="block text-xs font-semibold text-stone-600">
                联系人 / 企业名
                <input
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="姓名或企业名"
                  className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
                />
              </label>

              {role === 'buyer' && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
                  <p className="font-bold">💰 稳定币钱包 · 注册后自动创建</p>
                  <p className="mt-1 text-emerald-700">
                    注册成功后系统将自动为您生成 Conflux eSpace 稳定币钱包（USDT），并自动返回主页。
                  </p>
                </div>
              )}
            </>
          )}

          {error && <p className="text-xs font-semibold text-red-600">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-emerald-600 py-3 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
          >
            {loading ? '提交中...' : mode === 'register' ? '立即注册' : '登录系统'}
          </button>
        </form>
      </div>
    </div>
  );
}
