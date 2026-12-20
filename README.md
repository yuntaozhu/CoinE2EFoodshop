# HALAITRADE — 清真食品跨境 B2B MoR 直营平台

面向全球清真食品采购商的 **MoR（Merchant of Record）零库存直营 + 3PL 冷链验货仓** 跨境交易平台，采用 **Vercel 优先云原生架构**（Next.js App Router + FastAPI + Neon Postgres）。

## 核心特性

- **清真合规强闸门（Sellable Gate）**：强制校验清真证书四要素（发证机构、证书编号、有效期、扫描件）、`< 30` 天临期黄旗预警（`yellow_flag`）及目的港官方互认矩阵（ESMA / JAKIM / SFDA / BPJPH）。
- **MoR 背靠背订单状态机**：10 态 + 2 终态严格白名单流转，支持 `sale` / `purchase` 背靠背关联、Transactional Outbox、大额（≥$1000）复核及双人审批结算/退款。
- **AI 双代理谈判 & Agentic Commerce**：`/api/negotiate/fast`（`buyer_agent` vs `platform_agent`，75s 超时保护）与 `/api/agent/a2a`（A2A 发现 + AP2 Mandate 预算护栏）。
- **3PL 冷链物流与报关控制台**：IoT 温湿度监控、6 家承运商比价、清真品类 HS 码自动报关、8 项 MS1500 验货与 Serertu 洗柜证明。
- **多语言与边缘合规**：支持中文 / EN / 阿拉伯语（`dir="rtl"`），Vercel Edge Middleware 基于 `x-vercel-ip-country` 拦截受制裁地区并控制加密支付显隐。

## 目录结构

```text
├── vercel.json            # Vercel Services (Next.js + FastAPI) 与 Cron 配置
├── db/
│   ├── schema.sql         # PostgreSQL (Neon) 双 Schema 建表脚本
│   └── seed.sql           # 洁净清真商品与目的港互认种子数据
├── apps/
│   ├── web/               # Next.js 15 App Router 前端与 BFF API
│   └── api/               # Python FastAPI MoR 状态机与合规闸门服务
└── HALAL_PLATFORM_PLAN.md # 完整架构方案与防御性工程规范
```

## 本地快速启动

### 1. 前端（Next.js `:3041`）
```bash
cd apps/web
npm install
npm run dev
```

### 2. 后端单元测试（FastAPI MoR & Halal Gate）
```bash
python -m unittest discover -s apps/api/tests -v
```

## 部署至 Vercel

1. 在 Neon（或 Vercel Marketplace）创建 PostgreSQL 数据库，并依次执行 `db/schema.sql` 与 `db/seed.sql`。
2. 推送代码至 GitHub 并在 Vercel 导入仓库（自动读取根目录 `vercel.json`）。
3. 在 Vercel Project Settings → Environment Variables 配置 `.env.example` 中列出的 `DATABASE_URL`、`JWT_SECRET` 等变量即可上线。
