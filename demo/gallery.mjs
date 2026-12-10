/**
 * Round-13 gallery generator: 1280x800 screenshots + one 390x844 phone shot + 1280x720 thumbnail
 * from the production build (vite preview). Writes docs/img/gallery/.
 * Run: node gallery.mjs (inside demo/)
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { benchmarkHtml } from './benchmark-card.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');
const outDir = path.join(repoRoot, 'docs', 'img', 'gallery');
const PORT = 4181;
const URL0 = `http://127.0.0.1:${PORT}`;
fs.mkdirSync(outDir, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function waitForServer(url, timeoutMs = 30000) {
  const start = Date.now();
  return new Promise((resolve, reject) => {
    const attempt = () => {
      http.get(url, (res) => { res.resume(); resolve(); }).on('error', () => {
        if (Date.now() - start > timeoutMs) reject(new Error('server timeout'));
        else setTimeout(attempt, 250);
      });
    };
    attempt();
  });
}

const server = spawn('npx', ['vite', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], {
  cwd: path.join(repoRoot, 'web'), stdio: 'ignore', shell: true,
});
let browser;
try {
  await waitForServer(URL0);
  browser = await chromium.launch({ headless: true });
  const open = async (viewport, locale = 'en-US') => {
    const ctx = await browser.newContext({ viewport, locale, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    await page.goto(URL0, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('.clash-card', { timeout: 30000 });
    await sleep(800);
    return { ctx, page };
  };
  const shot = (page, name, opts = {}) => page.screenshot({ path: path.join(outDir, name), ...opts });
  const switchIndia = async (page) => {
    await page.locator('[data-testid="country-select"]').selectOption('in');
    await page.waitForFunction(() => !/ 848 nodes/.test(document.body.textContent) && !!document.querySelector('.clash-card'), null, { timeout: 40000 });
    await sleep(1200);
  };

  // 01 US hook (also the thumbnail base)
  let { ctx, page } = await open({ width: 1280, height: 800 });
  await shot(page, '01-us-hook.png');
  // 06 country switch: India pack right after the switch (selector visible)
  await switchIndia(page);
  await page.locator('[data-testid="country-select"]').focus();
  await shot(page, '06-country-switch.png');
  // 02 India depth: Dolo 650 + Sinarest via search/scan
  await page.locator('.household-btn', { hasText: 'Custom' }).click();
  await page.locator('[data-testid="scan-strip-btn"]').click();
  await page.locator('[data-testid="sample-strip-dolo-650"]').click();
  await page.waitForSelector('[data-testid="ocr-match-dolo650"]', { timeout: 30000 });
  await sleep(500);
  await shot(page, '04-scanner.png');
  await page.locator('[data-testid="ocr-confirm-add-btn"]').click();
  await page.locator('[data-testid="scan-strip-btn"]').click();
  await page.locator('[data-testid="sample-strip-sinarest"]').click();
  await page.waitForSelector('[data-testid="ocr-match-sinarest"]', { timeout: 30000 });
  await page.locator('[data-testid="ocr-confirm-add-btn"]').click();
  await page.waitForSelector('.clash-card');
  await sleep(1000);
  await shot(page, '02-india-depth.png');
  // 03 path playback on Grandpa's cabinet
  await page.locator('.household-btn', { hasText: 'Grandpa' }).click();
  await sleep(1500);
  await page.locator('[data-testid="play-path-btn"]').first().click();
  await sleep(1400);
  await shot(page, '03-path-playback.png');
  await ctx.close();

  // 05 benchmark chart (1280x800)
  ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  page = await ctx.newPage();
  await page.setContent(`<body style="margin:0">${benchmarkHtml({ width: 1280, height: 800 })}</body>`);
  await shot(page, '05-benchmark-chart.png');
  await ctx.close();

  // 07 phone shot (390x844) US hook
  ({ ctx, page } = await open({ width: 390, height: 844 }));
  await shot(page, '07-phone-us-hook.png');
  await ctx.close();

  // Thumbnail 1280x720 with the hero line
  ({ ctx, page } = await open({ width: 1280, height: 720 }));
  const card = await page.locator('.clash-card').first().screenshot();
  await ctx.close();
  ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  page = await ctx.newPage();
  const b64 = card.toString('base64');
  await page.setContent(`<body style="margin:0;width:1280px;height:720px;background:linear-gradient(135deg,#0b1220,#115e59);color:#f8fafc;font-family:system-ui,'Segoe UI',sans-serif;display:flex;flex-direction:column;justify-content:center;padding:0 70px;box-sizing:border-box">
    <div style="color:#34d399;font-weight:800;font-size:26px;letter-spacing:.06em">MEDCLASH</div>
    <h1 style="font-size:56px;line-height:1.1;margin:10px 0 8px;font-weight:900;max-width:1140px">One graph for any family's medicine cabinet. Built on Relate.</h1>
    <p style="font-size:26px;color:#cbd5e1;margin:0 0 20px">Tylenol + NyQuil: hidden duplicate acetaminophen, found by a graph path. Then India, the hardest case.</p>
    <img src="data:image/png;base64,${b64}" style="width:900px;height:330px;object-fit:cover;object-position:top;border-radius:14px;box-shadow:0 18px 50px rgba(0,0,0,.5);border:3px solid #ef4444"></body>`);
  await sleep(300);
  await page.screenshot({ path: path.join(outDir, 'thumbnail-1280x720.png') });
  await ctx.close();
  console.log('gallery done');
} finally {
  if (browser) await browser.close();
  server.kill();
}
