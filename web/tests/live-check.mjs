// Checks the deployed site the way a visitor uses it, including one real AI request.
// Usage: node tests/live-check.mjs [url] [screenshot folder]
import path from 'node:path';
import { chromium } from 'playwright';

const URL = process.argv[2] ?? 'https://medclash.vercel.app';
const SHOTS = process.argv[3];
const browser = await chromium.launch();
let failed = 0;
const check = (ok, name, info = '') => {
  if (!ok) failed++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name} ${info}`);
};
try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: 'en-US' });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  const card = page.locator('#first-clash-card');
  const started = Date.now();
  await page.goto(`${URL}/#country=in&person=Mom`);
  await card.waitFor({ timeout: 45_000 });
  check(/4,100 mg/.test(await card.innerText()), 'India Mom 4,100 mg', `${Date.now() - started} ms cold`);

  const asked = Date.now();
  await page.getByTestId('so-ask').click();
  await page.getByTestId('so-source').or(page.getByTestId('so-unavailable')).waitFor({ timeout: 45_000 });
  const source = await page.locator('[data-testid="so-source"], [data-testid="so-unavailable"]').first().innerText();
  check(/live/i.test(source) && !/recorded/i.test(source), 'live AI answer', `${source} (${Date.now() - asked} ms)`);
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'live-opinion.png') });

  await page.getByTestId('country-select').selectOption('us');
  await page.waitForFunction(() => /4,300 mg/.test(document.querySelector('#first-clash-card')?.textContent ?? ''), null, { timeout: 30_000 });
  check(true, 'US Mom 4,300 mg');
  await page.getByTestId('country-select').selectOption('in');
  await page.waitForFunction(() => /4,100 mg/.test(document.querySelector('#first-clash-card')?.textContent ?? ''), null, { timeout: 30_000 });
  await page.locator('.household-btn:has-text("Grandpa")').first().click();
  await page.getByTestId('swap-refusal').waitFor({ timeout: 20_000 });
  check(true, 'Grandpa: swaps refused');
  await page.locator('.household-btn:has-text("Dad")').first().click();
  await page.locator('[data-testid="more-swaps-details"] > summary').click({ timeout: 20_000 });
  await page.waitForFunction(() => /Omez 20/.test(document.body.innerText) && /Facid 20/.test(document.body.innerText), null, { timeout: 20_000 });
  check(true, 'Dad: Omez 20 to Facid 20');

  // A cabinet with no clash must get an answer, not sit on "Checking".
  await page.locator('.household-btn:has-text("Custom")').first().click();
  await page.locator('input[role="combobox"]').first().fill('Pan 40');
  await page.getByRole('option').filter({ hasText: 'Pan 40' }).first().click();
  await page.locator('.no-clash-card').waitFor({ timeout: 20_000 }).then(() => check(true, 'no-clash cabinet gets an answer'), () => check(false, 'no-clash cabinet gets an answer'));

  await page.waitForFunction(() => navigator.serviceWorker?.controller || navigator.serviceWorker?.ready.then(() => true), null, { timeout: 30_000 });
  await context.setOffline(true);
  const offline = await context.newPage();
  await offline.goto(URL).catch(() => null);
  await offline.locator('#first-clash-card').waitFor({ timeout: 30_000 }).then(() => check(true, 'opens offline'), () => check(false, 'opens offline'));
  check(errors.length === 0, 'no page errors', errors.slice(0, 3).join(' | ').slice(0, 400));
} finally {
  await browser.close();
}
process.exit(failed ? 1 : 0);
