import { NextRequest, NextResponse } from 'next/server';
import { createMorSaleOrder, listMorOrders, MorBusinessError } from '@/lib/mor-engine';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const siteId = searchParams.get('site_id') || 'halal';
  if (siteId !== 'halal') {
    return NextResponse.json({ ok: false, message: '仅允许查询 halal 站点订单' }, { status: 400 });
  }
  const orderType = searchParams.get('order_type') || undefined;
  const orders = await listMorOrders(orderType);
  return NextResponse.json({ ok: true, total: orders.length, orders });
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const order = await createMorSaleOrder({
      product_id: body?.product_id,
      quantity: body?.quantity,
      unit_price_usd: body?.unit_price_usd,
      destination_country: body?.destination_country,
      currency: body?.currency,
      created_by: body?.created_by,
      idempotency_key: body?.idempotency_key,
    });
    return NextResponse.json({ ok: true, order }, { status: 201 });
  } catch (err) {
    if (err instanceof MorBusinessError) {
      return NextResponse.json({ ok: false, code: err.code, message: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ ok: false, message: String(err) }, { status: 400 });
  }
}
