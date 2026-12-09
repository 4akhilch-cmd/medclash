/**
 * MedClash Automated ~90-second 1920x1080 Demo Video Recorder
 *
 * Follows the DevRel Lead's hook (briefs/JUDGE-4.md):
 *   1. Real-world Indian caregiver hook: scan Dolo 650 + Sinarest strips offline
 *      -> red duplicate Paracetamol graph path snaps open -> toggle Hindi!
 *   2. Switch to Dad + Grapefruit juice -> Under-the-Hood Relate telemetry + Show Cypher
 *      -> click Apply swap (Atorva 10 -> Rosuvas 10) -> watch clash count drop live!
 *   3. Ask Caregiver Assistant ("Mom started Crocin Cold & Flu") -> live TAKES transaction
 *      persisted in Relate WASM + OPFS ("Saved on this device").
 *   4. Doctor Visit Sheet (print/PDF + Copy for WhatsApp) + Graph Explorer closing shot.
 *
 * Outputs `demo/out/medclash-demo.webm` AND universal H.264 `demo/out/medclash-demo.mp4`.
 * Run with: `npm run demo` (inside `demo/`)
 */

import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ffmpegPath from 'ffmpeg-static';
import { chromium } from 'playwright';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');
const webDir = path.join(repoRoot, 'web');
const outDir = path.join(__dirname, 'out');
const imgDir = path.join(repoRoot, 'docs', 'img');

fs.mkdirSync(outDir, { recursive: true });
fs.mkdirSync(imgDir, { recursive: true });

const PORT = 4173;
const BASE_URL = `http://127.0.0.1:${PORT}`;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function waitForServer(url, timeoutMs = 20000) {
  const start = Date.now();
  return new Promise((resolve, reject) => {
    const attempt = () => {
      const req = http.get(url, (res) => {
        res.resume();
        if (res.statusCode && res.statusCode < 500) {
          resolve();
        } else if (Date.now() - start > timeoutMs) {
          reject(new Error(`Server returned ${res.statusCode}`));
        } else {
          setTimeout(attempt, 300);
        }
      });
      req.on('error', () => {
        if (Date.now() - start > timeoutMs) {
          reject(new Error(`Timed out waiting for ${url}`));
        } else {
          setTimeout(attempt, 300);
        }
      });
    };
    attempt();
  });
}

async function setCaption(page, stepTag, text) {
  await page.evaluate(
    ({ tag, body }) => {
      let el = document.getElementById('medclash-demo-caption');
      if (!el) {
        el = document.createElement('div');
        el.id = 'medclash-demo-caption';
        Object.assign(el.style, {
          position: 'fixed',
          left: '50%',
          bottom: '28px',
          transform: 'translateX(-50%)',
          zIndex: '99999',
          maxWidth: '1500px',
          width: 'calc(100% - 120px)',
          padding: '18px 28px',
          borderRadius: '16px',
          background: 'rgba(15, 23, 42, 0.93)',
          border: '2px solid #14b8a6',
          boxShadow: '0 16px 40px rgba(0, 0, 0, 0.44)',
          color: '#f8fafc',
          fontFamily: "'Inter', system-ui, -apple-system, sans-serif",
          display: 'flex',
          alignItems: 'center',
          gap: '18px',
          pointerEvents: 'none',
        });
        document.body.appendChild(el);
      }
      el.style.display = 'flex';
      el.innerHTML = '';
      const badge = document.createElement('span');
      badge.textContent = tag;
      Object.assign(badge.style, {
        flexShrink: '0',
        padding: '6px 14px',
        borderRadius: '999px',
        background: '#0d9488',
        color: '#ffffff',
        fontSize: '18px',
        fontWeight: '700',
        letterSpacing: '0.03em',
        textTransform: 'uppercase',
      });
      const msg = document.createElement('span');
      msg.textContent = body;
      Object.assign(msg.style, {
        fontSize: '24px',
        fontWeight: '600',
        lineHeight: '1.35',
      });
      el.appendChild(badge);
      el.appendChild(msg);
    },
    { tag: stepTag, body: text }
  );
}

