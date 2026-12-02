import { type Locale } from '@/i18n/locales';

import { DEFAULT_CATALOG } from './defaults';
import { type Spec, type TenantCatalog } from './types';

/**
 * The platform default catalog's text in other locales (DEFAULT_CATALOG holds English). Keyed by
 * item id; anything missing falls back to English. Service tiers are ids ("3y"); their labels come
 * from the configurator messages (`serviceTier`).
 */
interface CatalogText {
  paints: Record<string, string>;
  ppfPackages: Record<string, { name: string; specs?: Spec[] }>;
  ppfAddons: Record<string, string>;
  tintProducts: Record<string, { name: string; specs: Spec[] }>;
  services: Record<string, string>;
}

const PPF_SPECS_AR: Spec[] = [
  { label: 'السماكة', value: '190–215 ميكرون' },
  { label: 'إصلاح ذاتي للخدوش', value: 'نعم' },
  { label: 'الطبقة العلوية', value: 'طاردة للماء' },
  { label: 'مقاومة الأشعة فوق البنفسجية والاصفرار', value: 'نعم' },
  { label: 'الضمان', value: '10 سنوات عادةً' },
];
const UV_AR: Spec = { label: 'حجب الأشعة فوق البنفسجية', value: '≥ 99%' };
const heat = (value: string): Spec => ({ label: 'عزل الحرارة الكلي (TSER)', value });
const ir = (value: string): Spec => ({ label: 'حجب الأشعة تحت الحمراء', value });

const AR: CatalogText = {
  paints: {
    'white-solid': 'أبيض جليدي',
    'white-pearl': 'أبيض لؤلؤي',
    'black-solid': 'أسود فاحم',
    'black-metallic': 'أسود أوبسيديان',
    'gray-solid': 'رمادي إسمنتي',
    'gray-metallic': 'رمادي معدني داكن',
    'silver-metallic': 'فضي',
    'blue-metallic': 'أزرق داكن',
    'blue-bright': 'أزرق ساطع',
    'red-solid': 'أحمر سباق',
    'red-metallic': 'أحمر قرمزي',
    'green-metallic': 'أخضر الغابة',
    'bronze-metallic': 'برونزي',
    'beige-metallic': 'شمبانيا',
    'orange-solid': 'برتقالي الغروب',
    'yellow-solid': 'أصفر',
    'matte-black': 'أسود ساتان',
    'matte-gray': 'رمادي ساتان',
  },
  ppfPackages: {
    none: { name: 'بدون فيلم حماية' },
    'partial-front': { name: 'واجهة جزئية', specs: PPF_SPECS_AR },
    'full-front': { name: 'واجهة كاملة', specs: PPF_SPECS_AR },
    track: { name: 'باقة الحلبة (Track)', specs: PPF_SPECS_AR },
    'full-body': { name: 'السيارة كاملة', specs: PPF_SPECS_AR },
  },
  ppfAddons: {
    'rocker-panels': 'العتبات الجانبية',
    'door-edges': 'حواف الأبواب',
    'door-cups': 'تجاويف مقابض الأبواب',
    'rear-bumper-ledge': 'حافة الصدام الخلفي',
    headlights: 'المصابيح الأمامية',
    taillights: 'المصابيح الخلفية',
    'luggage-area': 'منطقة التحميل',
  },
  tintProducts: {
    dyed: { name: 'عادي (مصبوغ)', specs: [heat('~30–40%'), ir('منخفض'), UV_AR] },
    carbon: { name: 'كربون', specs: [heat('~40–50%'), ir('~40–60%'), UV_AR] },
    ceramic: { name: 'سيراميك', specs: [heat('~50–60%'), ir('~80–90%'), UV_AR] },
    'ir-ceramic': {
      name: 'سيراميك IR',
      specs: [heat('~60–70%'), ir('~90–99%'), UV_AR],
    },
  },
  services: {
    'ceramic-coating': 'طلاء السيراميك',
    'windshield-protection': 'فيلم حماية الزجاج الأمامي',
    'chrome-delete': 'تسويد الكروم',
    'vinyl-wrap': 'تغليف الفينيل (Wrap)',
  },
};

const TEXT: Partial<Record<Locale, CatalogText>> = { ar: AR };

/** The platform default catalog with its text in `locale` (English where a translation is missing). */
export function defaultCatalog(locale: Locale): TenantCatalog {
  const t = TEXT[locale];
  if (!t) return DEFAULT_CATALOG;
  const c = DEFAULT_CATALOG;
  return {
    ...c,
    paints: c.paints.map((p) => ({ ...p, name: t.paints[p.id] ?? p.name })),
    ppf: {
      ...c.ppf,
      packages: c.ppf.packages.map((p) => ({
        ...p,
        name: t.ppfPackages[p.id]?.name ?? p.name,
        specs: t.ppfPackages[p.id]?.specs ?? p.specs,
      })),
      addons: c.ppf.addons.map((a) => ({ ...a, name: t.ppfAddons[a.id] ?? a.name })),
    },
    tint: {
      ...c.tint,
      products: c.tint.products.map((p) => ({
        ...p,
        name: t.tintProducts[p.id]?.name ?? p.name,
        specs: t.tintProducts[p.id]?.specs ?? p.specs,
      })),
    },
    services: c.services.map((s) => ({ ...s, name: t.services[s.id] ?? s.name })),
  };
}
