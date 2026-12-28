import { NextResponse } from 'next/server';

export interface MarketPulseItem {
  corridor: string;
  product: string;
  fob_index_usd: number;
  change_pct: string;
  authority: string;
}

const MARKET_PULSE: MarketPulseItem[] = [
  { corridor: '中国宁夏 → 迪拜 (AE)', product: '清真冷冻滩羊排', fob_index_usd: 12.8, change_pct: '+1.2%', authority: 'ESMA / MoIAT' },
  { corridor: '中国新疆 → 巴生港 (MY)', product: '清真冷冻去骨牛肉', fob_index_usd: 9.5, change_pct: '-0.5%', authority: 'JAKIM MS1500' },
  { corridor: '中国内蒙古 → 吉达 (SA)', product: '清真出口驼奶粉', fob_index_usd: 24.0, change_pct: '+2.4%', authority: 'SFDA' },
];

export async function GET() {
  return NextResponse.json({
    ok: true,
    updated_at: new Date().toISOString(),
    pulse: MARKET_PULSE,
  });
}
