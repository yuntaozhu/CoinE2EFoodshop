import Link from 'next/link';
import { queryHalalProducts } from '@/lib/halal-data';

export default async function DirectProductsPage() {
  const products = await queryHalalProducts({ onlyDirect: true, limit: 100 });

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <h1 className="text-2xl font-extrabold text-stone-900">MoR 自营合规专区</h1>
      <p className="mt-1 text-sm text-stone-500">全部具备完整清真四要素证书与 3PL 冷链履约能力，支持 AI 议价与立即签约。</p>

      <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {products.map((item) => (
          <Link
            key={item.id}
            href={`/products/${String(item.id)}`}
            className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm transition hover:shadow-md"
          >
            <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
              {item.halal_certifier}
            </span>
            <h2 className="mt-3 font-bold text-stone-900">{item.name}</h2>
            <p className="mt-1 text-xs text-stone-500">MOQ {item.moq} · {item.origin_country}</p>
            <p className="mt-3 text-xl font-extrabold text-emerald-700">${item.price_usd.toFixed(2)}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
