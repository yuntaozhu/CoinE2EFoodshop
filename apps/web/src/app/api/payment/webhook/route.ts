import { NextRequest, NextResponse } from 'next/server';
import { getNeonSql } from '@/lib/db';
import { MorBusinessError, transitionMorOrder } from '@/lib/mor-engine';

const PROCESSED_EVENTS = new Set<string>();

/**
 * 企业法币 / Stripe 支付幂等 Webhook 接收端点
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const eventId = String(body?.event_id || '').trim();
    const orderId = Number(body?.order_id || 0);
    const eventType = String(body?.type || 'payment.succeeded');

    if (!eventId || !orderId) {
      return NextResponse.json({ ok: false, message: '缺少幂等 event_id 或 order_id' }, { status: 400 });
    }

    if (PROCESSED_EVENTS.has(eventId)) {
      return NextResponse.json({ ok: true, idempotent_replay: true, event_id: eventId });
    }

    let order = null;
    if (eventType === 'payment.succeeded') {
      order = await transitionMorOrder({
        order_id: orderId,
        to_state: 'escrowed',
        actor_id: 0,
      });
    }

    PROCESSED_EVENTS.add(eventId);
    const sql = getNeonSql();
    if (sql) {
      try {
        await sql`
          INSERT INTO tradeclaw_halal.outbox_events (aggregate_type, aggregate_id, event_type, payload, processed)
          VALUES ('payment_webhook', ${eventId}, ${eventType}, ${JSON.stringify({ order_id: orderId })}::jsonb, TRUE)
        `;
      } catch (dbErr) {
        console.warn('Webhook outbox fallback:', dbErr);
      }
    }

    return NextResponse.json({ ok: true, processed: true, event_id: eventId, order });
  } catch (err) {
    if (err instanceof MorBusinessError) {
      return NextResponse.json({ ok: false, code: err.code, message: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ ok: false, message: String(err) }, { status: 400 });
  }
}
