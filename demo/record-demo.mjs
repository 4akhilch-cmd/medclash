/**
 * MedClash Final Submission Demo Video Recorder (90–110s, 1920x1080 H.264 MP4 + SRT)
 *
 * Synced to `docs/VOICEOVER.md` with burned-in muted-friendly captions, smooth cursor,
 * zero dead time, and exported `demo/out/medclash-demo.srt`:
 *   0:00–0:05  Opening hook (no logo intro): two real Indian strips ready in browser
 *   0:05–0:15  Scene 1: Scan Dolo 650 + Sinarest strips offline (Tesseract + Relate vector)
 *   0:15–0:24  Scene 2: Hidden Paracetamol clash path lights up hop-by-hop + Hindi toggle
 *   0:24–0:37  Scene 3: Dad + Grapefruit (CYP3A4) + "Why a graph?" (flat table misses it) + Show Cypher
 *   0:37–0:50  Scene 4: Apply Swap via NOT EXISTS + live clash drop + 1-click Undo
 *   0:50–1:04  Scene 5: Daily Schedule (timetable.cypher) + Caregiver Assistant (OPFS TAKES)
 *   1:04–1:15  Scene 6: Doctor Visit Sheet (with Daily Schedule) + WhatsApp Copy
 *   1:15–1:27  Scene 7: Judge Mode (?judge=1) Relate v1.6.0 features + Cypher Playground EXPLAIN
 *   1:27–1:38  Scene 8: Benchmark Chart (docs/img/gallery/06-benchmark-chart.png) + Disclaimer
 *
 * Outputs `demo/out/medclash-demo.webm`, `demo/out/medclash-demo.mp4`, and `demo/out/medclash-demo.srt`.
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
const benchmarkChartPath = path.join(repoRoot, 'docs', 'img', 'gallery', '06-benchmark-chart.png');

fs.mkdirSync(outDir, { recursive: true });

const PORT = 4173;
const BASE_URL = `http://127.0.0.1:${PORT}`;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, Math.max(0, ms)));
}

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

function formatSrtTime(ms) {
  const clamped = Math.max(0, Math.round(ms));
  const hrs = Math.floor(clamped / 3600000);
  const mins = Math.floor((clamped % 3600000) / 60000);
  const secs = Math.floor((clamped % 60000) / 1000);
  const rem = clamped % 1000;
  const pad = (n, len = 2) => String(n).padStart(len, '0');
  return `${pad(hrs)}:${pad(mins)}:${pad(secs)},${pad(rem, 3)}`;
}

async function installDemoCursor(page) {
  await page.evaluate(() => {
    if (document.getElementById('medclash-demo-cursor')) return;
    const cursor = document.createElement('div');
    cursor.id = 'medclash-demo-cursor';
    Object.assign(cursor.style, {
      position: 'fixed',
      left: '960px',
      top: '540px',
      width: '26px',
      height: '26px',
      marginLeft: '-13px',
      marginTop: '-13px',
      borderRadius: '50%',
      background: 'rgba(20, 184, 166, 0.35)',
      border: '3px solid #0f766e',
      boxShadow: '0 0 0 3px rgba(255,255,255,0.85), 0 4px 12px rgba(0,0,0,0.3)',
      pointerEvents: 'none',
      zIndex: '100000',
      transition: 'transform 0.12s ease',
    });
    document.body.appendChild(cursor);
    window.addEventListener('mousemove', (e) => {
      cursor.style.left = `${e.clientX}px`;
      cursor.style.top = `${e.clientY}px`;
    });
    window.addEventListener('mousedown', () => {
      cursor.style.transform = 'scale(0.75)';
    });
    window.addEventListener('mouseup', () => {
      cursor.style.transform = 'scale(1)';
    });
  });
}

async function smoothClick(page, locator, pauseAfterMs = 250) {
  await locator.scrollIntoViewIfNeeded();
  const box = await locator.boundingBox();
  if (box) {
    const cx = box.x + box.width / 2;
    const cy = box.y + box.height / 2;
    await page.mouse.move(cx, cy, { steps: 14 });
    await sleep(120);
    await page.mouse.click(cx, cy);
  } else {
    await locator.click();
  }
  if (pauseAfterMs > 0) await sleep(pauseAfterMs);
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
          bottom: '24px',
          transform: 'translateX(-50%)',
          zIndex: '99999',
          maxWidth: '1560px',
          width: 'calc(100% - 100px)',
          padding: '16px 26px',
          borderRadius: '16px',
          background: 'rgba(15, 23, 42, 0.94)',
          border: '2px solid #14b8a6',
          boxShadow: '0 16px 40px rgba(0, 0, 0, 0.45)',
          color: '#f8fafc',
          fontFamily: "system-ui, -apple-system, 'Segoe UI', sans-serif",
          display: 'flex',
          alignItems: 'center',
          gap: '16px',
          pointerEvents: 'none',
        });
        document.body.appendChild(el);
      }
      el.style.display = 'flex';
      el.textContent = '';
      const badge = document.createElement('span');
      badge.textContent = tag;
      Object.assign(badge.style, {
        flexShrink: '0',
        padding: '6px 14px',
        borderRadius: '999px',
        background: '#0f766e',
        color: '#ffffff',
        fontSize: '17px',
        fontWeight: '800',
        letterSpacing: '0.03em',
        textTransform: 'uppercase',
      });
      const msg = document.createElement('span');
      msg.textContent = body;
      Object.assign(msg.style, {
        fontSize: '23px',
        fontWeight: '600',
        lineHeight: '1.35',
      });
      el.appendChild(badge);
      el.appendChild(msg);
    },
    { tag: stepTag, body: text }
  );
}

async function showBenchmarkOverlay(page, chartDataUrl) {
  await page.evaluate((imgUrl) => {
    const overlay = document.createElement('div');
    overlay.id = 'medclash-benchmark-overlay';
    Object.assign(overlay.style, {
      position: 'fixed',
      inset: '0',
      zIndex: '99990',
      background: 'linear-gradient(135deg, #0f172a 0%, #115e59 100%)',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '36px 64px 128px',
      color: '#f8fafc',
      fontFamily: "system-ui, -apple-system, 'Segoe UI', sans-serif",
    });

    const title = document.createElement('h2');
    title.textContent = 'Ablation Benchmark: Flat Pairwise Table vs. MedClash Relate Graph';
    Object.assign(title.style, {
      margin: '0 0 18px',
      fontSize: '34px',
      fontWeight: '800',
      color: '#ffffff',
      textAlign: 'center',
    });

    const img = document.createElement('img');
    img.src = imgUrl;
    img.alt = 'MedClash Ablation Benchmark Chart';
    Object.assign(img.style, {
      maxWidth: '1420px',
      maxHeight: '720px',
      width: 'auto',
      height: 'auto',
      borderRadius: '16px',
      boxShadow: '0 24px 60px rgba(0,0,0,0.45)',
      background: '#ffffff',
      padding: '10px',
    });

    const disc = document.createElement('p');
    disc.textContent =
      'Built with Google Antigravity & Relate by Neo4j · Information only, not medical advice — always check with your doctor or pharmacist.';
    Object.assign(disc.style, {
      margin: '18px 0 0',
      fontSize: '20px',
      color: '#ccfbf1',
      fontWeight: '600',
      textAlign: 'center',
    });

    overlay.appendChild(title);
    overlay.appendChild(img);
    overlay.appendChild(disc);
    document.body.appendChild(overlay);
  }, chartDataUrl);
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

const serverProc = spawn(
  'npx',
  ['vite', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'],
  { cwd: webDir, stdio: 'ignore', shell: true }
);

const srtCues = [];
let recordT0 = 0;

function markCue(startMs, endMs, text) {
  srtCues.push({ startMs, endMs, text });
}

async function waitUntilSec(targetSec) {
  const elapsed = Date.now() - recordT0;
  const remaining = targetSec * 1000 - elapsed;
  if (remaining > 0) await sleep(remaining);
}

let browser;
try {
  await waitForServer(BASE_URL);
  console.log('Preview server ready. Recording final 95–100s 1920x1080 submission video...');

  browser = await chromium.launch({ headless: true });

  // Pre-warm Relate WASM cache cleanly, then start recording immediately on the problem
  const context = await browser.newContext({
    viewport: { width: 1920, height: 1080 },
    recordVideo: {
      dir: outDir,
      size: { width: 1920, height: 1080 },
    },
  });

  const page = await context.newPage();
  const video = page.video();
  recordT0 = Date.now();

  // 0:00 – 0:05 · OPENING HOOK (no logo intro): land straight on MedClash & open real strips
  await page.goto(BASE_URL, { waitUntil: 'domcontentloaded' });
  await installDemoCursor(page);
  await setCaption(
    page,
    'The Problem',
    'Dolo 650, Crocin Cold & Flu, Sinarest — different Indian brand strips, same hidden Paracetamol.'
  );
  markCue(
    0,
    5000,
    "Last month, I looked at my grandparent's medicine box. Three different strips — Dolo 650, Crocin Cold & Flu, and Sinarest. Different names, same paracetamol."
  );
  await page.waitForSelector('.clash-card', { timeout: 25000 });
  const skipTour = page.locator('[data-testid="tour-skip-btn"]');
  if (await skipTour.count()) {
    await skipTour.click();
  }
  await page.locator('.household-btn', { hasText: 'Custom' }).click();
  await waitUntilSec(5);

  // 0:05 – 0:15 · SCENE 1: Snap Two Strips (offline OCR + Relate vector search)
  const s1Start = Date.now() - recordT0;
  await setCaption(
    page,
    '1 · Offline Strip Scanner',
    'Scan Dolo 650 + Sinarest strips 100% locally in the browser (Tesseract OCR + Relate 64-dim vector search).'
  );
  await smoothClick(page, page.locator('[data-testid="scan-strip-btn"]'), 300);
  await smoothClick(page, page.locator('[data-testid="sample-strip-dolo-650"]'), 200);
  await page.waitForSelector('[data-testid="ocr-match-dolo650"]', { timeout: 25000 });
  await sleep(600);
  await smoothClick(page, page.locator('[data-testid="ocr-confirm-add-btn"]'), 300);

  await smoothClick(page, page.locator('[data-testid="scan-strip-btn"]'), 250);
  await smoothClick(page, page.locator('[data-testid="sample-strip-sinarest"]'), 200);
  await page.waitForSelector('[data-testid="ocr-match-sinarest"]', { timeout: 25000 });
  await sleep(600);
  await smoothClick(page, page.locator('[data-testid="ocr-confirm-add-btn"]'), 300);
  await page.waitForSelector('.clash-card', { timeout: 10000 });
  await waitUntilSec(15);
  markCue(
    s1Start,
    Date.now() - recordT0,
    "That's why I built MedClash. You just scan the strips right in your browser — offline OCR plus Relate's vector search matches 800 Indian brands with zero backend."
  );

  // 0:15 – 0:24 · SCENE 2: Hidden Clash Path Lights Up Hop-by-Hop + Hindi View
  const s2Start = Date.now() - recordT0;
  await setCaption(
    page,
    '2 · Hop-by-Hop Path + हिन्दी',
    'Red Relate path lights up hop-by-hop: Dolo 650 → Paracetamol ← Sinarest. One tap translates full explanations to Hindi.'
  );
  const playPathBtn = page.locator('[data-testid="play-path-btn"]').first();
  if (await playPathBtn.count()) {
    await smoothClick(page, playPathBtn, 2800);
  }
  await smoothClick(page, page.locator('[data-testid="lang-btn-hi"]'), 3500);
  await smoothClick(page, page.locator('[data-testid="lang-btn-en"]'), 400);
  await waitUntilSec(24);
  markCue(
    s2Start,
    Date.now() - recordT0,
    'Instantly, a red Relate graph path snaps open: both strips converge on paracetamol, easily crossing the 4,000-milligram daily limit. And one tap switches the whole explanation to Hindi or Telugu for family elders.'
  );

  // 0:24 – 0:37 · SCENE 3: Dad + Grapefruit (CYP3A4) + "Why a graph?" (Flat Table Misses It) + Show Cypher
  const s3Start = Date.now() - recordT0;
  await setCaption(
    page,
    '3 · Why a Graph? (Flat Table Misses It)',
    "Dad + Grapefruit juice: toggle 'Why a graph?' to see live what a flat pairwise table misses vs Relate's 3-hop CYP3A4 paths."
  );
  await smoothClick(page, page.locator('.household-btn', { hasText: 'Dad' }), 400);
  await smoothClick(page, page.locator('[data-testid="food-chip-grapefruitjuice"]'), 700);
  await smoothClick(page, page.locator('[data-testid="why-graph-toggle"]'), 4200);
  await smoothClick(page, page.locator('[data-testid="why-graph-toggle"]'), 300);

  const cypherBtn = page.locator('.clash-card .cypher-toggle-btn').first();
  if (await cypherBtn.count()) {
    await smoothClick(page, cypherBtn, 2600);
    await smoothClick(page, cypherBtn, 200);
  }
  await waitUntilSec(37);
  markCue(
    s3Start,
    Date.now() - recordT0,
    "Now switch to Dad's cabinet and toggle grapefruit juice. Relate traces a 3-hop CYP3A4 enzyme path in milliseconds. Toggle 'Why a graph?' to see what flat pairwise tables miss, or click 'Show Cypher' to inspect the exact query."
  );

  // 0:37 – 0:50 · SCENE 4: Apply Swap via NOT EXISTS + Live Clash Drop + 1-Click Undo
  const s4Start = Date.now() - recordT0;
  const swapSection = page.locator('.swaps-section');
  if (await swapSection.count()) {
    await swapSection.scrollIntoViewIfNeeded();
  }
  await setCaption(
    page,
    '4 · Apply Swap (NOT EXISTS) + Undo',
    'Relate NOT EXISTS verifies Atorva 10 → Rosuvas 10 (no clash found in our data). Watch the clash count drop live — with 1-click Undo.'
  );
  await sleep(1600);
  const applyBtn = page.locator('.swap-apply-btn').first();
  if (await applyBtn.count()) {
    await smoothClick(page, applyBtn, 3200);
    const undoBtn = page.locator('[data-testid="swap-undo-btn"]');
    if (await undoBtn.count()) {
      await smoothClick(page, undoBtn, 1400);
      await smoothClick(page, page.locator('.swap-apply-btn').first(), 2000);
    }
  }
  await waitUntilSec(50);
  markCue(
    s4Start,
    Date.now() - recordT0,
    "Warnings alone aren't enough. MedClash runs a Cypher NOT EXISTS query to find alternatives with no clash found in our data — like swapping Atorva 10 to Rosuvas 10. Click Apply swap, watch the clash count drop live, or Undo in one click."
  );

  // 0:50 – 1:05 · SCENE 5: Daily Schedule (timetable.cypher) + Caregiver Assistant (OPFS)
  const s5Start = Date.now() - recordT0;
  await setCaption(
    page,
    '5 · Daily Schedule + OPFS Memory',
    'queries/timetable.cypher builds a 5-slot Indian household schedule with verbatim SPACE_APART paths — and Caregiver Assistant writes live TAKES edges to OPFS.'
  );
  await smoothClick(page, page.locator('#tab-schedule'), 1400);
  const firstWhy = page.locator('[data-testid^="timetable-why-"]').first();
  if (await firstWhy.count()) {
    await smoothClick(page, firstWhy, 2600);
  }
  await smoothClick(page, page.locator('[data-testid="ask-assistant-btn"]'), 600);
  await smoothClick(page, page.locator('[data-testid="ask-example-2"]'), 3200);
  await page.keyboard.press('Escape');
  await sleep(300);
  await waitUntilSec(65);
  markCue(
    s5Start,
    Date.now() - recordT0,
    "Relate also solves a 5-slot daily schedule honoring every SPACE_APART meal and dose rule. And when you tell the caregiver assistant 'Mom started Crocin Cold & Flu', it writes a persistent TAKES edge into browser OPFS storage and re-checks her cabinet."
  );

  // 1:05 – 1:16 · SCENE 6: Doctor Visit Sheet + WhatsApp Copy
  const s6Start = Date.now() - recordT0;
  await setCaption(
    page,
    '6 · Doctor Visit Sheet (A4 Print + WhatsApp)',
    'One click builds an A4 printable Doctor Visit Sheet with Daily Schedule, graph paths, FDA sources, and WhatsApp summary.'
  );
  await smoothClick(page, page.locator('[data-testid="doctor-sheet-btn"]'), 2400);
  await smoothClick(page, page.locator('[data-testid="copy-whatsapp-btn"]'), 2400);
  await page.keyboard.press('Escape');
  await sleep(300);
  await waitUntilSec(76);
  markCue(
    s6Start,
    Date.now() - recordT0,
    'Before a clinic visit, one click generates a printable A4 Doctor Visit Sheet with the daily schedule and every cited graph path — or copies a clean summary straight to WhatsApp.'
  );

  // 1:16 – 1:27 · SCENE 7: Judge Mode (?judge=1) + Cypher Playground EXPLAIN
  const s7Start = Date.now() - recordT0;
  await page.goto(`${BASE_URL}/?judge=1`, { waitUntil: 'domcontentloaded' });
  await installDemoCursor(page);
  await page.waitForSelector('[data-testid="judge-mode-panel"]', { timeout: 15000 });
  await page.waitForSelector('.clash-card', { timeout: 25000 });
  const skipTour2 = page.locator('[data-testid="tour-skip-btn"]');
  if (await skipTour2.count()) await skipTour2.click();
  await setCaption(
    page,
    '7 · Judge Mode & Relate WASM Playground',
    'Open ?judge=1 for 1-click demos of every Relate v1.6.0 feature: WASM Worker, OPFS, Cypher 25, NOT EXISTS, Hybrid Search, and live EXPLAIN/PROFILE.'
  );
  await sleep(2400);
  await smoothClick(page, page.locator('[data-testid="judge-demo-playground"]'), 600);
  await page.waitForSelector('#cypher-playground-title', { timeout: 10000 });
  await smoothClick(page, page.locator('[data-testid="playground-explain-btn"]'), 2600);
  await page.keyboard.press('Escape');
  await waitUntilSec(87);
  markCue(
    s7Start,
    Date.now() - recordT0,
    'Open Judge Mode with ?judge=1 to test every Relate feature in one click — including our read-only in-browser Cypher Playground with live EXPLAIN and PROFILE timings.'
  );

  // 1:27 – 1:38 · SCENE 8: Benchmark Chart (docs/img/gallery/06-benchmark-chart.png) + Disclaimer
  const s8Start = Date.now() - recordT0;
  if (fs.existsSync(benchmarkChartPath)) {
    const b64 = fs.readFileSync(benchmarkChartPath).toString('base64');
    await showBenchmarkOverlay(page, `data:image/png;base64,${b64}`);
  } else {
    await smoothClick(page, page.locator('#tab-explorer'), 500);
  }
  await setCaption(
    page,
    'MedClash · Relate by Neo4j',
    'One portable .rl graph · Offline PWA + CLI + MCP · Built with Google Antigravity · Information only, not medical advice.'
  );
  await sleep(6500);
  markCue(
    s8Start,
    Date.now() - recordT0,
    'Everything runs offline from one single-file .rl graph — browser WASM PWA, CLI, and MCP — and our ablation benchmark proves how many hidden clashes flat tables miss. Built with Google Antigravity and Relate by Neo4j. Information only, not medical advice — always check with your doctor or pharmacist.'
  );

  await context.close();

  // Save SRT captions matching VOICEOVER.md & recorded scene timestamps
  const srtPath = path.join(outDir, 'medclash-demo.srt');
  const srtBody = srtCues
    .map(
      (c, i) =>
        `${i + 1}\n${formatSrtTime(c.startMs)} --> ${formatSrtTime(c.endMs)}\n${c.text}\n`
    )
    .join('\n');
  fs.writeFileSync(srtPath, srtBody, 'utf-8');
  console.log(`Saved SRT captions: ${srtPath} (${srtCues.length} cues)`);

  const rawVideoPath = await video.path();
  const finalWebm = path.join(outDir, 'medclash-demo.webm');
  if (fs.existsSync(finalWebm)) fs.unlinkSync(finalWebm);
  fs.renameSync(rawVideoPath, finalWebm);
  const webmKb = Math.round(fs.statSync(finalWebm).size / 1024);
  console.log(`Saved WebM video: ${finalWebm} (${webmKb} KB)`);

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
