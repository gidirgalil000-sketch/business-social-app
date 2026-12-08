import { UserProfile } from '../types/app';
import { ALL_COUNTRIES } from '../data/countries';

export interface Coordinates {
  latitude: number;
  longitude: number;
}

export interface CountryLocationMeta {
  countryCode: string;
  countryNameAr: string;
  countryFlag: string;
}

export interface ResolvedLocationDetails extends Coordinates {
  city?: string;
  countryCode?: string;
  countryNameAr?: string;
  countryFlag?: string;
}

const EARTH_RADIUS_KM = 6371;

export const CUSTOM_LOCATION_COOLDOWN_MS = 24 * 60 * 60 * 1000;
export const MAP_TILE_SIZE = 256;

export interface MapPresetCity {
  nameAr: string;
  nameEn: string;
  countryAr: string;
  countryCode: string;
  latitude: number;
  longitude: number;
}

export const MAP_PRESET_CITIES: MapPresetCity[] = [
  // Syria
  { nameAr: 'دمشق', nameEn: 'Damascus', countryAr: 'سوريا', countryCode: 'SY', latitude: 33.5138, longitude: 36.2765 },
  { nameAr: 'حلب', nameEn: 'Aleppo', countryAr: 'سوريا', countryCode: 'SY', latitude: 36.2021, longitude: 37.1343 },
  { nameAr: 'حمص', nameEn: 'Homs', countryAr: 'سوريا', countryCode: 'SY', latitude: 34.7324, longitude: 36.7137 },
  { nameAr: 'اللاذقية', nameEn: 'Latakia', countryAr: 'سوريا', countryCode: 'SY', latitude: 35.5317, longitude: 35.7901 },
  { nameAr: 'حماة', nameEn: 'Hama', countryAr: 'سوريا', countryCode: 'SY', latitude: 35.1318, longitude: 36.7578 },
  { nameAr: 'طرطوس', nameEn: 'Tartus', countryAr: 'سوريا', countryCode: 'SY', latitude: 34.8959, longitude: 35.8867 },
  // Saudi Arabia
  { nameAr: 'الرياض', nameEn: 'Riyadh', countryAr: 'السعودية', countryCode: 'SA', latitude: 24.7136, longitude: 46.6753 },
  { nameAr: 'جدة', nameEn: 'Jeddah', countryAr: 'السعودية', countryCode: 'SA', latitude: 21.4858, longitude: 39.1925 },
  { nameAr: 'الدمام', nameEn: 'Dammam', countryAr: 'السعودية', countryCode: 'SA', latitude: 26.4207, longitude: 50.0888 },
  { nameAr: 'مكة', nameEn: 'Makkah', countryAr: 'السعودية', countryCode: 'SA', latitude: 21.3891, longitude: 39.8579 },
  { nameAr: 'المدينة المنورة', nameEn: 'Madinah', countryAr: 'السعودية', countryCode: 'SA', latitude: 24.5247, longitude: 39.5692 },
  { nameAr: 'الخبر', nameEn: 'Khobar', countryAr: 'السعودية', countryCode: 'SA', latitude: 26.2172, longitude: 50.1971 },
  // UAE
  { nameAr: 'دبي', nameEn: 'Dubai', countryAr: 'الإمارات', countryCode: 'AE', latitude: 25.2048, longitude: 55.2708 },
  { nameAr: 'أبوظبي', nameEn: 'Abu Dhabi', countryAr: 'الإمارات', countryCode: 'AE', latitude: 24.4539, longitude: 54.3773 },
  { nameAr: 'الشارقة', nameEn: 'Sharjah', countryAr: 'الإمارات', countryCode: 'AE', latitude: 25.3463, longitude: 55.4209 },
  { nameAr: 'العين', nameEn: 'Al Ain', countryAr: 'الإمارات', countryCode: 'AE', latitude: 24.1302, longitude: 55.8023 },
  { nameAr: 'عجمان', nameEn: 'Ajman', countryAr: 'الإمارات', countryCode: 'AE', latitude: 25.4052, longitude: 55.5136 },
  // Egypt
  { nameAr: 'القاهرة', nameEn: 'Cairo', countryAr: 'مصر', countryCode: 'EG', latitude: 30.0444, longitude: 31.2357 },
  { nameAr: 'الإسكندرية', nameEn: 'Alexandria', countryAr: 'مصر', countryCode: 'EG', latitude: 31.2001, longitude: 29.9187 },
  { nameAr: 'الجيزة', nameEn: 'Giza', countryAr: 'مصر', countryCode: 'EG', latitude: 30.0131, longitude: 31.2089 },
  { nameAr: 'المنصورة', nameEn: 'Mansoura', countryAr: 'مصر', countryCode: 'EG', latitude: 31.0409, longitude: 31.3785 },
  { nameAr: 'شرم الشيخ', nameEn: 'Sharm El Sheikh', countryAr: 'مصر', countryCode: 'EG', latitude: 27.9158, longitude: 34.33 },
  // Jordan, Lebanon, Iraq, Palestine
  { nameAr: 'عمّان', nameEn: 'Amman', countryAr: 'الأردن', countryCode: 'JO', latitude: 31.9454, longitude: 35.9284 },
  { nameAr: 'إربد', nameEn: 'Irbid', countryAr: 'الأردن', countryCode: 'JO', latitude: 32.5568, longitude: 35.8469 },
  { nameAr: 'الزرقاء', nameEn: 'Zarqa', countryAr: 'الأردن', countryCode: 'JO', latitude: 32.0728, longitude: 36.088 },
  { nameAr: 'العقبة', nameEn: 'Aqaba', countryAr: 'الأردن', countryCode: 'JO', latitude: 29.5321, longitude: 35.0063 },
  { nameAr: 'بيروت', nameEn: 'Beirut', countryAr: 'لبنان', countryCode: 'LB', latitude: 33.8938, longitude: 35.5018 },
  { nameAr: 'طرابلس', nameEn: 'Tripoli', countryAr: 'لبنان', countryCode: 'LB', latitude: 34.4335, longitude: 35.8442 },
  { nameAr: 'صيدا', nameEn: 'Sidon', countryAr: 'لبنان', countryCode: 'LB', latitude: 33.5571, longitude: 35.3729 },
  { nameAr: 'بغداد', nameEn: 'Baghdad', countryAr: 'العراق', countryCode: 'IQ', latitude: 33.3152, longitude: 44.3661 },
  { nameAr: 'أربيل', nameEn: 'Erbil', countryAr: 'العراق', countryCode: 'IQ', latitude: 36.1911, longitude: 44.0092 },
  { nameAr: 'البصرة', nameEn: 'Basra', countryAr: 'العراق', countryCode: 'IQ', latitude: 30.5085, longitude: 47.7804 },
  { nameAr: 'الموصل', nameEn: 'Mosul', countryAr: 'العراق', countryCode: 'IQ', latitude: 36.3489, longitude: 43.1577 },
  { nameAr: 'النجف', nameEn: 'Najaf', countryAr: 'العراق', countryCode: 'IQ', latitude: 32.0, longitude: 44.33 },
  { nameAr: 'القدس', nameEn: 'Jerusalem', countryAr: 'فلسطين', countryCode: 'PS', latitude: 31.7683, longitude: 35.2137 },
  { nameAr: 'رام الله', nameEn: 'Ramallah', countryAr: 'فلسطين', countryCode: 'PS', latitude: 31.9038, longitude: 35.2034 },
  { nameAr: 'غزة', nameEn: 'Gaza', countryAr: 'فلسطين', countryCode: 'PS', latitude: 31.5017, longitude: 34.4668 },
  { nameAr: 'نابلس', nameEn: 'Nablus', countryAr: 'فلسطين', countryCode: 'PS', latitude: 32.2211, longitude: 35.2544 },
  // Gulf
  { nameAr: 'مدينة الكويت', nameEn: 'Kuwait City', countryAr: 'الكويت', countryCode: 'KW', latitude: 29.3759, longitude: 47.9774 },
  { nameAr: 'حولي', nameEn: 'Hawalli', countryAr: 'الكويت', countryCode: 'KW', latitude: 29.3328, longitude: 48.0286 },
  { nameAr: 'السالمية', nameEn: 'Salmiya', countryAr: 'الكويت', countryCode: 'KW', latitude: 29.3339, longitude: 48.0761 },
  { nameAr: 'الدوحة', nameEn: 'Doha', countryAr: 'قطر', countryCode: 'QA', latitude: 25.2854, longitude: 51.531 },
  { nameAr: 'الوكرة', nameEn: 'Al Wakrah', countryAr: 'قطر', countryCode: 'QA', latitude: 25.1659, longitude: 51.5976 },
  { nameAr: 'المنامة', nameEn: 'Manama', countryAr: 'البحرين', countryCode: 'BH', latitude: 26.2285, longitude: 50.586 },
  { nameAr: 'مسقط', nameEn: 'Muscat', countryAr: 'عُمان', countryCode: 'OM', latitude: 23.588, longitude: 58.3829 },
  { nameAr: 'صلالة', nameEn: 'Salalah', countryAr: 'عُمان', countryCode: 'OM', latitude: 17.0194, longitude: 54.0897 },
  // Maghreb, Yemen & Sudan
  { nameAr: 'الرباط', nameEn: 'Rabat', countryAr: 'المغرب', countryCode: 'MA', latitude: 34.0209, longitude: -6.8416 },
  { nameAr: 'الدار البيضاء', nameEn: 'Casablanca', countryAr: 'المغرب', countryCode: 'MA', latitude: 33.5731, longitude: -7.5898 },
  { nameAr: 'مراكش', nameEn: 'Marrakesh', countryAr: 'المغرب', countryCode: 'MA', latitude: 31.6295, longitude: -7.9811 },
  { nameAr: 'طنجة', nameEn: 'Tangier', countryAr: 'المغرب', countryCode: 'MA', latitude: 35.7595, longitude: -5.834 },
  { nameAr: 'فاس', nameEn: 'Fes', countryAr: 'المغرب', countryCode: 'MA', latitude: 34.0181, longitude: -5.0078 },
  { nameAr: 'الجزائر', nameEn: 'Algiers', countryAr: 'الجزائر', countryCode: 'DZ', latitude: 36.7538, longitude: 3.0588 },
  { nameAr: 'وهران', nameEn: 'Oran', countryAr: 'الجزائر', countryCode: 'DZ', latitude: 35.6977, longitude: -0.6308 },
  { nameAr: 'تونس', nameEn: 'Tunis', countryAr: 'تونس', countryCode: 'TN', latitude: 36.8065, longitude: 10.1815 },
  { nameAr: 'سوسة', nameEn: 'Sousse', countryAr: 'تونس', countryCode: 'TN', latitude: 35.8256, longitude: 10.6084 },
  { nameAr: 'بنغازي', nameEn: 'Benghazi', countryAr: 'ليبيا', countryCode: 'LY', latitude: 32.1194, longitude: 20.0868 },
  { nameAr: 'صنعاء', nameEn: 'Sanaa', countryAr: 'اليمن', countryCode: 'YE', latitude: 15.3694, longitude: 44.191 },
  { nameAr: 'عدن', nameEn: 'Aden', countryAr: 'اليمن', countryCode: 'YE', latitude: 12.7855, longitude: 45.0187 },
  { nameAr: 'الخرطوم', nameEn: 'Khartoum', countryAr: 'السودان', countryCode: 'SD', latitude: 15.5007, longitude: 32.5599 },
  // Diaspora
  { nameAr: 'إسطنبول', nameEn: 'Istanbul', countryAr: 'تركيا', countryCode: 'TR', latitude: 41.0082, longitude: 28.9784 },
  { nameAr: 'أنقرة', nameEn: 'Ankara', countryAr: 'تركيا', countryCode: 'TR', latitude: 39.9334, longitude: 32.8597 },
  { nameAr: 'برلين', nameEn: 'Berlin', countryAr: 'ألمانيا', countryCode: 'DE', latitude: 52.52, longitude: 13.405 },
  { nameAr: 'ميونخ', nameEn: 'Munich', countryAr: 'ألمانيا', countryCode: 'DE', latitude: 48.1351, longitude: 11.582 },
  { nameAr: 'لندن', nameEn: 'London', countryAr: 'بريطانيا', countryCode: 'GB', latitude: 51.5072, longitude: -0.1276 },
  { nameAr: 'باريس', nameEn: 'Paris', countryAr: 'فرنسا', countryCode: 'FR', latitude: 48.8566, longitude: 2.3522 },
  { nameAr: 'نيويورك', nameEn: 'New York', countryAr: 'أمريكا', countryCode: 'US', latitude: 40.7128, longitude: -74.006 },
  { nameAr: 'تورونتو', nameEn: 'Toronto', countryAr: 'كندا', countryCode: 'CA', latitude: 43.6532, longitude: -79.3832 },
];

