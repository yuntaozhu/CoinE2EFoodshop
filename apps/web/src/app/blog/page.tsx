import Link from 'next/link';
import { getAllPosts } from '@/lib/blog';

const PULSE_SNAPSHOT = [
  { corridor: '宁夏 → 迪拜 (AE)', product: '清真冷冻滩羊排', price: '$12.80/kg', change: '+1.2%', auth: 'ESMA' },
  { corridor: '新疆 → 巴生港 (MY)', product: '清真冷冻去骨牛肉', price: '$9.50/kg', change: '-0.5%', auth: 'JAKIM' },
  { corridor: '内蒙古 → 吉达 (SA)', product: '清真出口驼奶粉', price: '$24.00/罐', change: '+2.4%', auth: 'SFDA' },
];

export default function BlogIndexPage() {
  const posts = getAllPosts();

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <h1 className="text-2xl font-extrabold text-stone-900">清真贸易合规与冷链行情情报中心</h1>
      <p className="mt-1 text-sm text-stone-500">实时离岸价指数 · 目的港标准准入动态 · 多语言行业洞察（已接入动态 sitemap.xml）</p>

      {/* Tridge 模式：行情数据情报看板 */}
      <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
        {PULSE_SNAPSHOT.map((item) => (
          <div key={item.corridor} className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4">
            <div className="flex items-center justify-between text-[11px] font-semibold text-emerald-700">
              <span>{item.corridor}</span>
              <span className="rounded bg-white px-2 py-0.5">{item.auth}</span>
            </div>
            <p className="mt-1.5 text-sm font-bold text-stone-900">{item.product}</p>
            <div className="mt-2 flex items-baseline justify-between">
              <span className="text-base font-extrabold text-emerald-800">{item.price}</span>
              <span className="text-xs font-semibold text-amber-700">{item.change}</span>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2">
        {posts.map((post) => (
          <Link
            key={post.slug}
            href={`/blog/${post.slug}`}
            className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm transition hover:border-emerald-300"
          >
            <div className="flex items-center justify-between text-xs text-stone-400">
              <span className="rounded bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-700">
                {post.lang.toUpperCase()}
              </span>
              <span>{post.date}</span>
            </div>
            <h2 className="mt-3 text-lg font-bold text-stone-900">{post.title}</h2>
            <p className="mt-2 text-xs leading-relaxed text-stone-500">{post.summary}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
