import { NextRequest, NextResponse } from 'next/server';
import { getHalalProductById, queryHalalProducts } from '@/lib/halal-data';

const MCP_TOOLS = [
  {
    name: 'search_halal_products',
    description: 'Search verified Halal B2B food products with optional destination country mutual recognition filter (AE, MY, SA, ID).',
    inputSchema: {
      type: 'object',
      properties: {
        search: { type: 'string', description: 'Keyword e.g. 牛肉, 滩羊, 奶粉' },
        destination_country: { type: 'string', description: 'ISO 2-letter port country e.g. AE, MY, SA, ID' },
      },
    },
  },
  {
    name: 'calculate_cif_quote',
    description: 'Calculate transparent CIF (Cost, Insurance, Freight) quote for a verified Halal product.',
    inputSchema: {
      type: 'object',
      properties: {
        product_id: { type: 'number' },
        quantity: { type: 'number' },
        destination_country: { type: 'string' },
      },
      required: ['product_id', 'quantity'],
    },
  },
  {
    name: 'verify_ap2_mandate',
    description: 'Validate buyer CFO AP2 spending mandate limit and compliance flags before MoR order placement.',
    inputSchema: {
      type: 'object',
      properties: {
        mandate_limit_usd: { type: 'number' },
        order_total_usd: { type: 'number' },
      },
      required: ['mandate_limit_usd', 'order_total_usd'],
    },
  },
];

export async function GET() {
  return NextResponse.json({
    ok: true,
    protocol: 'MCP/2025-03-26',
    server: 'halaitrade-mcp-server',
    tools_count: MCP_TOOLS.length,
  });
}

export async function POST(request: NextRequest) {
  try {
    const rpc = await request.json();
    const id = rpc?.id ?? null;
    const method = String(rpc?.method || '');
    const params = rpc?.params || {};

    if (method === 'initialize') {
      return NextResponse.json({
        jsonrpc: '2.0',
        id,
        result: {
          protocolVersion: '2025-03-26',
          capabilities: { tools: {} },
          serverInfo: { name: 'halaitrade-mcp-server', version: '1.0.0' },
        },
      });
    }

    if (method === 'tools/list') {
      return NextResponse.json({
        jsonrpc: '2.0',
        id,
        result: { tools: MCP_TOOLS },
      });
    }

    if (method === 'tools/call') {
      const toolName = String(params?.name || '');
      const args = params?.arguments || {};

      if (toolName === 'search_halal_products') {
        const dest = args.destination_country ? String(args.destination_country).toUpperCase() : '';
        const list = await queryHalalProducts({ search: String(args.search || ''), onlyDirect: true, limit: 20 });
        const filtered = dest
          ? list.filter((p) => p.recognized_destinations.includes(dest) || p.recognized_destinations.length === 0)
          : list;
        return NextResponse.json({
          jsonrpc: '2.0',
          id,
          result: {
            content: [{ type: 'text', text: JSON.stringify({ count: filtered.length, products: filtered }) }],
          },
        });
      }

      if (toolName === 'calculate_cif_quote') {
        const product = await getHalalProductById(args.product_id);
        if (!product || !product.sellable) {
          return NextResponse.json({
            jsonrpc: '2.0',
            id,
            result: {
              isError: true,
              content: [{ type: 'text', text: 'Product not found or blocked by Halal sellable gate.' }],
            },
          });
        }
        const qty = Math.max(Number(args.quantity || product.moq), product.moq);
        const dest = String(args.destination_country || 'AE').toUpperCase();
        const fob = product.price_usd * qty;
        const freight = fob * (dest === 'AE' ? 0.12 : 0.08);
        const duty = fob * (dest === 'AE' ? 0.05 : 0.1);
        const margin = fob * 0.15;
        const cif = Number((fob + freight + duty + margin).toFixed(2));
        return NextResponse.json({
          jsonrpc: '2.0',
          id,
          result: {
            content: [
              {
                type: 'text',
                text: JSON.stringify({
                  product_id: product.id,
                  product_name: product.name,
                  destination: dest,
                  quantity: qty,
                  fob_usd: Number(fob.toFixed(2)),
                  freight_usd: Number(freight.toFixed(2)),
                  duty_usd: Number(duty.toFixed(2)),
                  margin_usd: Number(margin.toFixed(2)),
                  cif_total_usd: cif,
                }),
              },
            ],
          },
        });
      }

      if (toolName === 'verify_ap2_mandate') {
        const limit = Number(args.mandate_limit_usd || 0);
        const total = Number(args.order_total_usd || 0);
        const authorized = limit > 0 && total > 0 && total <= limit;
        return NextResponse.json({
          jsonrpc: '2.0',
          id,
          result: {
            content: [
              {
                type: 'text',
                text: JSON.stringify({
                  authorized,
                  requires_human_review: total >= 1000,
                  mandate_limit_usd: limit,
                  order_total_usd: total,
                }),
              },
            ],
          },
        });
      }

      return NextResponse.json({
        jsonrpc: '2.0',
        id,
        error: { code: -32601, message: `Unknown tool: ${toolName}` },
      });
    }

    return NextResponse.json({
      jsonrpc: '2.0',
      id,
      error: { code: -32601, message: `Unsupported MCP method: ${method}` },
    });
  } catch (err) {
    return NextResponse.json(
      { jsonrpc: '2.0', id: null, error: { code: -32700, message: String(err) } },
      { status: 400 }
    );
  }
}
