'use client';

import { useState } from 'react';
import { MessageCircle, X, Send } from 'lucide-react';

interface ChatMsg {
  role: 'user' | 'bot';
  text: string;
}

const QUICK_PROMPTS = ['清真认证怎么看', '冷链多久到', 'MoR 付款与合同'];

export default function HalalChatWidget() {
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(1);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMsg[]>([
    { role: 'bot', text: '您好，欢迎来到 HALAITRADE 清真直营平台。请问有什么可以帮您？' },
  ]);

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || loading) return;

    setMessages((prev) => [...prev, { role: 'user', text: trimmed }]);
    setInput('');
    setLoading(true);
    try {
      const res = await fetch('/api/halal-cs-agent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: trimmed }),
      });
      const data = await res.json();
      setMessages((prev) => [
        ...prev,
        { role: 'bot', text: data?.reply || '请稍后再试或联系 support@halaitrade.example。' },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        { role: 'bot', text: '网络繁忙，请稍后再试。' },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed bottom-5 right-5 z-50">
      {!open ? (
        <button
          type="button"
          onClick={() => {
            setOpen(true);
            setUnread(0);
          }}
          className="relative flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-emerald-500 to-emerald-700 text-white shadow-lg transition hover:scale-105"
          aria-label="打开清真贸易客服"
        >
          <MessageCircle className="h-6 w-6" />
          {unread > 0 && (
            <span className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-amber-500 text-xs font-bold text-white">
              {unread}
            </span>
          )}
        </button>
      ) : (
        <div className="flex h-[440px] w-80 flex-col overflow-hidden rounded-2xl border border-emerald-200 bg-stone-50 shadow-2xl sm:w-96">
          <div className="flex items-center justify-between bg-gradient-to-r from-emerald-600 to-emerald-700 px-4 py-3 text-white">
            <div>
              <p className="text-sm font-bold">HALAITRADE 专属客服</p>
              <p className="text-[11px] text-emerald-100">清真认证 · 3PL冷链 · MoR采购</p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-lg p-1 hover:bg-emerald-800"
              aria-label="关闭客服"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto p-3 text-sm">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`max-w-[85%] rounded-xl px-3 py-2 ${
                  m.role === 'user'
                    ? 'ml-auto bg-emerald-600 text-white'
                    : 'border border-stone-200 bg-white text-stone-800'
                }`}
              >
                {m.text}
              </div>
            ))}
            {loading && <p className="text-xs text-stone-400">正在查询合规知识库...</p>}
          </div>

          <div className="flex flex-wrap gap-1.5 border-t border-stone-200 bg-stone-100 px-3 py-2">
            {QUICK_PROMPTS.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => sendMessage(q)}
                className="rounded-full border border-emerald-200 bg-white px-2.5 py-1 text-xs text-emerald-700 hover:bg-emerald-50"
              >
                {q}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage(input);
            }}
            className="flex items-center gap-2 border-t border-stone-200 bg-white p-2.5"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="输入您想咨询的清真贸易问题..."
              className="flex-1 rounded-lg border border-stone-200 px-3 py-1.5 text-sm outline-none focus:border-emerald-500"
            />
            <button
              type="submit"
              disabled={loading}
              className="rounded-lg bg-emerald-600 p-2 text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
