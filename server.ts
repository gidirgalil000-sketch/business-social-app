import dotenv from 'dotenv';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '.env') });

const PORT = Number(process.env.PORT) || 3000;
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
      1: 1, // login room
      2: 1, // publish stream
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
  const ivStr = makeRandomIv();
  const iv = Buffer.from(ivStr, 'utf8');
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

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '16kb' }));

  // Secure server-side call token endpoint (keeps ZEGO_SERVER_SECRET off the browser)
  // Supports both POST (JSON body) and GET (query params) in case of proxy redirects
  app.all('/api/calls/token', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    if (req.method !== 'POST' && req.method !== 'GET') {
      res.status(405).json({ configured: false, error: 'Method not allowed' });
      return;
    }

    const body = (req.body || {}) as { userId?: unknown; roomId?: unknown };
    const rawUserId =
      typeof body.userId === 'string'
        ? body.userId.trim()
        : typeof req.query.userId === 'string'
        ? req.query.userId.trim()
        : '';
    const rawRoomId =
      typeof body.roomId === 'string'
        ? body.roomId.trim()
        : typeof req.query.roomId === 'string'
        ? req.query.roomId.trim()
        : '';

    if (
      !/^[a-zA-Z0-9_-]{1,64}$/.test(rawUserId) ||
      !/^[a-zA-Z0-9_-]{1,128}$/.test(rawRoomId)
    ) {
      res.status(400).json({ configured: false, error: 'Invalid userId or roomId' });
      return;
    }

    const secret = (
      process.env.ZEGO_SERVER_SECRET ||
      process.env.VITE_CALLS_SERVER_SECRET ||
      ''
    ).trim();
    if (!secret || secret.length !== 32) {
      res.status(503).json({
        configured: false,
        appId: ZEGO_APP_ID,
        error: 'Server call secret not configured in ZEGO_SERVER_SECRET',
      });
      return;
    }

    try {
      const token = generateZegoToken04(ZEGO_APP_ID, rawUserId, secret, rawRoomId, 3600);
      res.json({
        configured: true,
        appId: ZEGO_APP_ID,
        token,
        roomId: rawRoomId,
        userId: rawUserId,
        expiresIn: 3600,
      });
    } catch {
      res.status(500).json({ configured: false, error: 'Failed to issue call token' });
    }
  });

  app.all('/api/*', (_req, res) => {
    res.status(404).json({ configured: false, error: 'API endpoint not found' });
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    app.get('/.well-known/assetlinks.json', (_req, res) => {
      res.type('application/json');
      res.sendFile(path.join(distDir, '.well-known', 'assetlinks.json'));
    });
    app.use(express.static(distDir, { dotfiles: 'allow' }));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
