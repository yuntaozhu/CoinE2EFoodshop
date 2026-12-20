import { NextRequest, NextResponse } from 'next/server';
import { getHalalProductById } from '@/lib/halal-data';

const ORIGIN_SUPPLIER_MAP: Record<string, string> = {
  宁夏: '宁夏盐池滩羊直供合作社',
  新疆: '天顺源清真肉类加工基地',
  内蒙古: '丝路驼铃乳业供应链',
  四川: '兰香坊清真调味品厂',
};

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const productId = body?.product_id;
    const quantity = Number(body?.quantity || 0);
    const unitPrice = Number(body?.unit_price || 0);

    const product = await getHalalProductById(productId);
    if (!product) {
      return NextResponse.json({ ok: false, message: '商品不存在' }, { status: 404 });
    }

    // 严禁绕过合规闸门：必须 direct AND halal_certified
    if (product.product_type !== 'direct' || !product.halal_certified || !product.sellable) {
      return NextResponse.json(
        {
          ok: false,
          code: 'COMPLIANCE_GATE_BLOCKED',
          message: '该商品未通过清真直营合规闸门（非 direct 或证书未补全），需转人工审核激活。',
        },
        { status: 400 }
      );
    }

    const originKey = Object.keys(ORIGIN_SUPPLIER_MAP).find((k) => product.origin_country.includes(k));
    const supplierName = body?.supplier_name || (originKey ? ORIGIN_SUPPLIER_MAP[originKey] : 'HALAITRADE 认证合作工厂');

    const order = {
      id: Math.floor(10000 + Math.random() * 90000),
      product_id: product.id,
      product_name: product.name,
      supplier_name: supplierName,
      quantity,
      unit_price: unitPrice,
      total_usd: Number((quantity * unitPrice).toFixed(2)),
      status: body?.status || 'pending_iot',
      created_at: new Date().toISOString(),
    };

    return NextResponse.json({ ok: true, order });
  } catch (err) {
    return NextResponse.json({ ok: false, message: String(err) }, { status: 400 });
  }
}
