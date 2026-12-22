// Playwright scene-by-scene choreography for the 2:44 MedClash SLAY demo video.
// Uses data-testid and structural selectors (never fragile UI text) and paces every cue to the scene's audio length.

const PACK_TIMEOUT = 40_000;

export function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, Math.max(0, ms)));
}

/** Switch country pack using a page-kit handle and wait until the engine pill reports the new graph. */
export async function switchPack(k, code, { visible = false } = {}) {
  const sel = k.sel('countrySelect');
  if ((await sel.inputValue()) === code) return;
  if (visible) {
    await k.moveTo(sel, 18);
    await k.sleep(400);
  }
  const before = (await k.sel('enginePill').first().getAttribute('title').catch(() => '')) || '';
  await sel.selectOption(code);
  await k.cut(async () => {
    await k.page.waitForFunction(({ b, css }) => {
      const t = document.querySelector(css)?.getAttribute('title') || '';
      return /nodes/.test(t) && t.split(' edges')[0] !== b.split(' edges')[0] && !!document.querySelector('.clash-card');
    }, { b: before, css: '[data-testid="storage-mode-pill"]' }, { timeout: PACK_TIMEOUT });
    await k.sleep(700);
  });
}

export async function installDemoCursor(page) {
  await page.evaluate(() => {
    if (document.getElementById('medclash-demo-cursor')) return;
    const style = document.createElement('style');
    style.id = 'medclash-demo-cursor-style';
    style.textContent = `
      @keyframes medclashRipple {
        0% { transform: translate(-50%, -50%) scale(0.4); opacity: 0.9; }
        100% { transform: translate(-50%, -50%) scale(2.4); opacity: 0; }
      }
      #medclash-demo-cursor {
        position: fixed;
        left: 1620px;
        top: 220px;
        width: 24px;
        height: 24px;
        margin-left: -12px;
        margin-top: -12px;
        border-radius: 50%;
        background: rgba(245, 158, 11, 0.32);
        border: 3px solid #d97706;
        box-shadow: 0 0 0 2px #0f172a, 0 0 0 5px rgba(255, 255, 255, 0.92), 0 4px 14px rgba(0, 0, 0, 0.35);
        pointer-events: none;
        z-index: 2147483646;
        transition: transform 0.1s ease;
      }
      .medclash-click-ripple {
        position: fixed;
        width: 30px;
        height: 30px;
        border-radius: 50%;
        border: 3px solid #f59e0b;
        background: rgba(245, 158, 11, 0.25);
        pointer-events: none;
        z-index: 2147483645;
        animation: medclashRipple 0.55s ease-out forwards;
      }
    `;
    document.head.appendChild(style);
    const cursor = document.createElement('div');
    cursor.id = 'medclash-demo-cursor';
    document.body.appendChild(cursor);
    window.addEventListener('mousemove', (e) => {
      cursor.style.left = `${e.clientX}px`;
      cursor.style.top = `${e.clientY}px`;
    });
    window.addEventListener('mousedown', (e) => {
      cursor.style.transform = 'scale(0.75)';
      const r = document.createElement('div');
      r.className = 'medclash-click-ripple';
      r.style.left = `${e.clientX}px`;
      r.style.top = `${e.clientY}px`;
      document.body.appendChild(r);
      setTimeout(() => r.remove(), 600);
    });
    window.addEventListener('mouseup', () => {
      cursor.style.transform = 'scale(1)';
    });
  });
}

async function moveNear(page, locator, { dx = 0, dy = 0, edge = 'center', steps = 16 } = {}) {
  const box = await locator.boundingBox({ timeout: 1500 }).catch(() => null);
  if (!box) return null;
  let x = box.x + box.width / 2;
  let y = box.y + box.height / 2;
  if (edge === 'right') x = Math.min(1890, box.x + box.width + 26);
  if (edge === 'left') x = Math.max(24, box.x - 24);
  if (edge === 'top-right') {
    x = Math.min(1890, box.x + box.width - 14);
    y = Math.max(24, box.y + 16);
  }
  await page.mouse.move(x + dx, y + dy, { steps });
  return box;
}

