import { neon } from '@neondatabase/serverless';

export interface HalalProduct {
  id: number;
  name: string;
  brand: string;
  category: string;
  category_name: string;
  category_icon: string;
  price_usd: number;
  floor_price_usd: number;
  moq: number;
  product_type: 'direct' | 'marketplace';
  halal_certified: boolean;
  halal_certifier: string | null;
  halal_certificate_number: string | null;
  halal_certificate_expiry: string | null;
  halal_certificate_file_url: string | null;
  yellow_flag: boolean;
  sellable: boolean;
  specs_json: Record<string, string>;
  origin_country: string;
  image_url: string;
  recognized_destinations: string[];
}

// 内部审计标记黑名单，前端展示前必须过滤
const INTERNAL_SPEC_KEYS = new Set([
  'halal_assess',
  'source',
  'source_url',
  'yellow_flag',
  'halal_word',
]);

export const MUTUAL_RECOGNITION_MAP: Record<string, string[]> = {
  '宁夏伊协清真认证中心': ['AE', 'SA', 'MY'],
  'JAKIM Malaysia': ['MY', 'AE', 'SA', 'ID', 'SG'],
  'MUI / BPJPH Indonesia': ['ID', 'AE', 'MY', 'SG'],
};

const SEED_PRODUCTS: Array<Omit<HalalProduct, 'sellable' | 'recognized_destinations'>> = [
  {
    id: 1,
    name: '清真冷冻盐池滩羊分割肉（带骨羊排）',
    brand: '盐池牧场',
    category: 'halal-food',
    category_name: '清真肉类',
    category_icon: '🥩',
    price_usd: 12.8,
    floor_price_usd: 11.2,
    moq: 500,
    product_type: 'direct',
    halal_certified: true,
    halal_certifier: '宁夏伊协清真认证中心',
    halal_certificate_number: 'NX-HALAL-2026-0881',
    halal_certificate_expiry: '2027-06-30',
    halal_certificate_file_url: 'https://blob.halaitrade.example/certs/nx-2026-0881.pdf',
    yellow_flag: false,
    specs_json: {
      净重: '10kg/箱',
      储藏温度: '-18°C',
      保质期: '12个月',
      宰杀方式: '阿訇手工诵经宰杀',
    },
    origin_country: '中国宁夏',
    image_url: 'https://images.unsplash.com/photo-1603048297172-c92544798d5a?w=640&q=80',
  },
  {
    id: 2,
    name: '清真精选冷冻去骨牛肉（牛腩/上脑）',
    brand: '天顺源清真',
    category: 'halal-food',
    category_name: '清真肉类',
    category_icon: '🥩',
    price_usd: 9.5,
    floor_price_usd: 8.4,
    moq: 1000,
    product_type: 'direct',
    halal_certified: true,
    halal_certifier: 'JAKIM Malaysia',
    halal_certificate_number: 'MY-JAKIM-2026-3412',
    halal_certificate_expiry: '2027-09-15',
    halal_certificate_file_url: 'https://blob.halaitrade.example/certs/jakim-3412.pdf',
    yellow_flag: false,
    specs_json: {
      净重: '20kg/箱',
      储藏温度: '-18°C',
      脂肪含量: '<15%',
      清真等级: 'MS1500出口级',
    },
    origin_country: '中国新疆',
    image_url: 'https://images.unsplash.com/photo-1588168333986-5078d3ae3976?w=640&q=80',
  },
  {
    id: 3,
    name: '清真全脂高钙速溶驼奶粉（出口装）',
    brand: '丝路驼铃',
    category: 'halal-food',
    category_name: '乳制品',
    category_icon: '🧀',
    price_usd: 24.0,
    floor_price_usd: 20.5,
    moq: 200,
    product_type: 'direct',
    halal_certified: true,
    halal_certifier: '宁夏伊协清真认证中心',
    halal_certificate_number: 'NX-HALAL-2026-1102',
    halal_certificate_expiry: '2027-11-20',
    halal_certificate_file_url: 'https://blob.halaitrade.example/certs/nx-1102.pdf',
    yellow_flag: false,
    specs_json: {
      规格: '400g/罐 × 12罐/箱',
      蛋白质: '≥22g/100g',
      保质期: '24个月',
    },
    origin_country: '中国内蒙古',
    image_url: 'https://images.unsplash.com/photo-1563636619-e9143da7973b?w=640&q=80',
  },
  {
    id: 4,
    name: '清真复合牛肉干零食礼盒（待补证示例）',
    brand: '草原风味',
    category: 'halal-food',
    category_name: '清真零食',
    category_icon: '🍪',
    price_usd: 6.2,
    floor_price_usd: 5.5,
    moq: 300,
    product_type: 'marketplace',
    halal_certified: false,
    halal_certifier: null,
    halal_certificate_number: null,
    halal_certificate_expiry: null,
    halal_certificate_file_url: null,
    yellow_flag: true,
    specs_json: {
      规格: '250g/袋',
      口味: '原味/孜然',
      halal_assess: 'halal-word-no-cert-detail',
    },
    origin_country: '中国甘肃',
    image_url: 'https://images.unsplash.com/photo-1599487488170-d11ec9c172f0?w=640&q=80',
  },
  {
    id: 5,
    name: '清真出口级复合香辛料与牛油火锅底料',
    brand: '兰香坊',
    category: 'halal-food',
    category_name: '调味品',
    category_icon: '🌶️',
    price_usd: 4.8,
    floor_price_usd: 4.1,
    moq: 500,
    product_type: 'direct',
    halal_certified: true,
    halal_certifier: 'MUI / BPJPH Indonesia',
    halal_certificate_number: 'ID-BPJPH-2026-5509',
    halal_certificate_expiry: '2027-03-01',
    halal_certificate_file_url: 'https://blob.halaitrade.example/certs/bpjph-5509.pdf',
    yellow_flag: false,
    specs_json: {
      规格: '500g/袋',
      配料: '纯牛油、花椒、八角、辣椒',
      保质期: '18个月',
    },
    origin_country: '中国四川',
    image_url: 'https://images.unsplash.com/photo-1596040033229-a9821ebd058d?w=640&q=80',
  },
];

