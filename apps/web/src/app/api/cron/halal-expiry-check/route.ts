import { NextResponse } from 'next/server';
import { queryHalalProducts } from '@/lib/halal-data';

export async function GET() {
  const products = await queryHalalProducts({ limit: 100 });
  const expiringOrMissing = products.filter((p) => p.yellow_flag || !p.sellable);

  return NextResponse.json({
    ok: true,
    checked_at: new Date().toISOString(),
    total_scanned: products.length,
    yellow_flag_count: expiringOrMissing.length,
  });
}
