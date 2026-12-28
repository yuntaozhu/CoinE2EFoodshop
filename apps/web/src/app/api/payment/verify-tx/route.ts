import { NextRequest, NextResponse } from 'next/server';
import { MorBusinessError, transitionMorOrder } from '@/lib/mor-engine';

const CONFLUX_RPC = process.env.CONFLUX_RPC_URL || 'https://evm.confluxrpc.com';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const txHash = String(body?.tx_hash || '').trim();
    const orderId = body?.order_id ? Number(body.order_id) : null;

    if (!/^0x[0-9a-fA-F]{64}$/.test(txHash)) {
      return NextResponse.json(
        { ok: false, code: 'INVALID_TX_HASH', message: '无效的 Conflux eSpace 交易哈希格式（需 0x + 64位十六进制）' },
        { status: 400 }
      );
    }

    const rpcRes = await fetch(CONFLUX_RPC, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'eth_getTransactionReceipt',
        params: [txHash],
      }),
    });
    const rpcData = await rpcRes.json();
    const receipt = rpcData?.result;

    if (!receipt) {
      return NextResponse.json(
        { ok: false, verified: false, code: 'TX_NOT_FOUND', message: '链上暂未查询到该交易收据或交易尚未上链确认' },
        { status: 404 }
      );
    }

    const success = receipt.status === '0x1';
    const blockNumber = parseInt(receipt.blockNumber || '0x0', 16);
    const explorerUrl = `https://evm.confluxscan.org/tx/${txHash}`;

    if (!success) {
      return NextResponse.json(
        { ok: false, verified: false, code: 'TX_REVERTED', message: '链上交易执行失败 (status != 0x1)', explorer_url: explorerUrl },
        { status: 400 }
      );
    }

    let updatedOrder = null;
    if (orderId) {
      updatedOrder = await transitionMorOrder({
        order_id: orderId,
        to_state: 'escrowed',
        actor_id: Number(body?.actor_id || 101),
        tx_hash: txHash,
      });
    }

    return NextResponse.json({
      ok: true,
      verified: true,
      network: 'conflux_espace',
      chain_id: 1030,
      tx_hash: txHash,
      block_number: blockNumber,
      explorer_url: explorerUrl,
      order: updatedOrder,
    });
  } catch (err) {
    if (err instanceof MorBusinessError) {
      return NextResponse.json({ ok: false, code: err.code, message: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ ok: false, message: String(err) }, { status: 500 });
  }
}
