import crypto from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';

const ZEGO_APP_ID =
  Number(process.env.VITE_CALLS_APP_ID || process.env.ZEGO_APP_ID) || 462519222;

function makeRandomIv(): string {
  const chars = '0123456789abcdefghijklmnopqrstuvwxyz';
  let result = '';
  for (let i = 0; i < 16; i += 1) {
    result += chars[crypto.randomInt(0, chars.length)];
  }
  return result;
}

function generateZegoToken04(
  appId: number,
  userId: string,
  secret: string,
  roomId: string,
  effectiveTimeInSeconds = 3600
): string {
  if (!secret || secret.length !== 32) {
    throw new Error('Invalid server secret length');
  }

  const createTime = Math.floor(Date.now() / 1000);
  const expireTime = createTime + effectiveTimeInSeconds;
  const nonce = crypto.randomInt(-2147483648, 2147483647);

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

  const plainText = JSON.stringify(tokenInfo);
  const iv = Buffer.from(makeRandomIv(), 'utf8');
  const key = Buffer.from(secret, 'utf8');
  const cipher = crypto.createCipheriv('aes-256-cbc', key, iv);
  const encrypted = Buffer.concat([cipher.update(plainText, 'utf8'), cipher.final()]);

  const b1 = Buffer.alloc(8);
  b1.writeBigInt64BE(BigInt(expireTime), 0);

  const b2 = Buffer.alloc(2);
  b2.writeUInt16BE(iv.length, 0);

  const b3 = Buffer.alloc(2);
  b3.writeUInt16BE(encrypted.length, 0);

  const packed = Buffer.concat([b1, b2, iv, b3, encrypted]);
  return `04${packed.toString('base64')}`;
}

interface ServerlessReq extends IncomingMessage {
  body?: unknown;
  query?: Record<string, string | string[] | undefined>;
}

function applyCors(res: ServerResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Access-Control-Max-Age', '86400');
}

function sendJson(res: ServerResponse, status: number, payload: unknown) {
  applyCors(res);
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}

export default async function handler(req: ServerlessReq, res: ServerResponse) {
  applyCors(res);
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }
  if (req.method !== 'POST' && req.method !== 'GET') {
    sendJson(res, 405, { configured: false, error: 'Method not allowed' });
    return;
  }

  let bodyObj: { userId?: unknown; roomId?: unknown } = {};
  if (req.body && typeof req.body === 'object') {
    bodyObj = req.body as { userId?: unknown; roomId?: unknown };
  } else if (typeof req.body === 'string') {
    try {
      bodyObj = JSON.parse(req.body) as { userId?: unknown; roomId?: unknown };
    } catch {
      bodyObj = {};
    }
  }

  const urlObj = new URL(req.url || '/', 'http://localhost');
  const qUser = req.query?.userId ?? urlObj.searchParams.get('userId') ?? undefined;
  const qRoom = req.query?.roomId ?? urlObj.searchParams.get('roomId') ?? undefined;

  const rawUserId =
    typeof bodyObj.userId === 'string'
      ? bodyObj.userId.trim()
      : typeof qUser === 'string'
      ? qUser.trim()
      : '';
  const rawRoomId =
    typeof bodyObj.roomId === 'string'
      ? bodyObj.roomId.trim()
      : typeof qRoom === 'string'
      ? qRoom.trim()
      : '';

  if (
    !/^[a-zA-Z0-9_-]{1,64}$/.test(rawUserId) ||
    !/^[a-zA-Z0-9_-]{1,128}$/.test(rawRoomId)
  ) {
    sendJson(res, 400, { configured: false, error: 'Invalid userId or roomId' });
    return;
  }

  const secret = (
    process.env.ZEGO_SERVER_SECRET ||
    process.env.VITE_CALLS_SERVER_SECRET ||
    ''
  ).trim();
  if (!secret || secret.length !== 32) {
    sendJson(res, 503, {
      configured: false,
      appId: ZEGO_APP_ID,
      error: 'Server call secret not configured in ZEGO_SERVER_SECRET',
    });
    return;
  }

  try {
    const token = generateZegoToken04(ZEGO_APP_ID, rawUserId, secret, rawRoomId, 3600);
    sendJson(res, 200, {
      configured: true,
      appId: ZEGO_APP_ID,
      token,
      roomId: rawRoomId,
      userId: rawUserId,
      expiresIn: 3600,
    });
  } catch {
    sendJson(res, 500, { configured: false, error: 'Failed to issue call token' });
  }
}
