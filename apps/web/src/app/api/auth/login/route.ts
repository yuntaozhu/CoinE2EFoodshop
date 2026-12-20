import { NextRequest, NextResponse } from 'next/server';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const phone = String(body?.phone || '').replace(/\s+/g, '');
    const password = String(body?.password || '');

    if (!/^\+?[0-9]{7,15}$/.test(phone) || password.length < 6) {
      return NextResponse.json(
        { ok: false, message: '手机号或密码格式不正确' },
        { status: 401 }
      );
    }

    const user = {
      id: 1001,
      phone,
      role: 'buyer',
      full_name: 'Halal Buyer',
      wallet_address: '0x71c9f08a3b2e4d1c9a6f01b2e3d4c5a6b7c8d9e0',
    };

    const res = NextResponse.json({ ok: true, user });
    res.cookies.set('auth-token', `halal_${user.id}_buyer`, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 7,
    });
    return res;
  } catch (err) {
    return NextResponse.json({ ok: false, message: String(err) }, { status: 400 });
  }
}
