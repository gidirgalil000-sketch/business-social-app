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
    'wss://webliveroom-api.zegocloud.com/ws',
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

export async function resolveCallToken(
  userId: string,
  roomId: string
): Promise<{ appId: number; token: string } | null> {
  const serverRes = await fetchCallToken(userId, roomId);
  if (serverRes?.configured && serverRes.token) {
    return {
      appId: serverRes.appId || APP_ID,
      token: serverRes.token,
    };
  }

  return null;
}
