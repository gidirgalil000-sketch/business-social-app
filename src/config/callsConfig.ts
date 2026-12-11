import {
  isCapacitorNative,
  isCrossOriginUrl,
  normalizeBaseUrl,
  resolveApiUrl,
} from '../utils/apiBase';

/**
 * إعدادات نظام المكالمات الصوتية والمرئية المباشرة (ZEGOCLOUD Real-Time Audio & Video Calls)
 */

export type CallsProvider = 'zegocloud';

export interface CallsConfig {
  provider: CallsProvider;
  APP_ID: number;
  serverUrls: string[];
  tokenEndpoint: string;
  mediaConstraints: {
    audio: MediaTrackConstraints;
    videoFront: MediaTrackConstraints;
    videoBack: MediaTrackConstraints;
  };
}

const parsedAppId = Number(import.meta.env.VITE_CALLS_APP_ID);

export const APP_ID: number =
  Number.isFinite(parsedAppId) && parsedAppId > 0 ? parsedAppId : 462519222;

export const CALLS_CONFIG: CallsConfig = {
  provider: 'zegocloud',
  APP_ID,
  serverUrls: [
    `wss://webliveroom${APP_ID}-api.zegocloud.com/ws`,
    `wss://webliveroom${APP_ID}-api-bak.zegocloud.com/ws`,
  ],
  tokenEndpoint: '/api/calls/token',
  mediaConstraints: {
    audio: {
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
    },
    videoFront: {
      facingMode: { ideal: 'user' },
      width: { ideal: 720 },
      height: { ideal: 1280 },
    },
    videoBack: {
      facingMode: { ideal: 'environment' },
      width: { ideal: 720 },
      height: { ideal: 1280 },
    },
  },
};

export function resolveCallTokenEndpoint(): string {
  const explicitTokenUrl = (
    (import.meta.env.VITE_CALLS_TOKEN_URL as string | undefined) || ''
  ).trim();
  if (/^https?:\/\//i.test(explicitTokenUrl)) {
    return explicitTokenUrl.replace(/\/+$/, '');
  }
  if (explicitTokenUrl.startsWith('/')) {
    return resolveApiUrl(explicitTokenUrl);
  }
  const explicitBase = normalizeBaseUrl(
    (import.meta.env.VITE_API_BASE_URL as string | undefined) || ''
  );
  if (explicitBase && isCapacitorNative()) {
    return `${explicitBase}${CALLS_CONFIG.tokenEndpoint}`;
  }
  return resolveApiUrl(CALLS_CONFIG.tokenEndpoint);
}

export function isCallsSdkConfigured(): boolean {
  return Boolean(CALLS_CONFIG.APP_ID);
}

export function buildCallRoomId(localUserId: string, remoteUserId: string): string {
  const safeLocal = localUserId.replace(/[^a-zA-Z0-9_-]/g, '_');
  const safeRemote = remoteUserId.replace(/[^a-zA-Z0-9_-]/g, '_');
  const sorted = [safeLocal, safeRemote].sort().join('_');
  return `business_room_${sorted}`.slice(0, 120);
}

export interface CallTokenResponse {
  configured: boolean;
  appId?: number;
  token?: string;
  roomId?: string;
  userId?: string;
  expiresIn?: number;
  error?: string;
}

export type ResolveCallTokenResult =
  | { ok: true; appId: number; token: string }
  | { ok: false; status?: number; reason: string };

async function parseTokenResponse(res: Response): Promise<{
  isJson: boolean;
  data: CallTokenResponse | null;
}> {
  const contentType = res.headers.get('content-type') || '';
  if (!contentType.toLowerCase().includes('application/json')) {
    return { isJson: false, data: null };
  }
  try {
    const data = (await res.json()) as CallTokenResponse;
    return { isJson: true, data };
  } catch {
    return { isJson: false, data: null };
  }
}

export async function fetchCallToken(
  userId: string,
  roomId: string
): Promise<ResolveCallTokenResult> {
  const endpoint = resolveCallTokenEndpoint();
  const crossOrigin = isCrossOriginUrl(endpoint);
  const fetchCredentials: RequestCredentials = crossOrigin ? 'omit' : 'same-origin';

  if (isCapacitorNative() && endpoint.startsWith('/')) {
    return {
      ok: false,
      reason:
        'يرجى ضبط رابط الخادم الكامل في VITE_API_BASE_URL داخل إعدادات البناء ليعمل الصوت المباشر في تطبيق الأندرويد',
    };
  }

  try {
    let res = await fetch(endpoint, {
      method: 'POST',
      credentials: fetchCredentials,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, roomId }),
    });

    let parsed = await parseTokenResponse(res);

    // If a proxy redirect or gateway converted/rejected POST or returned HTML, retry via GET
    if ((!parsed.isJson || res.status === 405) && res.status !== 503 && res.status !== 400) {
      const qs = new URLSearchParams({ userId, roomId }).toString();
      const separator = endpoint.includes('?') ? '&' : '?';
      res = await fetch(`${endpoint}${separator}${qs}`, {
        method: 'GET',
        credentials: fetchCredentials,
      });
      parsed = await parseTokenResponse(res);
    }

    if (!parsed.isJson || !parsed.data) {
      return {
        ok: false,
        status: res.status,
        reason: `استجابة غير صالحة من مسار التوكن (${res.status || 'network'})`,
      };
    }

    if (!res.ok || !parsed.data.configured || !parsed.data.token) {
      return {
        ok: false,
        status: res.status,
        reason: parsed.data.error || `رفض الخادم إصدار التوكن (${res.status})`,
      };
    }

    return {
      ok: true,
      appId: parsed.data.appId || APP_ID,
      token: parsed.data.token,
    };
  } catch (err) {
    return {
      ok: false,
      reason: err instanceof Error ? err.message : 'تعذر الوصول إلى خادم التوكن',
    };
  }
}

export async function resolveCallToken(
  userId: string,
  roomId: string
): Promise<ResolveCallTokenResult> {
  return fetchCallToken(userId, roomId);
}
