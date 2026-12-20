import type { MetadataRoute } from 'next';
import { getAllPosts } from '@/lib/blog';

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://halaitrade.vercel.app';
  const staticRoutes = [
    '',
    '/products',
    '/direct',
    '/search',
    '/ai-procure',
    '/halal-passport',
    '/logistics',
    '/contract',
    '/orders',
    '/wallet',
    '/rfq',
    '/blog',
  ].map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: new Date().toISOString(),
  }));

  const blogRoutes = getAllPosts().map((post) => ({
    url: `${baseUrl}/blog/${post.slug}`,
    lastModified: new Date(post.date).toISOString(),
  }));

  return [...staticRoutes, ...blogRoutes];
}
