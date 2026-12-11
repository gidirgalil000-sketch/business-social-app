import dotenv from 'dotenv';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '.env') });

const PORT = Number(process.env.PORT) || 3000;
const ZEGO_APP_ID =
  Number(process.env.VITE_CALLS_APP_ID || process.env.ZEGO_APP_ID) || 462519222;

const MAX_CHAT_VIDEO_BYTES = 50 * 1024 * 1024; // 50 MB
const MAX_VIDEO_CACHE_BYTES = 600 * 1024 * 1024; // 600 MB temp directory cap
const VIDEO_UPLOAD_DIR = path.resolve(os.tmpdir(), 'biz-chat-videos');
const ALLOWED_VIDEO_EXTENSIONS = new Set(['mp4', 'webm', 'mov', 'm4v', '3gp', 'mkv', 'avi']);
const VIDEO_MIME_BY_EXT: Record<string, string> = {
  mp4: 'video/mp4',
  webm: 'video/webm',
  mov: 'video/quicktime',
  m4v: 'video/x-m4v',
  '3gp': 'video/3gpp',
  mkv: 'video/x-matroska',
  avi: 'video/x-msvideo',
};

function loadFirebaseWebApiKey(): string {
  try {
    const raw = fs.readFileSync(path.resolve(__dirname, 'firebase-applet-config.json'), 'utf8');
    const parsed = JSON.parse(raw) as { apiKey?: unknown };
    return typeof parsed.apiKey === 'string' ? parsed.apiKey.trim() : '';
  } catch {
    return '';
  }
}

const FIREBASE_WEB_API_KEY = loadFirebaseWebApiKey();
const verifiedTokenCache = new Map<string, { uid: string; expiresAt: number }>();

async function verifyFirebaseBearerToken(idToken: string): Promise<string | null> {
  const token = idToken.trim();
  if (!token || !FIREBASE_WEB_API_KEY) return null;

  const now = Date.now();
  const cached = verifiedTokenCache.get(token);
  if (cached && cached.expiresAt > now) {
    return cached.uid;
  }

  try {
    const resp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(FIREBASE_WEB_API_KEY)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken: token }),
      }
    );
    if (!resp.ok) {
      verifiedTokenCache.delete(token);
      return null;
    }
    const data = (await resp.json()) as { users?: Array<{ localId?: unknown }> };
    const uid =
      Array.isArray(data?.users) && typeof data.users[0]?.localId === 'string'
        ? data.users[0].localId.trim()
        : '';
    if (!uid) return null;

    if (verifiedTokenCache.size > 500) {
      verifiedTokenCache.clear();
    }
    verifiedTokenCache.set(token, { uid, expiresAt: now + 5 * 60 * 1000 });
    return uid;
  } catch {
    return null;
  }
}

function resolveVideoExtension(contentType: string, extHeader: string): string | null {
  const cleanHeaderExt = extHeader.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (ALLOWED_VIDEO_EXTENSIONS.has(cleanHeaderExt)) {
    return cleanHeaderExt;
  }
  const ct = contentType.toLowerCase();
  if (!ct.startsWith('video/')) return null;
  if (ct.includes('webm')) return 'webm';
  if (ct.includes('quicktime')) return 'mov';
  if (ct.includes('x-m4v')) return 'm4v';
  if (ct.includes('3gpp')) return '3gp';
  if (ct.includes('matroska')) return 'mkv';
  if (ct.includes('msvideo')) return 'avi';
  return 'mp4';
}

