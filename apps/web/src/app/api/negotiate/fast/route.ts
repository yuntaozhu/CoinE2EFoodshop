import { NextRequest, NextResponse } from 'next/server';

export interface NegotiationMessage {
  role: 'system' | 'buyer_agent' | 'platform_agent';
  speaker: string;
  content: string;
  offer?: {
    price: number;
    quantity: number;
  };
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const product = body?.product || {};
    const buyerPosition = body?.buyerPosition || {};
    const rounds = Math.min(Math.max(Number(body?.rounds || 2), 1), 5);

    const listPrice = Number(product.price_usd || 10);
    const floorPrice = Number(product.cost_price_usd || listPrice * 0.85);
    const moq = Number(product.moq || 1);
    const qty = Math.max(Number(buyerPosition.quantity || moq), moq);
    const targetPrice = Number(buyerPosition.targetPrice || listPrice * 0.85);
    const maxPrice = Number(buyerPosition.maxPrice || listPrice * 0.96);

    const messages: NegotiationMessage[] = [
      {
        role: 'system',
        speaker: 'HALAITRADE MoR Engine',
        content: `启动 AI 议价（${product.name || '清真商品'}），数量 ${qty}，平台底价保护已锁定。`,
      },
    ];

    let currentBuyerOffer = Number(Math.min(targetPrice, listPrice).toFixed(2));
    let currentPlatformOffer = listPrice;
    let dealReached = false;

    for (let r = 1; r <= rounds; r++) {
      messages.push({
        role: 'buyer_agent',
        speaker: '买家AGENT',
        content: `第 ${r} 轮：采购数量 ${qty}，买方希望按 $${currentBuyerOffer}/单位 成交（${buyerPosition.notes || '标准冷链交付'}）。`,
        offer: { price: currentBuyerOffer, quantity: qty },
      });

      const concession = Math.max(floorPrice, Number((listPrice - (listPrice - floorPrice) * (r / (rounds + 0.5))).toFixed(2)));
      currentPlatformOffer = concession;

      if (currentBuyerOffer >= floorPrice && currentBuyerOffer >= concession * 0.98) {
        dealReached = true;
        currentPlatformOffer = currentBuyerOffer;
        messages.push({
          role: 'platform_agent',
          speaker: '平台AGENT',
          content: `我是 HalalTrade Direct Platform Agent。结合 ${qty} 件批量与 3PL 冷链履约成本，同意以 $${currentPlatformOffer}/单位 达成意向成交价（未含自动付款，请人工确认）。`,
          offer: { price: currentPlatformOffer, quantity: qty },
        });
        break;
      }

      messages.push({
        role: 'platform_agent',
        speaker: '平台AGENT',
        content: `我是 HalalTrade Direct Platform Agent。该价格已接近清真直采底线，平台 MoR 可让步至 $${currentPlatformOffer}/单位（含 MS1500 验货保障）。`,
        offer: { price: currentPlatformOffer, quantity: qty },
      });

      currentBuyerOffer = Number(Math.min(maxPrice, (currentBuyerOffer + currentPlatformOffer) / 2).toFixed(2));
    }

    if (!dealReached && currentPlatformOffer <= maxPrice && currentPlatformOffer >= floorPrice) {
      dealReached = true;
    }

    messages.push({
      role: 'system',
      speaker: 'HALAITRADE MoR Engine',
      content: dealReached
        ? `议价达成一致：$${currentPlatformOffer}/单位 × ${qty}。请点击「确认成交」生成采购单并进入风控锁单。`
        : `双方暂未完全弥合价差，当前平台最优报价 $${currentPlatformOffer}/单位（不低于底价保护）。`,
      offer: { price: currentPlatformOffer, quantity: qty },
    });

    return NextResponse.json({
      ok: true,
      success: true,
      dealReached,
      messages,
      product: {
        name: product.name,
        price_usd: listPrice,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, success: false, error: 'NEGOTIATION_ERROR', message: String(err) },
      { status: 400 }
    );
  }
}
