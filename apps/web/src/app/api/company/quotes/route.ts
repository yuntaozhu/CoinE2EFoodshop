import { NextRequest, NextResponse } from 'next/server';
import { getHalalProductById } from '@/lib/halal-data';
import { createMorSaleOrder, MorBusinessError } from '@/lib/mor-engine';

export interface CompanyQuote {
  id: number;
  quote_no: string;
  company_name: string;
  requester_name: string;
  product_id: number;
  product_name: string;
  quantity: number;
  unit_price_usd: number;
  total_usd: number;
  destination_country: string;
  status: 'pending_company_approval' | 'approved_ordered' | 'rejected';
  mor_order_no?: string;
  created_at: string;
}

const COMPANY_QUOTES: CompanyQuote[] = [
  {
    id: 1,
    quote_no: 'QT-20261228-1001',
    company_name: 'Al-Noor Food Trading LLC',
    requester_name: '采购专员 Amina',
    product_id: 1,
    product_name: '清真冷冻盐池滩羊分割肉（带骨羊排）',
    quantity: 500,
    unit_price_usd: 12.2,
    total_usd: 6100,
    destination_country: 'AE',
    status: 'pending_company_approval',
    created_at: '2026-12-28T02:00:00.000Z',
  },
];

export async function GET() {
  return NextResponse.json({ ok: true, quotes: COMPANY_QUOTES });
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const action = body?.action || 'create';

    if (action === 'approve') {
      const quoteId = Number(body?.quote_id);
      const quote = COMPANY_QUOTES.find((q) => q.id === quoteId);
      if (!quote) {
        return NextResponse.json({ ok: false, message: '企业报价单不存在' }, { status: 404 });
      }
      if (quote.status !== 'pending_company_approval') {
        return NextResponse.json({ ok: false, message: '该报价单已处理' }, { status: 400 });
      }

      const order = await createMorSaleOrder({
        product_id: quote.product_id,
        quantity: quote.quantity,
        unit_price_usd: quote.unit_price_usd,
        destination_country: quote.destination_country,
        currency: 'fiat_card',
      });
      quote.status = 'approved_ordered';
      quote.mor_order_no = order.order_no;
      return NextResponse.json({ ok: true, quote, order });
    }

    const product = await getHalalProductById(body?.product_id || 1);
    if (!product || !product.sellable) {
      return NextResponse.json({ ok: false, message: '商品不存在或未通过清真可售闸门' }, { status: 409 });
    }

    const qty = Math.max(Number(body?.quantity || product.moq), product.moq);
    const unitPrice = Number(body?.unit_price_usd || product.price_usd);
    const total = Number((qty * unitPrice).toFixed(2));
    const newQuote: CompanyQuote = {
      id: COMPANY_QUOTES.length + 1,
      quote_no: `QT-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.floor(1000 + Math.random() * 9000)}`,
      company_name: String(body?.company_name || 'Global Halal Buyer Corp'),
      requester_name: String(body?.requester_name || '采购专员'),
      product_id: product.id,
      product_name: product.name,
      quantity: qty,
      unit_price_usd: unitPrice,
      total_usd: total,
      destination_country: String(body?.destination_country || 'AE').toUpperCase(),
      status: 'pending_company_approval',
      created_at: new Date().toISOString(),
    };
    COMPANY_QUOTES.unshift(newQuote);
    return NextResponse.json({ ok: true, quote: newQuote }, { status: 201 });
  } catch (err) {
    if (err instanceof MorBusinessError) {
      return NextResponse.json({ ok: false, code: err.code, message: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ ok: false, message: String(err) }, { status: 400 });
  }
}
