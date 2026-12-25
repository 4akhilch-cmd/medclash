// Pastes every case into the real app, as a person would, and saves which warnings its graph shows (no AI).
// Usage: node scripts/eval-app-graph.mjs http://127.0.0.1:4390 blind_v3|blind_v3_cabinets [only this id]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const [base = 'http://127.0.0.1:4390', suite = 'blind_v3', only] = process.argv.slice(2);
const cases = fs.readFileSync(path.join(root, 'eval', `${suite}.jsonl`), 'utf-8').trim().split('\n').map((l) => JSON.parse(l)).filter((c) => !only || c.id === only);
const WORKERS = 4;

const words = (s) => s.toLowerCase().replace(/(\d)\s*(mg|mcg)\b/g, '$1').match(/[a-z]+|\d+(?:\.\d+)?/g) ?? [];
/** A person holding the box accepts an offered name only when it has every word and number printed on the box. */
const sameBox = (wanted, offered) => words(wanted).every((w) => words(offered).includes(w));

async function pickRow(row, wanted) {
  const buttons = await row.locator('[data-testid^="paste-match-"], [data-testid^="paste-choice-"]').evaluateAll((els) =>
    els.map((e) => ({ key: e.dataset.testid.replace(/^paste-(match|choice)-/, ''), text: e.innerText, ticked: e.getAttribute('aria-pressed') === 'true' })));
  return buttons.find((b) => b.ticked)?.key ?? buttons.find((b) => sameBox(wanted, b.text))?.key ?? null;
}

async function findKeys(page, brands) {
  const out = [];
  for (const brand of brands) {
    await page.getByTestId('paste-list-input').fill(brand);
    await page.getByTestId('paste-check-btn').click();
    await page.waitForFunction((b) => document.querySelector('[data-testid="paste-results"]')?.textContent.includes(b), brand);
    await page.waitForTimeout(150);
    out.push({ brand, key: await pickRow(page.locator('[data-testid^="paste-row-"]').first(), brand) });
  }
  return out;
}

async function runCase(context, c) {
  const page = await context.newPage();
  await page.goto(`${base}/?country=${c.country}`);
  await page.locator('#first-clash-card').waitFor({ timeout: 40_000 });
  await page.getByTestId('paste-list-toggle').click();
  const names = await findKeys(page, c.brands);
  await page.close();
  const keys = names.flatMap((n) => n.key ?? []);
  const shown = keys.length + c.foods.length > 1 ? await readWarnings(context, c, keys) : { warnings: [], clear: false };
  return { id: c.id, names, ...shown };
}

async function readWarnings(context, c, keys) {
  const page = await context.newPage();
  await page.goto(`${base}/?country=${c.country}#cabinet=${keys.join(',')}&foods=${c.foods.join(',')}&country=${c.country}`);
  await page.locator('#first-clash-card, .no-clash-card').first().waitFor({ timeout: 40_000 });
  await page.waitForTimeout(1500);
  const titles = await page.locator('.clash-card').evaluateAll((els) => els.map((e) => e.innerText.replace(/\s+/g, ' ')));
  const clear = (await page.locator('.no-clash-card').count()) > 0;
  if (only) fs.writeFileSync('C:/dev/mc-wt/redflag/case.html', await page.content());
  await page.close();
  return { warnings: titles, clear };
}

const browser = await chromium.launch();
const results = [];
const queue = [...cases];
await Promise.all(Array.from({ length: WORKERS }, async () => {
  const context = await browser.newContext({ locale: 'en-US' });
  for (let c = queue.shift(); c; c = queue.shift()) {
    results.push(await runCase(context, c).catch((e) => ({ id: c.id, error: e.message.split('\n')[0] })));
  }
}));
await browser.close();
results.sort((a, b) => a.id.localeCompare(b.id));
if (only) console.log(JSON.stringify(results, null, 1));
else fs.writeFileSync(path.join(root, 'eval', `app_graph_${suite}.json`), `${JSON.stringify({ results }, null, 1)}\n`);
console.log(results.length, 'cases,', results.filter((r) => r.error).length, 'errors');
