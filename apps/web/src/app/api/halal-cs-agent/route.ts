import { NextRequest, NextResponse } from 'next/server';

const KNOWLEDGE_BASE = [
  {
    keywords: ['清真', '认证', '证书', 'halal', '护照'],
    reply:
      'HALAITRADE 对所有在售直营商品实行“清真证书四要素”强校验（发证机构、证书编号、有效期、证书扫描件）及目的港互认矩阵核验。您可以在「清真护照」页面查看每一批货物的认证状态，缺证或临期不足 30 天会自动打黄旗预警且限制直接收款。',
  },
  {
    keywords: ['冷链', '物流', '多久', '验货', '3pl', '铅封'],
    reply:
      '平台采用 3PL 冷链验货仓履约（银川顺丰冷运、青岛怡之航保税冷库、外高桥/南沙冷库）：出厂铅封后到仓完成 8 项 MS1500 验货与 Serertu 洗柜隔离，再换冷链专柜发出。空运约 6-7 天、海运冷链约 12-16 天到达迪拜/巴生港，可在「物流控制台」查看实时温湿度与 GPS。',
  },
  {
    keywords: ['付款', '支付', 'usdt', '钱包', '合同'],
    reply:
      '平台采用 MoR 零库存直营模式，由 HALAITRADE 作为法律卖方与您签署电子合同。支持企业法币收款（TT/信用证/企业卡）及合规地区 Conflux eSpace USDT 托管，大额订单（≥$1000）及结算放款均须经过双人审批风控。',
  },
];

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const message = String(body?.message || '').toLowerCase();

    const matched = KNOWLEDGE_BASE.find((item) =>
      item.keywords.some((kw) => message.includes(kw))
    );

    return NextResponse.json({
      ok: true,
      reply:
        matched?.reply ||
        '您好，我是 HALAITRADE 清真跨境平台客服。您可以向我咨询「清真认证怎么看」「冷链多久到」「MoR 合同与付款方式」或「一键 AI 采购 CIF 报价」。',
      support_email: 'support@halaitrade.example',
    });
  } catch (err) {
    return NextResponse.json({ ok: false, message: String(err) }, { status: 400 });
  }
}
