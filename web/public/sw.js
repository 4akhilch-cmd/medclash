const CACHE_PREFIX = 'medclash-pwa-';
const CACHE_NAME = 'medclash-pwa-dev';
const PRECACHE_ASSETS = ['/', '/index.html', '/favicon.svg', '/manifest.webmanifest'];

function isApiPath(pathname) {
  return pathname === '/api' || pathname.startsWith('/api/');
}

function isCacheableRequest(req, url) {
  if (req.method !== 'GET') return false;
  if (url.origin !== self.location.origin) return false;
  if (isApiPath(url.pathname)) return false;
  if (url.pathname === '/sw.js' || url.pathname === '/precache-manifest.json') return false;
  return true;
}

async function precacheAll() {
  const cache = await caches.open(CACHE_NAME);
  await cache.addAll(PRECACHE_ASSETS);
}

async function pruneOldCaches() {
  const keys = await caches.keys();
  await Promise.all(
    keys
      .filter((k) => k.startsWith(CACHE_PREFIX) && k !== CACHE_NAME)
      .map((k) => caches.delete(k))
  );
}

async function handleNavigation(req) {
  const cache = await caches.open(CACHE_NAME);
  try {
    const res = await fetch(req);
    if (res.ok && res.type === 'basic') {
      void cache.put('/index.html', res.clone());
    }
    return res;
  } catch {
    const fallback = (await cache.match('/index.html')) || (await cache.match('/'));
    if (fallback) return fallback;
    return new Response('Offline and app shell not cached.', { status: 503 });
  }
}

async function handleStaticAsset(req) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(req);
  if (cached) return cached;
  const res = await fetch(req);
  if (res.ok && res.type === 'basic') {
    void cache.put(req, res.clone());
  }
  return res;
}

self.addEventListener('install', (event) => {
  event.waitUntil(precacheAll().then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(pruneOldCaches().then(() => self.clients.claim()));
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (!isCacheableRequest(req, url)) return;
  if (req.mode === 'navigate') {
    event.respondWith(handleNavigation(req));
    return;
  }
  event.respondWith(handleStaticAsset(req));
});
