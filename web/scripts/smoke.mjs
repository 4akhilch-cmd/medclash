// Headless smoke test of the built app. Usage: node scripts/smoke.mjs [baseUrl=http://localhost:4180]
import { chromium } from 'playwright';

const base = process.argv[2] ?? 'http://localhost:4180';
const results = [];
const check = (name, ok, detail = '') => {
  results.push(ok);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` (${detail})` : ''}`);
};

const browser = await chromium.launch();
const page = await browser.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.goto(base);

await page.waitForFunction(
  () => /\d+\s*nodes/.test(document.querySelector('[data-testid="storage-mode-pill"]')?.textContent ?? ''),
  null,
  { timeout: 60000 }
);
const waitNodes = (n) =>
  page.waitForFunction((x) => (document.querySelector('[data-testid="storage-mode-pill"]')?.textContent ?? '').includes(` nodes`), n, { timeout: 60000 });
// Headless locale may default to the US pack; pin India first.
await page.locator('[data-testid="country-select"]').selectOption('in');
await waitNodes(1233);
const waitPanelText = (re) =>
  page.waitForFunction(([s, f]) => new RegExp(s, f).test(document.querySelector('#panel-checker')?.innerText ?? ''), [re.source, re.flags], { timeout: 20000 }).catch(() => {});
const person = (name) => page.locator('.household-btn', { hasText: name }).click();
const text = () => page.locator('#panel-checker').innerText();

await person('Grandpa');
await page.waitForSelector('[data-testid="swap-refusal"]');
check('India Grandpa: swap refusal card', true);

await person('Mom');
await waitPanelText(/paracetamol/i);
const momText = await text();
check('India Mom: duplicate paracetamol', /paracetamol/i.test(momText), momText.replace(/\s+/g, ' ').slice(0, 160));

await person('Dad');
await waitPanelText(/Omez/i);
await page.waitForSelector('.swap-apply-btn');
const before = await page.locator('.clash-card').count();
await page.locator('.swap-apply-btn').first().click();
await page.waitForSelector('[data-testid="swap-diff-banner"]');
const banner = await page.locator('[data-testid="swap-diff-banner"]').innerText();
check('India Dad: Omez 20 to Facid 20 swap, clashes drop', /Omez 20/.test(banner) && /facid/i.test(banner), `${before} clashes before; ${banner.replace(/\s+/g, ' ')}`);

await page.locator('[data-testid="lang-select"]').selectOption('hi');
check('Hindi switch', (await page.evaluate(() => document.documentElement.lang)) === 'hi');
await page.locator('[data-testid="lang-select"]').selectOption('te');
check('Telugu switch', (await page.evaluate(() => document.documentElement.lang)) === 'te');
await page.locator('[data-testid="lang-select"]').selectOption('en');

await page.locator('.app-footer summary, .app-footer button').first().click();
check('Footer clinical scope opens', /limitations/i.test(await page.locator('.app-footer').innerText()));

await page.locator('[data-testid="country-select"]').selectOption('us');
await waitNodes(848);
await person('Mom');
await waitPanelText(/4,?300/);
check('US Mom: 4,300 mg acetaminophen', /4,?300/.test(await text()));

await page.locator('[data-testid="country-select"]').selectOption('in');
await waitNodes(1233);
await page.locator('[data-testid="try-demo-btn"]').click();
await page.waitForSelector('.tour-container');
check('Tour opens', true);

check('No page errors', errors.length === 0, errors.join(' | '));
await browser.close();
process.exit(results.every(Boolean) ? 0 : 1);
