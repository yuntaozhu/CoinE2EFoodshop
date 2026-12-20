import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'HALAITRADE 清真食品 B2B 跨境平台',
    short_name: 'HALAITRADE',
    description: 'MoR 零库存直营清真食品跨境交易平台',
    start_url: '/',
    display: 'standalone',
    background_color: '#fafaf9',
    theme_color: '#059669',
  };
}
