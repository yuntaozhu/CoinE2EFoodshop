-- ============================================================================
-- HALAITRADE 清真食品跨境 B2B 平台数据库 Schema (PostgreSQL / Neon)
-- 双库逻辑隔离：halal 业务表 + shared 用户表
-- ============================================================================

CREATE SCHEMA IF NOT EXISTS tradeclaw_shared;
CREATE SCHEMA IF NOT EXISTS tradeclaw_halal;

-- 1. 共享用户表 (tradeclaw_shared.users)
CREATE TABLE IF NOT EXISTS tradeclaw_shared.users (
    id              SERIAL PRIMARY KEY,
    phone           VARCHAR(20) UNIQUE NOT NULL,
    password_hash   TEXT NOT NULL,
    role            VARCHAR(16) NOT NULL DEFAULT 'buyer' CHECK (role IN ('buyer', 'admin')),
    full_name       VARCHAR(120),
    country         VARCHAR(16) DEFAULT 'CN',
    company_name    VARCHAR(200),
    wallet_address  VARCHAR(64),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 企业多角色账户（借鉴 B2B 审批流：采购员询价 + 主管审批）
CREATE TABLE IF NOT EXISTS tradeclaw_shared.company_accounts (
    id              SERIAL PRIMARY KEY,
    company_name    VARCHAR(200) NOT NULL,
    country         VARCHAR(16) NOT NULL,
    monthly_limit_usd NUMERIC(14,2) DEFAULT 50000.00,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. 清真商品表 (tradeclaw_halal.products)
CREATE TABLE IF NOT EXISTS tradeclaw_halal.products (
    id                          SERIAL PRIMARY KEY,
    name                        VARCHAR(255) NOT NULL,
    brand                       VARCHAR(120),
    category                    VARCHAR(64) NOT NULL DEFAULT 'halal-food',
    category_name               VARCHAR(64),
    category_icon               VARCHAR(16) DEFAULT '🥩',
    price_usd                   NUMERIC(12,2) NOT NULL CHECK (price_usd >= 0.01 AND price_usd <= 1000000),
    floor_price_usd             NUMERIC(12,2),
    moq                         INTEGER NOT NULL DEFAULT 1,
    product_type                VARCHAR(32) NOT NULL DEFAULT 'marketplace' CHECK (product_type IN ('direct', 'marketplace')),
    halal_certified             BOOLEAN NOT NULL DEFAULT FALSE,
    halal_certifier             VARCHAR(120),
    halal_certificate_number    VARCHAR(120),
    halal_certificate_expiry    DATE,
    halal_certificate_file_url  TEXT,
    yellow_flag                 BOOLEAN NOT NULL DEFAULT TRUE,
    specs_json                  JSONB NOT NULL DEFAULT '{}'::jsonb,
    origin_country              VARCHAR(64),
    image_url                   TEXT,
    -- 仅后端内部溯源，API 响应必须剥离
    source                      VARCHAR(64),
    source_url                  TEXT,
    created_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. 目的港清真机构互认矩阵
CREATE TABLE IF NOT EXISTS tradeclaw_halal.halal_mutual_recognition (
    id                  SERIAL PRIMARY KEY,
    destination_country VARCHAR(16) NOT NULL, -- MY, ID, AE, SA, SG
    authority_name      VARCHAR(64) NOT NULL, -- JAKIM, BPJPH, ESMA, SFDA
    accepted_certifier  VARCHAR(120) NOT NULL,
    is_active           BOOLEAN NOT NULL DEFAULT TRUE,
    UNIQUE (destination_country, accepted_certifier)
);

-- 4. MoR 订单表 (tradeclaw_halal.mor_orders)
CREATE TABLE IF NOT EXISTS tradeclaw_halal.mor_orders (
    id                  SERIAL PRIMARY KEY,
    order_no            VARCHAR(40) UNIQUE NOT NULL,
    site_id             VARCHAR(32) NOT NULL DEFAULT 'halal' CHECK (site_id = 'halal'),
    order_type          VARCHAR(16) NOT NULL CHECK (order_type IN ('sale', 'purchase')),
    parent_order_id     INTEGER REFERENCES tradeclaw_halal.mor_orders(id),
    buyer_id            INTEGER REFERENCES tradeclaw_shared.users(id),
    supplier_id         INTEGER, -- 仅作供应链直发记录，不赋予登录权限
    supplier_name       VARCHAR(200),
    product_id          INTEGER REFERENCES tradeclaw_halal.products(id),
    quantity            INTEGER NOT NULL CHECK (quantity > 0),
    unit_price_usd      NUMERIC(12,2) NOT NULL,
    total_amount_usd    NUMERIC(14,2) NOT NULL,
    destination_country VARCHAR(16) DEFAULT 'AE',
    status              VARCHAR(32) NOT NULL DEFAULT 'inquiry',
    currency            VARCHAR(16) NOT NULL DEFAULT 'fiat_card' CHECK (currency IN ('fiat_card', 'cnh', 'usdt')),
    inspection_status   VARCHAR(32) DEFAULT 'pending',
    -- 链上托管字段（无 tx_hash 不得进入 escrowed/settled）
    escrow_address      VARCHAR(64),
    network             VARCHAR(32),
    contract_address    VARCHAR(64),
    token_address       VARCHAR(64),
    tx_hash             VARCHAR(128),
    block_number        BIGINT,
    explorer_url        TEXT,
    -- 双人审批约束
    created_by          INTEGER NOT NULL,
    approved_by         INTEGER,
    idempotency_key     VARCHAR(64) UNIQUE,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_purchase_has_parent CHECK (
        order_type <> 'purchase' OR parent_order_id IS NOT NULL
    )
);

-- 5. Transactional Outbox 表（保障状态迁移与异步通知 100% 幂等）
CREATE TABLE IF NOT EXISTS tradeclaw_halal.outbox_events (
    id              SERIAL PRIMARY KEY,
    aggregate_type  VARCHAR(64) NOT NULL,
    aggregate_id    VARCHAR(64) NOT NULL,
    event_type      VARCHAR(64) NOT NULL,
    payload         JSONB NOT NULL,
    processed       BOOLEAN NOT NULL DEFAULT FALSE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. AI 谈判日志表
CREATE TABLE IF NOT EXISTS tradeclaw_halal.negotiation_logs (
    id              SERIAL PRIMARY KEY,
    product_id      INTEGER REFERENCES tradeclaw_halal.products(id),
    buyer_id        INTEGER,
    rounds          INTEGER NOT NULL,
    target_price    NUMERIC(12,2),
    final_price     NUMERIC(12,2),
    deal_reached    BOOLEAN NOT NULL DEFAULT FALSE,
    messages_json   JSONB NOT NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. 全链路不可篡改审计日志
CREATE TABLE IF NOT EXISTS tradeclaw_halal.audit_logs (
    id              SERIAL PRIMARY KEY,
    actor_id        INTEGER,
    actor_role      VARCHAR(32),
    action          VARCHAR(64) NOT NULL,
    entity_type     VARCHAR(64) NOT NULL,
    entity_id       VARCHAR(64) NOT NULL,
    before_state    JSONB,
    after_state     JSONB,
    ip_address      VARCHAR(64),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_products_category ON tradeclaw_halal.products(category);
CREATE INDEX IF NOT EXISTS idx_mor_orders_status ON tradeclaw_halal.mor_orders(status);
CREATE INDEX IF NOT EXISTS idx_outbox_unprocessed ON tradeclaw_halal.outbox_events(processed) WHERE processed = FALSE;
