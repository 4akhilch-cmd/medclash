/**
 * MedClash final demo recorder (round 13): US-first, 1920x1080 H.264 MP4 + SRT from the LIVE production build.
 *
 * Plays the real app (vite preview of web/dist) with Playwright and a smooth cursor, burns in short captions,
 * cuts dead time (cold page load, country-pack load) with ffmpeg, and writes demo/out/scenes.json with the
 * actual scene timings that docs/VOICEOVER.md mirrors. Scenes: US hook, switch to India, scanner (Dolo 650 +
 * Sinarest), Grandpa path playback + swap refusal, Dad swap, enzyme path, Hindi/Telugu, Why a graph + benchmarks,
 * read-only Cypher playground, offline + closing card.
 *
 * Outputs demo/out/medclash-demo.{webm,mp4,srt}. Run: `npm run demo` inside demo/ (after `npm run build` in web/).
 */

import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ffmpegPath from 'ffmpeg-static';
import { benchmarkHtml } from './benchmark-card.mjs';
import { chromium } from 'playwright';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');
const webDir = path.join(repoRoot, 'web');
const outDir = path.join(__dirname, 'out');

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

if (!fs.existsSync(path.join(webDir, 'dist', 'index.html'))) {
  console.log('Building web/ first...');
  const build = spawnSync('npm', ['run', 'build'], { cwd: webDir, stdio: 'inherit', shell: true });
  if (build.status !== 0) process.exit(build.status ?? 1);
}

