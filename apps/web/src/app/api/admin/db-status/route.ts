import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { getNeonSql } from '@/lib/db';

export async function GET() {
  const user = await getCurrentUser();
  if (!user || user.role !== 'admin') {
    return NextResponse.json({ ok: false, message: '仅限管理员查看数据库就绪状态' }, { status: 403 });
  }

  const sql = getNeonSql();
  if (!sql) {
    return NextResponse.json({
      ok: true,
      db_configured: false,
      schema_ready: false,
      message: '未配置 DATABASE_URL，当前运行在洁净内存演示模式',
    });
  }

  try {
    const prodCount = await sql`SELECT COUNT(*)::int AS cnt FROM tradeclaw_halal.products`;
    const orderCount = await sql`SELECT COUNT(*)::int AS cnt FROM tradeclaw_halal.mor_orders`;
    const userCount = await sql`SELECT COUNT(*)::int AS cnt FROM tradeclaw_shared.users`;

    return NextResponse.json({
      ok: true,
      db_configured: true,
      schema_ready: true,
      counts: {
        products: prodCount[0]?.cnt ?? 0,
        mor_orders: orderCount[0]?.cnt ?? 0,
        users: userCount[0]?.cnt ?? 0,
      },
    });
  } catch (err) {
    return NextResponse.json({
      ok: true,
      db_configured: true,
      schema_ready: false,
      message: 'Neon 数据库已连接，但尚未执行 db/schema.sql 建表脚本',
      error: String(err),
    });
  }
}
