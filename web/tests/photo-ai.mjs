// Playwright test for AI photo reading in ScanModal: mocked /api/read-photo, unclear not pre-ticked, nothing added before Add, zero requests in device mode.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.resolve(__dirname, '../dist');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.wasm': 'application/wasm',
  '.gz': 'application/gzip',
  '.txt': 'text/plain; charset=utf-8',
  '.woff2': 'font/woff2',
};

function startServer() {
  const server = http.createServer((req, res) => {
    const pathname = new URL(req.url || '/', 'http://127.0.0.1').pathname;
    const rel = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
    let file = path.resolve(distDir, rel);
    if (!file.startsWith(distDir) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      file = path.join(distDir, 'index.html');
    }
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream',
      'Cross-Origin-Opener-Policy': 'same-origin',
      'Cross-Origin-Embedder-Policy': 'credentialless',
    });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((resolve, reject) => {
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${addr.port}` });
    });
  });
}

const { server, baseUrl } = await startServer();
const browser = await chromium.launch({ headless: true });

try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, locale: 'en-IN' });
  const page = await context.newPage();

  let apiCalls = 0;
  await page.route('**/api/read-photo', async (route) => {
    apiCalls += 1;
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        model: 'gemini-test',
        unreadable: 1,
        medicines: [
          { name: 'Dolo 650', strength: '650 mg', ingredient: 'Paracetamol', clear: true },
          { name: 'Sinarest', strength: '', ingredient: '', clear: false },
          { name: 'Zzqxv Forte', strength: '100 mg', ingredient: '', clear: true },
        ],
      }),
    });
  });

  await page.goto(`${baseUrl}/?country=in#country=in&cabinet=pan40`, { waitUntil: 'domcontentloaded' });
  await page.locator('.mc-niche[data-brand-key="pan40"]').waitFor({ timeout: 25000 });

  await page.getByTestId('scan-strip-btn').click();
  await page.locator('#strip-scanner-title').waitFor({ timeout: 10000 });

  // AI selected by default online; consent visible BEFORE photo chosen; privacy pill hidden.
  if (!(await page.getByTestId('scan-mode-ai').isChecked())) {
    throw new Error('Expected AI mode selected by default when online');
  }
  await page.getByTestId('photo-ai-consent').waitFor({ state: 'visible', timeout: 5000 });
  if ((await page.getByTestId('scan-privacy-pill').count()) !== 0) {
    throw new Error('Privacy pill must be hidden when AI mode is selected');
  }

  // Trigger a sample strip in AI mode -> goes through /api/read-photo
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.locator('[data-testid^="sample-strip-"]').first().click();
  try {
    await page.getByTestId('photo-ai-results').waitFor({ timeout: 15000 });
  } catch (err) {
    const text = await page.locator('.scanner-modal').textContent();
    throw new Error(`photo-ai-results missing (apiCalls=${apiCalls}, errors=${JSON.stringify(errors)}): ${text}`, { cause: err });
  }
  if (apiCalls !== 1) throw new Error(`Expected 1 /api/read-photo call, got ${apiCalls}`);

  // Nothing added before pressing Add
  const shelfBefore = await page.locator('.mc-niche[data-brand-key]').evaluateAll((els) =>
    els.map((e) => e.getAttribute('data-brand-key'))
  );
  if (shelfBefore.join(',') !== 'pan40') {
    throw new Error(`Nothing should be added before Add; shelf had: ${shelfBefore.join(',')}`);
  }

  // Clear one pre-ticked, unclear one NOT pre-ticked, unknown one visible
  const doloPressed = await page.getByTestId('paste-match-dolo650').getAttribute('aria-pressed');
  if (doloPressed !== 'true') throw new Error(`Expected Dolo 650 pre-ticked, got ${doloPressed}`);

  const confirmRow = page.getByTestId('paste-row-confirm');
  await confirmRow.waitFor({ state: 'visible' });
  const confirmPressed = await confirmRow.locator('button[aria-pressed="true"]').count();
  if (confirmPressed !== 0) throw new Error('Unclear medicine must NOT be pre-ticked');

  await page.getByTestId('paste-row-not_found').waitFor({ state: 'visible' });

  // Press Add -> adds Dolo 650 only and shows Added banner
  await page.getByTestId('photo-ai-add').click();
  await page.locator('.scan-added-banner').waitFor({ timeout: 10000 });
  const shelfAfter = await page.locator('.mc-niche[data-brand-key]').evaluateAll((els) =>
    els.map((e) => e.getAttribute('data-brand-key'))
  );
  if (!shelfAfter.includes('dolo650') || shelfAfter.includes('sinarest')) {
    throw new Error(`Expected dolo650 added without sinarest; shelf had: ${shelfAfter.join(',')}`);
  }

  // Switch to device mode: privacy pill appears, consent hides, no request sent to /api/read-photo
  await page.getByTestId('scan-mode-device').click();
  await page.getByTestId('scan-privacy-pill').waitFor({ state: 'visible', timeout: 5000 });
  if ((await page.getByTestId('photo-ai-consent').count()) !== 0) {
    throw new Error('AI consent must hide in device mode');
  }
  const callsBeforeDevice = apiCalls;
  await page.locator('[data-testid^="sample-strip-"]').first().click();
  await page.waitForTimeout(1500);
  if (apiCalls !== callsBeforeDevice) {
    throw new Error(`Expected 0 /api/read-photo requests in device mode, got ${apiCalls - callsBeforeDevice}`);
  }

  // File input must NOT restrict phones to camera-only (no capture attribute)
  const hasCapture = await page.locator('input[type="file"]').first().getAttribute('capture');
  if (hasCapture !== null) {
    throw new Error(`File input should allow saved photos on phones, found capture=${hasCapture}`);
  }

  console.log('PASS: AI photo reading modal (3 names, 1 unclear not pre-ticked, 1 unknown, Add banner, 0 requests in device mode)');
} finally {
  await browser.close();
  server.close();
}
