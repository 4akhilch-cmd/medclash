import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const webDir = path.resolve(__dirname, '..');
const distDir = path.join(webDir, 'dist');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.wasm': 'application/wasm',
  '.gz': 'application/gzip',
};

function startStaticServer() {
  let apiHits = 0;
  const server = http.createServer((req, res) => {
    const url = new URL(req.url || '/', 'http://127.0.0.1');
    if (url.pathname.startsWith('/api/')) {
      apiHits += 1;
      res.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
      });
      res.end(JSON.stringify({ ok: true, hit: apiHits }));
      return;
    }

    const relPath = url.pathname === '/' ? 'index.html' : url.pathname.replace(/^\/+/, '');
    let filePath = path.resolve(distDir, relPath);
    if (!filePath.startsWith(distDir) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      filePath = path.join(distDir, 'index.html');
    }

    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'Cross-Origin-Opener-Policy': 'same-origin',
      'Cross-Origin-Embedder-Policy': 'credentialless',
      'Cache-Control': 'no-cache',
    });
    fs.createReadStream(filePath).pipe(res);
  });

  return new Promise((resolve, reject) => {
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      if (!addr || typeof addr === 'string') {
        reject(new Error('Failed to bind local test server'));
        return;
      }
      resolve({ server, baseUrl: `http://127.0.0.1:${addr.port}`, getApiHits: () => apiHits });
    });
  });
}

if (!fs.existsSync(path.join(distDir, 'index.html'))) {
  throw new Error('web/dist/index.html is missing. Run "npm run build" in web/ first.');
}

const { server, baseUrl, getApiHits } = await startStaticServer();
let browser;

try {
  browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();

  // 1. Single online visit (NO second online reload!)
  await page.goto(baseUrl, { waitUntil: 'load' });
  await page.waitForSelector('#first-clash-card', { timeout: 25000 });

  // Wait for service worker to finish installing & activating on this first visit
  const swInfo = await page.evaluate(async () => {
    if (!('serviceWorker' in navigator)) throw new Error('serviceWorker not supported');
    const reg = await navigator.serviceWorker.ready;
    const keys = await caches.keys();
    const cachedUrls = [];
    for (const k of keys) {
      const c = await caches.open(k);
      const reqs = await c.keys();
      for (const r of reqs) cachedUrls.push(new URL(r.url).pathname);
    }
    return { active: Boolean(reg.active), cacheKeys: keys, cachedUrls };
  });

  if (!swInfo.active) {
    throw new Error('Service worker did not activate on first online visit');
  }

  // Hit /api/* online and prove it is NEVER cached
  const apiRes = await page.evaluate(async () => {
    const r = await fetch('/api/second-opinion');
    const body = await r.json();
    const keys = await caches.keys();
    const apiCached = [];
    for (const k of keys) {
      const c = await caches.open(k);
      const reqs = await c.keys();
      for (const req of reqs) {
        if (new URL(req.url).pathname.startsWith('/api/')) apiCached.push(req.url);
      }
    }
    return { status: r.status, body, apiCached };
  });

  if (apiRes.status !== 200 || getApiHits() < 1) {
    throw new Error(`Expected live /api/ hit, got ${JSON.stringify(apiRes)}`);
  }
  if (apiRes.apiCached.length > 0) {
    throw new Error(`/api/* must never be cached, found: ${JSON.stringify(apiRes.apiCached)}`);
  }

  // 2. Close tab, go completely offline, and reopen in a brand-new tab
  await page.close();
  await context.setOffline(true);

  const offlinePage = await context.newPage();
  const failedRequests = [];
  const pageErrors = [];
  offlinePage.on('requestfailed', (req) => {
    const pathname = new URL(req.url()).pathname;
    if (pathname.startsWith('/api/') || pathname === '/llm-baseline.json') return;
    failedRequests.push(`${req.method()} ${pathname} (${req.failure()?.errorText})`);
  });
  offlinePage.on('pageerror', (err) => pageErrors.push(err.message));

  await offlinePage.goto(baseUrl, { waitUntil: 'domcontentloaded' });
  await offlinePage.waitForSelector('#first-clash-card', { timeout: 25000 });

  const clashText = (await offlinePage.locator('#first-clash-card').textContent())?.trim() ?? '';
  if (clashText.length < 15) {
    throw new Error(`Expected visible clash card offline, got: "${clashText}"`);
  }

  // Verify /api/* is NOT served from cache while offline
  const offlineApiFailed = await offlinePage.evaluate(async () => {
    try {
      await fetch('/api/second-opinion');
      return false;
    } catch {
      return true;
    }
  });
  if (!offlineApiFailed) {
    throw new Error('/api/second-opinion succeeded while offline — it must never be cached');
  }

  // Verify live browser doses offline: US Mom preset keeps 4,300 mg/day; Custom cabinet reports unknown daily total
  await offlinePage.goto(`${baseUrl}/?country=us`, { waitUntil: 'domcontentloaded' });
  await offlinePage.waitForSelector('#first-clash-card', { timeout: 25000 });
  const usMomText = (await offlinePage.locator('#first-clash-card').textContent()) ?? '';
  if (!/4,300\s*mg/.test(usMomText) || !/a day of Acetaminophen/.test(usMomText)) {
    throw new Error(`Expected US Mom preset to show 4,300 mg/day offline, got: "${usMomText}"`);
  }

  const customPage = await context.newPage();
  await customPage.goto(
    `${baseUrl}/?country=us#cabinet=tylenolextrastrength500,nyquilseverecoldflu&country=us`,
    { waitUntil: 'domcontentloaded' }
  );
  await customPage.waitForSelector('#first-clash-card', { timeout: 25000 });
  const customText = (await customPage.locator('#first-clash-card').textContent()) ?? '';
  if (!customText.toLowerCase().includes('daily total unknown') || customText.includes('4,300')) {
    throw new Error(`Expected Custom cabinet to report unknown daily total without 4,300, got: "${customText}"`);
  }
  if (!customText.includes('4,000 mg a day')) {
    throw new Error(`Expected Custom cabinet to show adult limit 4,000 mg/day, got: "${customText}"`);
  }
  await customPage.close();

  if (pageErrors.length > 0) {
    throw new Error(`Page errors during offline reopen: ${pageErrors.join('; ')}`);
  }
  if (failedRequests.length > 0) {
    throw new Error(`Failed non-API requests during offline reopen: ${failedRequests.join('; ')}`);
  }

  console.log(
    `PASS offline after 1 online visit: cacheKeys=${JSON.stringify(swInfo.cacheKeys)}, ` +
      `precached=${swInfo.cachedUrls.length} files, US Mom=4,300 mg/day, Custom=unknown`
  );
} finally {
  if (browser) await browser.close();
  server.close();
}
