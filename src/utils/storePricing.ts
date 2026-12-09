import { useEffect, useMemo, useState } from 'react';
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
  sku: string;
  points: number;
  basePriceUsd: number;
  priceDisplay: string;
  discount: string | null;
  bestValue?: boolean;
  isOfficialStorePrice?: boolean;
}

export type VipBillingDuration = 'monthly' | 'yearly';

export interface LocalizedVipBillingPlan {
  sku: string;
  tierId: Exclude<VipTierId, 'none'>;
  duration: VipBillingDuration;
  titleAr: string;
  monthlyRateUsd: number;
  totalPriceUsd: number;
  monthlyRateDisplay: string;
  totalPriceDisplay: string;
  discountBadge: string | null;
  isOfficialStorePrice?: boolean;
}

export interface OfficialStoreSkuPrice {
  sku: string;
  /** Localized display string directly from store billing (e.g. "$9.99", "TRY 349.99") */
  formattedPrice: string;
  currencyCode?: string;
  priceAmountMicros?: number;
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

/**
 * Fixed USD base catalog — revenue anchor protecting against local currency devaluation.
 */
export const POINTS_BASE_PACKAGES: readonly {
  sku: string;
  points: number;
  basePriceUsd: number;
  discount: string | null;
  bestValue?: boolean;
}[] = [
  { sku: 'business_points_100', points: 100, basePriceUsd: 1.99, discount: null },
  { sku: 'business_points_550', points: 550, basePriceUsd: 5.99, discount: '39% OFF' },
  {
    sku: 'business_points_1200',
    points: 1200,
    basePriceUsd: 8.99,
    discount: '58% OFF',
    bestValue: true,
  },
  { sku: 'business_points_6600', points: 6600, basePriceUsd: 29.99, discount: '75% OFF' },
  { sku: 'business_points_15000', points: 15000, basePriceUsd: 54.99, discount: '80% OFF' },
];

/**
 * Baseline reference rates per 1 USD used synchronously before any live FX refresh
 * or when offline. Local prices are ALWAYS calculated from `basePriceUsd * rate`.
 */
export const USD_REFERENCE_RATES: Record<SupportedStoreCurrency, number> = {
  USD: 1,
  TRY: 35.5,
  SAR: 3.75,
  AED: 3.6725,
  EGP: 50.5,
  KWD: 0.308,
  QAR: 3.64,
  BHD: 0.376,
  OMR: 0.385,
  JOD: 0.709,
  MAD: 10.05,
  EUR: 0.94,
  GBP: 0.79,
};

const THREE_DECIMAL_CURRENCIES = new Set<SupportedStoreCurrency>(['KWD', 'BHD', 'OMR', 'JOD']);
const HIGH_NOMINAL_CURRENCIES = new Set<SupportedStoreCurrency>(['TRY', 'EGP', 'MAD']);

const FX_CACHE_STORAGE_KEY = 'business_usd_fx_rates_v1';
const FX_CACHE_TTL_MS = 12 * 60 * 60 * 1000;

let activeExchangeRates: Record<SupportedStoreCurrency, number> = { ...USD_REFERENCE_RATES };
let lastFxSyncAtMs = 0;
let inFlightFxSync: Promise<void> | null = null;
const officialStorePricesBySku = new Map<string, OfficialStoreSkuPrice>();
const storePricingListeners = new Set<() => void>();

function notifyStorePricingListeners(): void {
  storePricingListeners.forEach((listener) => {
    try {
      listener();
    } catch {
      // Ignore subscriber errors
    }
  });
}

function hydrateCachedFxRates(): void {
  if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') return;
  try {
    const raw = window.localStorage.getItem(FX_CACHE_STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as {
      updatedAtMs?: number;
      rates?: Partial<Record<SupportedStoreCurrency, number>>;
    };
    if (!parsed || typeof parsed.updatedAtMs !== 'number' || !parsed.rates) return;
    if (Date.now() - parsed.updatedAtMs > FX_CACHE_TTL_MS) return;

    const merged: Record<SupportedStoreCurrency, number> = { ...USD_REFERENCE_RATES };
    (Object.keys(USD_REFERENCE_RATES) as SupportedStoreCurrency[]).forEach((code) => {
      const val = parsed.rates?.[code];
      if (typeof val === 'number' && Number.isFinite(val) && val > 0 && val < 100000) {
        merged[code] = code === 'USD' ? 1 : val;
      }
    });
    activeExchangeRates = merged;
    lastFxSyncAtMs = parsed.updatedAtMs;
  } catch {
    // Ignore invalid storage data
  }
}

hydrateCachedFxRates();

/**
 * Allows Google Play Billing / App Store StoreKit integration layers to register
 * official localized SKU prices directly without altering store UI components.
 */
export function registerOfficialStorePrices(prices: readonly OfficialStoreSkuPrice[]): void {
  let changed = false;
  for (const entry of prices) {
    if (!entry.sku || !entry.formattedPrice) continue;
    const prev = officialStorePricesBySku.get(entry.sku);
    if (!prev || prev.formattedPrice !== entry.formattedPrice) {
      officialStorePricesBySku.set(entry.sku, { ...entry });
      changed = true;
    }
  }
  if (changed) notifyStorePricingListeners();
}

export function clearOfficialStorePrices(): void {
  if (officialStorePricesBySku.size === 0) return;
  officialStorePricesBySku.clear();
  notifyStorePricingListeners();
}

export function getOfficialStorePrice(sku: string): OfficialStoreSkuPrice | undefined {
  return officialStorePricesBySku.get(sku);
}

/**
 * Refreshes USD-pegged reference FX rates in the background (12h cache, silent fallback).
 * Guarantees local prices track USD value if currencies like TRY or EGP fluctuate.
 */
export async function syncUsdExchangeRates(force = false): Promise<void> {
  if (typeof fetch !== 'function') return;
  if (!force && lastFxSyncAtMs > 0 && Date.now() - lastFxSyncAtMs < FX_CACHE_TTL_MS) return;
  if (inFlightFxSync) return inFlightFxSync;

  inFlightFxSync = (async () => {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), 3500) : null;
    try {
      const response = await fetch('https://open.er-api.com/v6/latest/USD', {
        signal: controller?.signal,
      });
      if (!response.ok) return;
      const payload = (await response.json()) as {
        result?: string;
        rates?: Record<string, unknown>;
      };
      if (!payload || payload.result !== 'success' || !payload.rates) return;

      const nextRates: Record<SupportedStoreCurrency, number> = { ...USD_REFERENCE_RATES };
      let updatedAny = false;
      (Object.keys(USD_REFERENCE_RATES) as SupportedStoreCurrency[]).forEach((code) => {
        if (code === 'USD') {
          nextRates.USD = 1;
          return;
        }
        const candidate = payload.rates?.[code];
        const baseline = USD_REFERENCE_RATES[code];
        // Sanity check: rate must be positive and within 0.25x..4x of baseline to reject corrupt feeds
        if (
          typeof candidate === 'number' &&
          Number.isFinite(candidate) &&
          candidate >= baseline * 0.25 &&
          candidate <= baseline * 4
        ) {
          nextRates[code] = candidate;
          updatedAny = true;
        }
      });

      if (!updatedAny) return;
      activeExchangeRates = nextRates;
      lastFxSyncAtMs = Date.now();
      if (typeof window !== 'undefined' && typeof window.localStorage !== 'undefined') {
        try {
          window.localStorage.setItem(
            FX_CACHE_STORAGE_KEY,
            JSON.stringify({ updatedAtMs: lastFxSyncAtMs, rates: nextRates })
          );
        } catch {
          // Ignore storage quota issues
        }
      }
      notifyStorePricingListeners();
    } catch {
      // Silent fallback to cached / USD_REFERENCE_RATES
    } finally {
      if (timer) clearTimeout(timer);
      inFlightFxSync = null;
    }
  })();

