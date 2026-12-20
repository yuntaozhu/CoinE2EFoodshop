import Link from 'next/link';
import { queryHalalProducts } from '@/lib/halal-data';

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; search?: string }>;
}) {
  const sp = await searchParams;
  const q = sp.search || sp.q || '';
  const products = await queryHalalProducts({ search: q, limit: 50 });

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <h1 className="text-2xl font-bold text-stone-900">搜索结果：{q || '全部清真食品'}</h1>
      <p className="mt-1 text-sm text-stone-500">共匹配 {products.length} 条记录</p>

      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {products.map((item) => (
          <Link
            key={item.id}
            href={`/products/${String(item.id)}`}
            className="rounded-2xl border border-stone-200 bg-white p-4 hover:border-emerald-300"
          >
            <h2 className="font-bold text-stone-900">{item.name}</h2>
            <p className="mt-1 text-xs text-stone-500">{item.origin_country} · {item.brand}</p>
            <p className="mt-2 font-bold text-emerald-700">${item.price_usd.toFixed(2)}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
