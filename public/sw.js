/* Deep Computers — Service Worker
 * Strategy:
 *   - App shell: cache-first (HTML, CSS, JS, fonts, icons)
 *   - API GET requests: network-first with stale fallback (offline = read past data)
 *   - API mutations: network-only (no offline writes — too risky for inventory)
 *   - Images: cache-first
 *
 * ⚠️  IMPORTANT — BUMP `VERSION` BELOW ON EVERY MEANINGFUL DEPLOY.
 *     Change 'dc-v2' → 'dc-v3' → 'dc-v4' etc.
 *     Reason: browsers keep serving OLD cached JS/HTML until the SW version
 *     string changes. If you deploy a new DB schema or API contract without
 *     bumping this, users see errors from stale bundles until their SW
 *     eventually times out on its own (can take days).
 */

const VERSION = 'dc-v12';
const SHELL_CACHE = `${VERSION}-shell`;
const DATA_CACHE  = `${VERSION}-data`;
const IMG_CACHE   = `${VERSION}-images`;

// Pages we want to work offline
const SHELL_URLS = [
  '/',
  '/dashboard',
  '/inventory',
  '/suggest',
  '/manifest.webmanifest',
  '/favicon.ico',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/apple-touch-icon.png',
  '/dc-logo.jpg',
];

// ---------- INSTALL ----------
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then((cache) =>
      // Don't fail install if some assets aren't fetchable yet
      Promise.all(
        SHELL_URLS.map((url) =>
          cache.add(url).catch(() => console.warn('[sw] skip cache:', url))
        )
      )
    )
  );
  self.skipWaiting();
});

// ---------- ACTIVATE — purge old caches ----------
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => !k.startsWith(VERSION))
          .map((k) => caches.delete(k))
      )
    )
  );
  self.clients.claim();
});

// ---------- FETCH ----------
self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);

  // Only same-origin requests (skip Supabase, Gemini, external CDN)
  if (url.origin !== self.location.origin) return;

  // POST / PUT / DELETE — network only (writes must be online)
  if (req.method !== 'GET') return;

  // --- API GET — network-first, fall back to cache (read past data offline) ---
  if (url.pathname.startsWith('/api/')) {
    event.respondWith(networkFirst(req, DATA_CACHE));
    return;
  }

  // --- Images — cache-first ---
  if (req.destination === 'image' || /\.(png|jpg|jpeg|webp|svg|ico)$/i.test(url.pathname)) {
    event.respondWith(cacheFirst(req, IMG_CACHE));
    return;
  }

  // --- Next.js static assets — cache-first ---
  if (url.pathname.startsWith('/_next/static/')) {
    event.respondWith(cacheFirst(req, SHELL_CACHE));
    return;
  }

  // --- Dynamic quote pages — network-only (never cache; prevents stale HTML with old JS references) ---
  if (url.pathname === '/quotation' || url.pathname.startsWith('/quotation/')) {
    // Let the browser hit the network directly; if offline, browser will show its own offline page.
    return;
  }

  // --- App pages (HTML) — network-first with offline fallback ---
  if (req.mode === 'navigate' || req.headers.get('accept')?.includes('text/html')) {
    event.respondWith(networkFirstHTML(req));
    return;
  }

  // Default — try cache, then network
  event.respondWith(cacheFirst(req, SHELL_CACHE));
});

async function cacheFirst(req, cacheName) {
  const cached = await caches.match(req);
  if (cached) return cached;
  try {
    const res = await fetch(req);
    if (res.ok) {
      const cache = await caches.open(cacheName);
      cache.put(req, res.clone());
    }
    return res;
  } catch {
    return new Response('Offline', { status: 503, statusText: 'Offline' });
  }
}

async function networkFirst(req, cacheName) {
  try {
    const res = await fetch(req);
    if (res.ok) {
      const cache = await caches.open(cacheName);
      cache.put(req, res.clone());
    }
    return res;
  } catch {
    const cached = await caches.match(req);
    if (cached) {
      // Add a header so the client knows it's stale
      const headers = new Headers(cached.headers);
      headers.set('X-From-SW-Cache', 'true');
      return new Response(cached.body, {
        status: cached.status,
        statusText: cached.statusText,
        headers,
      });
    }
    return new Response(
      JSON.stringify({ error: 'You are offline and this data is not cached.' }),
      { status: 503, headers: { 'Content-Type': 'application/json' } }
    );
  }
}

async function networkFirstHTML(req) {
  try {
    const res = await fetch(req);
    if (res.ok) {
      const cache = await caches.open(SHELL_CACHE);
      cache.put(req, res.clone());
    }
    return res;
  } catch {
    const cached = await caches.match(req);
    if (cached) return cached;
    // Final fallback: cached dashboard
    const fallback = await caches.match('/dashboard');
    if (fallback) return fallback;
    return new Response(offlineHTML(), {
      status: 200,
      headers: { 'Content-Type': 'text/html' },
    });
  }
}

function offlineHTML() {
  return `<!doctype html><html><head><meta charset="utf-8"><title>Offline — DC Quotes</title>
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>body{font-family:-apple-system,system-ui,sans-serif;background:#FAFAFB;color:#0A0A14;
display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:24px;text-align:center}
.box{max-width:360px}.dot{width:48px;height:48px;border-radius:12px;margin:0 auto 16px;
background:linear-gradient(135deg,#E53935,#7E57C2,#1E88E5);display:flex;align-items:center;justify-content:center;color:white;font-weight:800;font-size:18px}
h1{font-size:22px;margin:0 0 8px;letter-spacing:-0.02em}p{color:#475569;line-height:1.5}
button{margin-top:16px;padding:10px 16px;border-radius:10px;background:#1E88E5;color:white;border:none;font-weight:600;cursor:pointer}</style>
</head><body><div class="box"><div class="dot">DC</div>
<h1>You're offline</h1>
<p>Connect to the internet to continue. Past quotations and inventory should still be viewable from the home screen.</p>
<button onclick="location.reload()">Try again</button></div></body></html>`;
}

// ---------- PUSH NOTIFICATIONS ----------
self.addEventListener('push', (event) => {
  let data = { title: 'Deep Computers', body: 'You have an update.' };
  try { data = event.data?.json() ?? data; } catch { /* plain text */ }
  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-192.png',
      tag: data.tag || 'dc-notification',
      data: data.url ? { url: data.url } : {},
      requireInteraction: false,
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = event.notification.data?.url || '/';
  event.waitUntil(
    self.clients.matchAll({ type: 'window' }).then((clients) => {
      // Focus existing window if available
      for (const client of clients) {
        if (client.url.includes(url) && 'focus' in client) return client.focus();
      }
      if (self.clients.openWindow) return self.clients.openWindow(url);
    })
  );
});
