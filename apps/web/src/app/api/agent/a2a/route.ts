import { NextRequest, NextResponse } from 'next/server';
import { queryHalalProducts } from '@/lib/halal-data';

/**
 * Agentic Commerce 标准化网关 (MCP + A2A + AP2 Mandate 校验原型)
 * 允许外部企业采购 Agent 通过结构化能力调用实现：
 * 1. discover_halal_products: 按目的港互认矩阵检索可售清真商品
 * 2. verify_ap2_mandate: 校验买方数字采购授权书 (预算上限 & 认证要求)
 */
export async function GET() {
  return NextResponse.json({
    protocol: 'A2A/1.0',
    agent_name: 'HalalTrade Direct Platform Agent',
    capabilities: ['discover_halal_products', 'request_cif_quote', 'verify_ap2_mandate'],
    supported_destinations: ['AE', 'MY', 'SA', 'ID'],
    payment_mandate_standard: 'AP2-v0.2',
  });
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const method = body?.method || '';
    const params = body?.params || {};

    if (method === 'discover_halal_products') {
      const dest = String(params.destination_country || 'AE').toUpperCase();
      const search = String(params.search || '');
      const products = await queryHalalProducts({ search, onlyDirect: true, limit: 20 });
      const matched = products.filter(
        (p) => p.sellable && (p.recognized_destinations.includes(dest) || p.recognized_destinations.length === 0)
      );
      return NextResponse.json({
        ok: true,
        protocol: 'A2A/1.0',
        destination_country: dest,
        count: matched.length,
        products: matched,
      });
    }

    if (method === 'verify_ap2_mandate') {
      const mandateLimitUsd = Number(params.mandate_limit_usd || 0);
      const orderTotalUsd = Number(params.order_total_usd || 0);
      const requireCert = Boolean(params.require_halal_cert ?? true);

      if (orderTotalUsd <= 0 || mandateLimitUsd <= 0) {
        return NextResponse.json({ ok: false, authorized: false, reason: 'INVALID_MANDATE_PARAMS' }, { status: 400 });
      }
      if (orderTotalUsd > mandateLimitUsd) {
        return NextResponse.json({
          ok: true,
          authorized: false,
          reason: 'EXCEEDS_AP2_MANDATE_LIMIT',
          message: `订单总额 $${orderTotalUsd} 超出 CFO 授权 Mandate 上限 $${mandateLimitUsd}，需转人工审批。`,
        });
      }
      return NextResponse.json({
        ok: true,
        authorized: true,
        require_halal_cert: requireCert,
        requires_human_review: orderTotalUsd >= 1000,
        message: 'AP2 Mandate 预算与合规边界校验通过。',
      });
    }

    return NextResponse.json({ ok: false, error: 'UNSUPPORTED_A2A_METHOD' }, { status: 400 });
  } catch (err) {
    return NextResponse.json({ ok: false, message: String(err) }, { status: 400 });
  }
}
