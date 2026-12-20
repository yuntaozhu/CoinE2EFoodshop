import { NextRequest, NextResponse } from 'next/server';
import { getHalalProductById } from '@/lib/halal-data';

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const product = await getHalalProductById(id);

  if (!product || /第[0-9]+页/.test(product.name)) {
    return NextResponse.json(
      { ok: false, error: 'NOT_FOUND', message: '该清真商品不存在或已下架。' },
      { status: 404 }
    );
  }

  return NextResponse.json({ ok: true, product });
}
