// Lightweight PWA Service Worker for بزنس (Business)
// Supports immediate installation & instant updates without blocking stale caches.

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      if (typeof caches !== 'undefined') {
        const keys = await caches.keys();
        await Promise.all(keys.map((key) => caches.delete(key)));
      }
      await self.clients.claim();
    })()
  );
});

const OFFLINE_HTML = `<!doctype html>
<html lang="ar" dir="rtl">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="theme-color" content="#FF6B8B" />
    <title>بزنس - غير متصل</title>
    <style>
      body {
        margin: 0;
        min-height: 100vh;
        display: flex;
        align-items: center;
        justify-content: center;
        background: #fff;
        color: #171717;
        font-family: system-ui, -apple-system, sans-serif;
        padding: 24px;
        text-align: center;
      }
      .card { max-width: 340px; }
      .badge {
        width: 72px;
        height: 72px;
        border-radius: 50%;
        background: #FF6B8B;
        color: #fff;
        font-size: 36px;
        font-weight: 900;
        display: flex;
        align-items: center;
        justify-content: center;
        margin: 0 auto 16px;
      }
      h1 { font-size: 18px; margin: 0 0 8px; }
      p { font-size: 13px; color: #737373; line-height: 1.6; margin: 0 0 20px; }
      button {
        border: 0;
        border-radius: 14px;
        background: #FF6B8B;
        color: #fff;
        font-size: 13px;
        font-weight: 700;
        padding: 12px 24px;
        cursor: pointer;
      }
    </style>
  </head>
  <body>
    <div class="card">
      <div class="badge">B</div>
      <h1>لا يوجد اتصال بالإنترنت</h1>
      <p>تحقق من اتصالك بالشبكة ثم أعد المحاولة لمتابعة الدردشة والمكالمات في بزنس.</p>
      <button onclick="location.reload()">إعادة المحاولة</button>
    </div>
  </body>
</html>`;

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  // Leave cross-origin services (Firebase, ZEGOCLOUD, Google Fonts) and backend APIs untouched
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api/')) {
    return;
  }

  // Always prefer network so every deployment updates immediately
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(
        () =>
          new Response(OFFLINE_HTML, {
            status: 503,
            headers: { 'Content-Type': 'text/html; charset=utf-8' },
          })
      )
    );
    return;
  }

  event.respondWith(fetch(request));
});
