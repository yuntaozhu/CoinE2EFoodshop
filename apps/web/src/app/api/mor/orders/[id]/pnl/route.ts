import { NextRequest, NextResponse } from 'next/server';
import { getMorOrderPnl, MorBusinessError } from '@/lib/mor-engine';

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const pnl = await getMorOrderPnl(Number(id));
    return NextResponse.json({ ok: true, pnl });
  } catch (err) {
    if (err instanceof MorBusinessError) {
      return NextResponse.json({ ok: false, code: err.code, message: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ ok: false, message: String(err) }, { status: 400 });
  }
}
