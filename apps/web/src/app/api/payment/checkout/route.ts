import { NextRequest, NextResponse } from 'next/server';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const orderId = body?.orderId;
    const orderAmount = Number(body?.orderAmount || 0);
    const method = body?.method === 'usdt' ? 'usdt' : 'fiat_card';
    const hideCrypto = request.headers.get('x-hide-crypto') === '1';

    if (!orderId || orderAmount <= 0) {
      return NextResponse.json({ ok: false, message: '缺少有效订单号或金额' }, { status: 400 });
    }
    if (hideCrypto && method === 'usdt') {
      return NextResponse.json(
        { ok: false, code: 'GEO_CRYPTO_DISABLED', message: '当前地区仅开放企业法币支付通道' },
        { status: 403 }
      );
    }

    const paymentNo = `PAY-${Date.now().toString(36).toUpperCase()}`;
    return NextResponse.json({
      ok: true,
      success: true,
      paymentNo,
      orderId,
      orderAmount,
      currency: 'USD',
      method,
      paymentUrl: `/orders?paid=${orderId}`,
      note: 'HALAITRADE 自闭环企业支付通道（接入第三方网关或链上合约时通过环境变量切换）。',
    });
  } catch (err) {
    return NextResponse.json({ ok: false, message: String(err) }, { status: 400 });
  }
}
