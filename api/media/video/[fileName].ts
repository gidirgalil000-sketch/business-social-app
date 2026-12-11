import fs from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import os from 'node:os';
import path from 'node:path';

const VIDEO_UPLOAD_DIR = path.resolve(os.tmpdir(), 'biz-chat-videos');
const VIDEO_MIME_BY_EXT: Record<string, string> = {
  mp4: 'video/mp4',
  webm: 'video/webm',
  mov: 'video/quicktime',
  m4v: 'video/x-m4v',
  '3gp': 'video/3gpp',
  mkv: 'video/x-matroska',
  avi: 'video/x-msvideo',
};

interface ServerlessReq extends IncomingMessage {
  query?: Record<string, string | string[] | undefined>;
}

function applyCors(res: ServerResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Range, Content-Type');
  res.setHeader('Access-Control-Max-Age', '86400');
}

function sendJson(res: ServerResponse, status: number, payload: unknown) {
  if (res.headersSent) return;
  applyCors(res);
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

export default async function handler(req: ServerlessReq, res: ServerResponse) {
  applyCors(res);
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    sendJson(res, 405, { ok: false, error: 'Method not allowed' });
    return;
  }

  const urlObj = new URL(req.url || '/', 'http://localhost');
  const queryName = req.query?.fileName;
  const rawFromPath = urlObj.pathname.split('/').pop() || '';
  const rawName = decodeURIComponent(
    typeof queryName === 'string'
      ? queryName
      : Array.isArray(queryName)
      ? queryName[0] || ''
      : rawFromPath
  );

  const match = rawName.match(/^([a-zA-Z0-9_-]{4,140})\.(mp4|webm|mov|m4v|3gp|mkv|avi)$/i);
  if (!match) {
    sendJson(res, 400, { ok: false, error: 'Invalid video filename' });
    return;
  }

  const filePath = path.resolve(VIDEO_UPLOAD_DIR, rawName);
  if (!filePath.startsWith(VIDEO_UPLOAD_DIR + path.sep)) {
    sendJson(res, 400, { ok: false, error: 'Invalid video path' });
    return;
  }

  let stat: fs.Stats;
  try {
    stat = await fs.promises.stat(filePath);
  } catch {
    sendJson(res, 404, { ok: false, error: 'Video not found' });
    return;
  }

  if (!stat.isFile()) {
    sendJson(res, 404, { ok: false, error: 'Video not found' });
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
      res.statusCode = 416;
      res.setHeader('Content-Range', `bytes */${fileSize}`);
      res.end();
      return;
    }

    res.statusCode = 206;
    res.setHeader('Content-Range', `bytes ${start}-${end}/${fileSize}`);
    res.setHeader('Content-Length', String(end - start + 1));
    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    fs.createReadStream(filePath, { start, end }).pipe(res);
    return;
  }

  res.statusCode = 200;
  res.setHeader('Content-Length', String(fileSize));
  if (req.method === 'HEAD') {
    res.end();
    return;
  }
  fs.createReadStream(filePath).pipe(res);
}
