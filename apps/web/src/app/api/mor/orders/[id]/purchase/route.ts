import { NextRequest, NextResponse } from 'next/server';
import { createBackToBackPurchase, MorBusinessError } from '@/lib/mor-engine';

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const result = await createBackToBackPurchase({
      sale_order_id: Number(id),
      supplier_unit_price_usd: Number(body?.supplier_unit_price_usd),
      actor_id: body?.actor_id,
    });
    return NextResponse.json({ ok: true, ...result }, { status: 201 });
  } catch (err) {
    if (err instanceof MorBusinessError) {
      return NextResponse.json({ ok: false, code: err.code, message: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ ok: false, message: String(err) }, { status: 400 });
  }
}
