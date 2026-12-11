/**
 * Resolves backend API URLs across both Web (same-origin) and Capacitor Native
 * builds (where window.location runs at https://localhost or capacitor://localhost).
 */

const API_BASE_STORAGE_KEY = 'biz_api_base_url_v1';
export const DEFAULT_PRODUCTION_API_BASE_URL = 'https://business-social-app.vercel.app';

interface CapacitorGlobal {
  Capacitor?: {
    isNativePlatform?: () => boolean;
    getPlatform?: () => string;
  };
}

export function normalizeBaseUrl(raw?: string | null): string {
  if (!raw || typeof raw !== 'string') return '';
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!/^https?:\/\/[^/\s]+/i.test(trimmed)) return '';
  return trimmed;
}

export function isCapacitorNative(): boolean {
  if (typeof window === 'undefined') return false;
  const cap = (window as unknown as CapacitorGlobal).Capacitor;
  if (typeof cap?.isNativePlatform === 'function') {
    try {
      if (cap.isNativePlatform()) return true;
    } catch {
      // ignore detection error
    }
  }
  const proto = window.location?.protocol || '';
  if (proto === 'capacitor:' || proto === 'ionic:') return true;
  // Capacitor Android defaults to https://localhost (port empty)
  const host = window.location?.hostname || '';
  const port = window.location?.port || '';
  return (host === 'localhost' || host === '127.0.0.1') && !port && proto === 'https:';
}

export function getConfiguredApiBaseUrl(): string {
  const fromEnv = normalizeBaseUrl(
    (import.meta.env.VITE_API_BASE_URL as string | undefined) || ''
  );
  if (fromEnv) return fromEnv;

  if (typeof window !== 'undefined') {
    try {
      const fromStorage = normalizeBaseUrl(window.localStorage.getItem(API_BASE_STORAGE_KEY));
      if (fromStorage) return fromStorage;
    } catch {
      // ignore storage errors
    }
  }
  return DEFAULT_PRODUCTION_API_BASE_URL;
}

export function resolveApiUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  const configuredBase = getConfiguredApiBaseUrl();

  if (isCapacitorNative()) {
    return configuredBase ? `${configuredBase}${cleanPath}` : cleanPath;
  }

  // On web, keep same-origin relative /api/* paths intact
  return cleanPath;
}

export function isCrossOriginUrl(url: string): boolean {
  if (!/^https?:\/\//i.test(url) || typeof window === 'undefined') return false;
  try {
    return new URL(url).origin !== window.location.origin;
  } catch {
    return false;
  }
}
