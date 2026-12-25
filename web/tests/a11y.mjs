import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import AxeBuilder from '@axe-core/playwright';
import { chromium } from 'playwright';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const webDir = path.resolve(__dirname, '..');
// Set A11Y_PORT when another copy already uses 4174, otherwise the audit would test that copy instead.
const PORT = Number(process.env.A11Y_PORT ?? 4174);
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
  // Let finite CSS transitions finish so colour contrast is measured on final colours, not mid-fade.
  await page.evaluate(() =>
    Promise.race([
      Promise.all(
        document
          .getAnimations()
          .filter((a) => a.effect?.getComputedTiming().iterations !== Infinity)
          .map((a) => a.finished.catch(() => {}))
      ),
      new Promise((resolve) => setTimeout(resolve, 2000)),
    ])
  );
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
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, locale: process.env.A11Y_LOCALE ?? 'en-US' });
  const page = await context.newPage();

  console.log('Running Playwright + axe accessibility, fold & keyboard audit...');

  // 1. Checker view + Fold & Button-Count Targets on 1280x800
  await page.goto(BASE_URL, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-testid="hero-tagline"]', { timeout: 10000 });
  const tagline = await page.locator('[data-testid="hero-tagline"]').textContent();
  if (!tagline?.includes('Get an AI second opinion, then see what the medicine graph can prove.')) {
    throw new Error(`Hero tagline mismatch: ${tagline}`);
  }
  const heroLine = await page.locator('[data-testid="hero-headline"]').textContent();
  if (heroLine?.trim() !== "Catch the double dose hiding in your family's medicine cabinet.") {
    throw new Error(`Hero line mismatch: ${heroLine}`);
  }
  await page.waitForSelector('#first-clash-card', { timeout: 25000 });

  const foldMetrics = await page.evaluate(() => {
    const firstCard = document.querySelector('#first-clash-card');
    const rect = firstCard?.getBoundingClientRect();
    const visibleButtons = Array.from(document.querySelectorAll('button')).filter((btn) => {
      const r = btn.getBoundingClientRect();
      const style = window.getComputedStyle(btn);
      return r.width > 0 && r.height > 0 && style.visibility !== 'hidden' && style.display !== 'none';
    });
    return {
      firstCardTop: rect ? Math.round(rect.top) : 9999,
      visibleButtonCount: visibleButtons.length,
    };
  });
  console.log(
    `  ✓ 1280x800 fold check: first clash card top=${foldMetrics.firstCardTop}px, visible buttons=${foldMetrics.visibleButtonCount}`
  );
  if (foldMetrics.firstCardTop >= 460) {
    throw new Error(
      `Expected first clash card above fold (< 460px) on 1280x800, got ${foldMetrics.firstCardTop}px`
    );
  }
  if (foldMetrics.visibleButtonCount > 20) {
    throw new Error(
      `Expected <= 20 visible buttons on first load, got ${foldMetrics.visibleButtonCount}`
    );
  }

  // Keyboard: first Tab stop on page load must be the skip link
  await page.keyboard.press('Tab');
  const firstFocusedClass = await page.evaluate(() => document.activeElement?.className ?? '');
  if (!firstFocusedClass.includes('skip-link')) {
    throw new Error(`Expected first Tab focus on skip-link, got "${firstFocusedClass}"`);
  }
  await assertNoSeriousViolations(page, 'Checker (First Load 1280x800)');

  // Launch 3-step guided tour from hero button (collapsed by default) + 1-click Undo
  await page.locator('[data-testid="try-demo-btn"]').click();
  await page.waitForSelector('[data-testid="tour-step-1-cta"]', { timeout: 10000 });
  await assertNoSeriousViolations(page, 'Guided Tour');
  // Step 1-2: US example (Tylenol Extra Strength + NyQuil), step 3: India (Dolo 650 + Sinarest)
  await page.locator('[data-testid="tour-step-1-cta"]').click();
  await page.waitForSelector('[data-testid="tour-step-2-cta"]:not([disabled])', { timeout: 10000 });
  if ((await page.locator('[data-testid="country-select"]').inputValue()) !== 'us') {
    throw new Error('Tour step 1 should load the US pack');
  }
  await page.locator('.chip-name', { hasText: 'Tylenol Extra Strength' }).first().waitFor({ timeout: 10000 });
  await page.locator('[data-testid="tour-step-2-cta"]').click();
  const step3Title = await page.locator('.tour-heading').textContent();
  if (!step3Title?.includes('one ingredient behind many brand names')) {
    throw new Error(`Unexpected tour step 3 title: ${step3Title}`);
  }
  await page.locator('[data-testid="tour-step-3-cta"]').click();
  await page.waitForSelector('[data-testid="tour-done-btn"]', { timeout: 10000 });
  if ((await page.locator('[data-testid="country-select"]').inputValue()) !== 'in') {
    throw new Error('Tour step 3 should switch to the India pack');
  }
  await page.locator('.chip-name', { hasText: 'Dolo 650' }).first().waitFor({ timeout: 10000 });
  await page.locator('[data-testid="tour-done-btn"]').click();
  console.log('  ✓ Guided Tour (US duplicate acetaminophen -> India Dolo 650 + Sinarest) passed');

  // Country switch: keyboard accessible select; brand search follows the country
  await page.locator('[data-testid="country-select"]').focus();
  await page.keyboard.press('ArrowDown');
  await page.waitForFunction(
    () => document.querySelector('[data-testid="country-select"]')?.value === 'us',
    null,
    { timeout: 10000 }
  );
  await page.waitForSelector('.household-btn:has-text("Mom")', { timeout: 10000 });
  await page.locator('#brand-search-input, [data-testid="brand-search-input"], input[role="combobox"]').first().fill('tylenol');
  await page.waitForSelector('[role="option"]:has-text("Tylenol")', { timeout: 10000 });
  await page.locator('[data-testid="country-select"]').selectOption('in');
  await page.waitForSelector('.chip-name:has-text("Grandpa"), .household-btn:has-text("Grandpa")', { timeout: 10000 });
  console.log('  ✓ Country switch (keyboard + brand search follows country) passed');

  // Verify hop-by-hop path playback & "Why a graph?" live side-by-side comparison
  // The clash cards re-render after the country switch, so retry the first click if it lands on a card being replaced.
  await page.waitForSelector('#first-clash-card', { timeout: 25000 });
  let sawHopCaption = false;
  for (let attempt = 0; attempt < 3 && !sawHopCaption; attempt++) {
    const playBtn = page.locator('[data-testid="play-path-btn"][aria-pressed="false"]').first();
    await playBtn.waitFor({ state: 'visible', timeout: 10000 });
    await playBtn.click();
    sawHopCaption = await page
      .waitForSelector('[data-testid="path-hop-caption"]', { timeout: 4000 })
      .then(() => true, () => false);
  }
  if (!sawHopCaption) throw new Error('Path playback caption never appeared');
  await page.locator('[data-testid="play-path-btn"]').first().click();
  await page.locator('[data-testid="why-graph-toggle"]').click();
  await page.waitForSelector('[data-testid="why-graph-panel"]', { timeout: 10000 });
  await assertNoSeriousViolations(page, 'Why a Graph? Comparison');
  await page.locator('[data-testid="why-graph-toggle"]').click();
  console.log('  ✓ Hop-by-hop path playback + Why a Graph? comparison passed');

  // Verify Indian diet food chips open cleanly from the collapsed food toggle
  await page.locator('[data-testid="foods-toggle-btn"]').click();
  await page.waitForSelector('[data-testid="food-chip-dairy"]', { timeout: 10000 });
  await page.waitForSelector('[data-testid="food-chip-leafygreens"]', { timeout: 10000 });
  await page.waitForSelector('[data-testid="food-chip-caffeine"]', { timeout: 10000 });
  await page.locator('[data-testid="foods-toggle-btn"]').click();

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
  await page.keyboard.press('ArrowRight');
  const doctorSelected = await page.locator('#tab-doctor').getAttribute('aria-selected');
  if (doctorSelected !== 'true') {
    throw new Error('Expected third ArrowRight on view tablist to activate For the doctor tab');
  }
  await page.waitForSelector('[data-testid="print-sheet-btn"]', { timeout: 10000 });
  console.log('  ✓ Keyboard navigation (skip link + ArrowRight across all 4 tabs + Daily Schedule + Graph Explorer + Doctor) passed');

  // 3. Unified Share / Doctor Sheet Modal (Doctor Visit Sheet + A4 PDF + Share PNG Card tab)

  await page.waitForSelector('#doctor-visit-sheet-printable', { timeout: 10000 });
  await assertNoSeriousViolations(page, 'Doctor Visit Sheet Modal');
  await page.emulateMedia({ media: 'print' });
  const pdfBuf = await page.pdf({ format: 'A4', printBackground: true });
  await page.emulateMedia({ media: 'screen' });
  if (pdfBuf.subarray(0, 5).toString('ascii') !== '%PDF-' || pdfBuf.length < 10000) {
    throw new Error(`Invalid A4 Doctor Visit Sheet PDF output (${pdfBuf.length} bytes)`);
  }
  console.log(`  ✓ A4 Doctor Visit Sheet PDF check passed (${Math.round(pdfBuf.length / 1024)} KB)`);

  await page.locator('[data-testid="sheet-tab-png"]').click();
  await page.waitForSelector('[data-testid="share-card-preview-img"]', { timeout: 10000 });
  const pngSrc = await page.locator('[data-testid="share-card-preview-img"]').getAttribute('src');
  if (!pngSrc?.startsWith('data:image/png;base64,')) {
    throw new Error('Expected Share PNG Card tab to generate a data:image/png preview');
  }
  await assertNoSeriousViolations(page, 'Share PNG Card Tab');
  await page.keyboard.press('Escape');
  await page.locator('#tab-doctor').focus();
  await page.keyboard.press('Home');
  console.log('  ✓ Unified Share / Doctor Sheet modal (Doctor tab + PNG tab) passed');

  // 4. Strip Scanner modal
  await page.locator('[data-testid="scan-strip-btn"]').click();
  await page.waitForSelector('#strip-scanner-title', { timeout: 10000 });
  await assertNoSeriousViolations(page, 'Strip Scanner Modal');
  await page.keyboard.press('Escape');

  // 5. Caregiver Assistant modal
  await page.locator('[data-testid="ask-assistant-btn"]').click();
  await page.waitForSelector('#caregiver-ask-title', { timeout: 10000 });
  await assertNoSeriousViolations(page, 'Caregiver Assistant Modal');
  await page.keyboard.press('Escape');

  // 6. Developer / Export menu -> Read-Only Cypher Playground modal (Run + EXPLAIN)
  await page.locator('[data-testid="dev-export-summary"]').click();
  await page.locator('[data-testid="cypher-playground-btn"]').click();
  await page.waitForSelector('#cypher-playground-title', { timeout: 10000 });
  await page.locator('[data-testid="playground-explain-btn"]').click();
  await page.waitForSelector('[data-testid="playground-output"]', { timeout: 10000 });
  await assertNoSeriousViolations(page, 'Cypher Playground Modal');
  await page.keyboard.press('Escape');

  // 7. Hindi localization check (0 leaked English controls)
  await page.locator('[data-testid="lang-select"]').selectOption('hi');
  const hiBodyText = await page.evaluate(() => document.body.innerText);
  const leakedEnglish = [
    'Share cabinet link',
    'Download Cypher',
    'Cypher Playground',
    'Why a graph?',
    'Ask Caregiver Assistant',
    'In-memory',
    'Saved on this device',
  ].filter((phrase) => hiBodyText.includes(phrase));
  if (leakedEnglish.length > 0) {
    throw new Error(`Found untranslated English controls in Hindi mode: ${leakedEnglish.join(', ')}`);
  }
  await page.locator('[data-testid="lang-select"]').selectOption('en');
  await page.locator('[data-testid="dev-export-summary"]').click();
  console.log('  ✓ Hindi localization check passed (0 leaked English UI controls)');

  // 8. Elder / Large-Text Mode (inside header Settings menu) + Voice Search graceful fallback
  await page.locator('[data-testid="settings-toggle"]').click();
  await page.locator('[data-testid="elder-mode-toggle"]').click({ force: true });
  const hasElderClass = await page.evaluate(() =>
    document.documentElement.classList.contains('elder-mode')
  );
  if (!hasElderClass) {
    throw new Error('Expected Elder/Large-Text mode to set html.elder-mode class');
  }
  await page.locator('[data-testid="settings-toggle"]').click();
  await assertNoSeriousViolations(page, 'Elder / Large-Text Mode');
  // Simulate a browser lacking Web Speech API (e.g., Firefox / Safari / restricted WebView)
  await page.evaluate(() => {
    delete window.SpeechRecognition;
    delete window.webkitSpeechRecognition;
  });
  await page.locator('[data-testid="voice-search-btn"]').click();
  await page.waitForSelector('[data-testid="voice-status-note"]', { timeout: 10000 });
  const voiceText = await page.locator('[data-testid="voice-status-note"]').textContent();
  if (!voiceText?.toLowerCase().includes('not supported')) {
    throw new Error(`Expected voice fallback message when Web Speech API is absent, got "${voiceText}"`);
  }
  await page.locator('[data-testid="settings-toggle"]').click();
  await page.locator('[data-testid="elder-mode-toggle"]').click({ force: true });
  await page.locator('[data-testid="settings-toggle"]').click();
  console.log('  ✓ Elder / Large-Text Mode + Voice Input fallback passed');

  // Locale default: en-IN opens the India pack
  const inCtx = await browser.newContext({ viewport: { width: 1280, height: 800 }, locale: 'en-IN' });
  const inPage = await inCtx.newPage();
  await inPage.goto(BASE_URL, { waitUntil: 'domcontentloaded' });
  await inPage.waitForSelector('#first-clash-card', { timeout: 25000 });
  if ((await inPage.locator('[data-testid="country-select"]').inputValue()) !== 'in') {
    throw new Error('en-IN locale should default to the India pack');
  }
  await inCtx.close();
  console.log('  ✓ en-IN locale defaults to India pack');

  // 9. Mobile 390x844: warning visible without scrolling + bottom dock + 0px horizontal overflow
  const mobileCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const mobilePage = await mobileCtx.newPage();
  await mobilePage.goto(BASE_URL, { waitUntil: 'domcontentloaded' });
  await mobilePage.waitForSelector('#first-clash-card', { timeout: 25000 });
  const mobileMetrics = await mobilePage.evaluate(() => {
    const hero = document.querySelector('#first-clash-card');
    const heading = hero?.querySelector('h1');
    const rect = heading?.getBoundingClientRect() ?? hero?.getBoundingClientRect();
    const dock = document.querySelector('.mc-tabs');
    const dockRect = dock?.getBoundingClientRect();
    return {
      warningVisibleAboveFold: Boolean(rect && rect.top >= 0 && rect.bottom <= 844 && rect.height > 0),
      headingText: heading?.textContent?.trim() ?? '',
      dockVisible: Boolean(dockRect && dockRect.bottom <= 844 && dockRect.height >= 44),
      overflowPx: Math.max(0, document.documentElement.scrollWidth - window.innerWidth),
    };
  });
  if (!mobileMetrics.warningVisibleAboveFold || mobileMetrics.headingText.length < 10) {
    throw new Error(`Expected warning headline visible without scrolling on 390x844, got ${JSON.stringify(mobileMetrics)}`);
  }
  if (!mobileMetrics.dockVisible) {
    throw new Error(`Expected fixed bottom navigation dock visible on 390x844, got ${JSON.stringify(mobileMetrics)}`);
  }
  if (mobileMetrics.overflowPx > 1) {
    throw new Error(`Mobile 390x844 horizontal overflow detected: ${mobileMetrics.overflowPx}px`);
  }
  await assertNoSeriousViolations(mobilePage, 'Mobile 390x844');
  await mobileCtx.close();
  console.log(`  ✓ Mobile 390x844 warning above fold ("${mobileMetrics.headingText}") + bottom dock + 0px overflow passed`);

  // 9. Judge Mode (?judge=1) + 1-click live demos
  await page.goto(`${BASE_URL}/?judge=1`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-testid="judge-mode-panel"]', { timeout: 15000 });
  await page.waitForSelector('.clash-card', { timeout: 25000 });
  await assertNoSeriousViolations(page, 'Judge Mode (?judge=1)');
  await page.locator('[data-testid="judge-demo-paths"]').click();
  await page.waitForSelector('[data-testid="why-graph-panel"]', { timeout: 10000 });
  console.log('  ✓ Judge Mode (?judge=1) + 1-click live demo passed');

  // Full-shelf panel: every score row on show must draw its bar (Gemini's once collapsed to nothing)
  await page.goto(BASE_URL, { waitUntil: 'domcontentloaded' });
  await page.locator('[data-testid="ai-vs-graph-btn"]').click({ timeout: 25000 });
  await page.waitForSelector('[data-testid="ai-vs-graph-panel"]', { timeout: 10000 });
  const bars = await page.locator('[data-testid="shelf-test"] .avg-fill').evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().width)));
  if (bars.length !== 3 || bars.some((w) => w < 40)) throw new Error(`Full-shelf bars missing: ${JSON.stringify(bars)}`);
  await page.locator('[data-testid="avg-earlier"] > summary').click();
  const older = await page.locator('[data-testid="avg-blind-section"] .avg-fill').evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().width)));
  if (older.length < 3 || older.some((w) => w < 40)) throw new Error(`Earlier test bars missing: ${JSON.stringify(older)}`);
  await assertNoSeriousViolations(page, 'Full-shelf panel');
  console.log(`  ✓ Full-shelf panel draws all ${bars.length} bars, earlier tests ${older.length}`);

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
  // On Windows kill() only ends the shell, which leaves the server holding the port.
  if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(serverProc.pid), '/T', '/F']);
  else serverProc.kill();
}