async function smoothClick(page, locator, { park = 'right', pauseAfterMs = 180 } = {}) {
  await locator.scrollIntoViewIfNeeded().catch(() => {});
  await sleep(120);
  const box = await locator.boundingBox().catch(() => null);
  if (box) {
    const cx = box.x + box.width / 2;
    const cy = box.y + box.height / 2;
    await page.mouse.move(cx, cy, { steps: 14 });
    await sleep(80);
  }
  await locator.click();
  const afterBox = await locator.boundingBox().catch(() => box);
  if (afterBox) {
    const cy = afterBox.y + afterBox.height / 2;
    if (park === 'right') {
      await page.mouse.move(Math.min(1885, afterBox.x + afterBox.width + 42), Math.max(30, cy), { steps: 10 });
    } else if (park === 'above') {
      await page.mouse.move(afterBox.x + afterBox.width / 2, Math.max(24, afterBox.y - 26), { steps: 10 });
    }
  }
  if (pauseAfterMs > 0) await sleep(pauseAfterMs);
}

async function smoothScrollWindow(page, deltaY, steps = 14) {
  const stepY = deltaY / steps;
  for (let i = 0; i < steps; i++) {
    await page.evaluate((dy) => window.scrollBy(0, dy), stepY);
    await sleep(35);
  }
}

async function scrollElementIntoView(page, locator, block = 'start') {
  await locator.evaluate((el, b) => el.scrollIntoView({ behavior: 'smooth', block: b }), block).catch(() => {});
  await sleep(350);
}

function makePacer(durationSec, markContentStart) {
  let t0 = 0;
  return {
    start() {
      t0 = Date.now();
      markContentStart();
    },
    elapsedSec() {
      return (Date.now() - t0) / 1000;
    },
    async untilFrac(frac) {
      const target = durationSec * frac;
      const rem = target - (Date.now() - t0) / 1000;
      if (rem > 0) await sleep(rem * 1000);
    },
    async finish() {
      const rem = durationSec + 0.2 - (Date.now() - t0) / 1000;
      if (rem > 0) await sleep(rem * 1000);
    },
  };
}

async function openCabinet(page, baseUrl, { country = 'in', person = 'Mom', waitSelector = '.clash-card' } = {}) {
  // Deterministic fallback for local preview so /api/second-opinion immediately uses /second-opinions.json.
  await page.route('**/api/second-opinion', async (route) => {
    await sleep(180);
    await route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ error: 'not_configured' }) });
  });
  const base = baseUrl.replace(/\/+$/, '');
  const url = `${base}/?country=${country}#country=${country}&person=${encodeURIComponent(person)}`;
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.household-btn.is-active', { timeout: 30_000 });
  if (person && person !== 'Custom') {
    await page.waitForFunction(
      (expected) => {
        const el = document.querySelector('.household-btn.is-active .person-name');
        return el && el.textContent?.trim() === expected;
      },
      person,
      { timeout: 25_000 }
    );
  }
  if (waitSelector) {
    await page.waitForSelector(waitSelector, { timeout: 30_000 });
  }
  if (person === 'Grandpa') {
    await page.waitForSelector('[data-testid="swap-refusal"]', { timeout: 20_000 }).catch(() => {});
  }
  if (person === 'Dad') {
    await page.waitForSelector('.swap-apply-btn', { timeout: 20_000 }).catch(() => {});
  }
  await installDemoCursor(page);
  await page.mouse.move(1760, 190);
  await sleep(300);
}

