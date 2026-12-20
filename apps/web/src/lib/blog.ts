import fs from 'fs';
import path from 'path';
import { cache } from 'react';

export interface BlogPost {
  slug: string;
  lang: 'en' | 'zh' | 'ar';
  title: string;
  date: string;
  summary: string;
  html: string;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function safeDate(raw: string | undefined): string {
  if (!raw) return '2026-12-01';
  const d = new Date(raw.trim());
  if (Number.isNaN(d.getTime())) return '2026-12-01';
  return d.toISOString().slice(0, 10);
}

function renderSimpleMarkdown(md: string): string {
  const lines = md.split(/\r?\n/);
  const htmlParts: string[] = [];

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    // 转义 HTML 标签防 XSS
    let safe = escapeHtml(line);

    // 仅放行 https?: 与 / 开头的链接
    safe = safe.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+|\/[^\s)]*)\)/g, (_, label, url) => {
      return `<a href="${url}" rel="noopener noreferrer" class="text-emerald-700 underline hover:text-emerald-900">${label}</a>`;
    });

    if (safe.startsWith('### ')) {
      htmlParts.push(`<h3 class="text-lg font-semibold text-stone-800 mt-5 mb-2">${safe.slice(4)}</h3>`);
    } else if (safe.startsWith('## ')) {
      htmlParts.push(`<h2 class="text-xl font-bold text-stone-900 mt-6 mb-3">${safe.slice(3)}</h2>`);
    } else if (safe.startsWith('- ')) {
      htmlParts.push(`<li class="ml-5 list-disc text-stone-700 my-1">${safe.slice(2)}</li>`);
    } else {
      htmlParts.push(`<p class="text-stone-700 leading-relaxed my-3">${safe}</p>`);
    }
  }
  return htmlParts.join('\n');
}

export const getAllPosts = cache((): BlogPost[] => {
  const blogDir = path.join(process.cwd(), 'content', 'blog');
  if (!fs.existsSync(blogDir)) return [];

  const entries = fs.readdirSync(blogDir, { withFileTypes: true });
  const posts: BlogPost[] = [];
  const seenSlugs = new Set<string>();

  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.endsWith('.md')) continue;
    try {
      const fullPath = path.join(blogDir, entry.name);
      const rawContent = fs.readFileSync(fullPath, 'utf-8').replace(/^\uFEFF/, '');
      const fmMatch = rawContent.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);

      const meta: Record<string, string> = {};
      let body = rawContent;
      if (fmMatch) {
        for (const line of fmMatch[1].split(/\r?\n/)) {
          const idx = line.indexOf(':');
          if (idx > 0) {
            meta[line.slice(0, idx).trim()] = line.slice(idx + 1).trim();
          }
        }
        body = fmMatch[2];
      }

      const lang = (meta.lang === 'ar' || meta.lang === 'zh' ? meta.lang : 'en') as 'en' | 'zh' | 'ar';
      let slug = entry.name.replace(/\.md$/, '');
      if (seenSlugs.has(slug)) {
        slug = `${lang}-${slug}`;
      }
      seenSlugs.add(slug);

      posts.push({
        slug,
        lang,
        title: meta.title || slug,
        date: safeDate(meta.date),
        summary: meta.summary || '',
        html: renderSimpleMarkdown(body),
      });
    } catch {
      // 单个损坏文件不拖垮 build
    }
  }

  return posts.sort((a, b) => b.date.localeCompare(a.date));
});

export function getPostBySlug(slug: string): BlogPost | undefined {
  return getAllPosts().find((p) => p.slug === slug);
}
