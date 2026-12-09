import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import AxeBuilder from '@axe-core/playwright';
import { chromium } from 'playwright';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const webDir = path.resolve(__dirname, '..');
const PORT = 4174;
const BASE_URL = `http://127.0.0.1:${PORT}`;

function waitForServer(url, timeoutMs = 20000) {
  const start = Date.now();
  return new Promise((resolve, reject) => {
    const attempt = () => {
      const req = http.get(url, (res) => {
        res.resume();
        if (res.statusCode && res.statusCode < 500) resolve();
        else if (Date.now() - start > timeoutMs) reject(new Error(`Status ${res.statusCode}`));
        else setTimeout(attempt, 250);
      });
      req.on('error', () => {
        if (Date.now() - start > timeoutMs) reject(new Error(`Timeout waiting for ${url}`));
        else setTimeout(attempt, 250);
      });
    };
    attempt();
  });
}

async function assertNoSeriousViolations(page, viewName) {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();

  const serious = results.violations.filter(
    (v) => v.impact === 'serious' || v.impact === 'critical'
  );
  if (serious.length > 0) {
    const details = serious
      .map(
        (v) =>
          `[${v.impact}] ${v.id}: ${v.help}\n` +
          v.nodes.slice(0, 3).map((n) => `    target=${JSON.stringify(n.target)} | ${n.failureSummary}`).join('\n')
      )
      .join('\n');
    throw new Error(`Axe serious/critical violations on "${viewName}":\n${details}`);
  }
  console.log(`  ✓ axe [${viewName}]: 0 serious/critical (${results.passes.length} rules passed)`);
}

if (!fs.existsSync(path.join(webDir, 'dist', 'index.html'))) {
  const build = spawnSync('npm', ['run', 'build'], { cwd: webDir, stdio: 'inherit', shell: true });
  if (build.status !== 0) process.exit(build.status ?? 1);
}

