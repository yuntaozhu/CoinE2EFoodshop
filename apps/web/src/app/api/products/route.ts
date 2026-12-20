import { NextRequest, NextResponse } from 'next/server';
import { queryHalalProducts } from '@/lib/halal-data';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const q = searchParams.get('q') || searchParams.get('search') || '';
  const limit = Number(searchParams.get('limit') || 100);
  const onlyDirect = searchParams.get('direct') === 'true';

  const products = await queryHalalProducts({ search: q, limit, onlyDirect });
  return NextResponse.json({
    ok: true,
    total: products.length,
    products,
  });
}