const serverProc = spawn(
  'npx',
  ['vite', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'],
  { cwd: webDir, stdio: 'ignore', shell: true }
);

// ---- Content clock: seconds of the FINAL video. Dead time (page load, pack switch) is cut out. ----
let recordT0 = 0;
const cuts = []; // [startMs, endMs] in recording time
function cutMs() {
  return cuts.reduce((a, [s, e]) => a + (e - s), 0);
}
function clock() {
  return (Date.now() - recordT0 - cutMs()) / 1000;
}
async function cut(fn) {
  const a = Date.now() - recordT0;
  const r = await fn();
  cuts.push([a, Date.now() - recordT0]);
  return r;
}
async function until(sec) {
  const rem = sec - clock();
  if (rem > 0) await sleep(rem * 1000);
}

const scenes = [];
let sceneStart = 0;
function beginScene() {
  sceneStart = clock();
}
function endScene(name, narration, minSec) {
  const end = clock();
  const words = narration.split(/\s+/).length;
  const need = words / 2.6;
  if (end - sceneStart < need) console.warn(`  ! scene "${name}" ${(end - sceneStart).toFixed(1)}s < narration need ${need.toFixed(1)}s`);
  scenes.push({ name, start: sceneStart, end, narration });
  console.log(`  scene ${name}: ${sceneStart.toFixed(1)}-${end.toFixed(1)}s`);
}

const N = {
  hook: "Mom's label doses of Tylenol and NyQuil: same acetaminophen, 4,300 milligrams a day against a 4,000 limit.",
  switch: "Same graph, any country. One tap, and we're in India, the hardest case.",
  scan: 'India has hundreds of brand names for one molecule. Scan a Dolo 650 strip and a Sinarest strip, offline in the browser. Both are paracetamol: 650 plus 500 is 1,150 milligrams in one dose.',
  grandpa: "Grandpa's cabinet: five medicines, four clashes, all rooted in one painkiller. He also takes a blood-pressure pill and a water pill, so MedClash suggests no swaps here. Ask a pharmacist.",
  swap: "Dad's stomach pill blocks the enzyme that activates his heart pill. The swap with no clash found in our data is famotidine, verified by NOT EXISTS. Apply it, and the clashes drop.",
  enzyme: "Add grapefruit juice, and Relate traces the CYP3A4 enzyme path from the juice to Dad's statin.",
  lang: 'Every explanation switches to Hindi or Telugu, for the family elders.',
  why: 'Why a graph? On our 40-case benchmark, MedClash on Relate passes 40. A flat pairwise table passes 9. On a blind held-out set we never tuned against, we pass 24 of 40, with zero false alarms on 6 negative controls.',
  cypher: 'Everything is inspectable. This Cypher playground runs read-only queries on the live graph, and write attempts are blocked.',
  offline: "It all runs offline, backed by over 90 Python tests and over 45 web tests. One graph for any family's medicine cabinet. Built on Relate. Information only, not medical advice.",
};

async function showOverlayCard(page, html, id) {
  await page.evaluate(
    ({ h, id }) => {
      const o = document.createElement('div');
      o.id = id;
      Object.assign(o.style, { position: 'fixed', inset: '0', zIndex: '99990', background: '#0b1220', display: 'flex', alignItems: 'center', justifyContent: 'center' });
      o.innerHTML = h;
      const inner = o.firstElementChild;
      inner.style.position = 'relative';
      document.body.appendChild(o);
    },
    { h: html, id }
  );
}

async function setOfflineBadge(page) {
  await page.evaluate(() => {
    const b = document.createElement('div');
    b.id = 'medclash-offline-badge';
    b.textContent = 'NETWORK OFFLINE';
    Object.assign(b.style, { position: 'fixed', top: '52px', left: '24px', zIndex: '99998', padding: '10px 20px', borderRadius: '999px', background: '#b91c1c', color: '#fff', fontWeight: '800', fontSize: '22px', fontFamily: 'system-ui,sans-serif', letterSpacing: '.05em' });
    document.body.appendChild(b);
  });
}

let browser;
try {
  await waitForServer(BASE_URL);
  console.log('Preview server ready. Recording US-first final cut (1920x1080)...');
  browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1920, height: 1080 },
    locale: 'en-US',
    recordVideo: { dir: outDir, size: { width: 1920, height: 1080 } },
  });
  const page = await context.newPage();
  const video = page.video();
  recordT0 = Date.now();

  // ---- S0 US hook: first frame already shows the red duplicate-acetaminophen card ----
  await cut(async () => {
    await page.goto(BASE_URL, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('.clash-card', { timeout: 30000 });
    await installDemoCursor(page);
    await page.mouse.move(1300, 420);
    await setCaption(page, 'United States', "Tylenol ES 3,000 mg + NyQuil 1,300 mg = 4,300 mg/day acetaminophen (limit 4,000).");
    await sleep(700);
  });
  beginScene();
  await sleep(1800);
  await smoothClick(page, page.locator('[data-testid="play-path-btn"]').first(), 2200);
  await until(7.2);
  endScene('US hook', N.hook);

  // ---- S1 Same graph, any country: switch to India ----
  beginScene();
  await setCaption(page, 'Same graph, any country', 'One tap: the same Relate graph and queries, now the India pack.');
  const sel = page.locator('[data-testid="country-select"]');
  const sb = await sel.boundingBox();
  await page.mouse.move(sb.x + sb.width / 2, sb.y + sb.height / 2, { steps: 20 });
  await sleep(900);
  await sel.selectOption('in');
  await sleep(500);
  await cut(async () => {
    await page.waitForFunction(() => !/ 848 nodes/.test(document.body.textContent) && !!document.querySelector('.clash-card'), null, { timeout: 40000 });
    await sleep(800);
  });
  await sleep(1200);
  await until(sceneStart + 5.6);
  endScene('Switch to India', N.switch);

  // ---- S2 Scanner on strip photos: Dolo 650 + Sinarest ----
  beginScene();
  await setCaption(page, 'India · offline strip scanner', 'Dolo 650 + Sinarest: OCR + Relate vector search, 100% in the browser.');
  await smoothClick(page, page.locator('.household-btn', { hasText: 'Custom' }), 300);
  await smoothClick(page, page.locator('[data-testid="scan-strip-btn"]'), 300);
  await smoothClick(page, page.locator('[data-testid="sample-strip-dolo-650"]'), 200);
  await sleep(1200);
  await cut(() => page.waitForSelector('[data-testid="ocr-match-dolo650"]', { timeout: 30000 }));
  await sleep(1500);
  await smoothClick(page, page.locator('[data-testid="ocr-confirm-add-btn"]'), 300);
  console.log('  t', clock().toFixed(1), 'second scan');
  await smoothClick(page, page.locator('[data-testid="scan-strip-btn"]'), 250);
  await smoothClick(page, page.locator('[data-testid="sample-strip-sinarest"]'), 200);
  await sleep(1200);
  await cut(() => page.waitForSelector('[data-testid="ocr-match-sinarest"]', { timeout: 30000 }));
  await sleep(1500);
  await smoothClick(page, page.locator('[data-testid="ocr-confirm-add-btn"]'), 300);
  console.log('  t', clock().toFixed(1), 'both added');
  await page.waitForSelector('.clash-card', { timeout: 10000 });
  await sleep(1500);
  await smoothClick(page, page.locator('[data-testid="play-path-btn"]').first(), 2200);
  await until(sceneStart + 14.5);
  endScene('Dolo 650 + Sinarest', N.scan);

  // ---- S3 Grandpa's cabinet, path playback ----
  beginScene();
  await setCaption(page, "Grandpa's cabinet", 'Five medicines, four clashes. Every one cites its graph path and source.');
  await smoothClick(page, page.locator('.household-btn', { hasText: 'Grandpa' }), 900);
  await smoothClick(page, page.locator('[data-testid="play-path-btn"]').first(), 3500);
  await setCaption(page, 'Knows when to step back', 'ARB + diuretic in this cabinet (high_risk_cabinet.cypher): no swaps, ask a pharmacist.');
  await page.locator('[data-testid="swap-refusal"]').scrollIntoViewIfNeeded();
  await sleep(2500);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'smooth' }));
  await until(sceneStart + 13);
  endScene("Grandpa's cabinet", N.grandpa);

  // ---- S4 Dad: clopidogrel + omeprazole, swap via NOT EXISTS + live drop ----
  beginScene();
  await setCaption(page, 'Swap suggestion · NOT EXISTS', 'Omez 20 blocks CYP2C19, which activates Clopilet 75. Famotidine: no clash path in our data.');
  await smoothClick(page, page.locator('.household-btn', { hasText: 'Dad' }), 900);
  await page.locator('.swaps-section').scrollIntoViewIfNeeded();
  await sleep(1800);
  await smoothClick(page, page.locator('.swap-apply-btn').first(), 3200);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'smooth' }));
  await until(sceneStart + 13);
  endScene('Swap suggestion', N.swap);

  // ---- S5 Dad + grapefruit: CYP3A4 enzyme path ----
  beginScene();
  await setCaption(page, 'Enzyme path · CYP3A4', 'Grapefruit juice inhibits CYP3A4, which processes Dad\'s atorvastatin (3-hop path).');
  await smoothClick(page, page.locator('[data-testid="foods-toggle-btn"]'), 400);
  await smoothClick(page, page.locator('[data-testid="food-chip-grapefruitjuice"]'), 900);
  const enz = page.locator('.clash-card', { hasText: 'CYP3A4 enzyme clash: Atorva 10' }).first();
  await enz.scrollIntoViewIfNeeded();
  const enzPlay = enz.locator('[data-testid="play-path-btn"]');
  if (await enzPlay.count()) await smoothClick(page, enzPlay.first(), 3000);
  await until(sceneStart + 10);
  endScene('Dad + grapefruit', N.enzyme);

  // ---- S6 Hindi / Telugu ----
  beginScene();
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'smooth' }));
  await setCaption(page, 'हिन्दी · తెలుగు', 'One tap switches the whole explanation to Hindi or Telugu.');
  const langSel = page.locator('[data-testid="lang-select"]');
  const lb = await langSel.boundingBox();
  await page.mouse.move(lb.x + lb.width / 2, lb.y + lb.height / 2, { steps: 18 });
  await sleep(500);
  await langSel.selectOption('hi');
  await sleep(2400);
  await langSel.selectOption('te');
  await sleep(2400);
  await langSel.selectOption('en');
  await sleep(300);
  await until(sceneStart + 8);
  endScene('Hindi / Telugu', N.lang);

  // ---- S7 Why a graph + benchmarks ----
  beginScene();
  await setCaption(page, 'Why a graph?', 'Live on this cabinet: what a flat pairwise table misses vs the Relate graph.');
  await smoothClick(page, page.locator('[data-testid="why-graph-toggle"]'), 4500);
  await showOverlayCard(page, benchmarkHtml({ width: 1920, height: 1080 }), 'medclash-benchmark-overlay');
  await setCaption(page, 'Benchmarks', 'Main 40/40 vs flat 9/40 · Blind held-out v2: 24/40, 0 false alarms on 6 negative controls.');
  await until(sceneStart + 16);
  endScene('Why a graph + benchmarks', N.why);
  await page.evaluate(() => document.getElementById('medclash-benchmark-overlay')?.remove());
  await page.locator('[data-testid="why-graph-toggle"]').click();

  // ---- S8 Cypher playground (read-only) ----
  beginScene();
  await setCaption(page, 'Cypher playground', 'Read-only: Run / EXPLAIN / PROFILE on the live graph. Writes are blocked by the engine.');
  await page.evaluate(() => window.scrollTo({ top: 0 }));
  await smoothClick(page, page.locator('[data-testid="dev-export-summary"]'), 400);
  await smoothClick(page, page.locator('[data-testid="cypher-playground-btn"]'), 500);
  await page.waitForSelector('[data-testid="cypher-playground-modal"]', { timeout: 10000 });
  await sleep(500);
  await smoothClick(page, page.locator('[data-testid="playground-run-btn"]'), 2200);
  await page.locator('[data-testid="playground-cypher-input"]').fill("CREATE (:Brand {key:'x'})");
  await smoothClick(page, page.locator('[data-testid="playground-run-btn"]'), 2600);
  await until(sceneStart + 9.5);
  endScene('Cypher playground', N.cypher);
  await page.keyboard.press('Escape');
  await sleep(300);

  // ---- S9 Offline + closing card ----
  beginScene();
  await setCaption(page, 'Offline', 'No server, no account: switch cabinets with the network cut.');
  await context.setOffline(true);
  await setOfflineBadge(page);
  const closeBtn = page.locator('.modal-close-btn');
  if (await closeBtn.count()) await closeBtn.first().click().catch(() => {});
  await page.evaluate(() => window.scrollTo({ top: 0 }));
  await smoothClick(page, page.locator('.household-btn', { hasText: 'Grandpa' }), 1500);
  await smoothClick(page, page.locator('.household-btn', { hasText: 'Mom' }), 2200);
  await showOverlayCard(
    page,
    `<div style="text-align:center;color:#f8fafc;font-family:system-ui,'Segoe UI',sans-serif;padding:0 120px">
      <div style="font-size:30px;color:#34d399;font-weight:800;letter-spacing:.06em">MEDCLASH</div>
      <h1 style="font-size:74px;line-height:1.12;margin:24px 0 20px;font-weight:900">One graph for any family's medicine cabinet.<br>Built on Relate.</h1>
      <p style="font-size:30px;color:#cbd5e1;margin:0">Runs offline in the browser · 48 + 24 Python tests · 37 web tests</p>
      <p style="font-size:24px;color:#94a3b8;margin-top:36px">Information only, not medical advice. Always check with your doctor or pharmacist.</p></div>`,
    'medclash-end-card'
  );
  await page.evaluate(() => { const c = document.getElementById('medclash-demo-caption'); if (c) c.style.display = 'none'; });
  await until(sceneStart + 12);
  endScene('Offline + close', N.offline);
  const totalClock = clock();
  const totalRecMs = Date.now() - recordT0;

  await context.close();

  const rawVideoPath = await video.path();
  const finalWebm = path.join(outDir, 'medclash-demo.webm');
  if (fs.existsSync(finalWebm)) fs.unlinkSync(finalWebm);
  fs.renameSync(rawVideoPath, finalWebm);

  // ---- ffmpeg: drop cut intervals, constant 30 fps, 1920x1080 H.264 ----
  const keep = [];
  let pos = 0;
  for (const [a, b] of cuts) {
    if (a > pos) keep.push([pos, a]);
    pos = b;
  }
  keep.push([pos, null]);
  const parts = keep.map(([a, b], i) => `[0:v]trim=start=${(a / 1000).toFixed(3)}${b != null ? `:end=${(b / 1000).toFixed(3)}` : ''},setpts=PTS-STARTPTS[v${i}]`);
  const filter = `${parts.join(';')};${keep.map((_, i) => `[v${i}]`).join('')}concat=n=${keep.length}:v=1:a=0,fps=30,scale=1920:1080,format=yuv420p[out]`;
  const finalMp4 = path.join(outDir, 'medclash-demo.mp4');
  const conv = spawnSync(
    ffmpegPath || 'ffmpeg',
    ['-y', '-i', finalWebm, '-filter_complex', filter, '-map', '[out]', '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-movflags', '+faststart', finalMp4],
    { stdio: 'inherit' }
  );
  if (conv.status !== 0) throw new Error(`ffmpeg failed: ${conv.status}`);
  console.log(`MP4 saved: ${finalMp4} (${Math.round(fs.statSync(finalMp4).size / 1024)} KB); recorded ${(totalRecMs / 1000).toFixed(0)} s raw`);

  // ---- SRT: one cue per sentence, time split by word count inside each scene ----
  const probe = spawnSync(ffmpegPath || 'ffmpeg', ['-i', finalMp4], { encoding: 'utf8' });
  const m = /Duration: (\d+):(\d+):([\d.]+)/.exec(probe.stderr || '');
  const mp4Sec = m ? +m[1] * 3600 + +m[2] * 60 + +m[3] : totalClock;
  const k = mp4Sec / totalClock; // webm clock drift correction
  for (const sc of scenes) { sc.start *= k; sc.end *= k; }
  const cues = [];
  for (const sc of scenes) {
    const sentences = sc.narration.match(/[^.?!:]+[.?!:]?/g).map((x) => x.trim()).filter(Boolean);
    const total = sentences.reduce((a, x) => a + x.split(/\s+/).length, 0);
    let t = sc.start;
    for (const sn of sentences) {
      const d = ((sc.end - sc.start) * sn.split(/\s+/).length) / total;
      cues.push({ s: t, e: t + d, text: sn.replace(/:$/, '.').replace(/^./, (ch) => ch.toUpperCase()) });
      t += d;
    }
  }
  fs.writeFileSync(
    path.join(outDir, 'medclash-demo.srt'),
    cues.map((c, i) => `${i + 1}\n${formatSrtTime(c.s * 1000)} --> ${formatSrtTime(c.e * 1000 - 40)}\n${c.text}\n`).join('\n'),
    'utf-8'
  );
  fs.writeFileSync(path.join(outDir, 'scenes.json'), JSON.stringify({ totalSec: mp4Sec, scenes }, null, 2));
  console.log(`SRT saved (${cues.length} cues); final length ${mp4Sec.toFixed(1)} s (drift k=${k.toFixed(4)})`);

} finally {
  if (browser) await browser.close();
  serverProc.kill();
}
