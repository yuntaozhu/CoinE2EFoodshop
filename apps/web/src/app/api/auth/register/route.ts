import { randomBytes } from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getNeonSql } from '@/lib/db';
import { hashPassword, signAuthToken } from '@/lib/auth';

function generateWalletAddress(): string {
  return '0x' + randomBytes(20).toString('hex');
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const phone = String(body?.phone || '').replace(/\s+/g, '');
    const password = String(body?.password || '');
    const role = body?.role === 'admin' ? 'admin' : 'buyer';
    const fullName = String(body?.full_name || '清真采购商');
    const country = String(body?.country || 'CN');

    if (!/^\+?[0-9]{7,15}$/.test(phone)) {
      return NextResponse.json(
        { ok: false, error: 'INVALID_PHONE', message: '手机号格式不正确（需 7-15 位数字，可带 + 号）' },
        { status: 400 }
      );
    }
    if (password.length < 6) {
      return NextResponse.json(
        { ok: false, error: 'WEAK_PASSWORD', message: '密码至少需要 6 位字符' },
        { status: 400 }
      );
    }

    const walletAddress = role === 'buyer' ? generateWalletAddress() : body?.wallet_address || null;
    const passwordHash = hashPassword(password);

    let userId = Math.floor(1000 + Math.random() * 9000);
    const sql = getNeonSql();
    if (sql) {
      try {
        const rows = await sql`
          INSERT INTO tradeclaw_shared.users (phone, password_hash, role, full_name, country, wallet_address)
          VALUES (${phone}, ${passwordHash}, ${role}, ${fullName}, ${country}, ${walletAddress})
          ON CONFLICT (phone) DO UPDATE
            SET full_name = EXCLUDED.full_name,
                password_hash = EXCLUDED.password_hash
          RETURNING id, wallet_address
        `;
        if (rows?.[0]?.id) {
          userId = Number(rows[0].id);
        }
      } catch (dbErr) {
        console.warn('Neon user insert fallback:', dbErr);
      }
    }

    const token = await signAuthToken({
      sub: String(userId),
      phone,
      role,
      wallet_address: walletAddress,
    });

    const user = {
      id: userId,
      phone,
      role,
      full_name: fullName,
      country,
      wallet_address: walletAddress,
    };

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
