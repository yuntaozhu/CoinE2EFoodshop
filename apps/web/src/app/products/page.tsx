import Link from 'next/link';
import { queryHalalProducts } from '@/lib/halal-data';

export default async function ProductsPage() {
  const products = await queryHalalProducts({ limit: 100 });

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-stone-900">清真商品目录</h1>
          <p className="text-sm text-stone-500">共 {products.length} 款经过脱敏清洗的清真食品货源</p>
        </div>
        <Link href="/direct" className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white">
          只看自营可售
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {products.map((item) => (
          <Link
            key={item.id}
            href={`/products/${String(item.id)}`}
            className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm transition hover:border-emerald-300"
          >
            <div className="flex items-center justify-between text-xs text-stone-500">
              <span>{item.category_icon} {item.category_name}</span>
              <span className={item.sellable ? 'font-semibold text-emerald-700' : 'font-semibold text-amber-600'}>
                {item.sellable ? '可直采' : '待补证'}
              </span>
            </div>
            <h2 className="mt-2 font-bold text-stone-900">{item.name}</h2>
            <p className="mt-1 text-xs text-stone-500">{item.brand} · {item.origin_country}</p>
            <p className="mt-3 text-lg font-extrabold text-emerald-700">${item.price_usd.toFixed(2)}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
