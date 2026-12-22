// First-load timing under DevTools "Fast 4G" + 4x CPU slowdown, cold cache (fresh context, no service worker).
// Usage: node scripts/measure-first-load.mjs [distDir=dist] [runs=3] [port=4199]
// Prints, per run: when the sample names first show, when the real first clash card shows, and bytes fetched.
import { spawn } from 'node:child_process';
import http from 'node:http';
import { chromium } from 'playwright';

const distDir = process.argv[2] ?? 'dist';
const runs = Number(process.argv[3] ?? 3);
const port = Number(process.argv[4] ?? 4199);
const base = `http://127.0.0.1:${port}`;
// Chrome DevTools "Fast 4G" preset: 9 Mbit/s down, 1.5 Mbit/s up, 165 ms latency.
const FAST_4G = { offline: false, latency: 165, downloadThroughput: (9e6 / 8) * 0.9, uploadThroughput: (1.5e6 / 8) * 0.9 };

function waitForServer(timeoutMs = 20000) {
  const start = Date.now();
  return new Promise((resolve, reject) => {
    const attempt = () => {
      http.get(base, (res) => { res.resume(); resolve(); }).on('error', () => {
        if (Date.now() - start > timeoutMs) reject(new Error('preview server did not start'));
        else setTimeout(attempt, 250);
      });
    };
    attempt();
  });
}

function marker() {
  window.__t = {};
  const note = () => {
    const t = window.__t;
    const text = document.body?.innerText ?? '';
    if (t.names === undefined && text.includes('Sinarest')) t.names = performance.now();
    if (t.card === undefined && document.querySelector('#first-clash-card')) t.card = performance.now();
  };
  new MutationObserver(note).observe(document, { childList: true, subtree: true, characterData: true });
}

/** Where the engine worker spent its time: resource fetches on the page's clock. */
async function printWorkerTimeline(workers, pageOrigin) {
  for (const w of workers) {
    const info = await w.evaluate(() => ({
      origin: performance.timeOrigin,
      res: performance.getEntriesByType('resource').map((e) => [e.name.split('/').pop(), e.startTime, e.responseEnd, e.encodedBodySize]),
    })).catch(() => null);
    if (!info) continue;
    const shift = info.origin - pageOrigin;
    console.log(`  worker ${w.url().split('/').pop()} started at ${Math.round(shift)} ms`);
    for (const [n, s, e, size] of info.res) console.log(`    ${n}: ${Math.round(s + shift)} -> ${Math.round(e + shift)} ms, ${Math.round(size / 1024)} KB`);
  }
}

async function oneRun(browser, i) {
  const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1280, height: 800 }, locale: 'en-US' });
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', FAST_4G);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  let bytes = 0;
  cdp.on('Network.loadingFinished', (e) => { bytes += e.encodedDataLength; });
  const workers = [];
  page.on('worker', (w) => workers.push(w));
  await page.addInitScript(marker);
  await page.goto(`${base}/#country=in`, { waitUntil: 'commit' });
  await page.waitForFunction(() => window.__t?.card !== undefined, null, { timeout: 90000 });
  const t = await page.evaluate(() => ({
    ...window.__t,
    origin: performance.timeOrigin,
    res: performance.getEntriesByType('resource').map((e) => [e.name.split('/').pop(), Math.round(e.startTime), Math.round(e.responseEnd)]),
  }));
  if (process.argv.includes('--detail')) console.log('  page resources', JSON.stringify(t.res));
  if (process.argv.includes('--detail')) await printWorkerTimeline(workers, t.origin);
  await ctx.close();
  const row = { names: Math.round(t.names), card: Math.round(t.card), kb: Math.round(bytes / 1024) };
  console.log(`run ${i + 1}: sample names visible ${row.names} ms | first clash card ${row.card} ms | ${row.kb} KB seen by page`);
  return row;
}

const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', String(port), '--strictPort', '--outDir', distDir], { stdio: 'ignore' });
const browser = await chromium.launch();
try {
  await waitForServer();
  const rows = [];
  for (let i = 0; i < runs; i++) rows.push(await oneRun(browser, i));
  const med = (k) => rows.map((r) => r[k]).sort((a, b) => a - b)[Math.floor(rows.length / 2)];
  console.log(`${distDir}: median names ${med('names')} ms, median first card ${med('card')} ms over ${runs} cold runs (Fast 4G, 4x CPU)`);
} finally {
  await browser.close();
  server.kill();
}
