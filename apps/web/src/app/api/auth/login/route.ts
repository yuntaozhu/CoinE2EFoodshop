import { NextRequest, NextResponse } from 'next/server';
import { getNeonSql } from '@/lib/db';
import { signAuthToken, verifyPassword } from '@/lib/auth';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const phone = String(body?.phone || '').replace(/\s+/g, '');
    const password = String(body?.password || '');

    if (!/^\+?[0-9]{7,15}$/.test(phone) || password.length < 6) {
      return NextResponse.json({ ok: false, message: '手机号或密码格式不正确' }, { status: 401 });
    }

    let user = {
      id: 1001,
      phone,
      role: 'buyer' as 'buyer' | 'admin',
      full_name: 'Halal Buyer',
      wallet_address: '0x71c9f08a3b2e4d1c9a6f01b2e3d4c5a6b7c8d9e0' as string | null,
    };

    const sql = getNeonSql();
    if (sql) {
      try {
        const rows = await sql`
          SELECT id, phone, password_hash, role, full_name, wallet_address
          FROM tradeclaw_shared.users
          WHERE phone = ${phone}
          LIMIT 1
        `;
        if (rows?.length) {
          const row = rows[0];
          if (!verifyPassword(password, String(row.password_hash))) {
            return NextResponse.json({ ok: false, message: '手机号或密码错误' }, { status: 401 });
          }
          user = {
            id: Number(row.id),
            phone: String(row.phone),
            role: row.role === 'admin' ? 'admin' : 'buyer',
            full_name: String(row.full_name || 'Halal Buyer'),
            wallet_address: row.wallet_address ? String(row.wallet_address) : null,
          };
        }
      } catch (dbErr) {
        console.warn('Neon login query fallback:', dbErr);
      }
    }

    const token = await signAuthToken({
      sub: String(user.id),
      phone: user.phone,
      role: user.role,
      wallet_address: user.wallet_address,
    });

    const res = NextResponse.json({ ok: true, user });
    res.cookies.set('auth-token', token, {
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
