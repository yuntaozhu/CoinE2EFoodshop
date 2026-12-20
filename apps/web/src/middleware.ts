import { NextRequest, NextResponse } from 'next/server';

const SANCTIONED_COUNTRIES = new Set(['IR', 'KP', 'SY']);

export function middleware(request: NextRequest) {
  const country = (request.headers.get('x-vercel-ip-country') || 'US').toUpperCase();

  // 受制裁地区禁止下单与支付接口
  if (SANCTIONED_COUNTRIES.has(country) && request.nextUrl.pathname.startsWith('/api/orders')) {
    return NextResponse.json(
      { ok: false, error: 'COMPLIANCE_BLOCKED', message: '该地区受合规限制，无法创建订单。' },
      { status: 403 }
    );
  }

  const response = NextResponse.next();
  // 中国大陆 IP 自动隐藏加密货币支付入口（DOM 层移除依据）
  response.headers.set('x-hide-crypto', country === 'CN' ? '1' : '0');
  response.headers.set('x-geo-country', country);
  return response;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
