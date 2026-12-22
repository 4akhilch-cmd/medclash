// Screenshots for MC-UP2 into NOTES-UP2-shots/. Usage: node scripts/shots-up2.mjs <name> [name...]
// Needs a built dist/. Names: map, first-screen, sample-case, load.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const webDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(webDir, 'NOTES-UP2-shots');
const PORT = 4181;
const BASE = `http://127.0.0.1:${PORT}`;
const SIZES = { desktop: { width: 1280, height: 800 }, phone: { width: 390, height: 844 } };

function waitForServer(url, ms = 20000) {
  const start = Date.now();
  return new Promise((resolve, reject) => {
    const tick = () =>
      http
        .get(url, (res) => {
          res.resume();
          resolve();
        })
        .on('error', () => (Date.now() - start > ms ? reject(new Error('server timeout')) : setTimeout(tick, 250)));
    tick();
  });
}

async function openMap(page, hash = '') {
  await page.goto(`${BASE}/${hash}`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#first-clash-card', { timeout: 30000 });
  await page.locator('#tab-explorer').click();
  await page.waitForSelector('.explorer-canvas canvas', { timeout: 15000 });
  await page.waitForTimeout(600);
  await page.addStyleTag({ content: '.app-header{position:static!important}' });
}

const shots = {
  async map(browser) {
    for (const [name, viewport] of Object.entries(SIZES)) {
      const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1 });
      const page = await ctx.newPage();
      await openMap(page, '#country=in');
      const card = page.locator('[data-testid="medicine-map"]');
      await card.scrollIntoViewIfNeeded();
      await card.screenshot({ path: path.join(outDir, `map-${name}.png`) });
      await ctx.close();
    }
  },
  async 'first-screen'(browser) {
    for (const [name, viewport] of Object.entries(SIZES)) {
      const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1 });
      const page = await ctx.newPage();
      await page.goto(BASE, { waitUntil: 'domcontentloaded' });
      await page.waitForSelector('#first-clash-card', { timeout: 30000 });
      await page.waitForTimeout(800);
      await page.screenshot({ path: path.join(outDir, `first-screen-${name}.png`) });
      await ctx.close();
    }
  },
};

fs.mkdirSync(outDir, { recursive: true });
const wanted = process.argv.slice(2);
const server = spawn('npx', ['vite', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], {
  cwd: webDir,
  stdio: 'ignore',
  shell: true,
});
let browser;
try {
  await waitForServer(BASE);
  browser = await chromium.launch({ headless: true });
  for (const name of wanted) {
    if (!shots[name]) throw new Error(`unknown shot ${name}`);
    await shots[name](browser);
    console.log(`shot ${name} done`);
  }
} finally {
  if (browser) await browser.close();
  server.kill();
}
