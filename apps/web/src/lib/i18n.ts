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
  },
};
