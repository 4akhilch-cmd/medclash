// Cold-boot measurement: performance.now() (from navigation start) until the "nodes" badge shows.
// Usage: node scripts/measure_boot.mjs <url> [runs=5] [--throttle]   (fresh browser context per run = cold cache)
import { chromium } from 'playwright';

const url = process.argv[2] ?? 'https://medclash.vercel.app';
const runs = Number(process.argv[3] && !process.argv[3].startsWith('--') ? process.argv[3] : 5);
const throttle = process.argv.includes('--throttle');

const browser = await chromium.launch({ args: ['--disable-background-timer-throttling', '--disable-renderer-backgrounding'] });
const rows = [];
for (let i = 0; i < runs; i++) {
  const ctx = await browser.newContext({ serviceWorkers: 'block' });
  const page = await ctx.newPage();
  if (throttle) {
    const cdp = await ctx.newCDPSession(page);
    await cdp.send('Network.enable');
    // ~ fast 4G: 12 Mbit/s down, 40 ms RTT
    await cdp.send('Network.emulateNetworkConditions', {
      offline: false, latency: 40, downloadThroughput: (12 * 1024 * 1024) / 8, uploadThroughput: (3 * 1024 * 1024) / 8,
    });
  }
  await page.addInitScript(() => {
    window.__t = {};
    const mark = () => {
      const pill = document.querySelector('[data-testid="storage-mode-pill"]');
      if (pill && /\d+\s*nodes/.test(pill.textContent || '') && window.__t.nodes === undefined) window.__t.nodes = performance.now();
      if (document.querySelector('[data-testid^="clash-card"], .clash-card') && window.__t.firstCard === undefined) window.__t.firstCard = performance.now();
      if (document.querySelector('.person-preset, [data-testid^="preset-"], [data-testid="try-demo-btn"]') && window.__t.firstUi === undefined) window.__t.firstUi = performance.now();
    };
    new MutationObserver(mark).observe(document, { childList: true, subtree: true, characterData: true });
  });
  await page.goto(url, { waitUntil: 'commit' });
  await page.waitForFunction(() => window.__t && window.__t.nodes !== undefined, null, { timeout: 60000 });
  await page.waitForTimeout(800);
  const t = await page.evaluate(() => {
    const nav = performance.getEntriesByType('navigation')[0];
    return { ...window.__t, ttfb: nav.responseStart, dcl: nav.domContentLoadedEventEnd, pill: document.querySelector('[data-testid="storage-mode-pill"]')?.textContent };
  });
  rows.push(t);
  console.log(`run ${i + 1}: nodes-badge ${t.nodes.toFixed(0)} ms | firstUi ${t.firstUi?.toFixed(0)} | firstCard ${t.firstCard?.toFixed(0)} | dcl ${t.dcl.toFixed(0)} | ${t.pill}`);
  await ctx.close();
}
await browser.close();
const v = rows.map((r) => r.nodes).sort((a, b) => a - b);
console.log(`${url} ${throttle ? '(throttled 12Mbit/40ms)' : '(unthrottled)'}: median ${v[Math.floor(v.length / 2)].toFixed(0)} ms, min ${v[0].toFixed(0)}, max ${v[v.length - 1].toFixed(0)} over ${runs} cold runs`);
