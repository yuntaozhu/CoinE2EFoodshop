import { NextResponse } from 'next/server';

export async function GET() {
  return NextResponse.json({
    ok: true,
    service: 'halal-mor-api',
    runtime: 'nextjs-route-handler',
    site_id: 'halal',
    db_configured: Boolean(process.env.DATABASE_URL),
  });
}
