// Retakes every picture used in the README, the guide and the submission from the running app.
// Usage (from web/): node scripts/screenshots.mjs [baseUrl]   (needs ffmpeg for the animated README picture)
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { chromium } from 'playwright';

const BASE = process.argv[2] ?? 'https://medclash.vercel.app/';
const OUT = path.resolve(import.meta.dirname, '../../docs/img/gallery');
const file = (name) => path.join(OUT, `${name}.png`);
const browser = await chromium.launch();

async function open(hash, options = {}) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1.5, ...options });
  const page = await context.newPage();
  await page.goto(BASE + hash);
  await page.waitForSelector('#first-clash-card', { timeout: 60000 });
  await page.waitForTimeout(900);
  return page;
}
const scrollTo = (locator, gap) =>
  locator.evaluate((el, top) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - top), gap);
async function shoot(page, name) {
  await page.waitForTimeout(600);
  await page.screenshot({ path: file(name) });
}

let page = await open('#country=us&person=Mom');
await shoot(page, '01-double-dose');
await page.getByRole('button', { name: /second opinion/i }).first().click();
await page.getByText(/Confirmed: AI and graph agree/).first().waitFor({ timeout: 45000 });
await shoot(page, '02-ai-second-opinion');
await page.getByText('Daily schedule').first().click();
await shoot(page, '04-daily-schedule');
await page.getByText('Medicine map').first().click();
await page.waitForTimeout(3000);
await shoot(page, '05-medicine-map');

page = await open('#country=in&person=Grandpa');
await shoot(page, '03-kidney-warning');
await page.getByTestId('pair-matrix').evaluate((el) => { el.open = true; });
await scrollTo(page.getByTestId('pair-matrix'), 20);
await shoot(page, '06-every-pair');

page = await open('#country=us&person=Mom');
await page.getByRole('button', { name: /scan a strip/i }).first().click();
await page.locator('[role=dialog]').getByRole('button').filter({ hasText: /tylenol/i }).first().click();
await page.waitForTimeout(6000);
await page.locator('[role=dialog]').getByText(/Wrong match/).first().waitFor({ timeout: 40000 });
await shoot(page, '07-scanner');

page = await open('#country=in&person=Mom');
await page.locator('select').nth(1).selectOption('hi');
await shoot(page, '08-hindi');

page = await open('#country=us&person=Mom');
await page.getByRole('button', { name: /share with doctor/i }).first().click();
await shoot(page, '09-doctor-sheet');

page = await open('#country=us&person=Mom', { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
await shoot(page, '10-phone');
await browser.close();

const frames = ['01-double-dose', '02-ai-second-opinion', '03-kidney-warning', '04-daily-schedule'];
const inputs = frames.flatMap((name) => ['-loop', '1', '-t', '3', '-i', file(name)]);
const scaled = frames.map((_, i) => `[${i}]fps=2,scale=960:600[f${i}]`).join(';');
const joined = `${frames.map((_, i) => `[f${i}]`).join('')}concat=n=${frames.length},split[a][b];[a]palettegen[p];[b][p]paletteuse=dither=none`;
execFileSync('ffmpeg', ['-loglevel', 'error', '-y', ...inputs, '-filter_complex', `${scaled};${joined}`, path.join(OUT, '../hero.gif')]);
console.log(`Pictures saved in ${OUT}`);
