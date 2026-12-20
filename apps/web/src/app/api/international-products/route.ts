import { NextRequest, NextResponse } from 'next/server';
import { queryHalalProducts } from '@/lib/halal-data';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const search = searchParams.get('search') || searchParams.get('q') || '';
  const limit = Number(searchParams.get('limit') || 50);

  const products = await queryHalalProducts({ search, limit });
  return NextResponse.json({
    ok: true,
    total: products.length,
    products,
  });
}