  return inFlightFxSync;
}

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

/**
 * Converts a fixed USD base price into local store currency using upward psychological
 * rounding so converted local values never drop below the USD revenue floor.
 */
export function calculateLocalAmountFromUsd(
  basePriceUsd: number,
  currency: SupportedStoreCurrency,
  rates: Record<SupportedStoreCurrency, number> = activeExchangeRates
): number {
  if (currency === 'USD') {
    return Number(basePriceUsd.toFixed(2));
  }

  const rate = rates[currency] ?? USD_REFERENCE_RATES[currency] ?? 1;
  const raw = basePriceUsd * rate;

  if (THREE_DECIMAL_CURRENCIES.has(currency)) {
    // Round UP to nearest 0.05 (e.g. 0.65 KWD, 3.10 KWD) preserving USD margin
    return Number((Math.ceil(raw * 20 - 1e-6) / 20).toFixed(2));
  }

  if (HIGH_NOMINAL_CURRENCIES.has(currency)) {
    if (raw >= 1000) {
      return Number((Math.ceil((raw + 0.01) / 10) * 10 - 0.01).toFixed(2));
    }
    if (raw >= 100) {
      return Number((Math.ceil((raw + 0.01) / 5) * 5 - 0.01).toFixed(2));
    }
    return Number((Math.ceil(raw) - 0.01).toFixed(2));
  }

  if (raw < 2) {
    return Number((Math.ceil(raw * 10) / 10 - 0.01).toFixed(2));
  }
  return Number((Math.ceil(raw) - 0.01).toFixed(2));
}

