// Browser check: "No clash found" must never appear while a clashing medicine is being added.
// Usage: node tests/no-false-clear.mjs [dist folder]
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';

const PORT = 4191;
const URL = `http://127.0.0.1:${PORT}/#cabinet=sinarest`;
const server = spawn(
  process.execPath,
  ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort', '--outDir', process.argv[2] ?? 'dist'],
  { stdio: 'ignore' }
);
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ locale: 'en-US' });
  for (let i = 0; i < 40; i++) {
    if (await page.goto(`http://127.0.0.1:${PORT}/?country=in`).catch(() => null)) break;
    await page.waitForTimeout(250);
  }
  await page.goto('about:blank');
  await page.goto(URL.replace('#', '#country=in&'));
  await page.locator('.no-clash-card').waitFor({ timeout: 30_000 });
  await page.evaluate(() => {
    window.__log = [];
    const note = () => {
      const now = document.querySelector('.no-clash-card')
        ? `clear:${document.querySelectorAll('.pair-matrix').length}`
        : document.querySelector('[data-testid="check-pending"]')
          ? 'checking'
          : document.querySelector('#first-clash-card')
            ? 'clash'
            : 'other';
      if (window.__log.at(-1) !== now) window.__log.push(now);
    };
    new MutationObserver(note).observe(document.body, { childList: true, subtree: true });
  });
  const search = page.locator('input[role="combobox"]').first();
  await search.fill('Dolo 650');
  await page.getByRole('option').filter({ hasText: 'Dolo 650' }).first().click();
  await page.locator('#first-clash-card').waitFor({ timeout: 15_000 });
  const log = await page.evaluate(() => window.__log);
  console.log('states seen:', log.join(' -> '));
  const falseClear = log.slice(log.indexOf('checking')).some((s) => s.startsWith('clear'));
  if (!log.includes('checking') || falseClear || log.includes('clear:1')) throw new Error('false "No clash found" shown');
  console.log('PASS: no false "No clash found"');

  // Switching country must keep the sample family's daily total, both ways.
  const cardHas = (text) =>
    page.waitForFunction((t) => document.querySelector('#first-clash-card')?.textContent.includes(t), text, { timeout: 20_000 });
  await page.getByTestId('country-select').selectOption('us');
  await cardHas('4,300 mg');
  await page.getByTestId('country-select').selectOption('in');
  await cardHas('4,100 mg');
  console.log('PASS: daily totals survive a country switch');

  // The example hospital note, all the way: open the box, load the example, read (recorded answer here, no server), add, and the warfarin clash shows.
  for (const [country, major] of [['us', 'Warfarin'], ['in', 'Warf']]) {
    const visit = await browser.newPage({ locale: 'en-US' });
    const errors = [];
    visit.on('pageerror', (e) => errors.push(e.message));
    await visit.goto(`http://127.0.0.1:${PORT}/?country=${country}`);
    await visit.locator('#first-clash-card').waitFor({ timeout: 30_000 });
    const heroNote = visit.getByTestId('hero-try-note-btn');
    const introNote = visit.getByTestId('try-note-btn').first();
    if (await heroNote.count()) await heroNote.first().click();
    else await introNote.click();
    await visit.getByTestId('note-sample-btn').click();
    await visit.getByTestId('note-read-btn').click();
    await visit.getByTestId('note-add').waitFor({ timeout: 45_000 });
    await visit.evaluate(() => {
      window.__noteClear = false;
      const check = () => {
        if (document.querySelector('.no-clash-card')) window.__noteClear = true;
      };
      check();
      new MutationObserver(check).observe(document.body, { childList: true, subtree: true });
    });
    await visit.getByTestId('note-add').click();
    await visit.waitForFunction((t) => document.querySelector('#first-clash-card')?.textContent.includes(t), major, { timeout: 20_000 });
    if (await visit.evaluate(() => window.__noteClear)) throw new Error(`${country} note showed a false "No clash found"`);
    if (errors.length > 0) throw new Error(`note reading broke the page: ${errors[0]}`);
    console.log(`PASS: ${country} note becomes a checked cabinet:`, (await visit.locator('.mc-hero-heading').first().innerText()).replace(/\s+/g, ' '));
    await visit.close();
  }

  // A part that cannot be fetched says so, and the rest of the page keeps working.
  const weak = await browser.newPage({ locale: 'en-US' });
  await weak.route(/TimetableView[^/]*\.js/, (route) => route.abort());
  await weak.goto(`http://127.0.0.1:${PORT}/?country=us`);
  await weak.locator('#first-clash-card').waitFor({ timeout: 30_000 });
  await weak.locator('#tab-schedule').click();
  await weak.getByTestId('crash-guard').waitFor({ timeout: 30_000 });
  await weak.getByRole('tab').first().click();
  await weak.locator('#first-clash-card').waitFor({ timeout: 10_000 });
  console.log('PASS: a part that fails to load does not blank the page');
} finally {
  await browser.close();
  server.kill();
}