const serverProc = spawn(
  'npx',
  ['vite', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'],
  { cwd: webDir, stdio: 'ignore', shell: true }
);

let browser;
try {
  await waitForServer(BASE_URL);
  browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();

  console.log('Running Playwright + axe accessibility & keyboard audit...');

  // 1. Checker view + Guided Tour + Hero
  await page.goto(BASE_URL, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-testid="hero-tagline"]', { timeout: 10000 });
  const tagline = await page.locator('[data-testid="hero-tagline"]').textContent();
  if (!tagline?.includes('Runs 100% in your browser on Relate (WebAssembly). No account, no server.')) {
    throw new Error(`Hero tagline mismatch: ${tagline}`);
  }
  await page.waitForSelector('.clash-card', { timeout: 25000 });
  // Keyboard: first Tab stop on page load must be the skip link
  await page.keyboard.press('Tab');
  const firstFocusedClass = await page.evaluate(() => document.activeElement?.className ?? '');
  if (!firstFocusedClass.includes('skip-link')) {
    throw new Error(`Expected first Tab focus on skip-link, got "${firstFocusedClass}"`);
  }
  await assertNoSeriousViolations(page, 'Checker + Guided Tour');

  // Verify 3-step guided tour (Grandpa -> See clash -> Apply swap) + 1-click Undo
  await page.locator('[data-testid="tour-step-1-cta"]').click();
  await page.locator('[data-testid="tour-step-2-cta"]').click();
  await page.locator('[data-testid="tour-step-3-cta"]').click();
  await page.waitForSelector('[data-testid="swap-diff-banner"]', { timeout: 10000 });
  await page.locator('[data-testid="swap-undo-btn"]').click();
  await page.locator('[data-testid="tour-done-btn"]').click();
  console.log('  ✓ 3-step Guided Tour + 1-click Swap Undo passed');

  // Verify hop-by-hop path playback & "Why a graph?" live side-by-side comparison
  await page.locator('[data-testid="play-path-btn"]').first().click();
  await page.waitForSelector('[data-testid="path-hop-caption"]', { timeout: 5000 });
  await page.locator('[data-testid="play-path-btn"]').first().click();
  await page.locator('[data-testid="why-graph-toggle"]').click();
  await page.waitForSelector('[data-testid="why-graph-panel"]', { timeout: 5000 });
  await assertNoSeriousViolations(page, 'Why a Graph? Comparison');
  await page.locator('[data-testid="why-graph-toggle"]').click();
  console.log('  ✓ Hop-by-hop path playback + Why a Graph? comparison passed');

  // Verify Indian diet food chips are rendered and tappable
  await page.waitForSelector('[data-testid="food-chip-dairy"]', { timeout: 10000 });
  await page.waitForSelector('[data-testid="food-chip-leafygreens"]', { timeout: 10000 });
  await page.waitForSelector('[data-testid="food-chip-caffeine"]', { timeout: 10000 });

  // Keyboard navigation: ArrowRight on results tablist -> Daily Schedule -> Graph Explorer
  await page.locator('#tab-checker').focus();
  await page.keyboard.press('ArrowRight');
  const scheduleSelected = await page.locator('#tab-schedule').getAttribute('aria-selected');
  if (scheduleSelected !== 'true') {
    throw new Error('Expected ArrowRight on view tablist to activate Daily Schedule tab');
  }
  await page.waitForSelector('[data-testid="timetable-view"]', { timeout: 10000 });
  await assertNoSeriousViolations(page, 'Daily Schedule');

  await page.locator('#tab-schedule').focus();
  await page.keyboard.press('ArrowRight');
  const explorerSelected = await page.locator('#tab-explorer').getAttribute('aria-selected');
  if (explorerSelected !== 'true') {
    throw new Error('Expected second ArrowRight on view tablist to activate Graph Explorer tab');
  }
  await page.waitForSelector('.explorer-canvas', { timeout: 15000 });
  await assertNoSeriousViolations(page, 'Graph Explorer');
  await page.locator('#tab-explorer').focus();
  await page.keyboard.press('Home');
  console.log('  ✓ Keyboard navigation (skip link + ArrowRight/Home tabs + Daily Schedule + Graph Explorer) passed');

  // 3. Share Result PNG Card modal
  await page.locator('[data-testid="share-result-btn"]').click();
  await page.waitForSelector('[data-testid="share-card-preview-img"]', { timeout: 10000 });
  const pngSrc = await page.locator('[data-testid="share-card-preview-img"]').getAttribute('src');
  if (!pngSrc?.startsWith('data:image/png;base64,')) {
    throw new Error('Expected Share Result modal to generate a data:image/png preview');
  }
  await assertNoSeriousViolations(page, 'Share Result PNG Modal');
  await page.keyboard.press('Escape');
  console.log('  ✓ Share Result PNG card generated & closed via Escape');

  // 4. Doctor Visit Sheet modal + A4 Print PDF check
  await page.locator('[data-testid="doctor-sheet-btn"]').click();
  await page.waitForSelector('#doctor-visit-sheet-printable', { timeout: 10000 });
  await assertNoSeriousViolations(page, 'Doctor Visit Sheet Modal');
  await page.emulateMedia({ media: 'print' });
  const pdfBuf = await page.pdf({ format: 'A4', printBackground: true });
  await page.emulateMedia({ media: 'screen' });
  if (pdfBuf.subarray(0, 5).toString('ascii') !== '%PDF-' || pdfBuf.length < 10000) {
    throw new Error(`Invalid A4 Doctor Visit Sheet PDF output (${pdfBuf.length} bytes)`);
  }
  console.log(`  ✓ A4 Doctor Visit Sheet PDF check passed (${Math.round(pdfBuf.length / 1024)} KB)`);
  await page.keyboard.press('Escape');

  // 5. Strip Scanner modal
  await page.locator('[data-testid="scan-strip-btn"]').click();
  await page.waitForSelector('#strip-scanner-title', { timeout: 10000 });
  await assertNoSeriousViolations(page, 'Strip Scanner Modal');
  await page.keyboard.press('Escape');

  // 6. Caregiver Assistant modal
  await page.locator('[data-testid="ask-assistant-btn"]').click();
  await page.waitForSelector('#caregiver-ask-title', { timeout: 10000 });
  await assertNoSeriousViolations(page, 'Caregiver Assistant Modal');
  await page.keyboard.press('Escape');

  // 7. Read-Only Cypher Playground modal (Run + EXPLAIN)
  await page.locator('[data-testid="cypher-playground-btn"]').click();
  await page.waitForSelector('#cypher-playground-title', { timeout: 10000 });
  await page.locator('[data-testid="playground-explain-btn"]').click();
  await page.waitForSelector('[data-testid="playground-output"]', { timeout: 10000 });
  await assertNoSeriousViolations(page, 'Cypher Playground Modal');
  await page.keyboard.press('Escape');

  // 8. Elder / Large-Text Mode + Voice Search graceful fallback
  await page.locator('[data-testid="elder-mode-toggle"]').click();
  const hasElderClass = await page.evaluate(() =>
    document.documentElement.classList.contains('elder-mode')
  );
  if (!hasElderClass) {
    throw new Error('Expected Elder/Large-Text mode to set html.elder-mode class');
  }
  await assertNoSeriousViolations(page, 'Elder / Large-Text Mode');
  await page.locator('[data-testid="voice-search-btn"]').click();
  await page.waitForSelector('[data-testid="voice-status-note"]', { timeout: 5000 });
  await page.locator('[data-testid="elder-mode-toggle"]').click();
  console.log('  ✓ Elder / Large-Text Mode + Voice Input fallback passed');

  // 9. Judge Mode (?judge=1) + 1-click live demos
  await page.goto(`${BASE_URL}/?judge=1`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-testid="judge-mode-panel"]', { timeout: 15000 });
  await page.waitForSelector('.clash-card', { timeout: 25000 });
  await assertNoSeriousViolations(page, 'Judge Mode (?judge=1)');
  await page.locator('[data-testid="judge-demo-paths"]').click();
  await page.waitForSelector('[data-testid="why-graph-panel"]', { timeout: 10000 });
  console.log('  ✓ Judge Mode (?judge=1) + 1-click live demo passed');

  // 10. Installable PWA + 100% Offline reload proof
  await page.goto(BASE_URL, { waitUntil: 'networkidle' });
  await page.evaluate(async () => {
    if ('serviceWorker' in navigator) {
      await navigator.serviceWorker.ready;
    }
  });
  // Reload once while online so active SW caches JS, CSS, worker, and WASM fetches
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('.clash-card', { timeout: 25000 });
  // Go completely offline and reload — prove MedClash + Relate WASM runs 100% offline!
  await context.setOffline(true);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.clash-card', { timeout: 25000 });
  await context.setOffline(false);
  console.log('  ✓ PWA Offline Mode (network offline reload with Relate WASM) passed');

  console.log('ALL Playwright + axe + PWA offline + A4 PDF + Judge Mode checks PASSED (0 serious/critical).');
} finally {
  if (browser) await browser.close();
  serverProc.kill();
}
