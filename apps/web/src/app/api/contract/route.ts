import { NextRequest, NextResponse } from 'next/server';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const action = body?.action || 'generate';
    const contractNo = body?.contract_no || `HT-CON-${Date.now().toString().slice(-6)}`;

    if (action === 'sign') {
      return NextResponse.json({
        ok: true,
        contract: {
          contract_no: contractNo,
          status: 'EFFECTIVE',
          buyer_signed_at: new Date().toISOString(),
          platform_mor_signed_at: new Date().toISOString(),
          seller_entity: 'HALAITRADE MoR Direct Platform',
        },
      });
    }

    return NextResponse.json({
      ok: true,
      contract: {
        contract_no: contractNo,
        status: 'DRAFT_GENERATED',
        seller_entity: 'HALAITRADE MoR Direct Platform (Legal Seller)',
        buyer_name: body?.buyer_name || 'Global Halal Importer LLC',
        product_name: body?.product_name || '清真冷冻盐池滩羊分割肉',
        total_usd: Number(body?.total_usd || 6400),
        incoterms: body?.incoterms || 'CIF Dubai (Jebel Ali)',
        halal_clause: '卖方保证所供货物具备有效官方清真证书，并在 3PL 验货仓完成 MS1500 8项检验与防混装隔离。',
      },
    });
  } catch (err) {
    return NextResponse.json({ ok: false, message: String(err) }, { status: 400 });
  }
}