export function formatStoreCurrencyAmount(
  amount: number,
  currency: SupportedStoreCurrency
): string {
  const formattedNumber = amount.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  switch (currency) {
    case 'USD':
      return `$${formattedNumber}`;
    case 'EUR':
      return `€${formattedNumber}`;
    case 'GBP':
      return `£${formattedNumber}`;
    case 'TRY':
      return `TRY ${formattedNumber}`;
    default:
      return `${formattedNumber} ${currency}`;
  }
}

export function getUsdPeggedPriceDisplay(
  sku: string,
  basePriceUsd: number,
  currency: SupportedStoreCurrency
): { priceDisplay: string; isOfficialStorePrice: boolean } {
  const official = officialStorePricesBySku.get(sku);
  if (official?.formattedPrice) {
    return {
      priceDisplay: official.formattedPrice,
      isOfficialStorePrice: true,
    };
  }

  const localAmount = calculateLocalAmountFromUsd(basePriceUsd, currency);
  return {
    priceDisplay: formatStoreCurrencyAmount(localAmount, currency),
    isOfficialStorePrice: false,
  };
}

export function getPointsPackagesForCountry(userCountryCode?: string): LocalizedPointsPackage[] {
  const currency = resolveStoreCurrency(userCountryCode);
  return POINTS_BASE_PACKAGES.map((pack) => {
    const { priceDisplay, isOfficialStorePrice } = getUsdPeggedPriceDisplay(
      pack.sku,
      pack.basePriceUsd,
      currency
    );
    return {
      sku: pack.sku,
      points: pack.points,
      basePriceUsd: pack.basePriceUsd,
      priceDisplay,
      discount: pack.discount,
      bestValue: pack.bestValue,
      isOfficialStorePrice,
    };
  });
}

export function getVipProductsForCountry(userCountryCode?: string): GooglePlayBillingProduct[] {
  const currency = resolveStoreCurrency(userCountryCode);
  return VIP_PRODUCTS.map((product) => {
    const { priceDisplay, isOfficialStorePrice } = getUsdPeggedPriceDisplay(
      product.sku,
      product.basePriceUsd,
      currency
    );
    return {
      ...product,
      priceDisplay: `ابتداءً من ${priceDisplay}`,
      isOfficialStorePrice,
    };
  });
}

const VIP_BILLING_PLANS_BASE: Record<
  Exclude<VipTierId, 'none'>,
  readonly {
    sku: string;
    duration: VipBillingDuration;
    titleAr: string;
    monthlyRateUsd: number;
    totalPriceUsd: number;
    discountBadge: string | null;
  }[]
