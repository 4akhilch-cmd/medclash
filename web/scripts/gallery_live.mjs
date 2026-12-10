// Re-capture the Devpost gallery shots that changed on 10 Dec from the live app.
// Usage (from web/): node scripts/gallery_live.mjs [baseUrl]
import { chromium } from 'playwright';
import path from 'node:path';
const BASE = process.argv[2] ?? 'https://medclash.vercel.app/';
const OUT = path.resolve(import.meta.dirname, '../../docs/img/gallery');
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 });
const ready = async () => page.waitForFunction(() => /\d+ nodes/.test(document.body.innerText), null, { timeout: 60000 });
await page.goto(`${BASE}#country=us&person=Mom`);
await ready();
await page.getByText('MAJOR CLASH').first().waitFor(); await page.getByText('4,300 mg/day').first().waitFor();
await page.waitForTimeout(800);
await page.screenshot({ path: path.join(OUT, '01-us-hook.png') });
await page.goto(`${BASE}?judge=1#country=in`);
await ready();
await page.getByTestId('judge-demo-guardrails').click();
await page.getByText('ConstraintValidationFailed').first().waitFor();
await page.getByTestId('judge-mode-panel').scrollIntoViewIfNeeded();
await page.waitForTimeout(500);
await page.getByTestId('judge-mode-panel').screenshot({ path: path.join(OUT, '07-under-the-hood.png') });
await browser.close();
console.log('saved 01-us-hook.png, 07-under-the-hood.png');