export function filterSpecs(raw: Record<string, unknown> | null | undefined): Record<string, string> {
  if (!raw || typeof raw !== 'object') return {};
  const cleaned: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (!INTERNAL_SPEC_KEYS.has(k) && v !== null && v !== undefined) {
      cleaned[k] = String(v);
    }
  }
  return cleaned;
}

export function computeSellable(p: {
  product_type: string;
  halal_certified: boolean;
  halal_certifier: string | null;
  halal_certificate_number: string | null;
  halal_certificate_expiry: string | null;
  halal_certificate_file_url: string | null;
  yellow_flag: boolean;
}): boolean {
  if (p.product_type !== 'direct' || !p.halal_certified || p.yellow_flag) return false;
  if (
    !p.halal_certifier ||
    !p.halal_certificate_number ||
    !p.halal_certificate_expiry ||
    !p.halal_certificate_file_url
  ) {
    return false;
  }
  const exp = new Date(p.halal_certificate_expiry);
  if (Number.isNaN(exp.getTime())) return false;
  const thirtyDaysLater = Date.now() + 30 * 24 * 60 * 60 * 1000;
  return exp.getTime() > thirtyDaysLater;
}

function sanitizeProduct(row: Record<string, unknown>): HalalProduct | null {
  const name = String(row.name || '');
  // 过滤爬虫中间页标题
  if (/第[0-9]+页/.test(name)) return null;

  const certifier = row.halal_certifier ? String(row.halal_certifier) : null;
  const base = {
    id: Number(row.id),
    name,
    brand: String(row.brand || 'HALAITRADE'),
    category: String(row.category || 'halal-food'),
    category_name: String(row.category_name || '清真食品'),
    category_icon: String(row.category_icon || '🥩'),
    price_usd: Number(row.price_usd || 0),
    floor_price_usd: Number(row.floor_price_usd || Number(row.price_usd || 0) * 0.85),
    moq: Number(row.moq || 1),
    product_type: (row.product_type === 'direct' ? 'direct' : 'marketplace') as 'direct' | 'marketplace',
    halal_certified: Boolean(row.halal_certified),
    halal_certifier: certifier,
    halal_certificate_number: row.halal_certificate_number ? String(row.halal_certificate_number) : null,
    halal_certificate_expiry: row.halal_certificate_expiry
      ? (row.halal_certificate_expiry instanceof Date
          ? row.halal_certificate_expiry.toISOString().slice(0, 10)
          : String(row.halal_certificate_expiry).slice(0, 10))
      : null,
    halal_certificate_file_url: row.halal_certificate_file_url ? String(row.halal_certificate_file_url) : null,
    yellow_flag: Boolean(row.yellow_flag),
    specs_json: filterSpecs(row.specs_json as Record<string, unknown>),
    origin_country: String(row.origin_country || '中国'),
    image_url: String(row.image_url || ''),
  };

  return {
    ...base,
    sellable: computeSellable(base),
    recognized_destinations: certifier ? MUTUAL_RECOGNITION_MAP[certifier] || [] : [],
  };
}

