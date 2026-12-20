import { notFound } from 'next/navigation';
import Link from 'next/link';
import type { Metadata } from 'next';
import { getAllPosts, getPostBySlug } from '@/lib/blog';

export const dynamicParams = false;

export function generateStaticParams() {
  return getAllPosts().map((post) => ({ slug: post.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const post = getPostBySlug(slug);
  if (!post) return { title: '文章未找到' };
  return {
    title: `${post.title} | HALAITRADE`,
    description: post.summary,
    alternates: { canonical: `/blog/${post.slug}` },
  };
}

export default async function BlogDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const post = getPostBySlug(slug);
  if (!post) notFound();

  const isRtl = post.lang === 'ar';

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <Link href="/blog" className="text-xs font-semibold text-emerald-700 hover:underline">
        ← 返回合规情报列表
      </Link>

      <article
        lang={post.lang}
        dir={isRtl ? 'rtl' : 'ltr'}
        className="mt-5 rounded-3xl border border-stone-200 bg-white p-6 shadow-sm sm:p-10"
      >
        <p className="text-xs text-stone-400">{post.date} · {post.lang.toUpperCase()}</p>
        <h1 className="mt-2 text-2xl font-extrabold text-stone-900">{post.title}</h1>
        <div
          className="mt-6 space-y-2 text-sm"
          dangerouslySetInnerHTML={{ __html: post.html }}
        />
      </article>
    </div>
  );
}