export const SCENE_HANDLERS = {
  // 1. Instant Hook: Mom's double dose within frame 0 (0:00) + animated 2-hop graph path.
  async '01-mom-double-dose'({ page, baseUrl, durationSec, markContentStart }) {
    await openCabinet(page, baseUrl, { country: 'in', person: 'Mom', waitSelector: '[data-testid="dose-meter"]' });
    const p = makePacer(durationSec, markContentStart);
    p.start();

    await p.untilFrac(0.12);
    await moveNear(page, page.locator('[data-testid="dose-meter"]').first(), { edge: 'right', steps: 20 });

    await p.untilFrac(0.42);
    await smoothClick(page, page.locator('[data-testid="play-path-btn"]').first(), { park: 'right', pauseAfterMs: 250 });

    await p.untilFrac(0.75);
    await moveNear(page, page.locator('[data-testid="hero-headline"]').first(), { edge: 'right', steps: 22 });

    await p.finish();
  },

  // 2. AI Second Opinion (real recorded Gemini answer) + proof link back to verified graph card.
  async '02-second-opinion'({ page, baseUrl, durationSec, markContentStart }) {
    await openCabinet(page, baseUrl, { country: 'in', person: 'Mom', waitSelector: '[data-testid="so-ask"]' });
    const p = makePacer(durationSec, markContentStart);
    p.start();

    await p.untilFrac(0.06);
    await smoothClick(page, page.locator('[data-testid="so-ask"]'), { park: 'right', pauseAfterMs: 200 });
    await page.waitForSelector('[data-testid="so-result"]', { timeout: 15_000 });

    await p.untilFrac(0.40);
    await moveNear(page, page.locator('[data-testid="so-finding-confirmed"]').first(), { edge: 'right', steps: 20 });

    await p.untilFrac(0.68);
    const proofLink = page.locator('.so-confirmed .so-proof-link').first();
    if (await proofLink.count()) {
      await smoothClick(page, proofLink, { park: 'right', pauseAfterMs: 300 });
    }
    await moveNear(page, page.locator('.clash-card').first(), { edge: 'right', steps: 18 });

    await p.finish();
  },

  // 3. Same graph in US pack: Tylenol Extra Strength + NyQuil + Daily Schedule tab.
  async '03-graph-path-us'({ page, baseUrl, durationSec, markContentStart }) {
    await openCabinet(page, baseUrl, { country: 'us', person: 'Mom', waitSelector: '[data-testid="play-path-btn"]' });
    const p = makePacer(durationSec, markContentStart);
    p.start();

    await p.untilFrac(0.08);
    await moveNear(page, page.locator('[data-testid="country-select"]'), { edge: 'right', steps: 16 });
    await p.untilFrac(0.22);
    await moveNear(page, page.locator('[data-testid="dose-meter"]').first(), { edge: 'right', steps: 18 });

    await p.untilFrac(0.34);
    await smoothClick(page, page.locator('[data-testid="play-path-btn"]').first(), { park: 'right', pauseAfterMs: 250 });

    await p.untilFrac(0.70);
    await smoothClick(page, page.locator('#tab-schedule'), { park: 'right', pauseAfterMs: 250 });
    await page.waitForSelector('[data-testid="timetable-view"]', { timeout: 15_000 });
    await smoothScrollWindow(page, 180, 12);

    await p.finish();
  },

  // 4. Pair coverage grid on Grandpa's 5-medicine cabinet.
  async '04-pair-grid'({ page, baseUrl, durationSec, markContentStart }) {
    await openCabinet(page, baseUrl, { country: 'in', person: 'Grandpa', waitSelector: '[data-testid="pair-matrix"]' });
    const matrix = page.locator('[data-testid="pair-matrix"]');
    const p = makePacer(durationSec, markContentStart);
    p.start();

    await p.untilFrac(0.10);
    await scrollElementIntoView(page, matrix, 'center');
    const isOpen = await matrix.evaluate((el) => el.hasAttribute('open'));
    if (!isOpen) {
      await smoothClick(page, matrix.locator('summary'), { park: 'right', pauseAfterMs: 250 });
    }
    await scrollElementIntoView(page, matrix, 'center');

    await p.untilFrac(0.42);
    const cells = matrix.locator('td');
    const count = await cells.count();
    if (count > 3) {
      await moveNear(page, cells.nth(Math.min(3, count - 1)), { edge: 'right', steps: 18 });
    }
    await p.untilFrac(0.70);
    if (count > 8) {
      await moveNear(page, cells.nth(count - 1), { edge: 'right', steps: 18 });
    } else {
      await moveNear(page, matrix, { edge: 'right', steps: 18 });
    }

    await p.finish();
  },

  // 5. Dad verified NOT EXISTS swap -> switch to Grandpa BEFORE naming him -> high-risk swap refusal.
  async '05-swap-and-refusal'({ page, baseUrl, durationSec, markContentStart }) {
    await openCabinet(page, baseUrl, { country: 'in', person: 'Dad', waitSelector: '.swap-apply-btn' });
    const p = makePacer(durationSec, markContentStart);
    p.start();

    await p.untilFrac(0.10);
    await scrollElementIntoView(page, page.locator('.swaps-section').first(), 'center');

    await p.untilFrac(0.25);
    await smoothClick(page, page.locator('.swap-apply-btn').first(), { park: 'right', pauseAfterMs: 250 });
    await page.waitForSelector('[data-testid="swap-diff-banner"]', { timeout: 15_000 }).catch(() => {});
    await moveNear(page, page.locator('[data-testid="swap-diff-banner"]').first(), { edge: 'right', steps: 16 });

    // Switch to Grandpa BEFORE the narrator transitions to Grandpa (~50% mark).
    await p.untilFrac(0.48);
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'auto' }));
    const grandpaTab = page
      .locator('.household-tabs button[role="tab"]')
      .filter({ has: page.locator('.person-name', { hasText: /^Grandpa$/ }) })
      .first();
    await smoothClick(page, grandpaTab, { park: 'right', pauseAfterMs: 300 });
    await page.waitForSelector('[data-testid="swap-refusal"]', { timeout: 15_000 });

    await p.untilFrac(0.62);
    await scrollElementIntoView(page, page.locator('[data-testid="swap-refusal"]'), 'center');
    await moveNear(page, page.locator('[data-testid="swap-refusal"]'), { edge: 'left', steps: 18 });

    await p.finish();
  },

  // 6. Caregiver Assistant grounded Q&A via instant one-click chip (no slow typing).
  async '06-caregiver-qa'({ page, baseUrl, durationSec, markContentStart }) {
    await openCabinet(page, baseUrl, { country: 'in', person: 'Grandpa', waitSelector: '[data-testid="ask-assistant-btn"]' });
    const p = makePacer(durationSec, markContentStart);
    p.start();

    await p.untilFrac(0.08);
    await smoothClick(page, page.locator('[data-testid="ask-assistant-btn"]'), { park: 'right', pauseAfterMs: 220 });
    await page.waitForSelector('[data-testid="ask-example-0"]', { timeout: 10_000 });

    await p.untilFrac(0.28);
    await smoothClick(page, page.locator('[data-testid="ask-example-0"]'), { park: 'right', pauseAfterMs: 200 });
    await page.waitForSelector('[data-testid="ask-answer-card"]', { timeout: 15_000 });

    await p.untilFrac(0.58);
    await page.evaluate(() => {
      const box = document.querySelector('.ask-drawer-modal') || document.querySelector('.ask-results-list');
      if (box) box.scrollBy({ top: 180, behavior: 'smooth' });
    });
    await moveNear(page, page.locator('[data-testid="ask-answer-card"]').first(), { edge: 'right', steps: 18 });

    await p.finish();
  },

  // 7. Short on-device Strip Scanner ending cleanly on "Please confirm" (glare hides strength).
  async '07-scanner-confirm'({ page, baseUrl, durationSec, markContentStart }) {
    await openCabinet(page, baseUrl, { country: 'in', person: 'Custom', waitSelector: '[data-testid="scan-strip-btn"]' });
    // Pre-warm Tesseract WASM worker before recording starts so the live scan finishes briskly on camera.
    await page.locator('[data-testid="scan-strip-btn"]').click();
    await page.waitForSelector('[data-testid="sample-strip-dolo-650"]', { timeout: 15_000 });
    await page.locator('[data-testid="sample-strip-dolo-650"]').click();
    await page.waitForSelector('[data-testid="ocr-confirm-add-btn"], [data-testid="scan-med-verified"], [data-testid="scan-med-confirm"]', { timeout: 45_000 });
    await page.evaluate(() => {
      const m = document.querySelector('.scanner-modal');
      if (m) m.scrollTo({ top: 0, behavior: 'auto' });
    });
    await page.mouse.move(1460, 320);
    await sleep(250);

    const p = makePacer(durationSec, markContentStart);
    p.start();

    await p.untilFrac(0.06);
    await smoothClick(page, page.locator('[data-testid="sample-strip-ecosprin-glare"]'), { park: 'right', pauseAfterMs: 150 });
    await page.waitForSelector('[data-testid="scan-med-confirm"]', { timeout: 45_000 });

    await scrollElementIntoView(page, page.locator('[data-testid="scan-med-confirm"]').first(), 'center');
    await sleep(200);
    await moveNear(page, page.locator('[data-testid="scan-cropped-ink"]').first(), { edge: 'right', steps: 18 });

    await p.untilFrac(0.68);
    await moveNear(page, page.locator('[data-testid="scan-confirm-choices"]').first(), { edge: 'right', steps: 18 });

    await p.finish();
  },

  // 8. Languages (Hindi -> Large Text -> Telugu -> back to English) + English Doctor Visit Sheet.
  async '08-languages-sheet'({ page, baseUrl, durationSec, markContentStart }) {
    await openCabinet(page, baseUrl, { country: 'in', person: 'Grandpa', waitSelector: '[data-testid="lang-select"]' });
    const langSel = page.locator('[data-testid="lang-select"]');
    const elderBtn = page.locator('label:has([data-testid="elder-mode-toggle"])');
    const p = makePacer(durationSec, markContentStart);
    p.start();

    await p.untilFrac(0.02);
    await moveNear(page, langSel, { edge: 'center', steps: 10 });
    await langSel.selectOption('hi');
    await moveNear(page, page.locator('.clash-card').first(), { edge: 'right', steps: 14 });

    await p.untilFrac(0.20);
    await smoothClick(page, elderBtn, { park: 'right', pauseAfterMs: 120 });
    await smoothScrollWindow(page, 130, 8);

    await p.untilFrac(0.40);
    await langSel.selectOption('te');
    await moveNear(page, page.locator('.clash-card').first(), { edge: 'right', steps: 14 });

    await p.untilFrac(0.60);
    await elderBtn.click();
    await langSel.selectOption('en');
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'auto' }));
    await sleep(100);
    await smoothClick(page, page.locator('[data-testid="doctor-sheet-btn"]'), { park: 'right', pauseAfterMs: 200 });
    await page.waitForSelector('[data-testid="print-sheet-btn"]', { timeout: 10_000 });
    await p.untilFrac(0.80);
    await page.evaluate(() => {
      const m = document.getElementById('doctor-visit-sheet-printable');
      if (m) m.scrollBy({ top: 180, behavior: 'smooth' });
    });

    await p.finish();
  },

  // 9. Under the hood + Read-only Cypher Playground on Mom's cabinet (real rows + blocked CREATE write).
  async '09-under-the-hood'({ page, baseUrl, durationSec, markContentStart }) {
    await openCabinet(page, baseUrl, { country: 'in', person: 'Mom', waitSelector: '[data-testid="under-the-hood-btn"]' });
    const p = makePacer(durationSec, markContentStart);
    p.start();

    await p.untilFrac(0.03);
    await smoothClick(page, page.locator('[data-testid="under-the-hood-btn"]'), { park: 'right', pauseAfterMs: 180 });
    await page.waitForSelector('[data-testid="judge-mode-panel"]', { timeout: 10_000 });
    await moveNear(page, page.locator('[data-testid="judge-mode-panel"]'), { edge: 'top-right', steps: 16 });

    await p.untilFrac(0.24);
    await smoothClick(page, page.locator('[data-testid="dev-export-summary"]'), { park: 'right', pauseAfterMs: 120 });
    await smoothClick(page, page.locator('[data-testid="cypher-playground-btn"]'), { park: 'right', pauseAfterMs: 150 });
    await page.waitForSelector('[data-testid="cypher-playground-modal"]', { timeout: 10_000 });

    await p.untilFrac(0.42);
    await smoothClick(page, page.locator('[data-testid="playground-run-btn"]'), { park: 'right', pauseAfterMs: 200 });
    await page.waitForSelector('[data-testid="playground-output"]', { timeout: 10_000 });
    await scrollElementIntoView(page, page.locator('[data-testid="playground-output"]'), 'end');

    await p.untilFrac(0.68);
    const input = page.locator('[data-testid="playground-cypher-input"]');
    await input.fill("CREATE (:Brand {key:'x'})");
    await smoothClick(page, page.locator('[data-testid="playground-run-btn"]'), { park: 'right', pauseAfterMs: 200 });
    await scrollElementIntoView(page, page.locator('[data-testid="playground-output"]'), 'end');

    await p.finish();
  },

  // 10. Honest in-app benchmark comparison panel (36 / 26 / 37 blind, 40 / 9 own).
  async '10-honest-benchmark'({ page, baseUrl, durationSec, markContentStart }) {
    await openCabinet(page, baseUrl, { country: 'in', person: 'Mom', waitSelector: '[data-testid="ai-vs-graph-btn"]' });
    const p = makePacer(durationSec, markContentStart);
    p.start();

    await p.untilFrac(0.04);
    await smoothClick(page, page.locator('[data-testid="ai-vs-graph-btn"]'), { park: 'right', pauseAfterMs: 220 });
    await page.waitForSelector('[data-testid="ai-vs-graph-panel"]', { timeout: 10_000 });

    await p.untilFrac(0.22);
    await moveNear(page, page.locator('[data-testid="avg-row-llm"]'), { edge: 'right', steps: 16 });
    await p.untilFrac(0.42);
    await moveNear(page, page.locator('[data-testid="avg-row-graph"]'), { edge: 'right', steps: 16 });
    await p.untilFrac(0.58);
    const secondDot = page.locator('.avg-dot').nth(1);
    if (await secondDot.count()) {
      await smoothClick(page, secondDot, { park: 'right', pauseAfterMs: 200 });
    }
    await p.untilFrac(0.78);
    const thirdDot = page.locator('.avg-dot').nth(2);
    if (await thirdDot.count()) {
      await smoothClick(page, thirdDot, { park: 'right', pauseAfterMs: 200 });
    }

    await p.finish();
  },

  // 11. Real in-app Clinical Scope & Limitations + smooth return to Mom's clash card & disclaimer.
  async '11-limits-close'({ page, baseUrl, durationSec, markContentStart }) {
    await openCabinet(page, baseUrl, { country: 'in', person: 'Mom', waitSelector: '[data-testid="scope-notes"]' });
    const p = makePacer(durationSec, markContentStart);
    p.start();

    await p.untilFrac(0.04);
    const scope = page.locator('[data-testid="scope-notes"]');
    await scrollElementIntoView(page, scope, 'center');
    const isOpen = await scope.evaluate((el) => el.hasAttribute('open'));
    if (!isOpen) {
      await smoothClick(page, scope.locator('summary'), { park: 'right', pauseAfterMs: 250 });
    }
    await scrollElementIntoView(page, scope, 'end');

    await p.untilFrac(0.35);
    await moveNear(page, scope.locator('li').nth(1), { edge: 'right', steps: 18 });
    await p.untilFrac(0.50);
    await moveNear(page, scope.locator('li').nth(4), { edge: 'right', steps: 18 });

    await p.untilFrac(0.64);
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'smooth' }));
    await sleep(500);
    await moveNear(page, page.locator('[data-testid="hero-headline"]'), { edge: 'right', steps: 20 });

    await p.finish();
  },
};

export const SHOTS = SCENE_HANDLERS;
