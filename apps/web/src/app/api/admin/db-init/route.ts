import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { getNeonSql } from '@/lib/db';

export async function POST() {
  const user = await getCurrentUser();
  if (!user || user.role !== 'admin') {
    return NextResponse.json({ ok: false, message: '仅限管理员执行数据库初始化' }, { status: 403 });
  }

  const sql = getNeonSql();
  if (!sql) {
    return NextResponse.json({ ok: false, message: '未检测到 DATABASE_URL' }, { status: 400 });
  }

  try {
    await sql`CREATE SCHEMA IF NOT EXISTS tradeclaw_shared`;
    await sql`CREATE SCHEMA IF NOT EXISTS tradeclaw_halal`;

    await sql`
      CREATE TABLE IF NOT EXISTS tradeclaw_shared.users (
        id SERIAL PRIMARY KEY,
        phone VARCHAR(20) UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        role VARCHAR(16) NOT NULL DEFAULT 'buyer',
        full_name VARCHAR(120),
        country VARCHAR(16) DEFAULT 'CN',
        company_name VARCHAR(200),
        wallet_address VARCHAR(64),
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;

    await sql`
      CREATE TABLE IF NOT EXISTS tradeclaw_halal.products (
        id SERIAL PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        brand VARCHAR(120),
        category VARCHAR(64) NOT NULL DEFAULT 'halal-food',
        category_name VARCHAR(64),
        category_icon VARCHAR(16) DEFAULT '🥩',
        price_usd NUMERIC(12,2) NOT NULL,
        floor_price_usd NUMERIC(12,2),
        moq INTEGER NOT NULL DEFAULT 1,
        product_type VARCHAR(32) NOT NULL DEFAULT 'marketplace',
        halal_certified BOOLEAN NOT NULL DEFAULT FALSE,
        halal_certifier VARCHAR(120),
        halal_certificate_number VARCHAR(120),
        halal_certificate_expiry DATE,
        halal_certificate_file_url TEXT,
        yellow_flag BOOLEAN NOT NULL DEFAULT TRUE,
        specs_json JSONB NOT NULL DEFAULT '{}'::jsonb,
        origin_country VARCHAR(64),
        image_url TEXT,
        source VARCHAR(64),
        source_url TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;

    await sql`
      CREATE TABLE IF NOT EXISTS tradeclaw_halal.mor_orders (
        id SERIAL PRIMARY KEY,
        order_no VARCHAR(40) UNIQUE NOT NULL,
        site_id VARCHAR(32) NOT NULL DEFAULT 'halal',
        order_type VARCHAR(16) NOT NULL,
        parent_order_id INTEGER,
        buyer_id INTEGER,
        supplier_id INTEGER,
        supplier_name VARCHAR(200),
        product_id INTEGER,
        quantity INTEGER NOT NULL,
        unit_price_usd NUMERIC(12,2) NOT NULL,
        total_amount_usd NUMERIC(14,2) NOT NULL,
        destination_country VARCHAR(16) DEFAULT 'AE',
        status VARCHAR(32) NOT NULL DEFAULT 'inquiry',
        currency VARCHAR(16) NOT NULL DEFAULT 'fiat_card',
        inspection_status VARCHAR(32) DEFAULT 'pending',
        escrow_address VARCHAR(64),
        network VARCHAR(32),
        contract_address VARCHAR(64),
        token_address VARCHAR(64),
        tx_hash VARCHAR(128),
        block_number BIGINT,
        explorer_url TEXT,
        created_by INTEGER NOT NULL,
        approved_by INTEGER,
        idempotency_key VARCHAR(64) UNIQUE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;

    await sql`
      CREATE TABLE IF NOT EXISTS tradeclaw_halal.outbox_events (
        id SERIAL PRIMARY KEY,
        aggregate_type VARCHAR(64) NOT NULL,
        aggregate_id VARCHAR(64) NOT NULL,
        event_type VARCHAR(64) NOT NULL,
        payload JSONB NOT NULL,
        processed BOOLEAN NOT NULL DEFAULT FALSE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;

    await sql`
      CREATE TABLE IF NOT EXISTS tradeclaw_halal.negotiation_logs (
        id SERIAL PRIMARY KEY,
        product_id INTEGER,
        buyer_id INTEGER,
        rounds INTEGER NOT NULL,
        target_price NUMERIC(12,2),
        final_price NUMERIC(12,2),
        deal_reached BOOLEAN NOT NULL DEFAULT FALSE,
        messages_json JSONB NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;

    await sql`
      CREATE TABLE IF NOT EXISTS tradeclaw_halal.audit_logs (
        id SERIAL PRIMARY KEY,
        actor_id INTEGER,
        actor_role VARCHAR(32),
        action VARCHAR(64) NOT NULL,
        entity_type VARCHAR(64) NOT NULL,
        entity_id VARCHAR(64) NOT NULL,
        before_state JSONB,
        after_state JSONB,
        ip_address VARCHAR(64),
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;

    const existing = await sql`SELECT COUNT(*)::int AS cnt FROM tradeclaw_halal.products`;
    if (Number(existing[0]?.cnt || 0) === 0) {
      await sql`
        INSERT INTO tradeclaw_halal.products (
          name, brand, category, category_name, category_icon,
          price_usd, floor_price_usd, moq, product_type,
          halal_certified, halal_certifier, halal_certificate_number,
          halal_certificate_expiry, halal_certificate_file_url,
          yellow_flag, specs_json, origin_country, image_url
        ) VALUES
        (
          '清真冷冻盐池滩羊分割肉（带骨羊排）', '盐池牧场', 'halal-food', '清真肉类', '🥩',
          12.80, 11.20, 500, 'direct',
          TRUE, '宁夏伊协清真认证中心', 'NX-HALAL-2026-0881',
          '2027-06-30', 'https://blob.halaitrade.example/certs/nx-2026-0881.pdf',
          FALSE, '{"净重":"10kg/箱","储藏温度":"-18°C","保质期":"12个月","宰杀方式":"阿訇手工诵经宰杀"}'::jsonb,
          '中国宁夏', 'https://images.unsplash.com/photo-1603048297172-c92544798d5a?w=640&q=80'
        ),
        (
          '清真精选冷冻去骨牛肉（牛腩/上脑）', '天顺源清真', 'halal-food', '清真肉类', '🥩',
          9.50, 8.40, 1000, 'direct',
          TRUE, 'JAKIM Malaysia', 'MY-JAKIM-2026-3412',
          '2027-09-15', 'https://blob.halaitrade.example/certs/jakim-3412.pdf',
          FALSE, '{"净重":"20kg/箱","储藏温度":"-18°C","脂肪含量":"<15%","清真等级":"MS1500出口级"}'::jsonb,
          '中国新疆', 'https://images.unsplash.com/photo-1588168333986-5078d3ae3976?w=640&q=80'
        ),
        (
          '清真全脂高钙速溶驼奶粉（出口装）', '丝路驼铃', 'halal-food', '乳制品', '🧀',
          24.00, 20.50, 200, 'direct',
          TRUE, '宁夏伊协清真认证中心', 'NX-HALAL-2026-1102',
          '2027-11-20', 'https://blob.halaitrade.example/certs/nx-1102.pdf',
          FALSE, '{"规格":"400g/罐 × 12罐/箱","蛋白质":"≥22g/100g","保质期":"24个月"}'::jsonb,
          '中国内蒙古', 'https://images.unsplash.com/photo-1563636619-e9143da7973b?w=640&q=80'
        ),
        (
          '清真复合牛肉干零食礼盒（待补证示例）', '草原风味', 'halal-food', '清真零食', '🍪',
          6.20, 5.50, 300, 'marketplace',
          FALSE, NULL, NULL,
          NULL, NULL,
          TRUE, '{"规格":"250g/袋","口味":"原味/孜然","halal_assess":"halal-word-no-cert-detail"}'::jsonb,
          '中国甘肃', 'https://images.unsplash.com/photo-1599487488170-d11ec9c172f0?w=640&q=80'
        ),
        (
          '清真出口级复合香辛料与牛油火锅底料', '兰香坊', 'halal-food', '调味品', '🌶️',
          4.80, 4.10, 500, 'direct',
          TRUE, 'MUI / BPJPH Indonesia', 'ID-BPJPH-2026-5509',
          '2027-03-01', 'https://blob.halaitrade.example/certs/bpjph-5509.pdf',
          FALSE, '{"规格":"500g/袋","配料":"纯牛油、花椒、八角、辣椒","保质期":"18个月"}'::jsonb,
          '中国四川', 'https://images.unsplash.com/photo-1596040033229-a9821ebd058d?w=640&q=80'
        )
      `;
    }

    const counts = await sql`SELECT COUNT(*)::int AS cnt FROM tradeclaw_halal.products`;
    return NextResponse.json({
      ok: true,
      schema_ready: true,
      products_count: counts[0]?.cnt ?? 0,
      message: 'Neon 数据库 Schema 与清真种子数据初始化成功',
    });
  } catch (err) {
    return NextResponse.json({ ok: false, message: String(err) }, { status: 500 });
  }
}
