import Link from 'next/link';
import { getAllPosts } from '@/lib/blog';

export default function BlogIndexPage() {
  const posts = getAllPosts();

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <h1 className="text-2xl font-extrabold text-stone-900">清真贸易合规与冷链情报中心</h1>
      <p className="mt-1 text-sm text-stone-500">多语言行业洞察与标准解读（已接入动态 sitemap.xml 收录）</p>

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