> = {
  vip: [
    {
      sku: 'business_vip_monthly',
      duration: 'monthly',
      titleAr: 'شهر 1',
      monthlyRateUsd: 9.99,
      totalPriceUsd: 9.99,
      discountBadge: null,
    },
    {
      sku: 'business_vip_yearly',
      duration: 'yearly',
      titleAr: 'عام 1',
      monthlyRateUsd: 3.99,
      totalPriceUsd: 47.99,
      discountBadge: '60% OFF',
    },
  ],
  svip: [
    {
      sku: 'business_svip_monthly',
      duration: 'monthly',
      titleAr: 'شهر 1',
      monthlyRateUsd: 19.99,
      totalPriceUsd: 19.99,
      discountBadge: null,
    },
    {
      sku: 'business_svip_yearly',
      duration: 'yearly',
      titleAr: 'عام 1',
      monthlyRateUsd: 9.99,
      totalPriceUsd: 119.99,
      discountBadge: '50% OFF',
    },
  ],
  ultimate: [
    {
      sku: 'business_ultimate_vip_monthly',
      duration: 'monthly',
      titleAr: 'شهر 1',
      monthlyRateUsd: 59.99,
      totalPriceUsd: 59.99,
      discountBadge: null,
    },
    {
      sku: 'business_ultimate_vip_yearly',
      duration: 'yearly',
      titleAr: 'عام 1',
      monthlyRateUsd: 17.99,
      totalPriceUsd: 215.99,
      discountBadge: '70% OFF',
    },
  ],
};

export function getVipBillingPlansForCountry(
  userCountryCode?: string
): Record<Exclude<VipTierId, 'none'>, [LocalizedVipBillingPlan, LocalizedVipBillingPlan]> {
  const currency = resolveStoreCurrency(userCountryCode);
  const buildForTier = (tierId: Exclude<VipTierId, 'none'>) => {
    const plans = VIP_BILLING_PLANS_BASE[tierId].map((plan) => {
      const totalResult = getUsdPeggedPriceDisplay(plan.sku, plan.totalPriceUsd, currency);
      const monthlyRateResult =
        plan.duration === 'monthly'
          ? totalResult
          : getUsdPeggedPriceDisplay(`${plan.sku}_monthly_eq`, plan.monthlyRateUsd, currency);
      return {
        sku: plan.sku,
        tierId,
        duration: plan.duration,
        titleAr: plan.titleAr,
        monthlyRateUsd: plan.monthlyRateUsd,
        totalPriceUsd: plan.totalPriceUsd,
        monthlyRateDisplay: monthlyRateResult.priceDisplay,
        totalPriceDisplay: totalResult.priceDisplay,
        discountBadge: plan.discountBadge,
        isOfficialStorePrice: totalResult.isOfficialStorePrice,
      };
    });
    return plans as unknown as [LocalizedVipBillingPlan, LocalizedVipBillingPlan];
  };

  return {
    vip: buildForTier('vip'),
    svip: buildForTier('svip'),
    ultimate: buildForTier('ultimate'),
  };
}

/**
 * React hook returning USD-anchored localized store & VIP pricing, automatically
 * updating if live reference FX rates refresh or official store SKU prices arrive.
 */
export function useLocalizedStoreCatalog(userCountryCode?: string): {
  currency: SupportedStoreCurrency;
  pointsPackages: LocalizedPointsPackage[];
  vipProducts: GooglePlayBillingProduct[];
  vipBillingPlansByTier: Record<
    Exclude<VipTierId, 'none'>,
    [LocalizedVipBillingPlan, LocalizedVipBillingPlan]
  >;
} {
  const [version, setVersion] = useState(0);

  useEffect(() => {
    const listener = () => setVersion((v) => v + 1);
    storePricingListeners.add(listener);
    void syncUsdExchangeRates();
    return () => {
      storePricingListeners.delete(listener);
    };
  }, []);

  return useMemo(
    () => ({
      currency: resolveStoreCurrency(userCountryCode),
      pointsPackages: getPointsPackagesForCountry(userCountryCode),
      vipProducts: getVipProductsForCountry(userCountryCode),
      vipBillingPlansByTier: getVipBillingPlansForCountry(userCountryCode),
    }),
    [userCountryCode, version]
  );
}
