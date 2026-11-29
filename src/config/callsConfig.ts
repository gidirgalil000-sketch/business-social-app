/**
 * إعدادات نظام المكالمات الصوتية والمرئية المباشرة (Real-Time Audio & Video Calls)
 * جاهز للربط المباشر مع ZEGOCLOUD Express / UIKit SDK أو Agora RTC SDK
 *
 * ملاحظة أمنية مهمة:
 * - تم تعيين رقم التطبيق العام APP_ID = 462519222 للعميل.
 * - حفاظاً على أمان مشروعك، يجب عدم وضع SERVER_SECRET داخل كود المتصفح مطلقاً،
 *   بل يتم حفظه في متغيرات البيئة على الخادم باسم ZEGO_SERVER_SECRET وتوليد التوكن
 *   تلقائياً عبر مسار الخادم الآمن: POST /api/calls/token
 */

export type CallsProvider = 'zegocloud' | 'agora';

export interface CallsConfig {
  provider: CallsProvider;
  APP_ID: number;
  tokenEndpoint: string;
  mediaConstraints: {
    audio: MediaTrackConstraints;
    videoFront: MediaTrackConstraints;
    videoBack: MediaTrackConstraints;
  };
}

const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {};
const parsedAppId = Number(env.VITE_CALLS_APP_ID);

export const APP_ID: number =
  Number.isFinite(parsedAppId) && parsedAppId > 0 ? parsedAppId : 462519222;

export const CALLS_CONFIG: CallsConfig = {
  provider: 'zegocloud',
  APP_ID,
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

export function isCallsSdkConfigured(): boolean {
  return Boolean(CALLS_CONFIG.APP_ID);
}

export function buildCallRoomId(localUserId: string, remoteUserId: string): string {
  const safeLocal = localUserId.replace(/[^a-zA-Z0-9_-]/g, '_');
  const safeRemote = remoteUserId.replace(/[^a-zA-Z0-9_-]/g, '_');
  const sorted = [safeLocal, safeRemote].sort().join('_');
  return `business_room_${sorted}`;
}

export interface CallTokenResponse {
  configured: boolean;
  appId?: number;
  token?: string;
  roomId?: string;
  userId?: string;
  expiresIn?: number;
}

export async function fetchCallToken(
  userId: string,
  roomId: string
): Promise<CallTokenResponse | null> {
  try {
    const res = await fetch(CALLS_CONFIG.tokenEndpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, roomId }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as CallTokenResponse;
    return data;
  } catch {
    return null;
  }
}
