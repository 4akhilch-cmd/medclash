// Browser walk for the wider brand index: search labels, clash check, doctor page, reload, failure safety, paste list, offline cache.
// Usage: node tests/ext-brands.mjs [dist folder]
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';

const PORT = 4192;
const BASE = `http://127.0.0.1:${PORT}`;

const US_Z = {
  v: 1,
  rows: [
    ['xzylopain200', 'Zylopain 200', 'Tablet', [['ibuprofen', 200]], '0000-0200'],
    ['xzylopain500', 'Zylopain 500', 'Tablet', [['paracetamol', 500]], '0000-0500'],
  ],
};

const IN_Z = {
  v: 1,
  rows: [['xzylomol650', 'Zylomol 650', 'Tablet', [['paracetamol', 650]], '']],
};

const server = spawn(
  process.execPath,
  ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort', '--outDir', process.argv[2] ?? 'dist'],
  { stdio: 'ignore' }
);

const browser = await chromium.launch();
try {
  const context = await browser.newContext({ locale: 'en-US' });
  const shardRequests = [];

  await context.route('**/brands-ext/**', async (route) => {
    const pathname = new URL(route.request().url()).pathname;
    shardRequests.push(pathname);
    if (pathname === '/brands-ext/us/z.json') {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(US_Z) });
      return;
    }
    if (pathname === '/brands-ext/in/z.json') {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(IN_Z) });
      return;
    }
    if (pathname === '/brands-ext/us/q.json') {
      await route.fulfill({ status: 500, contentType: 'application/json', body: '{}' });
      return;
    }
    await route.fulfill({ status: 404, contentType: 'application/json', body: '{}' });
  });

  const page = await context.newPage();
  for (let i = 0; i < 40; i++) {
    if (await page.goto(`${BASE}/?country=us`).catch(() => null)) break;
    await page.waitForTimeout(250);
  }
  await page.locator('#first-clash-card').waitFor({ timeout: 30_000 });

  // 1. Search US extended brand: only one letter shard fetched, ingredients + FDA label shown, picking adds clash + doctor sheet label.
  const search = page.locator('input[role="combobox"]').first();
  await search.fill('Zylopain 500');
  const opt = page.getByRole('option').filter({ hasText: 'Zylopain 500' }).first();
  await opt.waitFor({ timeout: 15_000 });
  const optText = await opt.innerText();
  if (!optText.includes('Acetaminophen 500 mg') || !optText.includes('From the FDA product list')) {
    throw new Error(`Unexpected US ext search row: ${optText}`);
  }
  if (!shardRequests.every((p) => p === '/brands-ext/us/z.json')) {
    throw new Error(`Unexpected shard requests: ${shardRequests.join(', ')}`);
  }
  await opt.click();
  await page.waitForFunction(
    () => document.querySelector('#first-clash-card')?.textContent.includes('Zylopain 500'),
    null,
    { timeout: 15_000 }
  );
  await page.locator('#tab-doctor').click();
  await page.waitForFunction(
    () => {
      const el = document.querySelector('[data-testid="doctor-tab"]');
      return el?.textContent.includes('Zylopain 500') && el?.textContent.includes('From the FDA product list');
    },
    null,
    { timeout: 15_000 }
  );
  console.log('PASS: US ext brand search, clash check, and doctor page label');

  // 2. Reload #cabinet= with x... key: shard loads and brand creates BEFORE first check runs.
  const reloadPage = await context.newPage();
  await reloadPage.goto(`${BASE}/?country=us#cabinet=tylenolextrastrength500,xzylopain500&country=us`);
  await reloadPage.locator('#first-clash-card').waitFor({ timeout: 25_000 });
  const reloadCard = (await reloadPage.locator('#first-clash-card').innerText()) ?? '';
  if (!reloadCard.includes('Zylopain 500')) {
    throw new Error(`Expected clash with Zylopain 500 after reload, got: ${reloadCard}`);
  }
  await reloadPage.close();
  console.log('PASS: #cabinet= reload hydrates x... key before first check');

  // 3. Shard fetch failure: names the unloaded medicine, never drops silently, never shows "No clash found".
  const failPage = await context.newPage();
  await failPage.goto(`${BASE}/?country=us#cabinet=tylenolextrastrength500,xqbroken500&country=us`);
  const errEl = failPage.getByTestId('ext-load-failed');
  await errEl.waitFor({ timeout: 25_000 });
  const errText = await errEl.innerText();
  if (!errText.includes('xqbroken500')) {
    throw new Error(`Expected failed medicine key in alert, got: ${errText}`);
  }
  if ((await failPage.locator('.no-clash-card').count()) > 0) {
    throw new Error('NoClashCard must never appear for a partial cabinet');
  }
  await failPage.close();
  console.log('PASS: failed shard names unloaded medicine and blocks no-clash');

  // 4. India label + Paste list exact match vs wrong strength (never pre-ticked).
  const inPage = await context.newPage();
  await inPage.goto(`${BASE}/?country=in`);
  await inPage.locator('#first-clash-card').waitFor({ timeout: 25_000 });
  await inPage.locator('input[role="combobox"]').first().fill('Zylomol');
  const inOpt = inPage.getByRole('option').filter({ hasText: 'Zylomol 650' }).first();
  await inOpt.waitFor({ timeout: 15_000 });
  const inOptText = await inOpt.innerText();
  if (!inOptText.includes('Paracetamol 650 mg') || !inOptText.includes('From a public Indian medicine list')) {
    throw new Error(`Unexpected India ext search row: ${inOptText}`);
  }
  await inPage.getByTestId('paste-list-toggle').click();
  await inPage.getByTestId('paste-list-input').fill('Zylomol 650\nZylomol 500');
  await inPage.getByTestId('paste-check-btn').click();
  await inPage.getByTestId('paste-match-xzylomol650').waitFor({ timeout: 15_000 });
  const matchedPressed = await inPage.getByTestId('paste-match-xzylomol650').getAttribute('aria-pressed');
  const confirmPressed = await inPage.getByTestId('paste-choice-xzylomol650').getAttribute('aria-pressed');
  if (matchedPressed !== 'true' || confirmPressed !== 'false') {
    throw new Error(`Unexpected paste pre-tick states: matched=${matchedPressed}, wrongStrength=${confirmPressed}`);
  }
  await inPage.close();
  console.log('PASS: India ext label and paste list exact vs wrong-strength rules');

  // 5. Offline: a shard already opened keeps working offline without any network fetch.
  await page.locator('#tab-checker').click();
  await context.setOffline(true);
  const offlineSearch = page.locator('input[role="combobox"]').first();
  await offlineSearch.fill('Zylopain 200');
  const offOpt = page.getByRole('option').filter({ hasText: 'Zylopain 200' }).first();
  await offOpt.waitFor({ timeout: 10_000 });
  const offText = await offOpt.innerText();
  if (!offText.includes('Ibuprofen 200 mg') || !offText.includes('From the FDA product list')) {
    throw new Error(`Unexpected offline ext search row: ${offText}`);
  }
  console.log('PASS: already-opened shard keeps working offline');
} finally {
  await browser.close();
  server.kill();
}
