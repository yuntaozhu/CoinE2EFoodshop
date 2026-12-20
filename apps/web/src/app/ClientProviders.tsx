'use client';

import React, { createContext, useContext, useState } from 'react';
import HalalChatWidget from '@/components/HalalChatWidget';

export type Lang = 'zh' | 'en' | 'ar';

interface LangContextValue {
  lang: Lang;
  setLang: (lang: Lang) => void;
  dir: 'ltr' | 'rtl';
}

const LangContext = createContext<LangContextValue>({
  lang: 'zh',
  setLang: () => {},
  dir: 'ltr',
});

export function useLang() {
  return useContext(LangContext);
}

export default function ClientProviders({ children }: { children: React.ReactNode }) {
  const [lang, setLang] = useState<Lang>('zh');
  const dir = lang === 'ar' ? 'rtl' : 'ltr';

  return (
    <LangContext.Provider value={{ lang, setLang, dir }}>
      <div dir={dir} className="min-h-screen flex flex-col bg-stone-50 text-stone-800">
        {children}
      </div>
      <HalalChatWidget />
    </LangContext.Provider>
  );
}
