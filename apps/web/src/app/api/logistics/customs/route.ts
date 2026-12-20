import { NextRequest, NextResponse } from 'next/server';

const HALAL_HS_CATALOG: Record<string, { hs_code: string; duty_rate: string; label: string }> = {
  beef: { hs_code: '0201.30', duty_rate: '12%', label: '清真冷冻/冰鲜牛肉' },
  mutton: { hs_code: '0204.43', duty_rate: '15%', label: '清真冷冻羊肉' },
  poultry: { hs_code: '0207.14', duty_rate: '10%', label: '清真冷冻禽肉' },
  dairy: { hs_code: '0402.10', duty_rate: '10%', label: '清真乳制品/驼奶粉' },
  spices: { hs_code: '0910.99', duty_rate: '5%', label: '清真复合香辛料' },
  beverages: { hs_code: '2202.10', duty_rate: '5%', label: '清真饮品' },
  snacks: { hs_code: '1905.90', duty_rate: '15%', label: '清真休闲零食' },
  frozen: { hs_code: '1602.50', duty_rate: '12%', label: '清真调理冷冻食品' },
  canned: { hs_code: '1602.50', duty_rate: '15%', label: '清真罐装肉制品' },
};

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const category = (searchParams.get('category') || 'beef').toLowerCase();
  const item = HALAL_HS_CATALOG[category] || HALAL_HS_CATALOG.beef;
  return NextResponse.json({ ok: true, category, ...item });
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const category = String(body?.category || 'beef').toLowerCase();
    const destination = String(body?.destination || 'AE').toUpperCase();
    const valueUsd = Number(body?.value_usd || 1000);
    const item = HALAL_HS_CATALOG[category] || HALAL_HS_CATALOG.beef;

    return NextResponse.json({
      ok: true,
      declaration: {
        declaration_no: `DEC-${destination}-${Date.now().toString().slice(-6)}`,
        product_name: body?.product_name || item.label,
        hs_code: item.hs_code,
        estimated_duty_rate: item.duty_rate,
        destination,
        declared_value_usd: valueUsd,
        documents: [
          'Commercial Invoice (MoR 法律卖方商业发票)',
          'Packing List (装箱单)',
          'Halal Certificate (官方清真认证及编号)',
          'Health & Veterinary Certificate (动物检疫/卫生证)',
          'Certificate of Origin (原产地证明)',
          'Bill of Lading / Cold-Chain Log (海运提单与冷链温控记录)',
        ],
      },
    });
  } catch (err) {
    return NextResponse.json({ ok: false, message: String(err) }, { status: 400 });
  }
}