export async function queryHalalProducts(options?: {
  search?: string;
  limit?: number;
  onlyDirect?: boolean;
}): Promise<HalalProduct[]> {
  const search = (options?.search || '').trim();
  const limit = Math.min(options?.limit || 50, 100);

  if (process.env.DATABASE_URL) {
    try {
      const sql = neon(process.env.DATABASE_URL);
      const rows = search
        ? await sql`
            SELECT id, name, brand, category, category_name, category_icon,
                   price_usd, floor_price_usd, moq, product_type,
                   halal_certified, halal_certifier, halal_certificate_number,
                   halal_certificate_expiry, halal_certificate_file_url,
                   yellow_flag, specs_json, origin_country, image_url
            FROM tradeclaw_halal.products
            WHERE name !~ '第[0-9]+页'
              AND (name ILIKE ${'%' + search + '%'} OR category_name ILIKE ${'%' + search + '%'} OR brand ILIKE ${'%' + search + '%'})
            ORDER BY id ASC
            LIMIT ${limit}
          `
        : await sql`
            SELECT id, name, brand, category, category_name, category_icon,
                   price_usd, floor_price_usd, moq, product_type,
                   halal_certified, halal_certifier, halal_certificate_number,
                   halal_certificate_expiry, halal_certificate_file_url,
                   yellow_flag, specs_json, origin_country, image_url
            FROM tradeclaw_halal.products
            WHERE name !~ '第[0-9]+页'
            ORDER BY id ASC
            LIMIT ${limit}
          `;
      const sanitized = rows
        .map((r) => sanitizeProduct(r as Record<string, unknown>))
        .filter((x): x is HalalProduct => x !== null);
      return options?.onlyDirect ? sanitized.filter((p) => p.sellable) : sanitized;
    } catch (err) {
      console.warn('Neon query failed, falling back to clean halal seed:', err);
    }
  }

  let list = SEED_PRODUCTS.map((r) => sanitizeProduct(r as unknown as Record<string, unknown>)).filter(
    (x): x is HalalProduct => x !== null
  );
  if (search) {
    const q = search.toLowerCase();
    list = list.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.category_name.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        p.origin_country.toLowerCase().includes(q)
    );
  }
  if (options?.onlyDirect) {
    list = list.filter((p) => p.sellable);
  }
  return list.slice(0, limit);
}

export async function getHalalProductById(id: string | number): Promise<HalalProduct | null> {
  const all = await queryHalalProducts({ limit: 100 });
  return all.find((x) => String(x.id) === String(id)) || null;
}

export async function activateHalalProductCertificate(input: {
  product_id: number;
  halal_certifier: string;
  halal_certificate_number: string;
  halal_certificate_expiry: string;
  halal_certificate_file_url: string;
  actor_id: number;
}): Promise<HalalProduct | null> {
  const expDate = new Date(input.halal_certificate_expiry);
  if (Number.isNaN(expDate.getTime())) {
    throw new Error('证书有效期格式不正确');
  }
  const thirtyDaysLater = Date.now() + 30 * 24 * 60 * 60 * 1000;
  const isExpiringSoon = expDate.getTime() <= thirtyDaysLater;

  // 更新内存种子（供无库或缓存回退立即生效）
  const seed = SEED_PRODUCTS.find((p) => p.id === Number(input.product_id));
  if (seed) {
    seed.product_type = 'direct';
    seed.halal_certified = true;
    seed.halal_certifier = input.halal_certifier;
    seed.halal_certificate_number = input.halal_certificate_number;
    seed.halal_certificate_expiry = input.halal_certificate_expiry;
    seed.halal_certificate_file_url = input.halal_certificate_file_url;
    seed.yellow_flag = isExpiringSoon;
  }

  if (process.env.DATABASE_URL) {
    const sql = neon(process.env.DATABASE_URL);
    await sql`
      UPDATE tradeclaw_halal.products
      SET product_type = 'direct',
          halal_certified = TRUE,
          halal_certifier = ${input.halal_certifier},
          halal_certificate_number = ${input.halal_certificate_number},
          halal_certificate_expiry = ${input.halal_certificate_expiry}::date,
          halal_certificate_file_url = ${input.halal_certificate_file_url},
          yellow_flag = ${isExpiringSoon},
          updated_at = NOW()
      WHERE id = ${Number(input.product_id)}
    `;
    await sql`
      INSERT INTO tradeclaw_halal.audit_logs (actor_id, actor_role, action, entity_type, entity_id, after_state)
      VALUES (${input.actor_id}, 'admin', 'ACTIVATE_HALAL_CERT', 'product', ${String(input.product_id)}, ${JSON.stringify({ halal_certifier: input.halal_certifier, yellow_flag: isExpiringSoon })}::jsonb)
    `;
  }

  return getHalalProductById(input.product_id);
}
