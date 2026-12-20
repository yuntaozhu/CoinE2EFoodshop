import type { Lang } from '@/app/ClientProviders';

export const UI_TEXT: Record<
  Lang,
  {
    subtitle: string;
    direct: string;
    aiProcure: string;
    passport: string;
    logistics: string;
    contract: string;
    orders: string;
    blog: string;
    wallet: string;
    auth: string;
    heroBadge: string;
    heroTitle: string;
    heroDesc: string;
    searchBtn: string;
  }
> = {
  zh: {
    subtitle: 'MoR 清真食品跨境直营',
    direct: '自营直采',
    aiProcure: 'AI 一句话采购',
    passport: '清真护照',
    logistics: '冷链物流与IoT',
    contract: '电子合同',
    orders: '订单中心',
    blog: '合规资讯',
    wallet: '钱包',
    auth: '注册 / 登录',
    heroBadge: 'MoR 零库存直营 · 3PL 验货仓 · 100% 清真合规闸门',
    heroTitle: 'HALAITRADE 全球清真食品跨境直采平台',
    heroDesc: '平台作为法律卖方统一签约与质检，支持 AI 双代理智能议价、目的港清真互认核验与全程冷链 IoT 监控。',
    searchBtn: '搜索直采',
  },
  en: {
    subtitle: 'MoR Direct Halal B2B',
    direct: 'Direct Sourcing',
    aiProcure: 'AI Procurement',
    passport: 'Halal Passport',
    logistics: 'Cold-Chain & IoT',
    contract: 'E-Contract',
    orders: 'Orders',
    blog: 'Insights',
    wallet: 'Wallet',
    auth: 'Sign In / Up',
    heroBadge: 'MoR Zero-Inventory Direct · 3PL Inspection · 100% Halal Gate',
    heroTitle: 'HALAITRADE Global Halal Food Cross-Border Platform',
    heroDesc: 'Platform acts as Legal Seller with AI dual-agent negotiation, destination Halal recognition matrix, and live cold-chain IoT.',
    searchBtn: 'Search',
  },
  ar: {
    subtitle: 'منصة تجارة الحلال المباشرة',
    direct: 'الشراء المباشر',
    aiProcure: 'المشتريات بالذكاء الاصطناعي',
    passport: 'جواز السفر الحلال',
    logistics: 'سلسلة التبريد',
    contract: 'العقود الإلكترونية',
    orders: 'الطلبات',
    blog: 'الأخبار والمعايير',
    wallet: 'المحفظة',
    auth: 'تسجيل الدخول',
    heroBadge: 'تاجر مسجل مباشر · فحص طرف ثالث · بوابة امتثال الحلال 100%',
    heroTitle: 'HALAITRADE منصة التجارة العالمية للأغذية الحلال',
    heroDesc: 'تعمل المنصة كبائع قانوني مع تفاوض بالذكاء الاصطناعي ومطابقة شهادات الحلال وتتبع التبريد عبر إنترنت الأشياء.',
    searchBtn: 'بحث مباشر',
  },
};
