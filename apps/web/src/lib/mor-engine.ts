import { getNeonSql } from '@/lib/db';
import { getHalalProductById } from '@/lib/halal-data';

export interface MorOrderRecord {
  id: number;
  order_no: string;
  site_id: 'halal';
  order_type: 'sale' | 'purchase';
  parent_order_id: number | null;
  product_id: number;
  product_name: string;
  quantity: number;
  unit_price_usd: number;
  total_amount_usd: number;
  destination_country: string;
  currency: 'fiat_card' | 'usdt' | 'cnh';
  status: string;
  created_by: number;
  approved_by: number | null;
  requires_manual_review: boolean;
  tx_hash: string | null;
  idempotency_key: string | null;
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

const SANCTIONED_COUNTRIES = new Set(['IR', 'KP', 'SY']);

// 无 DATABASE_URL 时的内存降级存储
const MEMORY_ORDERS: MorOrderRecord[] = [
  {
    id: 1,
    order_no: 'MOR-20261220-0001',
    site_id: 'halal',
    order_type: 'sale',
    parent_order_id: null,
    product_id: 1,
    product_name: '清真冷冻盐池滩羊分割肉（带骨羊排）',
    quantity: 500,
    unit_price_usd: 12.8,
    total_amount_usd: 6400,
    destination_country: 'AE',
    currency: 'fiat_card',
    status: 'inspection',
    created_by: 101,
    approved_by: null,
    requires_manual_review: true,
    tx_hash: null,
    idempotency_key: null,
    created_at: '2026-12-20T08:00:00.000Z',
  },
  {
    id: 2,
    order_no: 'MOR-20261218-0002',
    site_id: 'halal',
    order_type: 'sale',
    parent_order_id: null,
    product_id: 2,
    product_name: '清真精选冷冻去骨牛肉（牛腩/上脑）',
    quantity: 1000,
    unit_price_usd: 9.5,
    total_amount_usd: 9500,
    destination_country: 'MY',
    currency: 'usdt',
    status: 'shipped',
    created_by: 101,
    approved_by: null,
    requires_manual_review: true,
    tx_hash: '0x9a4f3b8c1d2e5f60718293a4b5c6d7e8f9012345',
    idempotency_key: null,
    created_at: '2026-12-18T10:30:00.000Z',
  },
];

export class MorBusinessError extends Error {
  statusCode: number;
  code: string;
  constructor(statusCode: number, code: string, message: string) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}

export async function listMorOrders(orderType?: string): Promise<MorOrderRecord[]> {
  const sql = getNeonSql();
  if (sql) {
    try {
      const rows = orderType
        ? await sql`
            SELECT o.*, COALESCE(p.name, '清真商品') AS product_name
            FROM tradeclaw_halal.mor_orders o
            LEFT JOIN tradeclaw_halal.products p ON p.id = o.product_id
            WHERE o.site_id = 'halal' AND o.order_type = ${orderType}
            ORDER BY o.id DESC
            LIMIT 100
          `
        : await sql`
            SELECT o.*, COALESCE(p.name, '清真商品') AS product_name
            FROM tradeclaw_halal.mor_orders o
            LEFT JOIN tradeclaw_halal.products p ON p.id = o.product_id
            WHERE o.site_id = 'halal'
            ORDER BY o.id DESC
            LIMIT 100
          `;
      return rows.map((r) => ({
        id: Number(r.id),
        order_no: String(r.order_no),
        site_id: 'halal',
        order_type: r.order_type === 'purchase' ? 'purchase' : 'sale',
        parent_order_id: r.parent_order_id ? Number(r.parent_order_id) : null,
        product_id: Number(r.product_id),
        product_name: String(r.product_name || ''),
        quantity: Number(r.quantity),
        unit_price_usd: Number(r.unit_price_usd),
        total_amount_usd: Number(r.total_amount_usd),
        destination_country: String(r.destination_country || 'AE'),
        currency: (r.currency as 'fiat_card' | 'usdt' | 'cnh') || 'fiat_card',
        status: String(r.status),
        created_by: Number(r.created_by),
        approved_by: r.approved_by ? Number(r.approved_by) : null,
        requires_manual_review: Number(r.total_amount_usd) >= 1000,
        tx_hash: r.tx_hash ? String(r.tx_hash) : null,
        idempotency_key: r.idempotency_key ? String(r.idempotency_key) : null,
        created_at: String(r.created_at),
      }));
    } catch (err) {
      console.warn('Neon listMorOrders fallback:', err);
    }
  }

  return orderType
    ? MEMORY_ORDERS.filter((o) => o.order_type === orderType)
    : MEMORY_ORDERS;
}

export async function createMorSaleOrder(input: {
  product_id: number | string;
  quantity?: number;
  unit_price_usd?: number;
  destination_country?: string;
  currency?: 'fiat_card' | 'usdt' | 'cnh';
  created_by?: number;
  idempotency_key?: string;
}): Promise<MorOrderRecord> {
  const dest = String(input.destination_country || 'AE').toUpperCase();
  if (SANCTIONED_COUNTRIES.has(dest)) {
    throw new MorBusinessError(403, 'SANCTIONED_DESTINATION', `目的国 ${dest} 受合规限制，禁止下单`);
  }

  if (input.idempotency_key) {
    const existingList = await listMorOrders();
    const dup = existingList.find((o) => o.idempotency_key === input.idempotency_key);
    if (dup) return dup;
  }

  const product = await getHalalProductById(input.product_id);
  if (!product) {
    throw new MorBusinessError(404, 'PRODUCT_NOT_FOUND', '商品不存在');
  }
  if (!product.sellable) {
    throw new MorBusinessError(409, 'SELLABLE_GATE_BLOCKED', '商品未通过清真四要素合规闸门，禁止下单');
  }
  if (
    product.recognized_destinations.length > 0 &&
    !product.recognized_destinations.includes(dest)
  ) {
    throw new MorBusinessError(
      409,
      'DESTINATION_NOT_RECOGNIZED',
      `认证机构 ${product.halal_certifier} 暂不在目的港 ${dest} 互认清单内`
    );
  }

  const quantity = Math.max(Number(input.quantity || product.moq), product.moq);
  const unitPrice = Number(input.unit_price_usd || product.price_usd);
  const total = Number((quantity * unitPrice).toFixed(2));
  const createdBy = Number(input.created_by || 101);
  const currency = input.currency === 'usdt' ? 'usdt' : input.currency === 'cnh' ? 'cnh' : 'fiat_card';

  const orderNo = `MOR-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.floor(1000 + Math.random() * 9000)}`;
  let newId = MEMORY_ORDERS.length + 1;

  const sql = getNeonSql();
  if (sql) {
    try {
      const rows = await sql`
        INSERT INTO tradeclaw_halal.mor_orders (
          order_no, site_id, order_type, product_id, quantity,
          unit_price_usd, total_amount_usd, destination_country,
          status, currency, created_by, idempotency_key
        ) VALUES (
          ${orderNo}, 'halal', 'sale', ${product.id}, ${quantity},
          ${unitPrice}, ${total}, ${dest},
          'ordered', ${currency}, ${createdBy}, ${input.idempotency_key || null}
        )
        RETURNING id
      `;
      if (rows?.[0]?.id) newId = Number(rows[0].id);
      await sql`
        INSERT INTO tradeclaw_halal.audit_logs (actor_id, actor_role, action, entity_type, entity_id, after_state)
        VALUES (${createdBy}, 'buyer', 'CREATE_SALE', 'mor_order', ${orderNo}, ${JSON.stringify({ status: 'ordered' })}::jsonb)
      `;
    } catch (err) {
      console.warn('Neon createMorSaleOrder fallback:', err);
    }
  }

  const record: MorOrderRecord = {
    id: newId,
    order_no: orderNo,
    site_id: 'halal',
    order_type: 'sale',
    parent_order_id: null,
    product_id: product.id,
    product_name: product.name,
    quantity,
    unit_price_usd: unitPrice,
    total_amount_usd: total,
    destination_country: dest,
    currency,
    status: 'ordered',
    created_by: createdBy,
    approved_by: null,
    requires_manual_review: total >= 1000,
    tx_hash: null,
    idempotency_key: input.idempotency_key || null,
    created_at: new Date().toISOString(),
  };
  MEMORY_ORDERS.unshift(record);
  return record;
}

export async function transitionMorOrder(input: {
  order_id: number;
  to_state: string;
  actor_id?: number;
  tx_hash?: string;
}): Promise<MorOrderRecord> {
  const actorId = Number(input.actor_id || 202);
  const all = await listMorOrders();
  const order = all.find((o) => o.id === Number(input.order_id));
  if (!order) {
    throw new MorBusinessError(404, 'ORDER_NOT_FOUND', '订单不存在');
  }

  if (!ALLOWED_NEXT[order.status]?.includes(input.to_state)) {
    throw new MorBusinessError(
      400,
      'INVALID_TRANSITION',
      `非法状态迁移: ${order.status} -> ${input.to_state}`
    );
  }

  if ((input.to_state === 'settled' || input.to_state === 'refunded') && actorId === order.created_by) {
    throw new MorBusinessError(
      400,
      'DUAL_APPROVAL_CONFLICT',
      '双人审批冲突：审批人不得与订单发起人为同一人'
    );
  }

  if (input.to_state === 'escrowed' && order.currency === 'usdt' && !input.tx_hash && !order.tx_hash) {
    throw new MorBusinessError(400, 'MISSING_TX_HASH', 'USDT 托管必须提供链上 tx_hash');
  }

  const sql = getNeonSql();
  if (sql) {
    try {
      const approvedBy =
        input.to_state === 'settled' || input.to_state === 'refunded' ? actorId : order.approved_by;
      await sql`
        UPDATE tradeclaw_halal.mor_orders
        SET status = ${input.to_state},
            tx_hash = COALESCE(${input.tx_hash || null}, tx_hash),
            approved_by = ${approvedBy},
            updated_at = NOW()
        WHERE id = ${order.id}
      `;
      await sql`
        INSERT INTO tradeclaw_halal.audit_logs (actor_id, actor_role, action, entity_type, entity_id, before_state, after_state)
        VALUES (${actorId}, 'admin', ${'TRANSITION->' + input.to_state}, 'mor_order', ${order.order_no}, ${JSON.stringify({ status: order.status })}::jsonb, ${JSON.stringify({ status: input.to_state })}::jsonb)
      `;
      await sql`
        INSERT INTO tradeclaw_halal.outbox_events (aggregate_type, aggregate_id, event_type, payload)
        VALUES ('mor_order', ${order.order_no}, ${'TRANSITION->' + input.to_state}, ${JSON.stringify({ status: input.to_state, actor_id: actorId })}::jsonb)
      `;
    } catch (err) {
      console.warn('Neon transitionMorOrder fallback:', err);
    }
  }

  order.status = input.to_state;
  if (input.tx_hash) order.tx_hash = input.tx_hash;
  if (input.to_state === 'settled' || input.to_state === 'refunded') {
    order.approved_by = actorId;
  }
  return order;
}

export async function createBackToBackPurchase(input: {
  sale_order_id: number;
  supplier_unit_price_usd: number;
  actor_id?: number;
}) {
  const all = await listMorOrders();
  const sale = all.find((o) => o.id === Number(input.sale_order_id));
  if (!sale) {
    throw new MorBusinessError(404, 'SALE_ORDER_NOT_FOUND', '关联销售主单不存在');
  }
  if (sale.order_type !== 'sale') {
    throw new MorBusinessError(400, 'INVALID_PARENT_TYPE', '只能基于 sale 主单生成背靠背 purchase 采购单');
  }

  const unitPrice = Number(input.supplier_unit_price_usd);
  const total = Number((sale.quantity * unitPrice).toFixed(2));
  const actorId = Number(input.actor_id || 202);
  const orderNo = `PUR-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.floor(1000 + Math.random() * 9000)}`;
  let newId = MEMORY_ORDERS.length + 1;

  const sql = getNeonSql();
  if (sql) {
    try {
      const rows = await sql`
        INSERT INTO tradeclaw_halal.mor_orders (
          order_no, site_id, order_type, parent_order_id, product_id, quantity,
          unit_price_usd, total_amount_usd, destination_country,
          status, currency, created_by
        ) VALUES (
          ${orderNo}, 'halal', 'purchase', ${sale.id}, ${sale.product_id}, ${sale.quantity},
          ${unitPrice}, ${total}, ${sale.destination_country},
          'sourcing', 'cnh', ${actorId}
        )
        RETURNING id
      `;
      if (rows?.[0]?.id) newId = Number(rows[0].id);
    } catch (err) {
      console.warn('Neon createBackToBackPurchase fallback:', err);
    }
  }

  const purchase: MorOrderRecord = {
    id: newId,
    order_no: orderNo,
    site_id: 'halal',
    order_type: 'purchase',
    parent_order_id: sale.id,
    product_id: sale.product_id,
    product_name: sale.product_name,
    quantity: sale.quantity,
    unit_price_usd: unitPrice,
    total_amount_usd: total,
    destination_country: sale.destination_country,
    currency: 'cnh',
    status: 'sourcing',
    created_by: actorId,
    approved_by: null,
    requires_manual_review: total >= 1000,
    tx_hash: null,
    idempotency_key: null,
    created_at: new Date().toISOString(),
  };
  MEMORY_ORDERS.unshift(purchase);

  return {
    sale_order_no: sale.order_no,
    purchase_order: purchase,
    gross_margin_usd: Number((sale.total_amount_usd - purchase.total_amount_usd).toFixed(2)),
  };
}

export async function getMorOrderPnl(saleOrderId: number) {
  const all = await listMorOrders();
  const sale = all.find((o) => o.id === Number(saleOrderId));
  if (!sale) {
    throw new MorBusinessError(404, 'ORDER_NOT_FOUND', '销售主单不存在');
  }
  if (sale.order_type !== 'sale') {
    throw new MorBusinessError(400, 'INVALID_ORDER_TYPE', 'PnL 核算仅支持 sale 主单');
  }
  const purchases = all.filter((o) => o.order_type === 'purchase' && o.parent_order_id === sale.id);
  const purchaseTotal = Number(purchases.reduce((acc, p) => acc + p.total_amount_usd, 0).toFixed(2));
  const grossMargin = Number((sale.total_amount_usd - purchaseTotal).toFixed(2));

  return {
    sale_order_no: sale.order_no,
    sale_total_usd: sale.total_amount_usd,
    purchase_count: purchases.length,
    purchase_total_usd: purchaseTotal,
    gross_margin_usd: grossMargin,
    is_profitable: grossMargin >= 0,
  };
}
