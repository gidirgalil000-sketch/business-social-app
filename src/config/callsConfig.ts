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

const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {};
const parsedAppId = Number(env.VITE_CALLS_APP_ID);

export const APP_ID: number =
  Number.isFinite(parsedAppId) && parsedAppId > 0 ? parsedAppId : 462519222;

const CLIENT_FALLBACK_SECRET = (env.VITE_CALLS_SERVER_SECRET || '').trim();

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

async function generateBrowserToken04(
  appId: number,
  userId: string,
  secret: string,
  roomId: string,
  effectiveTimeInSeconds = 3600
): Promise<string | null> {
  if (!secret || secret.length !== 32 || !window.crypto?.subtle) {
    return null;
  }

  try {
    const createTime = Math.floor(Date.now() / 1000);
    const expireTime = createTime + effectiveTimeInSeconds;
    const nonce = Math.floor(Math.random() * 2147483647);

    const payloadObject = {
      room_id: roomId,
      privilege: {
        1: 1,
        2: 1,
      },
      stream_id_list: null,
    };

    const tokenInfo = {
      app_id: appId,
      user_id: userId,
      nonce,
      ctime: createTime,
      expire: expireTime,
      payload: JSON.stringify(payloadObject),
    };

    const encoder = new TextEncoder();
    const plainBytes = encoder.encode(JSON.stringify(tokenInfo));
    const secretBytes = encoder.encode(secret);
    const iv = window.crypto.getRandomValues(new Uint8Array(16));

    const cryptoKey = await window.crypto.subtle.importKey(
      'raw',
      secretBytes,
      { name: 'AES-CBC' },
      false,
      ['encrypt']
    );

    const encryptedBuffer = await window.crypto.subtle.encrypt(
      { name: 'AES-CBC', iv },
      cryptoKey,
      plainBytes
    );
    const encryptedBytes = new Uint8Array(encryptedBuffer);

    const totalLength = 8 + 2 + iv.length + 2 + encryptedBytes.length;
    const packed = new Uint8Array(totalLength);
    const view = new DataView(packed.buffer);

    view.setBigInt64(0, BigInt(expireTime), false);
    view.setUint16(8, iv.length, false);
    packed.set(iv, 10);
    view.setUint16(10 + iv.length, encryptedBytes.length, false);
    packed.set(encryptedBytes, 12 + iv.length);

    let binary = '';
    for (let i = 0; i < packed.length; i++) {
      binary += String.fromCharCode(packed[i]);
    }
    return `04${btoa(binary)}`;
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

  if (CLIENT_FALLBACK_SECRET) {
    const clientToken = await generateBrowserToken04(
      APP_ID,
      userId,
      CLIENT_FALLBACK_SECRET,
      roomId,
      3600
    );
    if (clientToken) {
      return { appId: APP_ID, token: clientToken };
    }
  }

  return null;
}
