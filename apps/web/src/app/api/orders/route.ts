import { NextRequest, NextResponse } from 'next/server';
import {
  createMorSaleOrder,
  listMorOrders,
  MorBusinessError,
  MorOrderRecord,
  transitionMorOrder,
} from '@/lib/mor-engine';

export type LiveMorOrder = MorOrderRecord;

export async function GET(request: NextRequest) {
  const hideCrypto = request.headers.get('x-hide-crypto') === '1';
  const orders = await listMorOrders('sale');
  return NextResponse.json({
    ok: true,
    hide_crypto: hideCrypto,
    orders,
  });
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const action = body?.action || 'create';

    if (action === 'transition') {
      const order = await transitionMorOrder({
        order_id: Number(body?.order_id),
        to_state: String(body?.to_state || ''),
        actor_id: body?.actor_id,
        tx_hash: body?.tx_hash,
      });
      return NextResponse.json({ ok: true, order });
    }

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
      return NextResponse.json(
        { ok: false, code: err.code, message: err.message },
        { status: err.statusCode }
      );
    }
    return NextResponse.json({ ok: false, message: String(err) }, { status: 400 });
  }
}