async function pruneUploadedVideoCacheIfNeeded(): Promise<void> {
  try {
    const entries = await fs.promises.readdir(VIDEO_UPLOAD_DIR);
    const stats = await Promise.all(
      entries.map(async (name) => {
        const fullPath = path.join(VIDEO_UPLOAD_DIR, name);
        try {
          const st = await fs.promises.stat(fullPath);
          return st.isFile() ? { fullPath, size: st.size, mtimeMs: st.mtimeMs } : null;
        } catch {
          return null;
        }
      })
    );
    const files = stats.filter((x): x is { fullPath: string; size: number; mtimeMs: number } => Boolean(x));
    let totalBytes = files.reduce((sum, f) => sum + f.size, 0);
    if (totalBytes <= MAX_VIDEO_CACHE_BYTES) return;
    files.sort((a, b) => a.mtimeMs - b.mtimeMs);
    for (const f of files) {
      if (totalBytes <= MAX_VIDEO_CACHE_BYTES * 0.8) break;
      try {
        await fs.promises.unlink(f.fullPath);
        totalBytes -= f.size;
      } catch {
        // ignore single unlink failure
      }
    }
  } catch {
    // ignore cleanup errors
  }
}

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
  fs.mkdirSync(VIDEO_UPLOAD_DIR, { recursive: true });
  const app = express();
  app.use(express.json({ limit: '16kb' }));

  app.use('/api', (req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, HEAD, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-File-Ext, X-Chat-Id');
    res.setHeader('Access-Control-Max-Age', '86400');
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  // Authenticated streaming video upload for 1-on-1 & group chats (supports up to 50MB)
  app.post('/api/media/upload-video', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');

    const authHeader = typeof req.headers.authorization === 'string' ? req.headers.authorization : '';
    const bearerMatch = authHeader.match(/^Bearer\s+(.+)$/i);
    if (!bearerMatch?.[1]) {
      res.status(401).json({
        ok: false,
        code: 'unauthorized',
        error: 'يرجى تسجيل الدخول لإرسال الفيديو.',
      });
      return;
    }

    const uid = await verifyFirebaseBearerToken(bearerMatch[1]);
    if (!uid) {
      res.status(401).json({
        ok: false,
        code: 'unauthorized',
        error: 'انتهت صلاحية الجلسة أو تعذر التحقق من الهوية، يرجى إعادة تسجيل الدخول.',
      });
      return;
    }

    const contentType = typeof req.headers['content-type'] === 'string' ? req.headers['content-type'] : '';
    const extHeader = typeof req.headers['x-file-ext'] === 'string' ? req.headers['x-file-ext'] : '';
    const ext = resolveVideoExtension(contentType, extHeader);
    if (!ext) {
      res.status(415).json({
        ok: false,
        code: 'unsupported-format',
        error: 'صيغة الفيديو غير مدعومة. يرجى اختيار ملف MP4 أو WebM أو MOV.',
      });
      return;
    }

    const declaredLength = Number(req.headers['content-length']);
    if (Number.isFinite(declaredLength) && declaredLength > MAX_CHAT_VIDEO_BYTES) {
      res.status(413).json({
        ok: false,
        code: 'too-large',
        error: 'حجم الفيديو يتجاوز الحد الأقصى المسموح (50 ميغابايت).',
      });
      return;
    }

    await pruneUploadedVideoCacheIfNeeded();

    const safeUid = uid.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 48) || 'user';
    const fileName = `${safeUid}_${Date.now()}_${crypto.randomBytes(4).toString('hex')}.${ext}`;
    const targetPath = path.resolve(VIDEO_UPLOAD_DIR, fileName);
    if (!targetPath.startsWith(VIDEO_UPLOAD_DIR + path.sep)) {
      res.status(400).json({ ok: false, code: 'invalid-path', error: 'مسار الملف غير صالح.' });
      return;
    }

    let receivedBytes = 0;
    let settled = false;
    const writeStream = fs.createWriteStream(targetPath);

    const cleanupFile = () => {
      fs.unlink(targetPath, () => {});
    };

    const failRequest = (status: number, code: string, error: string) => {
      if (settled) return;
      settled = true;
      try {
        writeStream.destroy();
      } catch {
        // ignore
      }
      cleanupFile();
      if (!res.headersSent) {
        res.status(status).json({ ok: false, code, error });
      }
    };

    req.on('data', (chunk: Buffer) => {
      if (settled) return;
      receivedBytes += chunk.length;
      if (receivedBytes > MAX_CHAT_VIDEO_BYTES) {
        failRequest(
          413,
          'too-large',
          'حجم الفيديو يتجاوز الحد الأقصى المسموح (50 ميغابايت).'
        );
        return;
      }
      if (!writeStream.write(chunk)) {
        req.pause();
        writeStream.once('drain', () => {
          if (!settled) req.resume();
        });
      }
    });

    req.on('end', () => {
      if (settled) return;
      if (receivedBytes <= 0) {
        failRequest(400, 'empty-file', 'ملف الفيديو فارغ أو لم يتم استلام بياناته.');
        return;
      }
      writeStream.end();
    });

    req.on('aborted', () => {
      if (settled) return;
      settled = true;
      try {
        writeStream.destroy();
      } catch {
        // ignore
      }
      cleanupFile();
    });

    req.on('error', () => {
      failRequest(500, 'upload-stream-error', 'تعذر استكمال استلام بيانات الفيديو على الخادم.');
    });

    writeStream.on('error', () => {
      failRequest(500, 'storage-write-error', 'تعذر حفظ ملف الفيديو في التخزين المؤقت للخادم.');
    });

    writeStream.on('finish', () => {
      if (settled) return;
      settled = true;
      if (!res.headersSent) {
        res.status(201).json({
          ok: true,
          url: `/api/media/video/${encodeURIComponent(fileName)}`,
          size: receivedBytes,
        });
      }
    });
  });

  // HTTP 206 Range-enabled video streaming playback (supports GET & HEAD)
  const handleServeVideo = async (req: express.Request, res: express.Response) => {
    const rawName = String(req.params.fileName || '');
    const match = rawName.match(/^([a-zA-Z0-9_-]{4,140})\.(mp4|webm|mov|m4v|3gp|mkv|avi)$/i);
    if (!match) {
      res.status(400).json({ ok: false, error: 'Invalid video filename' });
      return;
    }

    const filePath = path.resolve(VIDEO_UPLOAD_DIR, rawName);
    if (!filePath.startsWith(VIDEO_UPLOAD_DIR + path.sep)) {
      res.status(400).json({ ok: false, error: 'Invalid video path' });
      return;
    }

    let stat: fs.Stats;
    try {
      stat = await fs.promises.stat(filePath);
    } catch {
      res.status(404).json({ ok: false, error: 'Video not found' });
      return;
    }

    if (!stat.isFile()) {
      res.status(404).json({ ok: false, error: 'Video not found' });
      return;
    }

    const ext = match[2].toLowerCase();
    const contentType = VIDEO_MIME_BY_EXT[ext] || 'video/mp4';
    const fileSize = stat.size;
    const rangeHeader = req.headers.range;

    res.setHeader('Content-Type', contentType);
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Cache-Control', 'public, max-age=604800');

    if (rangeHeader) {
      const parts = rangeHeader.replace(/bytes=/, '').split('-');
      const start = Math.max(0, parseInt(parts[0], 10) || 0);
      const parsedEnd = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
      const end = Math.min(fileSize - 1, Number.isFinite(parsedEnd) ? parsedEnd : fileSize - 1);

      if (start >= fileSize || start > end) {
        res.status(416).setHeader('Content-Range', `bytes */${fileSize}`).end();
        return;
      }

      res.status(206);
      res.setHeader('Content-Range', `bytes ${start}-${end}/${fileSize}`);
      res.setHeader('Content-Length', String(end - start + 1));
      if (req.method === 'HEAD') {
        res.end();
        return;
      }
      fs.createReadStream(filePath, { start, end }).pipe(res);
      return;
    }

    res.status(200);
    res.setHeader('Content-Length', String(fileSize));
    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    fs.createReadStream(filePath).pipe(res);
  };

  app.get('/api/media/video/:fileName', handleServeVideo);
  app.head('/api/media/video/:fileName', handleServeVideo);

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
