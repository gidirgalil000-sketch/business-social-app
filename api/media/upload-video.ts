import crypto from 'node:crypto';
import fs from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import os from 'node:os';
import path from 'node:path';

const MAX_SERVERLESS_VIDEO_BYTES = 4_200_000; // Stay safely under Vercel's 4.5MB body cap
const MAX_INLINE_DATAURL_CHARS = 495_000;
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
  const envKey = (process.env.FIREBASE_WEB_API_KEY || process.env.VITE_FIREBASE_API_KEY || '').trim();
  if (envKey) return envKey;
  try {
    const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    const raw = fs.readFileSync(configPath, 'utf8');
    const parsed = JSON.parse(raw) as { apiKey?: unknown };
    return typeof parsed.apiKey === 'string' ? parsed.apiKey.trim() : '';
  } catch {
    return '';
  }
}

async function verifyFirebaseBearerToken(idToken: string): Promise<string | null> {
  const token = idToken.trim();
  const apiKey = loadFirebaseWebApiKey();
  if (!token || !apiKey) return null;

  try {
    const resp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken: token }),
      }
    );
    if (!resp.ok) return null;
    const data = (await resp.json()) as { users?: Array<{ localId?: unknown }> };
    const uid =
      Array.isArray(data?.users) && typeof data.users[0]?.localId === 'string'
        ? data.users[0].localId.trim()
        : '';
    return uid || null;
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

function applyCors(res: ServerResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-File-Ext, X-Chat-Id');
  res.setHeader('Access-Control-Max-Age', '86400');
}

function sendJson(res: ServerResponse, status: number, payload: unknown) {
  if (res.headersSent) return;
  applyCors(res);
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}

async function readRawBody(req: IncomingMessage, maxBytes: number): Promise<Buffer> {
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buf.length;
    if (total > maxBytes) {
      throw new Error('PAYLOAD_TOO_LARGE');
    }
    chunks.push(buf);
  }
  return Buffer.concat(chunks);
}

export const config = {
  api: {
    bodyParser: false,
  },
};

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  applyCors(res);
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }
  if (req.method !== 'POST') {
    sendJson(res, 405, { ok: false, code: 'method-not-allowed', error: 'Method not allowed' });
    return;
  }

  const authHeader = typeof req.headers.authorization === 'string' ? req.headers.authorization : '';
  const bearerMatch = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!bearerMatch?.[1]) {
    sendJson(res, 401, {
      ok: false,
      code: 'unauthorized',
      error: 'يرجى تسجيل الدخول لإرسال الفيديو.',
    });
    return;
  }

  const uid = await verifyFirebaseBearerToken(bearerMatch[1]);
  if (!uid) {
    sendJson(res, 401, {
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
    sendJson(res, 415, {
      ok: false,
      code: 'unsupported-format',
      error: 'صيغة الفيديو غير مدعومة. يرجى اختيار ملف MP4 أو WebM أو MOV.',
    });
    return;
  }

  const declaredLength = Number(req.headers['content-length']);
  if (Number.isFinite(declaredLength) && declaredLength > MAX_SERVERLESS_VIDEO_BYTES) {
    sendJson(res, 413, {
      ok: false,
      code: 'too-large',
      canCompressFallback: true,
      error: 'حجم الفيديو يتجاوز حد الرفع السريع عبر الخادم.',
    });
    return;
  }

  let bodyBuffer: Buffer;
  try {
    bodyBuffer = await readRawBody(req, MAX_SERVERLESS_VIDEO_BYTES);
  } catch (err) {
    if (err instanceof Error && err.message === 'PAYLOAD_TOO_LARGE') {
      sendJson(res, 413, {
        ok: false,
        code: 'too-large',
        canCompressFallback: true,
        error: 'حجم الفيديو يتجاوز حد الرفع عبر الخادم.',
      });
      return;
    }
    sendJson(res, 500, {
      ok: false,
      code: 'upload-stream-error',
      error: 'تعذر استكمال استلام بيانات الفيديو على الخادم.',
    });
    return;
  }

  if (bodyBuffer.length === 0) {
    sendJson(res, 400, {
      ok: false,
      code: 'empty-file',
      error: 'ملف الفيديو فارغ أو لم يتم استلام بياناته.',
    });
    return;
  }

  const safeUid = uid.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 48) || 'user';
  const fileName = `${safeUid}_${Date.now()}_${crypto.randomBytes(4).toString('hex')}.${ext}`;
  const mime = VIDEO_MIME_BY_EXT[ext] || 'video/mp4';

  // 1. If Vercel Blob token is configured, store persistently in Vercel Blob
  const blobToken = (process.env.BLOB_READ_WRITE_TOKEN || '').trim();
  if (blobToken) {
    try {
      const blobResp = await fetch(
        `https://blob.vercel-storage.com/chat_videos/${encodeURIComponent(fileName)}`,
        {
          method: 'PUT',
          headers: {
            Authorization: `Bearer ${blobToken}`,
            'Content-Type': mime,
            'x-api-version': '7',
          },
          body: new Uint8Array(bodyBuffer),
        }
      );
      if (blobResp.ok) {
        const blobJson = (await blobResp.json()) as { url?: unknown };
        if (typeof blobJson.url === 'string' && blobJson.url) {
          sendJson(res, 201, { ok: true, url: blobJson.url, size: bodyBuffer.length });
          return;
        }
      }
    } catch {
      // Fall through to inline/disk handling below
    }
  }

  // 2. If the file fits inside Firestore's inline videoUrl budget, return a permanent Data URL
  const candidateDataUrl = `data:${mime};base64,${bodyBuffer.toString('base64')}`;
  if (candidateDataUrl.length <= MAX_INLINE_DATAURL_CHARS) {
    sendJson(res, 201, {
      ok: true,
      url: candidateDataUrl,
      size: bodyBuffer.length,
    });
    return;
  }

  // 3. On ephemeral serverless environments without shared Blob/Firebase Storage,
  // avoid writing large files to instance-local /tmp that would 404 for other users;
  // signal client to perform inline compression fallback instead.
  if (process.env.VERCEL === '1' || process.env.AWS_LAMBDA_FUNCTION_NAME) {
    sendJson(res, 503, {
      ok: false,
      code: 'stateless-storage-unavailable',
      canCompressFallback: true,
      error: 'جاري ضغط الفيديو تلقائياً لحفظه بشكل دائم في المحادثة.',
    });
    return;
  }

  // 4. Single-node fallback storage with path traversal confinement
  try {
    await fs.promises.mkdir(VIDEO_UPLOAD_DIR, { recursive: true });
    const targetPath = path.resolve(VIDEO_UPLOAD_DIR, fileName);
    if (!targetPath.startsWith(VIDEO_UPLOAD_DIR + path.sep)) {
      sendJson(res, 400, { ok: false, code: 'invalid-path', error: 'مسار الملف غير صالح.' });
      return;
    }
    await fs.promises.writeFile(targetPath, bodyBuffer);
    sendJson(res, 201, {
      ok: true,
      url: `/api/media/video/${encodeURIComponent(fileName)}`,
      size: bodyBuffer.length,
    });
  } catch {
    sendJson(res, 500, {
      ok: false,
      code: 'storage-write-error',
      error: 'تعذر حفظ ملف الفيديو على الخادم.',
    });
  }
}
