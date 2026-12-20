# 清真食品（HALAITRADE）跨境 B2B 交易平台构建方案

> **文档定位**：本方案基于 HALAITRADE 业务模型与防御性工程实践（Harness Engineering）整理完善，旨在从零构建一个**数据洁净、合规可信、抗回归**的伊斯兰（清真）食品跨境 B2B 交易平台。

---

## 目录

1. [项目定位与核心商业模式](#1-项目定位与核心商业模式)
2. [系统总体技术架构](#2-系统总体技术架构)
3. [核心数据库 Schema 设计](#3-核心数据库-schema-设计)
4. [核心业务模块与 API 契约](#4-核心业务模块与-api-契约)
5. [站点页面地图与视觉规范](#5-站点页面地图与视觉规范)
6. [防御性工程治理（Harness 规范）](#6-防御性工程治理harness-规范)
7. [分阶段实施路线图与验收标准](#7-分阶段实施路线图与验收标准)
8. [GitHub 同类开源项目对标分析与架构优化](#8-github-同类开源项目对标分析与架构优化)
9. [Vercel 优先部署架构与基础设施映射](#9-vercel-优先部署架构与基础设施映射)

---

## 1. 项目定位与核心商业模式

### 1.1 平台定位
面向全球清真食品采购商的 **B2B 跨境直营交易平台**。平台以 **MoR（Merchant of Record，记录商户）** 身份运作，结合 **AI 双代理议价**、**清真合规强闸门** 与 **3PL 冷链验货仓**，解决传统跨境清真贸易中“假证泛滥、链路不透明、冷链断链、资金无托管”的四大痛点。

### 1.2 核心商业模式：MoR 零库存直营 + 3PL 验货仓
- **平台即卖方（MoR）**：
  - 对海外买家：平台作为法律卖方签约、报价、开具电子合同与收款（生成 `sale` 销售单）。
  - 对源头工厂：平台作为采购方背靠背向清真工厂下达采购单（生成 `purchase` 采购单，强制绑定 `parent_order_id`）。
  - **砍掉 Seller 后台**：供应商不注册平台账号、不登录系统、无管理权限，仅作为后台供应链直发档案存在，从根源消除多边撮合下的跳单、越权与资质篡改风险。
- **3PL 第三方冷链验货仓**：
  - 遵循 **「过手不留库存，过手必验品质」** 原则，平台不自建重资产冷库。
  - 核心控制点：出厂铅封与拍照上传 → 3PL 中转仓 **8 项 MS1500 清真标准验货**（证书/包装/感官不符一票否决）→ 平台指定冷链柜换柜并加注新铅封 → IoT 温湿度/GPS/门禁全程监控 → 目的港二次验货。

### 1.3 端到端业务流转

```mermaid
flowchart TD
    A["全球买家获客 (/blog SEO / 搜索)"] --> B["手机号注册 + 自动生成钱包"]
    B --> C["选品 / 一句话 AI 采购 (/search, /ai-procure)"]
    C --> D{"清真合规闸门 (sellable_check)"}
    D -- "sellable=false (缺证/临期)" --> D1["仅允许索取文件 / 登记采购意向"]
    D -- "sellable=true (四要素齐全)" --> E["AI 双代理谈判 (buyer_agent vs platform_agent)"]
    E --> F["确认成交 & 电子合同 (/contract)"]
    F --> G["MoR 锁单 & 资金托管 (USDT / 法币)"]
    G --> H["平台向工厂下背靠背采购单 (/api/procurement)"]
    H --> I["出厂铅封 -> 3PL 8项 MS1500 验货"]
    I -- "验货失败" --> J["自动转争议 + 双人审批先行退款"]
    I -- "验货通过" --> K["冷链换柜 + IoT 监控 (/logistics)"]
    K --> L["买家签收 -> 双人审批结算放款 (settled)"]
```

### 1.4 洁净独立启动原则（避坑声明）
为避免历史工程的遗留污染，本项目从第一天起执行严格隔离：
1. **代码与库隔离**：独立 Git 仓库与独立数据库，绝不混用 IT 硬件/汽配等其他品类的代码片段、暗黑风样式或死端口依赖。
2. **绝不泄露内部采购来源**：前端任何接口与页面严禁出现外部平台抓取来源（如 `1688`、`external_unverified`、`source_url` 等字样）。

---

## 2. 系统总体技术架构

### 2.1 技术栈选型

| 层级 | 技术选型 | 关键说明 |
| :--- | :--- | :--- |
| **前端框架** | Next.js 15/16 (App Router) + TypeScript | 动态路由 `params` 为 `Promise`，页面与 `generateMetadata` 须使用 `async` + `await params`；Server Components 优先 |
| **样式与国际化** | Tailwind CSS + i18n (EN / ZH / AR / FA) | 翡翠绿浅色主题；阿拉伯语、波斯语原生支持 `dir="rtl"` 布局 |
| **BFF / API 代理** | Next.js Route Handlers (`/api/*`) | 负责鉴权透传、字段脱敏、前端参数化直查与 AI 谈判编排 |
| **核心业务后端** | Python FastAPI (`:8000`) | 承载 MoR 订单状态机、合规闸门、3PL 物流/报关/验货逻辑、自动化任务 |
| **数据库** | PostgreSQL（双库隔离） | `tradeclaw_halal`（清真商品、MoR 订单、物流、审计）+ `tradeclaw_shared`（统一用户与钱包） |
| **链上与支付** | Conflux eSpace (EVM, Chain ID `1030`) | 支持链上 USDT 托管 + 法币卡/CNH 双轨；支持自闭环支付平滑切换至第三方支付网关（如 Alchemy Pay） |

### 2.2 双库隔离与服务边界
- **`tradeclaw_halal`**：所有清真商品（`products`）、采购单（`procurement_orders`）、MoR 订单（`mor_orders`）、谈判记录（`negotiation_logs`）、审计日志（`audit_logs`）均落在此库。
- **`tradeclaw_shared`**：仅存放跨站点通用用户表（`users`），通过 JWT Cookie（`auth-token`，`httpOnly`）鉴权。
- **单向依赖**：前端严禁直连数据库客户端；所有 SQL 操作必须通过 Next.js 服务端连接池（`getHalalPool()`）或 FastAPI ORM/驱动执行参数化查询。

---

## 3. 核心数据库 Schema 设计

### 3.1 清真商品表 (`tradeclaw_halal.products`)

| 字段名 | 类型 | 约束 / 说明 |
| :--- | :--- | :--- |
| `id` | `SERIAL PRIMARY KEY` | 自增数字 ID（前端比对须显式转 `String`） |
| `name` | `VARCHAR(255) NOT NULL` | 商品名称（严禁包含爬虫分页如 `第N页`） |
| `brand` | `VARCHAR(120)` | 品牌名（多语言下不翻译品牌） |
| `category` | `VARCHAR(64)` | 品类标识（如 `halal-food` / 细分标签） |
| `price_usd` | `NUMERIC(12,2) NOT NULL` | **全站统一美元报价字段**（范围校验 `0.01 ~ 1,000,000`） |
| `floor_price_usd` | `NUMERIC(12,2)` | AI 谈判最低底价 |
| `moq` | `INTEGER DEFAULT 1` | 最小起订量 |
| `product_type` | `VARCHAR(32)` | `direct`（自营可售） / `marketplace`（待核验） |
| `halal_certified` | `BOOLEAN DEFAULT FALSE` | 是否具备清真认证 |
| `halal_certifier` | `VARCHAR(120)` | **四要素之一**：发证机构（如 JAKIM / MUI / 地方伊协） |
| `halal_certificate_number` | `VARCHAR(120)` | **四要素之二**：证书编号（缺证严禁伪填） |
| `halal_certificate_expiry` | `DATE` | **四要素之三**：证书到期日 |
| `halal_certificate_file_url` | `TEXT` | **四要素之四**：证书扫描件/PDF 地址 |
| `yellow_flag` | `BOOLEAN DEFAULT TRUE` | 缺四要素或距到期 `< 30` 天自动为 `true` |
| `specs_json` | `JSONB` | 规格参数（展示前须过滤内部审计键） |
| `origin_country` | `VARCHAR(64)` | 原产地（用于匹配指定工厂/3PL 仓） |
| `image_url` | `TEXT` | 商品主图 |
| `source` / `source_url` | `VARCHAR` / `TEXT` | 仅后端溯源使用，**API 返回前端前必须剥离** |

> **派生字段 `sellable` 计算规则**（API 层实时计算并返回）：
> `sellable = (product_type === 'direct') && (halal_certified === true) && (yellow_flag === false) && 四要素均非空 && (expiry > CURRENT_DATE)`

### 3.2 MoR 订单表 (`tradeclaw_halal.mor_orders`)

| 字段名 | 类型 | 约束 / 说明 |
| :--- | :--- | :--- |
| `id` | `UUID / SERIAL PRIMARY KEY` | 订单主键 |
| `site_id` | `VARCHAR(32) NOT NULL` | 固定为 `'halal'`，贯穿所有查询实现多站硬隔离 |
| `order_type` | `VARCHAR(16) NOT NULL` | `'sale'`（平台对买家销售单）或 `'purchase'`（平台对工厂采购单） |
| `parent_order_id` | `INTEGER / UUID` | **`purchase` 单必填**，背靠背指向对应的 `sale` 单 |
| `buyer_id` | `INTEGER` | 关联 `tradeclaw_shared.users.id` |
| `supplier_id` | `INTEGER` | 仅作直发供应链档案记录，无系统登录权限 |
| `status` | `VARCHAR(32) NOT NULL` | 10 态 + 2 终态枚举（见 4.4） |
| `currency` | `VARCHAR(16) NOT NULL` | `'usdt'` / `'fiat_card'` / `'cnh'` |
| `total_amount_usd` | `NUMERIC(14,2) NOT NULL` | 订单总额 |
| `escrow_address` | `VARCHAR(64)` | HD 派生托管地址 |
| `network` | `VARCHAR(32)` | 如 `'conflux_espace'` |
| `contract_address` | `VARCHAR(64)` | 托管合约地址（禁止 demo/mock 地址） |
| `token_address` | `VARCHAR(64)` | USDT 合约地址 |
| `tx_hash` | `VARCHAR(128)` | 链上交易哈希（**无 `tx_hash` 不得进入 `escrowed` 或 `settled`**） |
| `block_number` | `BIGINT` | 确认区块号 |
| `explorer_url` | `TEXT` | 区块浏览器查验链接 |
| `created_by` | `INTEGER` | 发起人 ID（用于双人审批校验 `approver_id !== created_by`） |
| `approved_by` | `INTEGER` | 审批人 ID |

### 3.3 审计与谈判日志表
- **`negotiation_logs`**：记录每次 AI 谈判的 `product_id`、买方目标价/数量、每轮报价角色（`buyer_agent` / `platform_agent`）、最终是否成交。
- **`audit_logs`**：记录所有关键状态变更、支付审批、退款触发、证书人工补录操作，包含 `actor_id`、`action`、`before_state`、`after_state`、`ip`、`created_at`。

---

## 4. 核心业务模块与 API 契约

### 4.1 买家注册与自动钱包生成
- **流程**：手机号 + 密码注册（后端校验正则 `/^\+?[0-9]{7,15}$/`，前端提交前自动去空格）。
- **自动建钱包**：当 `role === 'buyer'` 时，后端使用 `0x + randomBytes(20).toString('hex')` 自动生成 Conflux eSpace 钱包地址写入 `tradeclaw_shared.users.wallet_address`，前端无需买家手动填写。
- **跳转防覆盖**：注册成功后直接跳转首页 `/`，登录成功跳转买家中心 `/orders`。前端使用 `useRef`（如 `justAuth`）标记本次认证跳转，防止全局 `useEffect` 监听到 `user` 变化后错误覆盖跳转目标。

### 4.2 智能搜索与 AI 一句话采购
1. **搜索接口（`GET /api/international-products?search=<词>`）**：
   - 直查 `tradeclaw_halal`，过滤 `title ~ '第[0-9]+页'` 的无效爬虫页。
   - 品类下拉框使用 `<option value={keyword}>` 配合 `e.target.value` 传参，禁止误取带 Emoji 的展示文案。
   - 产品详情页（`/products/[id]`）匹配逻辑必须使用 `String(x.id) === String(id)`。
2. **AI 采购报价引擎（`/ai-procure`）**：
   - 解析买家文本中的目的地（`parseDestination()`）与采购量（`parseQuantity()`）。
   - 仅拉取 `yellow_flag = false` 的自营商品，按以下公开公式实时输出 CIF 报价单：
     $$\text{FOB} = \text{price\_usd} \times \text{qty}$$
     $$\text{Freight} = \text{FOB} \times (0.12 \text{ 迪拜} \mid 0.08 \text{ 其他})$$
     $$\text{Duty} = \text{FOB} \times (0.05 \text{ 迪拜} \mid 0.10 \text{ 其他})$$
     $$\text{Margin} = \text{FOB} \times 0.15$$
     $$\text{CIF} = \text{FOB} + \text{Freight} + \text{Duty} + \text{Margin}$$

### 4.3 AI 双代理谈判引擎（`POST /api/negotiate/fast`）
- **请求体契约（嵌套结构）**：
  ```json
  {
    "product": { "name": "清真冷冻牛肉", "brand": "...", "price_usd": 200, "cost_price_usd": 140, "specs": {} },
    "buyerPosition": { "quantity": 50, "targetPrice": 150, "maxPrice": 180, "notes": "发迪拜" },
    "rounds": 2
  }
  ```
- **响应与角色契约**：
  - 返回非流式 JSON：`{ success, dealReached, messages, product }`，避免多轮 SSE 串行调用导致网关 30 秒超时。
  - 角色严格限定为 `buyer_agent`（蓝，买家代理）与 `platform_agent`（翡翠绿，身份为 `HalalTrade Direct Platform Agent`）。
  - 前端配置 **75 秒 `AbortController` 超时保护**，等待期展示明确加载文案，超时或异常时给出友好提示，弹窗绝不留白。

### 4.4 MoR 订单状态机与支付风控（`/api/mor`）

```mermaid
stateDiagram-v2
    [*] --> inquiry
    inquiry --> quoted
    quoted --> ordered : "过 sellable_check 闸门"
    ordered --> pending_payment
    pending_payment --> escrowed : "复查闸门 + 链上 tx_hash 到账"
    pending_payment --> refunded : "买家取消"
    escrowed --> sourcing
    sourcing --> inspection
    sourcing --> refunded : "超时未发货/取消"
    inspection --> shipped : "MS1500 8项验货通过"
    inspection --> disputed : "验货 failed (自动建退款审批)"
    shipped --> received
    received --> approval_pending : "发起结算审批"
    received --> disputed : "买家发起争议"
    approval_pending --> settled : "双人审批通过 (审批人 != 发起人)"
    approval_pending --> disputed : "审批拒绝"
    disputed --> refunded : "双人审批先行赔付"
    disputed --> settled : "判定买家责任"
    settled --> [*]
    refunded --> [*]
```

- **合规与风控闸门**：
  1. **状态迁移白名单**：跳态、非法回退（除 `disputed -> settled`）或终态后再迁移一律返回 `400`。
  2. **可售闸门拦截**：`place`（`quoted -> ordered`）与 `escrow`（`pending_payment -> escrowed`）必须调用 `sellable_check`，不通过返回 `409` 及原因码。
  3. **地缘与大额风控**：
     - 中国大陆 IP 自动从 DOM 中移除 USDT/USDC/Stablecoin 等加密支付选项；
     - 伊朗、朝鲜、叙利亚等受制裁地区订单直接 `blocked`；
     - 单笔 `>= $1000` 订单强制进入人工复核；
     - 资金状态与业务状态解耦，所有外部回调与支付/退款动作必须携带**幂等键**。

### 4.5 3PL 履约、报关、验货与合同（`/logistics` & `/contract`）
- **合同签署（`/contract` & `/api/contract`）**：三步闭环（生成合同 → 买卖双方数字签名 → 合同生效）。
- **物流控制台（`/logistics` 4-Tab）**：
  1. **冷链 IoT 监控（`/api/logistics/iot`）**：对接实际冷链路由（顺丰冷运、港口保税冷库等），实时展示温湿度、GPS、门禁状态；支持谈判成交生成采购单后携带 `?procurement_id=ID&iot=active` 直达监控。
  2. **承运商比价与订舱（`/api/logistics/freight`）**：支持 `quote`（6 家比价，明确标注是否具备冷链能力）、`book`、`track`、`seal`（铅封注册）。
  3. **清真 HS 码智能报关（`/api/logistics/customs`）**：内置清真品类 HS 码与税率库（如牛肉 `0201.30` 12%、羊肉 `0204.43` 15%、禽肉 `0207.14` 10%、乳品 `0402.10` 10%、调味品 `0910.99` 5%、冷冻食品 `1602.50` 12% 等），自动生成 6 种报关单据。
  4. **3PL 验货与换柜（`/api/logistics/inspection`）**：支持 `seal_verify`（铅封核验）、`container_swap`（换柜记录）及默认 8 项 MS1500 清真验货清单。

### 4.6 清真护照与 SEO 内容闭环
- **清真护照（`/halal-passport`）**：动态拉取 `/api/products`，提供「全部 / 已认证(`yellow_flag=false`) / 待补证(`yellow_flag=true`)」筛选，展示 5 节点溯源时间线（工厂 → 宰杀 → 认证 → 链上存证 → 冷链物流）。
- **SEO 博客消费端三件套（`/blog`）**：
  - `src/lib/blog.ts`（使用 `React.cache()` 缓存读盘、去除 UTF-8 BOM `\uFEFF`、非法日期兜底、Markdown 转 HTML 严格转义防 XSS、双语同名 slug 加语言前缀如 `en-slug` / `ar-slug`）；
  - `app/blog/page.tsx` 与 `app/blog/[slug]/page.tsx`（阿拉伯语正文包裹 `<article lang="ar" dir="rtl">`）；
  - 动态 `app/sitemap.ts`（禁止在 `public/` 下放置静态 `sitemap.xml` 覆盖动态路由），确保自动生成的内容可被搜索引擎直接收录。

---

## 5. 站点页面地图与视觉规范

### 5.1 视觉主题铁律
- **色彩规范**：主色调翡翠绿（`emerald-600` / `emerald-500`），浅色暖白底色与正文（`bg-stone-50 text-stone-800`），强调/警示色琥珀金（`amber-500`）。**严禁使用 `bg-zinc-950` 等暗黑科技风**。
- **文档与 PWA 延展**：`manifest.json` 主题色与翡翠绿保持一致；导出 Word 报告主色 `#047A4B`，强调色 `#B45309`。

### 5.2 全站核心路由清单（11 个基线页面 + 博客）

| 路由 | 页面名称 | 核心职责 |
| :--- | :--- | :--- |
| `/` | 平台首页 | 五大核心入口（JIT 采购 / 跨境物流 / 合同签署 / IoT 冷链 / 清真护照）+ 搜索 + 推荐商品 |
| `/products` | 商品目录 | 清真品类筛选与分页浏览 |
| `/products/[id]` | 商品详情 | 合规闸门判断、`specs_json` 脱敏展示、AI 谈判弹窗、采购单触发 |
| `/search` | 搜索结果页 | 对接 `/api/international-products` |
| `/direct` | 自营专区 | 展示 `product_type='direct'` 且四要素齐全的可直接交易商品 |
| `/ai-procure` | AI 一句话采购 | 自然语言需求解析 + 透明 CIF 报价 |
| `/halal-passport` | 清真护照 | 动态证书查验、临期黄旗预警与全链路溯源 |
| `/contract` | 电子合同 | 合同生成、签名与生效 |
| `/logistics` | 物流控制台 | 4-Tab（IoT 冷链 / 运费比价 / HS 报关 / MS1500 验货） |
| `/orders` | 买家订单中心 | MoR 订单进度追踪、支付与争议入口 |
| `/wallet` | 稳定币钱包 | Conflux eSpace 钱包地址与托管记录查看 |
| `/rfq` | 询盘单 | 针对待补证商品或大宗定制的采购意向登记 |
| `/blog` | 行业博客 | 多语言清真贸易资讯与 SEO 落地页 |

---

## 6. 防御性工程治理（Harness 规范）

为防止多人或 AI 辅助开发时出现“改一处崩三处”的连锁回归，工程团队需强制执行以下规范：

### 6.1 六步开发工作流
任何代码改动无论大小，均须走完六步闭环：
1. **Task Brief**：明确 `task_id`、目标、风险等级（`LOW` / `MEDIUM` / `HIGH` / `CRITICAL`）、允许修改的文件路径清单（`allow_paths`）与验收标准。
2. **Spec**：列出新建/复用文件清单、数据源端点、冲突检查。
3. **Implement**：先写必败验证（TDD），再做最小化实现；严禁顺手重构无关代码。
4. **Review**：对照四大断路器与三道防火墙逐项核验。
5. **Evidence**：运行 `npm run build`、重启服务、对修改接口和全站关键页执行 `curl` 实测并留存输出。
6. **LOOP**：将线上缺陷转化为自动化回归测试用例。

### 6.2 四大断路器与前端三道防火墙
- **四大断路器**：
  1. 单次补丁改动 `≤ 500` 行，一个 Bug 只改最小关联文件集；
  2. 严禁删除运行中页面，全站核心路由必须保持 `200`；
  3. `0` 硬编码密钥（所有 API Key、私钥、数据库密码走环境变量注入）；
  4. 严禁 Mock 支付、订单或链上托管主流程。
- **前端三道防火墙**：
  1. 修改 `components/` 公共组件只允许新增可选属性（`prop?: type`），严禁修改或删除原有必填签名；
  2. 样式调整仅限当前组件内的 Tailwind utility classes，禁止修改 `globals.css` 等全局样式；
  3. 局部交互状态（弹窗显隐、筛选态）保留在组件 `useState` 内，禁止滥用全局 Store。

### 6.3 SQL 与接口安全铁律
- **参数化查询**：Next.js 统一使用 `pool.query('... WHERE id = $1', [id])`；Python 脚本调用命令行工具时必须使用参数列表模式（`shell=False`），严禁将 SQL 拼接到 `docker exec ... -c "..."` 字符串中。
- **独立审计机制**：涉及资金、MoR 状态机、合规闸门（`HIGH` / `CRITICAL` 级）的改动，**不可由实现方自审通过**，必须由不同模型或独立 Reviewer 从外网实测（SSL 证书、字段脱敏、`sellable` 拦截、并发幂等）并验证通过。

---

## 7. 分阶段实施路线图与验收标准

### Phase 1：洁净底座与合规商品库（第 1–2 周）
- **核心任务**：
  - 初始化独立 Next.js + FastAPI + PostgreSQL 工程（Docker Compose 编排）。
  - 建库建表（`products`、`users`、`audit_logs`），完成翡翠绿主题与多语言 RTL 布局骨架。
  - 实现 `/api/international-products`、`/api/products`、`/api/product-by-id/[id]` 与 `sellable` 闸门。
  - 上线首页、搜索页、自营专区、产品详情页、清真护照（`/halal-passport`）。
- **验收标准**：`npm run build` 100% 通过；全站无非清真数据与 `source` 字段泄露；`sellable=false` 商品在详情页无法看到下单/谈判入口。

### Phase 2：交易闭环与 MoR 状态机（第 3–4 周）
- **核心任务**：
  - 实现手机号注册自动派生钱包与 `justAuth` 防覆盖跳转。
  - 落地 AI 双代理谈判引擎（`/api/negotiate/fast`）及 75 秒超时保护。
  - 落地 FastAPI MoR 订单状态机（10 态 + 2 终态）、背靠背 `purchase` 单生成与双人审批机制。
  - 接入自闭环支付/Conflux USDT 托管校验与地缘 IP/大额风控闸门，上线 `/contract`、`/orders`、`/wallet`。
- **验收标准**：合法状态迁移全通，非法迁移 100% 返回 `400`，未过闸门下单返回 `409`；同一人无法完成结算或退款的双人审批；注册接口返回合法 `0x` 钱包地址。

### Phase 3：3PL 履约、SEO 与安全审计（第 5–6 周）
- **核心任务**：
  - 上线 `/logistics` 4-Tab 控制台（IoT 监控、承运商比价、HS 码报关、MS1500 8 项验货与铅封换柜）。
  - 上线 `/ai-procure` 一句话 CIF 报价引擎与 `/rfq` 询盘页。
  - 上线 `/blog` 多语言博客与动态 `sitemap.ts`（确认无静态 `sitemap.xml` 遮挡）。
  - 执行全站压测、HTTPS 证书校验与独立第三方黑盒审计。
- **验收标准**：全站 11+ 个核心页面全部返回 `200`；模拟“搜索 → AI 谈判 → 签合同 → 托管 → 下采购单 → 3PL 验货/IoT → 双人结算”全链路在真实数据库跑通；审计报告 0 P0 缺陷。

---

## 8. GitHub 同类开源项目对标分析与架构优化

为了避免重复造轮子并吸收行业最佳实践，本节筛选了 **清真供应链、B2B 电商架构、AI Agent 交易协议** 三大方向的代表性 GitHub 开源项目进行横向分析，并据此对本方案进行工程与业务级优化。

### 8.1 相关 GitHub 项目分析

#### A. 清真电商与供应链溯源类

| 项目仓库 | 核心定位与技术特点 | 可借鉴价值 | 不足 / 需规避点 |
| :--- | :--- | :--- | :--- |
| **[AbdolHamidDev/HalalChain](https://github.com/AbdolHamidDev/HalalChain)** | 清真供应链合规与溯源平台 | 内置自动合规监控、消费者二维码验真、物流追踪、库存预警与**证书到期自动追踪**。 | 偏重供应链追踪展示，缺少 MoR 跨境报价、AI 谈判与多币种托管结算闭环。 |
| **[openhalal/openHalal](https://github.com/openhalal/openHalal)** | 遵循伊斯兰商业伦理的开源电商生态 | 强调无利息（*Riba*）与无欺诈/不确定性（*Gharar*）的透明定价与交易规则，契合宗教金融合规。 | 生态较为早期，缺乏现代化的跨境报关与冷链 IoT 集成。 |
| **`HalalLens` / `haliable` / `halal-tracker`** | 配料表 OCR 扫描与官方证书查验工具 | 提供 E-number/食品添加剂合规库校验，并支持对接 JAKIM（MyeHalal）等官方认证库监控状态。 | 多为 C 端工具或单点脚本，需整合进 B2B 选品入库审核流程。 |

#### B. B2B 电商与 Next.js + FastAPI 架构类

| 项目仓库 | 核心定位与技术特点 | 可借鉴价值 | 不足 / 需规避点 |
| :--- | :--- | :--- | :--- |
| **[medusajs/b2b-starter-medusa](https://github.com/medusajs/b2b-starter-medusa)** | MedusaJS + Next.js 官方 B2B 模板 | 原生支持**企业多员工账号、采购限额控制、批量加购、Quote Management（报价单谈判流）与审批流**。 | 默认面向标准多边/独立站，无清真认证闸门及 3PL 冷链换柜逻辑；若不需引入 Node/Medusa 后端，可纯借鉴其 B2B 数据模型。 |
| **[vintasoftware/nextjs-fastapi-template](https://github.com/vintasoftware/nextjs-fastapi-template)** | FastAPI + Next.js 全栈洁净模板 | 通过 FastAPI OpenAPI Schema + Pydantic **自动生成 TypeScript 强类型前端客户端与 Zod 校验**，彻底消除前后端字段/类型漂移。 | 仅为基础全栈骨架，需自行填充电商与 MoR 业务模块。 |
| **[Sanoy24/fastapi-ecommerce](https://github.com/Sanoy24/fastapi-ecommerce)** | FastAPI 生产级电商后端 | 采用 **ARQ 异步队列 + Outbox 模式 + 幂等键（Idempotency）** 处理支付 Webhook 与多币种状态流转，并发安全性极高。 | 偏 B2C 零售模型，无 B2B 采购单背靠背关联及双人审批流。 |

#### C. AI Agent 交易与协议栈类

| 项目仓库 | 核心定位与技术特点 | 可借鉴价值 | 不足 / 需规避点 |
| :--- | :--- | :--- | :--- |
| **[a2aproject/A2A](https://github.com/a2aproject/A2A)** & **[a2a-x402](https://github.com/a2aproject/a2a-x402)** | Agent-to-Agent 开放协议及链上微支付扩展 | 标准化了异构 AI Agent 之间的任务委派、动态询盘（RFQ）与多轮议价通信格式，`a2a-x402` 支持将链上支付直接嵌入协议流。 | 生态仍在快速演进，中短期内需兼容传统网页端人工买家。 |
| **[google-agentic-commerce/AP2](https://github.com/google-agentic-commerce/AP2)** | Agent Payments Protocol（代理支付协议） | 核心机制为**密码学签名的数字采购授权书（Mandates）**，由企业管理者预设预算上限、允许品类与认证要求，AI 仅在授权边界内自动执行支付。 | 接入企业级 FIDO/数字签名链较重，适合作为中长期大客户自动化采购的护栏。 |

---

### 8.2 基于分析结果的开发方案六大优化

结合上述开源项目的成熟设计，对本平台原方案进行以下 6 项结构性优化：

1. **端到端强类型契约生成（借鉴 `vintasoftware/nextjs-fastapi-template`）**
   - **痛点解决**：原方案中出现过数字/字符串 `id` 不一致、`name` 与 `title` 混淆、前端误调死端口等问题。
   - **优化措施**：所有核心业务接口统一由 FastAPI Pydantic 定义 Schema，构建时自动生成 Next.js TypeScript SDK（如 `openapi-ts`）与 Zod 表单校验，从编译期杜绝前后端字段漂移。

2. **MoR 状态机引入 Outbox 模式与异步队列（借鉴 `Sanoy24/fastapi-ecommerce`）**
   - **痛点解决**：跨境支付回调、链上 `tx_hash` 确认、背靠背生成 `purchase` 单与写 `audit_logs` 若在单一同步请求中完成，极易因网络超时导致状态不一致。
   - **优化措施**：引入 PostgreSQL **Transactional Outbox 表** + ARQ/Celery 轻量异步 Worker。订单状态迁移与 Outbox 事件在同一数据库事务内提交，确保支付回调、IoT 告警与采购单下发 **100% 幂等且不丢单**。

3. **升级清真合规引擎：目的港互认矩阵 + 配料表检查（借鉴 `HalalChain`、`halal-tracker`、`HalalLens`）**
   - **优化措施**：
     - 在 `products` 与 `sellable_check` 中新增**目的港互认矩阵（`destination_country` ↔ 官方认可发证机构列表）**，确保买家所购商品能通过目的国海关清关。
     - 商品入库审核环节集成 E-number/配料表自动扫描（`HalalLens` 思路）与官方认证库定期校验，辅以面向目的港消费者的二维码溯源页（`HalalChain` 思路）。

4. **补齐 B2B 企业多角色采购与审批流（借鉴 `medusajs/b2b-starter-medusa`）**
   - **优化措施**：在 `tradeclaw_shared` 中增加轻量 `company_accounts`（企业账户）与成员角色（`requester` 采购专员 vs `approver` 采购主管）。海外餐饮/商超采购员可先用 AI 谈判生成报价单（Quote），达到预设金额阈值后自动流转给企业主管点击审批下单，贴合真实 B2B 采购习惯。

5. **金融合规与支付通道重构（借鉴 `openhalal/openHalal`）**
   - **优化措施**：贯彻透明无隐藏费用（无 *Gharar*）与无利息（无 *Riba*）原则，CIF 报价明细完全公开。支付通道调整为 **“企业法币通道（TT/信用证/企业卡）为主，Conflux eSpace USDT 托管为可选补充通道”**，降低正规海外进口商的使用门槛。

6. **AI 谈判向标准 Agentic Commerce 协议演进（借鉴 `A2A` & `AP2`）**
   - **优化措施**：
     - **近期**：保留 `/api/negotiate/fast` 网页双代理谈判体验，底层通过 **MCP（Model Context Protocol）** 读取真实库存、底价与 3PL 仓位，禁止 LLM 幻觉报价。
     - **中期**：对外暴露标准 **A2A 议价端点** 与 **AP2 Mandate 授权校验**。海外大客户的采购 Agent 可直接通过协议自动询价、比对清真资质并在 CFO 签发的预算 Mandate 内自动完成锁单托管。

---

### 8.3 优化后的阶段实施调整

| 阶段 | 原计划核心任务 | 新增优化任务（落地项） |
| :--- | :--- | :--- |
| **Phase 1** | 独立库表、翡翠绿 UI、基础搜索与 `sellable` 闸门 | 1. 接入 OpenAPI 自动生成前端强类型 SDK（消除契约错位）<br>2. 在 `sellable_check` 中加入**目的港互认矩阵**与**配料表 E-number 预检** |
| **Phase 2** | 注册生钱包、AI 谈判、MoR 状态机、支付托管 | 1. MoR 状态机底层落地 **Outbox + 幂等键 + 异步 Worker**<br>2. 增加企业买家“采购员询价 + 主管审批”轻量 B2B 账户模型<br>3. 法币企业支付通道与透明 CIF 明细优先上线，稳定币作为可选通道 |
| **Phase 3** | 3PL 控制台、AI 采购、SEO 博客、安全审计 | 1. 将商品检索、CIF 报价与谈判能力封装为标准 **MCP Server**<br>2. 开放 **A2A 外部采购 Agent 议价接口**与 **AP2 Mandate 预算护栏**原型<br>3. 增加清真专柜防混装（Serertu 洗柜证明）验货项与二维码溯源页 |

---

## 9. Vercel 优先部署架构与基础设施映射

由于项目确定**优先部署在 Vercel 上**，原方案中依赖单机 Linux（`systemd`、`nginx`、`crontab`、本地磁盘存储及 `docker exec psql`）的基础设施需要全面迁移为 **Vercel Serverless / 云原生架构**，从而免去运维负担并天然获得全球边缘加速、Preview 预览环境与自动扩缩容能力。

### 9.1 基础设施对照与替换方案

| 能力域 | 原单机方案（已废弃） | Vercel 云原生方案（推荐） | 关键说明 |
| :--- | :--- | :--- | :--- |
| **前端 + 后端部署** | PM2/systemd (`:3041`) + FastAPI (`:8000`) + Nginx 反代 | **Vercel Services**（`vercel.json` 组合 Next.js + FastAPI）或 **Next.js 全栈单应用** | 若保留 Python FastAPI 状态机，通过 Vercel Services 的 `services` 配置与 Next.js 同项目部署、统一域名路由；若追求极简 MVP，后端逻辑也可直接由 Next.js Route Handlers 承载。 |
| **PostgreSQL 数据库** | 本地 Docker PostgreSQL | **Neon Postgres**（Vercel Marketplace 原生集成） | 支持 Serverless 连接池（`@neondatabase/serverless` / `psycopg`），并为每个 PR/Preview 环境自动创建独立数据库分支（Branching）。 |
| **文件与证书存储** | 本地磁盘 `public/reports/` | **Vercel Blob** | 持久化存储清真证书扫描件（`halal_certificate_file_url`）、电子合同 PDF 与验货照片，全球 CDN 直链访问。 |
| **AI 谈判长耗时请求** | Nginx 超时调优 | **Vercel Functions + Fluid compute** | 启用 Fluid compute 应对 `/api/negotiate/fast` 20–40 秒的大模型推理耗时，避免传统 Serverless 超时中断。 |
| **MoR 状态机与异步编排** | 本地 Celery / ARQ Worker | **Vercel Workflows** + **Vercel Queues** | 使用 **Vercel Workflows** 编排多步骤 MoR 状态流转（锁单 → 验货 → 人工双人审批等待唤醒 → 结算/退款），天然支持断点恢复与自动重试。 |
| **定时任务** | Linux `crontab` | **Vercel Schedules** | 替代本地 cron，执行每日清真证书 `< 30` 天临期扫描（更新 `yellow_flag`）及自动化 SEO 博客生成。 |
| **地缘合规与安全拦截** | 后端读取客户端 IP | **Vercel Routing Middleware** + `x-vercel-ip-country` | 在边缘层直接读取 Vercel 注入的国家代码请求头，精准拦截受制裁地区下单，并向中国大陆 IP 隐藏加密支付入口。 |
| **密钥与环境配置** | `systemd` drop-in `env.conf` | **Vercel Environment Variables**（`vercel env`） | 严格隔离 Development / Preview / Production 三套环境密钥，配合 OIDC 认证，零本地明文密钥残留。 |

### 9.2 推荐的项目目录结构（适配 Vercel Services / Monorepo）

```text
halal-food-platform/
├── vercel.json                 # 定义 Next.js 前端与 FastAPI 后端的 Vercel Services 路由与绑定
├── apps/
│   ├── web/                    # Next.js 15/16 (App Router, Tailwind CSS, 翡翠绿 + RTL)
│   │   ├── src/app/            # 页面路由 (/products, /logistics, /contract, /halal-passport, /blog)
│   │   ├── src/middleware.ts   # 边缘层地缘合规 (x-vercel-ip-country) 与鉴权保护
│   │   └── src/lib/api-client/ # 由 OpenAPI 自动生成的强类型客户端
│   └── api/                    # Python FastAPI 核心服务 (MoR 状态机 / sellable_check / 报关 / 验货)
│       ├── app/main.py
│       ├── app/mor/            # 10态+2终态状态机与双人审批
│       └── app/halal/          # 四要素校验与目的港互认矩阵
└── packages/                   # 共享 OpenAPI Schema 与类型定义
```

### 9.3 Vercel 部署安全与上线 Checklist
1. **Preview 环境隔离**：所有 PR 推送自动生成独立 Vercel Preview URL，连接 Neon 独立分支库，防止测试脏数据污染生产环境；涉及后台管理或未公开预览页，启用 **Vercel Deployment Protection**。
2. **冷启动与数据库连接数**：Next.js 侧使用 `@neondatabase/serverless`（HTTP/WebSocket 池化），FastAPI 侧配置合理的 Pool Size，避免 Serverless 并发拉爆数据库连接。
3. **Observability（可观测性）**：接入 **Vercel Tracing (`@vercel/otel`)** 与 **Custom Metrics (`metric()`)**，重点监控 `/api/negotiate/fast` 延迟、MoR 下单成功率以及 `sellable_check` 拦截次数。
4. **验证方式更新**：上线验证不再使用本机 `systemctl restart` / `ss -ltnp`，统一通过 `vercel env pull` + `vercel dev` 本地联调，并使用 `vercel deploy` / Git 推送触发构建，通过 `curl` 实测线上/Preview 域名全站 `200` 与 API 契约。
