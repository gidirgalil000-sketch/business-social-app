import { GooglePlayBillingProduct, VipTierId } from '../types/app';
import { VIP_PRODUCTS } from '../data/mockData';

export type SupportedStoreCurrency =
  | 'USD'
  | 'TRY'
  | 'SAR'
  | 'AED'
  | 'EGP'
  | 'KWD'
  | 'QAR'
  | 'BHD'
  | 'OMR'
  | 'JOD'
  | 'MAD'
  | 'EUR'
  | 'GBP';

export interface LocalizedPointsPackage {
  points: number;
  priceDisplay: string;
  discount: string | null;
  bestValue?: boolean;
}

const EUROZONE_COUNTRIES = new Set([
  'DE',
  'FR',
  'IT',
  'ES',
  'NL',
  'BE',
  'AT',
  'PT',
  'IE',
  'FI',
  'GR',
  'LU',
  'SI',
  'SK',
  'EE',
  'LV',
  'LT',
  'CY',
  'MT',
  'HR',
]);

const COUNTRY_TO_CURRENCY: Record<string, SupportedStoreCurrency> = {
  TR: 'TRY',
  SA: 'SAR',
  AE: 'AED',
  EG: 'EGP',
  KW: 'KWD',
  QA: 'QAR',
  BH: 'BHD',
  OM: 'OMR',
  JO: 'JOD',
  MA: 'MAD',
  GB: 'GBP',
  UK: 'GBP',
};

const TIMEZONE_TO_COUNTRY: Record<string, string> = {
  'Europe/Istanbul': 'TR',
  'Asia/Istanbul': 'TR',
  'Asia/Riyadh': 'SA',
  'Asia/Dubai': 'AE',
  'Africa/Cairo': 'EG',
  'Asia/Kuwait': 'KW',
  'Asia/Qatar': 'QA',
  'Asia/Bahrain': 'BH',
  'Asia/Muscat': 'OM',
  'Asia/Amman': 'JO',
  'Africa/Casablanca': 'MA',
  'Europe/London': 'GB',
  'Europe/Berlin': 'DE',
  'Europe/Paris': 'FR',
  'Europe/Rome': 'IT',
  'Europe/Madrid': 'ES',
  'Europe/Amsterdam': 'NL',
  'Europe/Brussels': 'BE',
  'Europe/Vienna': 'AT',
  'Europe/Athens': 'GR',
  'Europe/Dublin': 'IE',
  'Europe/Lisbon': 'PT',
  'Europe/Helsinki': 'FI',
};

const POINTS_PACK_META: {
  points: number;
  discount: string | null;
  bestValue?: boolean;
}[] = [
  { points: 100, discount: null },
  { points: 550, discount: '39% OFF' },
  { points: 1200, discount: '58% OFF', bestValue: true },
  { points: 6600, discount: '75% OFF' },
  { points: 15000, discount: '80% OFF' },
];

const POINTS_PRICES_BY_CURRENCY: Record<
  SupportedStoreCurrency,
  readonly [string, string, string, string, string]
> = {
  USD: ['$1.99', '$5.99', '$8.99', '$29.99', '$54.99'],
  TRY: ['TRY 59.99', 'TRY 199.99', 'TRY 299.99', 'TRY 999.99', 'TRY 1,799.99'],
  SAR: ['7.99 SAR', '22.99 SAR', '34.99 SAR', '114.99 SAR', '209.99 SAR'],
  AED: ['7.49 AED', '21.99 AED', '32.99 AED', '109.99 AED', '199.99 AED'],
  EGP: ['99.99 EGP', '299.99 EGP', '449.99 EGP', '1,499.99 EGP', '2,699.99 EGP'],
  KWD: ['0.60 KWD', '1.80 KWD', '2.75 KWD', '9.25 KWD', '16.99 KWD'],
  QAR: ['7.49 QAR', '21.99 QAR', '32.99 QAR', '109.99 QAR', '199.99 QAR'],
  BHD: ['0.75 BHD', '2.25 BHD', '3.40 BHD', '11.29 BHD', '20.99 BHD'],
  OMR: ['0.75 OMR', '2.30 OMR', '3.45 OMR', '11.49 OMR', '20.99 OMR'],
  JOD: ['1.40 JOD', '4.25 JOD', '6.39 JOD', '21.29 JOD', '38.99 JOD'],
  MAD: ['19.99 MAD', '59.99 MAD', '89.99 MAD', '299.99 MAD', '549.99 MAD'],
  EUR: ['€1.99', '€5.99', '€8.99', '€29.99', '€54.99'],
  GBP: ['£1.79', '£4.99', '£7.99', '£24.99', '£44.99'],
};

const VIP_PRICES_BY_CURRENCY: Record<
  SupportedStoreCurrency,
  Record<Exclude<VipTierId, 'none'>, string>
