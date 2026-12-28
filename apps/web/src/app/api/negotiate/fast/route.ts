import { NextRequest, NextResponse } from 'next/server';
import { getNeonSql } from '@/lib/db';
import { checkRateLimit } from '@/lib/rate-limit';
import { recordMetric } from '@/lib/metrics';

export interface NegotiationMessage {
  role: 'system' | 'buyer_agent' | 'platform_agent';
  speaker: string;
  content: string;
  offer?: {
    price: number;
    quantity: number;
  };
}

async function generateLlmArgument(params: {
  role: 'buyer_agent' | 'platform_agent';
  productName: string;
  price: number;
  qty: number;
  round: number;
  notes: string;
}): Promise<string | null> {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) return null;

  const systemPrompt =
    params.role === 'platform_agent'
      ? 'You are HalalTrade Direct Platform Agent (MoR legal seller). Reply concisely in Chinese (under 60 words), defending MS1500 cold-chain quality and halal certification value. Never confirm payment or sign contracts.'
      : 'You are a B2B Halal food buyer procurement agent. Reply concisely in Chinese (under 50 words) negotiating for volume discount.';

  const userPrompt = `商品: ${params.productName}, 第${params.round}轮报价: $${params.price}/单位, 数量: ${params.qty}, 备注: ${params.notes}`;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': process.env.NEXT_PUBLIC_SITE_URL || 'https://coin-e2-e-foodshop-4r1j.vercel.app',
        'X-Title': 'HALAITRADE',
      },
      body: JSON.stringify({
        model: process.env.NEGOTIATE_MODEL || 'openai/gpt-4o-mini',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        max_tokens: 120,
        temperature: 0.4,
      }),
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    const data = await res.json();
    const text = data?.choices?.[0]?.message?.content;
    return typeof text === 'string' && text.trim() ? text.trim() : null;
  } catch {
    return null;
  }
}

export async function POST(request: NextRequest) {
  const clientIp = request.headers.get('x-forwarded-for') || 'unknown';
  const rl = checkRateLimit(`neg:${clientIp}`, 15, 60_000);
  if (!rl.allowed) {
    recordMetric('negotiate_rate_limited', { ip: clientIp });
    return NextResponse.json(
      { ok: false, error: 'RATE_LIMITED', message: '请求过于频繁，请 1 分钟后再试' },
      { status: 429 }
    );
  }

  try {
    const body = await request.json();
    const product = body?.product || {};
    const buyerPosition = body?.buyerPosition || {};
    const rounds = Math.min(Math.max(Number(body?.rounds || 2), 1), 5);

    const listPrice = Number(product.price_usd || 10);
    // 代码层硬护栏：绝不允许任何报价低于 floorPrice，且数量 >= moq
    const floorPrice = Number(product.cost_price_usd || listPrice * 0.85);
    const moq = Number(product.moq || 1);
    const qty = Math.max(Number(buyerPosition.quantity || moq), moq);
    const targetPrice = Number(buyerPosition.targetPrice || listPrice * 0.85);
    const maxPrice = Number(buyerPosition.maxPrice || listPrice * 0.96);
    const notes = String(buyerPosition.notes || '标准冷链交付');

    const messages: NegotiationMessage[] = [
      {
        role: 'system',
        speaker: 'HALAITRADE MoR Engine',
        content: `启动 AI 议价（${product.name || '清真商品'}），数量 ${qty}，底价护栏 $${floorPrice.toFixed(2)} 已锁定。`,
      },
    ];

    let currentBuyerOffer = Number(Math.min(targetPrice, listPrice).toFixed(2));
    let currentPlatformOffer = listPrice;
    let dealReached = false;

    for (let r = 1; r <= rounds; r++) {
      const buyerSpeech =
        (await generateLlmArgument({
          role: 'buyer_agent',
          productName: String(product.name || '清真商品'),
          price: currentBuyerOffer,
          qty,
          round: r,
          notes,
        })) ||
        `第 ${r} 轮：采购数量 ${qty}，买方希望按 $${currentBuyerOffer}/单位 成交（${notes}）。`;

      messages.push({
        role: 'buyer_agent',
        speaker: '买家AGENT',
        content: buyerSpeech,
        offer: { price: currentBuyerOffer, quantity: qty },
      });

      const concession = Math.max(
        floorPrice,
        Number((listPrice - (listPrice - floorPrice) * (r / (rounds + 0.5))).toFixed(2))
      );
      currentPlatformOffer = concession;

      if (currentBuyerOffer >= floorPrice && currentBuyerOffer >= concession * 0.98) {
        dealReached = true;
        currentPlatformOffer = Math.max(floorPrice, currentBuyerOffer);
        const platformSpeech =
          (await generateLlmArgument({
            role: 'platform_agent',
            productName: String(product.name || '清真商品'),
            price: currentPlatformOffer,
            qty,
            round: r,
            notes,
          })) ||
          `我是 HalalTrade Direct Platform Agent。结合 ${qty} 件批量与 3PL 冷链履约成本，同意以 $${currentPlatformOffer}/单位 达成意向成交价（未含自动付款，请人工确认）。`;

        messages.push({
          role: 'platform_agent',
          speaker: '平台AGENT',
          content: platformSpeech,
          offer: { price: currentPlatformOffer, quantity: qty },
        });
        break;
      }

      const platformSpeech =
        (await generateLlmArgument({
          role: 'platform_agent',
          productName: String(product.name || '清真商品'),
          price: currentPlatformOffer,
          qty,
          round: r,
          notes,
        })) ||
        `我是 HalalTrade Direct Platform Agent。该价格已接近清真直采底线，平台 MoR 可让步至 $${currentPlatformOffer}/单位（含 MS1500 验货保障）。`;

      messages.push({
        role: 'platform_agent',
        speaker: '平台AGENT',
        content: platformSpeech,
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

    const sql = getNeonSql();
    if (sql) {
      try {
        await sql`
          INSERT INTO tradeclaw_halal.negotiation_logs (rounds, target_price, final_price, deal_reached, messages_json)
          VALUES (${rounds}, ${targetPrice}, ${currentPlatformOffer}, ${dealReached}, ${JSON.stringify(messages)}::jsonb)
        `;
      } catch (dbErr) {
        console.warn('Neon negotiation_logs fallback:', dbErr);
      }
    }

    recordMetric('negotiate_completed', {
      deal_reached: dealReached,
      rounds,
      llm_enabled: Boolean(process.env.OPENROUTER_API_KEY),
    });

    return NextResponse.json({
      ok: true,
      success: true,
      llm_enabled: Boolean(process.env.OPENROUTER_API_KEY),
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
