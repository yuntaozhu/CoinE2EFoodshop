import { NextRequest, NextResponse } from 'next/server';
import { getHalalProductById } from '@/lib/halal-data';
import { getNeonSql } from '@/lib/db';

export interface LiveMorOrder {
  id: number;
  order_no: string;
  order_type: 'sale' | 'purchase';
  parent_order_id?: number;
  product_id: number;
  product_name: string;
  quantity: number;
  unit_price_usd: number;
  total_amount_usd: number;
  destination_country: string;
  currency: 'fiat_card' | 'usdt' | 'cnh';
  status: string;
  created_by: number;
  approved_by?: number;
  requires_manual_review: boolean;
  tx_hash?: string;
  created_at: string;
}

const ALLOWED_NEXT: Record<string, string[]> = {
  inquiry: ['quoted'],
  quoted: ['ordered'],
  ordered: ['pending_payment'],
  pending_payment: ['escrowed', 'refunded'],
  escrowed: ['sourcing'],
  sourcing: ['inspection', 'refunded'],
  inspection: ['shipped', 'disputed'],
  shipped: ['received'],
  received: ['approval_pending', 'disputed'],
  approval_pending: ['settled', 'disputed'],
  disputed: ['refunded', 'settled'],
  settled: [],
  refunded: [],
};

// 内存态演示存储（生产环境对接 Neon PostgreSQL tradeclaw_halal.mor_orders）
const MEMORY_ORDERS: LiveMorOrder[] = [
  {
    id: 1,
    order_no: 'MOR-20261220-0001',
    order_type: 'sale',
    product_id: 1,
    product_name: '清真冷冻盐池滩羊分割肉（带骨羊排）',
    quantity: 500,
    unit_price_usd: 12.8,
    total_amount_usd: 6400,
    destination_country: 'AE',
    currency: 'fiat_card',
    status: 'inspection',
    created_by: 101,
    requires_manual_review: true,
    created_at: '2026-12-20T08:00:00.000Z',
  },
  {
    id: 2,
    order_no: 'MOR-20261218-0002',
    order_type: 'sale',
    product_id: 2,
    product_name: '清真精选冷冻去骨牛肉（牛腩/上脑）',
    quantity: 1000,
    unit_price_usd: 9.5,
    total_amount_usd: 9500,
    destination_country: 'MY',
    currency: 'usdt',
    status: 'shipped',
    created_by: 101,
    requires_manual_review: true,
    tx_hash: '0x9a4f3b8c1d2e5f60718293a4b5c6d7e8f9012345',
    created_at: '2026-12-18T10:30:00.000Z',
  },
];

export async function GET(request: NextRequest) {
  const hideCrypto = request.headers.get('x-hide-crypto') === '1';
  return NextResponse.json({
    ok: true,
    hide_crypto: hideCrypto,
    orders: MEMORY_ORDERS,
  });
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const action = body?.action || 'create';

    if (action === 'transition') {
      const orderId = Number(body?.order_id);
      const toState = String(body?.to_state || '');
      const actorId = Number(body?.actor_id || 202);
      const order = MEMORY_ORDERS.find((o) => o.id === orderId);
      if (!order) {
        return NextResponse.json({ ok: false, message: '订单不存在' }, { status: 404 });
      }
      if (!ALLOWED_NEXT[order.status]?.includes(toState)) {
        return NextResponse.json(
          { ok: false, message: `非法状态迁移: ${order.status} -> ${toState}` },
          { status: 400 }
        );
      }
      if ((toState === 'settled' || toState === 'refunded') && actorId === order.created_by) {
        return NextResponse.json(
          { ok: false, message: '双人审批冲突：审批人不得与发起人为同一人' },
          { status: 400 }
        );
      }
      if (toState === 'escrowed' && order.currency === 'usdt' && !body?.tx_hash && !order.tx_hash) {
        return NextResponse.json(
          { ok: false, message: 'USDT 托管必须提供链上 tx_hash' },
          { status: 400 }
        );
      }
      order.status = toState;
      if (toState === 'settled' || toState === 'refunded') {
        order.approved_by = actorId;
      }
      return NextResponse.json({ ok: true, order });
    }

    // 创建新 MoR 订单（必须通过 sellable 闸门）
    const product = await getHalalProductById(body?.product_id);
    if (!product) {
      return NextResponse.json({ ok: false, message: '商品不存在' }, { status: 404 });
    }
    if (!product.sellable) {
      return NextResponse.json(
        { ok: false, code: 'SELLABLE_GATE_BLOCKED', message: '商品未通过清真四要素合规闸门，禁止下单' },
        { status: 409 }
      );
    }

    const quantity = Math.max(Number(body?.quantity || product.moq), product.moq);
    const unitPrice = Number(body?.unit_price_usd || product.price_usd);
    const total = Number((quantity * unitPrice).toFixed(2));
    const newId = MEMORY_ORDERS.length + 1;
    const newOrder: LiveMorOrder = {
      id: newId,
      order_no: `MOR-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${String(newId).padStart(4, '0')}`,
      order_type: 'sale',
      product_id: product.id,
      product_name: product.name,
      quantity,
      unit_price_usd: unitPrice,
      total_amount_usd: total,
      destination_country: String(body?.destination_country || 'AE'),
      currency: body?.currency === 'usdt' ? 'usdt' : 'fiat_card',
      status: 'ordered',
      created_by: Number(body?.created_by || 101),
      requires_manual_review: total >= 1000,
      created_at: new Date().toISOString(),
    };
    MEMORY_ORDERS.unshift(newOrder);

    const sql = getNeonSql();
    if (sql) {
      try {
        await sql`
          INSERT INTO tradeclaw_halal.mor_orders (
            order_no, site_id, order_type, product_id, quantity,
            unit_price_usd, total_amount_usd, destination_country,
            status, currency, created_by
          ) VALUES (
            ${newOrder.order_no}, 'halal', 'sale', ${newOrder.product_id}, ${newOrder.quantity},
            ${newOrder.unit_price_usd}, ${newOrder.total_amount_usd}, ${newOrder.destination_country},
            ${newOrder.status}, ${newOrder.currency}, ${newOrder.created_by}
          )
        `;
      } catch (dbErr) {
        console.warn('Neon order insert fallback:', dbErr);
      }
    }

    return NextResponse.json({ ok: true, order: newOrder }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ ok: false, message: String(err) }, { status: 400 });
  }
}