> = {
  USD: {
    vip: 'ابتداءً من $9.99',
    svip: 'ابتداءً من $19.99',
    ultimate: 'ابتداءً من $59.99',
  },
  TRY: {
    vip: 'ابتداءً من 334.99 TRY',
    svip: 'ابتداءً من 669.99 TRY',
    ultimate: 'ابتداءً من TRY 1,999.99',
  },
  SAR: {
    vip: 'ابتداءً من 37.99 SAR',
    svip: 'ابتداءً من 74.99 SAR',
    ultimate: 'ابتداءً من 224.99 SAR',
  },
  AED: {
    vip: 'ابتداءً من 36.99 AED',
    svip: 'ابتداءً من 72.99 AED',
    ultimate: 'ابتداءً من 219.99 AED',
  },
  EGP: {
    vip: 'ابتداءً من 499.99 EGP',
    svip: 'ابتداءً من 999.99 EGP',
    ultimate: 'ابتداءً من 2,999.99 EGP',
  },
  KWD: {
    vip: 'ابتداءً من 2.99 KWD',
    svip: 'ابتداءً من 5.99 KWD',
    ultimate: 'ابتداءً من 17.99 KWD',
  },
  QAR: {
    vip: 'ابتداءً من 36.99 QAR',
    svip: 'ابتداءً من 72.99 QAR',
    ultimate: 'ابتداءً من 219.99 QAR',
  },
  BHD: {
    vip: 'ابتداءً من 3.79 BHD',
    svip: 'ابتداءً من 7.49 BHD',
    ultimate: 'ابتداءً من 22.49 BHD',
  },
  OMR: {
    vip: 'ابتداءً من 3.85 OMR',
    svip: 'ابتداءً من 7.69 OMR',
    ultimate: 'ابتداءً من 22.99 OMR',
  },
  JOD: {
    vip: 'ابتداءً من 6.99 JOD',
    svip: 'ابتداءً من 13.99 JOD',
    ultimate: 'ابتداءً من 41.99 JOD',
  },
  MAD: {
    vip: 'ابتداءً من 99.99 MAD',
    svip: 'ابتداءً من 199.99 MAD',
    ultimate: 'ابتداءً من 599.99 MAD',
  },
  EUR: {
    vip: 'ابتداءً من €9.99',
    svip: 'ابتداءً من €19.99',
    ultimate: 'ابتداءً من €59.99',
  },
  GBP: {
    vip: 'ابتداءً من £8.99',
    svip: 'ابتداءً من £17.99',
    ultimate: 'ابتداءً من £49.99',
  },
};

function mapCountryToCurrency(countryCode?: string): SupportedStoreCurrency | null {
  if (!countryCode) return null;
  const code = countryCode.trim().toUpperCase();
  if (!code || code.length < 2) return null;
  if (COUNTRY_TO_CURRENCY[code]) return COUNTRY_TO_CURRENCY[code];
  if (EUROZONE_COUNTRIES.has(code)) return 'EUR';
  return 'USD';
}

function detectDeviceCountryCode(): string | null {
  if (typeof navigator !== 'undefined') {
    const locales: readonly string[] =
      Array.isArray(navigator.languages) && navigator.languages.length > 0
        ? navigator.languages
        : navigator.language
        ? [navigator.language]
        : [];

    for (const loc of locales) {
      const normalized = loc.trim();
      if (!normalized) continue;
      const parts = normalized.split(/[-_]/);
      const lang = parts[0]?.toLowerCase();
      const region = parts
        .find((p: string, idx: number) => idx > 0 && /^[a-zA-Z]{2}$/.test(p))
        ?.toUpperCase();
      if (region) return region;
      if (lang === 'tr') return 'TR';
    }
  }

  if (typeof Intl !== 'undefined' && typeof Intl.DateTimeFormat === 'function') {
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (tz && TIMEZONE_TO_COUNTRY[tz]) {
        return TIMEZONE_TO_COUNTRY[tz];
      }
    } catch {
      // Ignore Intl access errors
    }
  }

  return null;
}

/**
 * Resolves the store display currency automatically:
 * 1. Explicit user country/region (`countryCode`), e.g. TR -> TRY, SA -> SAR, US/SY/etc. -> USD ($).
 * 2. Fallback to device locale / store region / timezone when user country is missing.
 * 3. Default fallback is always USD ($), never hardcoded TRY.
 */
export function resolveStoreCurrency(userCountryCode?: string): SupportedStoreCurrency {
  const cleanUserCountry = userCountryCode?.trim().toUpperCase();
  if (cleanUserCountry && cleanUserCountry.length >= 2) {
    return mapCountryToCurrency(cleanUserCountry) ?? 'USD';
  }

  const deviceCountry = detectDeviceCountryCode();
  if (deviceCountry) {
    return mapCountryToCurrency(deviceCountry) ?? 'USD';
  }

  return 'USD';
}

export function getPointsPackagesForCountry(userCountryCode?: string): LocalizedPointsPackage[] {
  const currency = resolveStoreCurrency(userCountryCode);
  const priceList = POINTS_PRICES_BY_CURRENCY[currency] ?? POINTS_PRICES_BY_CURRENCY.USD;
  return POINTS_PACK_META.map((meta, index) => ({
    ...meta,
    priceDisplay: priceList[index],
  }));
}

export function getVipProductsForCountry(userCountryCode?: string): GooglePlayBillingProduct[] {
  const currency = resolveStoreCurrency(userCountryCode);
  const priceMap = VIP_PRICES_BY_CURRENCY[currency] ?? VIP_PRICES_BY_CURRENCY.USD;
  return VIP_PRODUCTS.map((product) => ({
    ...product,
    priceDisplay: priceMap[product.tierId] ?? product.priceDisplay,
  }));
}
