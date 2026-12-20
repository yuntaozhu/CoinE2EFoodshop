import { NextRequest, NextResponse } from 'next/server';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const action = body?.action || 'quote';
    const weightKg = Math.max(Number(body?.weight_kg || 500), 10);

    if (action === 'quote') {
      const quotes = [
        { carrier: '顺丰冷运 (sf-yinchuan)', cold_chain: true, eta_days: 12, price_usd: Number((weightKg * 2.4).toFixed(2)), warehouse: '顺丰冷运银川仓' },
        { carrier: 'Maersk RCM', cold_chain: true, eta_days: 16, price_usd: Number((weightKg * 1.95).toFixed(2)), warehouse: '青岛怡之航保税冷库' },
        { carrier: 'DHL Global Forwarding', cold_chain: true, eta_days: 6, price_usd: Number((weightKg * 4.8).toFixed(2)), warehouse: '上海外高桥仓' },
        { carrier: 'FedEx Cold Chain', cold_chain: true, eta_days: 7, price_usd: Number((weightKg * 4.5).toFixed(2)), warehouse: '广州南沙冷库' },
        { carrier: 'COSCO Shipping', cold_chain: false, eta_days: 20, price_usd: Number((weightKg * 1.1).toFixed(2)), warehouse: '干货普柜（无冷链）' },
        { carrier: 'MSC Mediterranean', cold_chain: false, eta_days: 22, price_usd: Number((weightKg * 1.05).toFixed(2)), warehouse: '干货普柜（无冷链）' },
      ];
      return NextResponse.json({ ok: true, action, weight_kg: weightKg, quotes });
    }

    if (action === 'book') {
      return NextResponse.json({
        ok: true,
        action,
        waybill_no: `HT-WB-${Date.now().toString().slice(-6)}`,
        carrier: body?.carrier || 'Maersk RCM',
        status: 'BOOKED',
      });
    }

    if (action === 'seal') {
      return NextResponse.json({
        ok: true,
        action,
        seal_no: `HT-SEAL-${Date.now().toString().slice(-5)}`,
        registered_at: new Date().toISOString(),
      });
    }

    return NextResponse.json({
      ok: true,
      action: 'track',
      events: [
        { time: '2026-12-18 09:00', location: '银川出厂铅封', temp_c: -18.5 },
        { time: '2026-12-19 14:20', location: '青岛怡之航3PL冷库换柜', temp_c: -18.2 },
        { time: '2026-12-20 10:15', location: '海上冷链运输中', temp_c: -18.4 },
      ],
    });
  } catch (err) {
    return NextResponse.json({ ok: false, message: String(err) }, { status: 400 });
  }
}
