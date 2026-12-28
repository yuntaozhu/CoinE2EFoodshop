'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import HalalChatWidget from '@/components/HalalChatWidget';

export type Lang = 'zh' | 'en' | 'ar';

export interface AuthUser {
  sub: string;
  phone: string;
  role: 'buyer' | 'admin';
  wallet_address: string | null;
}

interface LangContextValue {
  lang: Lang;
  setLang: (lang: Lang) => void;
  dir: 'ltr' | 'rtl';
}

interface AuthContextValue {
  user: AuthUser | null;
  authLoading: boolean;
  refreshUser: () => Promise<void>;
  logout: () => Promise<void>;
}

const LangContext = createContext<LangContextValue>({
  lang: 'zh',
  setLang: () => {},
  dir: 'ltr',
});

const AuthContext = createContext<AuthContextValue>({
  user: null,
  authLoading: true,
  refreshUser: async () => {},
  logout: async () => {},
});

export function useLang() {
  return useContext(LangContext);
}

export function useAuth() {
  return useContext(AuthContext);
}

export default function ClientProviders({ children }: { children: React.ReactNode }) {
  const [lang, setLang] = useState<Lang>('zh');
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const dir = lang === 'ar' ? 'rtl' : 'ltr';

  const refreshUser = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/me', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        setUser(data.user || null);
      } else {
        setUser(null);
      }
    } catch {
      setUser(null);
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const logout = useCallback(async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    localStorage.removeItem('halal_wallet');
    setUser(null);
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  return (
    <AuthContext.Provider value={{ user, authLoading, refreshUser, logout }}>
      <LangContext.Provider value={{ lang, setLang, dir }}>
        <div dir={dir} className="min-h-screen flex flex-col bg-stone-50 text-stone-800">
          {children}
        </div>
        <HalalChatWidget />
      </LangContext.Provider>
    </AuthContext.Provider>
  );
}