// Approximate fallback city/country centers used ONLY when live GPS coordinates
// have not been recorded yet for a user, keeping distance estimates non-blocking.
const CITY_COORDS: Record<string, Coordinates> = {
  ...Object.fromEntries(
    MAP_PRESET_CITIES.map((c) => [c.nameAr, { latitude: c.latitude, longitude: c.longitude }])
  ),
  عمان: { latitude: 31.9454, longitude: 35.9284 },
};

const COUNTRY_COORDS: Record<string, Coordinates> = {
  SY: { latitude: 33.5138, longitude: 36.2765 },
  SA: { latitude: 24.7136, longitude: 46.6753 },
  AE: { latitude: 25.2048, longitude: 55.2708 },
  EG: { latitude: 30.0444, longitude: 31.2357 },
  JO: { latitude: 31.9454, longitude: 35.9284 },
  LB: { latitude: 33.8938, longitude: 35.5018 },
  IQ: { latitude: 33.3152, longitude: 44.3661 },
  KW: { latitude: 29.3759, longitude: 47.9774 },
  QA: { latitude: 25.2854, longitude: 51.531 },
  BH: { latitude: 26.2285, longitude: 50.586 },
  OM: { latitude: 23.588, longitude: 58.3829 },
  PS: { latitude: 31.7683, longitude: 35.2137 },
  MA: { latitude: 33.9716, longitude: -6.8498 },
  DZ: { latitude: 36.7538, longitude: 3.0588 },
  TN: { latitude: 36.8065, longitude: 10.1815 },
  LY: { latitude: 32.8872, longitude: 13.1913 },
  YE: { latitude: 15.3694, longitude: 44.191 },
  SD: { latitude: 15.5007, longitude: 32.5599 },
  TR: { latitude: 41.0082, longitude: 28.9784 },
  DE: { latitude: 52.52, longitude: 13.405 },
  GB: { latitude: 51.5072, longitude: -0.1276 },
  FR: { latitude: 48.8566, longitude: 2.3522 },
  US: { latitude: 40.7128, longitude: -74.006 },
  CA: { latitude: 43.6532, longitude: -79.3832 },
};