async function hideCaption(page) {
  await page.evaluate(() => {
    const el = document.getElementById('medclash-demo-caption');
    if (el) el.style.display = 'none';
  });
}

if (!fs.existsSync(path.join(webDir, 'dist', 'index.html'))) {
  console.log('Building web/ first...');
  const build = spawnSync('npm', ['run', 'build'], {
    cwd: webDir,
    stdio: 'inherit',
    shell: true,
  });
  if (build.status !== 0) process.exit(build.status ?? 1);
}

console.log('Starting vite preview server on', BASE_URL);
const serverProc = spawn('npx', ['vite', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], {
  cwd: webDir,
  stdio: 'ignore',
  shell: true,
});

let browser;
try {
  await waitForServer(BASE_URL);
  console.log('Preview server ready. Recording 1920x1080 demo...');

  browser = await chromium.launch({ channel: 'chrome', headless: true });
  const context = await browser.newContext({
    viewport: { width: 1920, height: 1080 },
    recordVideo: {
      dir: outDir,
      size: { width: 1920, height: 1080 },
    },
  });

  const page = await context.newPage();
  const video = page.video();

  // 1. DEVREL OPENING HOOK (0–24s): Scan Dolo 650 + Sinarest strips -> red Paracetamol clash -> Hindi toggle
  await page.goto(BASE_URL, { waitUntil: 'networkidle' });
  await page.waitForSelector('.clash-card', { timeout: 25000 });
  // Switch to clean Custom cabinet to start the live caregiver strip scan hook
  await page.locator('.household-btn', { hasText: 'Custom' }).click();
  await sleep(600);

  await setCaption(
    page,
    '1 · Snap Two Strips',
    'Dolo 650 and Sinarest: two Indian strips, one hidden Paracetamol. Scan both locally in the browser (offline Tesseract.js + Relate vector search).'
  );
  await sleep(2200);

  // Scan Dolo 650
  await page.locator('[data-testid="scan-strip-btn"]').click();
  await sleep(1400);
  await page.locator('[data-testid="sample-strip-dolo-650"]').click();
  await page.waitForSelector('[data-testid="ocr-match-dolo650"]', { timeout: 25000 });
  await sleep(1600);
  await page.locator('[data-testid="ocr-confirm-add-btn"]').click();
  await sleep(1000);

  // Scan Sinarest
  await page.locator('[data-testid="scan-strip-btn"]').click();
  await sleep(1000);
  await page.locator('[data-testid="sample-strip-sinarest"]').click();
  await page.waitForSelector('[data-testid="ocr-match-sinarest"]', { timeout: 25000 });
  await sleep(1600);
  await page.locator('[data-testid="ocr-confirm-add-btn"]').click();
  await page.waitForSelector('.clash-card', { timeout: 10000 });

  await setCaption(
    page,
    '2 · Hidden Clash Exposed',
    'Instant red Relate graph path: Dolo 650 —CONTAINS→ Paracetamol ←CONTAINS— Sinarest (1150 mg/dose; easy to breach 4,000 mg/day). Now switch to हिन्दी!'
  );
  await sleep(4500);

  await page.locator('[data-testid="lang-btn-hi"]').click();
  await sleep(4200);
  await page.locator('[data-testid="lang-btn-en"]').click();
  await sleep(1000);

  // 2. DAD + GRAPEFRUIT -> UNDER THE HOOD + SHOW CYPHER + APPLY SWAP (24–50s)
  await setCaption(
    page,
    '3 · Dad + Grapefruit (CYP3A4)',
    "Switch to Dad's cabinet and toggle Grapefruit juice — Relate traces the 3-hop CYP3A4 enzyme path with real engine timings & planner operators."
  );
  await page.locator('.household-btn', { hasText: 'Dad' }).click();
  await sleep(1200);
  await page.locator('.food-chip', { hasText: /Grapefruit/i }).first().click();
  await sleep(2500);

  const enginePill = page.locator('[data-testid="under-the-hood-pill"]').first();
  if (await enginePill.count()) {
    await enginePill.click();
    await sleep(2800);
  }
  const cypherBtn = page.locator('.clash-card .cypher-toggle-btn').first();
  await cypherBtn.click();
  await sleep(3600);
  await cypherBtn.click();

  const swapSection = page.locator('.swaps-section');
  if (await swapSection.count()) {
    await swapSection.scrollIntoViewIfNeeded();
    await setCaption(
      page,
      '4 · Apply Swap (NOT EXISTS)',
      'Relate NOT EXISTS filtering verifies Atorva 10 → Rosuvas 10. Click "Apply swap" and watch the clash count drop live!'
    );
    await sleep(3500);
    await page.locator('.swap-apply-btn').first().click();
    await sleep(5500);
  }

  // 3. CAREGIVER ASSISTANT + TRANSACTIONAL MEMORY (50–68s)
  await setCaption(
    page,
    '5 · Caregiver Assistant + OPFS',
    'Ask "Mom started Crocin Cold & Flu" — writes a live (Mom)-[:TAKES]->(Crocin Cold & Flu) edge in Relate WASM + OPFS and re-checks clashes.'
  );
  await page.locator('[data-testid="ask-assistant-btn"]').click();
  await sleep(1600);
  await page.locator('[data-testid="ask-example-2"]').click();
  await page.waitForSelector('[data-testid="ask-answer-card"]', { timeout: 10000 });
  await sleep(6000);
  await page.keyboard.press('Escape');
  await sleep(1000);

  // 4. DOCTOR VISIT SHEET + WHATSAPP COPY (68–79s)
  await setCaption(
    page,
    '6 · Doctor Visit Sheet',
    'One-click printable Doctor Visit Sheet with every graph path, FDA source, and tailored questions — or copy as text for WhatsApp.'
  );
  await page.locator('[data-testid="doctor-sheet-btn"]').click();
  await sleep(2600);
  await page.locator('[data-testid="copy-whatsapp-btn"]').click();
  await sleep(3500);
  await page.keyboard.press('Escape');
  await sleep(800);

  // 5. GRAPH EXPLORER CLOSING CARD (79–88s)
  await page.locator('.view-tab-btn').nth(1).click();
  await setCaption(
    page,
    'MedClash · Relate by Neo4j',
    'One single-file .rl graph · 5 multi-hop rules · Hybrid FULLTEXT + VECTOR · Browser WASM + OPFS + CLI + MCP · Built with Google Antigravity.'
  );
  await sleep(7500);

  await context.close();
  const rawVideoPath = await video.path();
  const finalWebm = path.join(outDir, 'medclash-demo.webm');
  if (fs.existsSync(finalWebm)) fs.unlinkSync(finalWebm);
  fs.renameSync(rawVideoPath, finalWebm);
  const webmKb = Math.round(fs.statSync(finalWebm).size / 1024);
  console.log(`Saved WebM video: ${finalWebm} (${webmKb} KB)`);

  // Convert to universal 1920x1080 H.264 MP4 using ffmpeg-static (or system ffmpeg)
  const ffBin = ffmpegPath || 'ffmpeg';
  const finalMp4 = path.join(outDir, 'medclash-demo.mp4');
  console.log('Converting to 1920x1080 H.264 MP4 via', ffBin);
  const conv = spawnSync(
    ffBin,
    [
      '-y',
      '-i',
      finalWebm,
      '-c:v',
      'libx264',
      '-preset',
      'fast',
      '-pix_fmt',
      'yuv420p',
      '-crf',
      '22',
      '-movflags',
      '+faststart',
      finalMp4,
    ],
    { stdio: 'inherit' }
  );
  if (conv.status === 0 && fs.existsSync(finalMp4)) {
    const mp4Kb = Math.round(fs.statSync(finalMp4).size / 1024);
    console.log(`Saved MP4 video: ${finalMp4} (${mp4Kb} KB)`);
  } else {
    throw new Error(`ffmpeg MP4 conversion failed with exit code ${conv.status}`);
  }
} finally {
  if (browser) await browser.close();
  serverProc.kill();
}