export function isValidCoordinates(
  lat?: number | null,
  lng?: number | null
): boolean {
  return (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

/**
 * Rounds GPS coordinates to 4 decimal places (~11 m) to keep Haversine
 * proximity accurate while avoiding raw high-precision street pinpoint storage.
 */
export function roundCoordinate(value: number): number {
  return Math.round(value * 10000) / 10000;
}

export function clampLatLng(lat: number, lng: number): Coordinates {
  const safeLat = Number.isFinite(lat) ? Math.max(-85.0511, Math.min(85.0511, lat)) : 24.7136;
  let safeLng = Number.isFinite(lng) ? lng : 46.6753;
  while (safeLng > 180) safeLng -= 360;
  while (safeLng < -180) safeLng += 360;
  return {
    latitude: roundCoordinate(safeLat),
    longitude: roundCoordinate(safeLng),
  };
}

export function latLngToWorldPixel(
  lat: number,
  lng: number,
  zoom: number
): { x: number; y: number } {
  const clamped = clampLatLng(lat, lng);
  const scale = MAP_TILE_SIZE * Math.pow(2, zoom);
  const sinLat = Math.sin((clamped.latitude * Math.PI) / 180);
  const x = ((clamped.longitude + 180) / 360) * scale;
  const y =
    (0.5 - Math.log((1 + sinLat) / (1 - sinLat)) / (4 * Math.PI)) * scale;
  return { x, y };
}

export function worldPixelToLatLng(
  x: number,
  y: number,
  zoom: number
): Coordinates {
  const scale = MAP_TILE_SIZE * Math.pow(2, zoom);
  const wrappedX = ((x % scale) + scale) % scale;
  const clampedY = Math.max(0, Math.min(scale, y));
  const lng = (wrappedX / scale) * 360 - 180;
  const n = Math.PI - (2 * Math.PI * clampedY) / scale;
  const lat = (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
  return clampLatLng(lat, lng);
}

export function formatCooldownRemainingArabic(remainingMs: number): string {
  const safeMs = Math.max(0, remainingMs);
  const totalSec = Math.ceil(safeMs / 1000);
  const hours = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  if (hours > 0 && mins > 0) {
    return `${hours} ساعة و ${mins} دقيقة`;
  }
  if (hours > 0) {
    return `${hours} ساعة`;
  }
  if (mins > 0) {
    return `${mins} دقيقة`;
  }
  return 'أقل من دقيقة';
}

export function formatCooldownClock(remainingMs: number): string {
  const totalSec = Math.max(0, Math.floor(remainingMs / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function calculateHaversineDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_KM * c;
}

export function formatDistanceKm(rawKm: number): {
  distanceKm: number;
  distanceLabel: string;
} {
  if (!Number.isFinite(rawKm) || rawKm < 0) {
    return { distanceKm: 0, distanceLabel: '< 1km' };
  }
  if (rawKm < 1) {
    return {
      distanceKm: Number(rawKm.toFixed(2)),
      distanceLabel: '< 1km',
    };
  }
  const rounded = Math.max(1, Math.round(rawKm));
  return {
    distanceKm: rounded,
    distanceLabel: `${rounded}km`,
  };
}

export function getFallbackCityCoordinates(
  city?: string,
  countryCode?: string
): Coordinates | null {
  const cleanCity = (city || '').trim();
  if (cleanCity && CITY_COORDS[cleanCity]) {
    return CITY_COORDS[cleanCity];
  }
  const cleanCountry = (countryCode || '').trim().toUpperCase();
  if (cleanCountry && COUNTRY_COORDS[cleanCountry]) {
    return COUNTRY_COORDS[cleanCountry];
  }
  return null;
}

export function resolveUserDistance(
  viewer: Pick<UserProfile, 'latitude' | 'longitude' | 'city' | 'countryCode'>,
  target: UserProfile
): {
  distanceKm: number;
  distanceLabel: string;
  usedRealGps: boolean;
} {
  if (target.isOfficialSupport) {
    return {
      distanceKm: 0,
      distanceLabel: 'رسمي',
      usedRealGps: false,
    };
  }

  const viewerHasGps = isValidCoordinates(viewer.latitude, viewer.longitude);
  const targetHasGps = isValidCoordinates(target.latitude, target.longitude);

  const viewerCoords = viewerHasGps
    ? { latitude: viewer.latitude!, longitude: viewer.longitude! }
    : getFallbackCityCoordinates(viewer.city, viewer.countryCode);

  const targetCoords = targetHasGps
    ? { latitude: target.latitude!, longitude: target.longitude! }
    : getFallbackCityCoordinates(target.city, target.countryCode);

  if (viewerCoords && targetCoords) {
    // If neither user has GPS yet and both share the exact same city & country,
    // treat their city-center distance as within < 1km.
    if (
      !viewerHasGps &&
      !targetHasGps &&
      viewer.city &&
      target.city &&
      viewer.city.trim() === target.city.trim() &&
      viewer.countryCode === target.countryCode
    ) {
      return {
        distanceKm: 0.5,
        distanceLabel: '< 1km',
        usedRealGps: false,
      };
    }

    const rawKm = calculateHaversineDistanceKm(
      viewerCoords.latitude,
      viewerCoords.longitude,
      targetCoords.latitude,
      targetCoords.longitude
    );
    const formatted = formatDistanceKm(rawKm);
    return {
      ...formatted,
      usedRealGps: viewerHasGps && targetHasGps,
    };
  }

  if (
    viewer.city &&
    target.city &&
    viewer.city.trim() === target.city.trim() &&
    viewer.countryCode === target.countryCode
  ) {
    return {
      distanceKm: 0.5,
      distanceLabel: '< 1km',
      usedRealGps: false,
    };
  }

  return {
    distanceKm: typeof target.distanceKm === 'number' && Number.isFinite(target.distanceKm)
      ? Math.max(1, Math.round(target.distanceKm))
      : 50,
    distanceLabel: target.city?.trim() ? target.city.trim() : target.countryNameAr || 'غير محدد',
    usedRealGps: false,
  };
}

function normalizeArabicText(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[\u064B-\u065F]/g, '');
}

function isoCodeToFlagEmoji(code: string): string {
  const upper = code.trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(upper)) return '🌍';
  if (upper === 'SY') return 'SY';
  return String.fromCodePoint(
    127397 + upper.charCodeAt(0),
    127397 + upper.charCodeAt(1)
  );
}

export function resolveCountryMeta(
  countryCode?: string | null,
  countryNameHint?: string | null
): CountryLocationMeta | null {
  const cleanCode = (countryCode || '').trim().toUpperCase();
  if (cleanCode) {
    const byCode = ALL_COUNTRIES.find((c) => c.code.toUpperCase() === cleanCode);
    if (byCode) {
      return {
        countryCode: byCode.code,
        countryNameAr: byCode.nameAr,
        countryFlag: byCode.flag,
      };
    }
  }

  const cleanHint = (countryNameHint || '').trim();
  if (cleanHint) {
    const normHint = normalizeArabicText(cleanHint);
    const byName = ALL_COUNTRIES.find(
      (c) =>
        normalizeArabicText(c.nameAr) === normHint ||
        c.nameEn.trim().toLowerCase() === cleanHint.toLowerCase() ||
        normalizeArabicText(c.nameAr).includes(normHint) ||
        normHint.includes(normalizeArabicText(c.nameAr))
    );
    if (byName) {
      return {
        countryCode: byName.code,
        countryNameAr: byName.nameAr,
        countryFlag: byName.flag,
      };
    }
  }

  if (/^[A-Z]{2}$/.test(cleanCode)) {
    return {
      countryCode: cleanCode,
      countryNameAr: cleanHint || cleanCode,
      countryFlag: isoCodeToFlagEmoji(cleanCode),
    };
  }

  return null;
}

export function resolvePresetCityDetails(city: MapPresetCity): ResolvedLocationDetails {
  const countryMeta = resolveCountryMeta(city.countryCode, city.countryAr);
  return {
    latitude: clampLatLng(city.latitude, city.longitude).latitude,
    longitude: clampLatLng(city.latitude, city.longitude).longitude,
    city: city.nameAr,
    countryCode: countryMeta?.countryCode || city.countryCode,
    countryNameAr: countryMeta?.countryNameAr || city.countryAr,
    countryFlag: countryMeta?.countryFlag || isoCodeToFlagEmoji(city.countryCode),
  };
}

export function findNearestPresetCity(
  lat: number,
  lng: number,
  maxDistanceKm = 250
): { city: MapPresetCity; distanceKm: number } | null {
  if (!isValidCoordinates(lat, lng)) return null;
  let best: MapPresetCity | null = null;
  let minDist = Infinity;
  for (const c of MAP_PRESET_CITIES) {
    const d = calculateHaversineDistanceKm(lat, lng, c.latitude, c.longitude);
    if (d < minDist) {
      minDist = d;
      best = c;
    }
  }
  if (best && minDist <= maxDistanceKm) {
    return { city: best, distanceKm: minDist };
  }
  return null;
}

export function matchPresetCityOrCountry(rawQuery: string): ResolvedLocationDetails | null {
  const norm = normalizeArabicText(rawQuery);
  if (!norm) return null;

  const exactCity = MAP_PRESET_CITIES.find(
    (c) =>
      normalizeArabicText(c.nameAr) === norm ||
      c.nameEn.trim().toLowerCase() === rawQuery.trim().toLowerCase()
  );
  if (exactCity) return resolvePresetCityDetails(exactCity);

  const partialCity = MAP_PRESET_CITIES.find(
    (c) =>
      normalizeArabicText(c.nameAr).includes(norm) ||
      c.nameEn.toLowerCase().includes(rawQuery.trim().toLowerCase()) ||
      normalizeArabicText(c.countryAr) === norm ||
      normalizeArabicText(c.countryAr).includes(norm)
  );
  if (partialCity) return resolvePresetCityDetails(partialCity);

  const matchedCountry = ALL_COUNTRIES.find(
    (c) =>
      normalizeArabicText(c.nameAr) === norm ||
      c.nameEn.trim().toLowerCase() === rawQuery.trim().toLowerCase()
  );
  if (matchedCountry) {
    const presetForCountry = MAP_PRESET_CITIES.find(
      (p) => p.countryCode.toUpperCase() === matchedCountry.code.toUpperCase()
    );
    if (presetForCountry) {
      return resolvePresetCityDetails(presetForCountry);
    }
    const fallbackCoords = COUNTRY_COORDS[matchedCountry.code.toUpperCase()];
    if (fallbackCoords) {
      return {
        latitude: fallbackCoords.latitude,
        longitude: fallbackCoords.longitude,
        city: matchedCountry.cities[0] || matchedCountry.nameAr,
        countryCode: matchedCountry.code,
        countryNameAr: matchedCountry.nameAr,
        countryFlag: matchedCountry.flag,
      };
    }
  }

  return null;
}

interface NominatimAddress {
  city?: string;
  town?: string;
  village?: string;
  municipality?: string;
  county?: string;
  state?: string;
  region?: string;
  country?: string;
  country_code?: string;
}

export async function reverseGeocodeCoordinates(
  lat: number,
  lng: number,
  options?: { signal?: AbortSignal; timeoutMs?: number }
): Promise<ResolvedLocationDetails> {
  const clamped = clampLatLng(lat, lng);
  const nearest = findNearestPresetCity(clamped.latitude, clamped.longitude, 250);
  const fallbackPreset = nearest ? resolvePresetCityDetails(nearest.city) : null;

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const externalSignal = options?.signal;
  const onExternalAbort = () => {
    try {
      controller?.abort();
    } catch {
      // ignore
    }
  };
  if (externalSignal) {
    if (externalSignal.aborted) {
      return {
        ...clamped,
        city: fallbackPreset?.city,
        countryCode: fallbackPreset?.countryCode,
        countryNameAr: fallbackPreset?.countryNameAr,
        countryFlag: fallbackPreset?.countryFlag,
      };
    }
    externalSignal.addEventListener('abort', onExternalAbort, { once: true });
  }

  const timeoutId = window.setTimeout(() => {
    try {
      controller?.abort();
    } catch {
      // ignore
    }
  }, options?.timeoutMs ?? 4000);

  try {
    const resp = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&addressdetails=1&lat=${encodeURIComponent(
        clamped.latitude
      )}&lon=${encodeURIComponent(clamped.longitude)}&zoom=10&accept-language=ar`,
      controller ? { signal: controller.signal } : undefined
    );
    if (!resp.ok) {
      throw new Error('reverse_geo_failed');
    }
    const data = (await resp.json()) as {
      name?: string;
      display_name?: string;
      address?: NominatimAddress;
    };
    const addr = data.address;
    const rawCity =
      addr?.city ||
      addr?.town ||
      addr?.village ||
      addr?.municipality ||
      addr?.county ||
      addr?.state ||
      addr?.region ||
      data.name ||
      addr?.country ||
      '';
    const countryMeta = resolveCountryMeta(addr?.country_code, addr?.country);
    const cleanCity = rawCity.trim().slice(0, 80);

    return {
      latitude: clamped.latitude,
      longitude: clamped.longitude,
      city: cleanCity || fallbackPreset?.city || countryMeta?.countryNameAr || 'موقع مخصص',
      countryCode: countryMeta?.countryCode || fallbackPreset?.countryCode,
      countryNameAr: countryMeta?.countryNameAr || fallbackPreset?.countryNameAr,
      countryFlag: countryMeta?.countryFlag || fallbackPreset?.countryFlag,
    };
  } catch {
    return {
      latitude: clamped.latitude,
      longitude: clamped.longitude,
      city: fallbackPreset?.city || 'موقع مخصص',
      countryCode: fallbackPreset?.countryCode,
      countryNameAr: fallbackPreset?.countryNameAr,
      countryFlag: fallbackPreset?.countryFlag,
    };
  } finally {
    window.clearTimeout(timeoutId);
    if (externalSignal) {
      externalSignal.removeEventListener('abort', onExternalAbort);
    }
  }
}

export async function forwardGeocodeLocation(
  rawQuery: string,
  options?: { timeoutMs?: number }
): Promise<ResolvedLocationDetails | null> {
  const clean = rawQuery.trim();
  if (!clean) return null;

  const presetMatch = matchPresetCityOrCountry(clean);
  if (presetMatch) return presetMatch;

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timeoutId = window.setTimeout(() => {
    try {
      controller?.abort();
    } catch {
      // ignore
    }
  }, options?.timeoutMs ?? 4500);

  try {
    const resp = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&limit=1&accept-language=ar&q=${encodeURIComponent(
        clean
      )}`,
      controller ? { signal: controller.signal } : undefined
    );
    if (!resp.ok) return null;
    const data = (await resp.json()) as Array<{
      lat?: string;
      lon?: string;
      name?: string;
      display_name?: string;
      address?: NominatimAddress;
    }>;
    if (!Array.isArray(data) || data.length === 0) return null;

    const first = data[0];
    const parsedLat = Number(first.lat);
    const parsedLng = Number(first.lon);
    if (!isValidCoordinates(parsedLat, parsedLng)) return null;

    const clamped = clampLatLng(parsedLat, parsedLng);
    const addr = first.address;
    const rawCity =
      addr?.city ||
      addr?.town ||
      addr?.village ||
      addr?.municipality ||
      addr?.state ||
      first.name ||
      first.display_name?.split(',')[0] ||
      clean;
    const countryMeta = resolveCountryMeta(addr?.country_code, addr?.country);
    const nearest = findNearestPresetCity(clamped.latitude, clamped.longitude, 180);

    return {
      latitude: clamped.latitude,
      longitude: clamped.longitude,
      city: rawCity.trim().slice(0, 80),
      countryCode: countryMeta?.countryCode || nearest?.city.countryCode,
      countryNameAr: countryMeta?.countryNameAr || nearest?.city.countryAr,
      countryFlag:
        countryMeta?.countryFlag ||
        (nearest ? isoCodeToFlagEmoji(nearest.city.countryCode) : undefined),
    };
  } catch {
    return null;
  } finally {
    window.clearTimeout(timeoutId);
  }
}
