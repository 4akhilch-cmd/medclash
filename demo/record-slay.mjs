/**
 * MedClash demo recorder: a voiced 1920x1080 screen recording of the real app, one clip per scene.
 * Script, captions and selectors: slay-narration.json. Shot list: slay/shots.mjs.
 *
 *   npm run slay                              record every scene, assemble a draft, run the checks
 *   npm run slay -- --scenes ai,scan          re-record only these scenes, then re-assemble
 *   npm run slay -- --assemble                re-assemble from the existing clips
 *   npm run slay -- --check                   check the existing video only
 * Options: --dist <folder> (default ../web/dist; a private copy is served), --url <address> (record a
 * deployed site instead), --final (write medclash-slay.* instead of medclash-slay-draft.*).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright';
import { buildClip, buildFinal, renderBands } from './slay/assemble.mjs';
import { startCapture } from './slay/capture.mjs';
import { runCheck } from './slay/check.mjs';
import { tts } from './slay/media.mjs';
import { installCursor, makeKit } from './slay/page-kit.mjs';
import { serveStatic, snapshotDist } from './slay/server.mjs';
import { SHOTS, switchPack } from './slay/shots.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.join(here, 'out');
const clipDir = path.join(outDir, 'slay-clips');
fs.mkdirSync(clipDir, { recursive: true });

const { values: opt } = parseArgs({
  options: {
    dist: { type: 'string', default: path.join(here, '..', 'web', 'dist') },
    url: { type: 'string' },
    scenes: { type: 'string' },
    assemble: { type: 'boolean', default: false },
    check: { type: 'boolean', default: false },
    final: { type: 'boolean', default: false },
  },
});
const script = JSON.parse(fs.readFileSync(path.join(here, 'slay-narration.json'), 'utf8'));
const base = path.join(outDir, opt.final ? 'medclash-slay' : 'medclash-slay-draft');
const PORT = 4178;
const EDGE_TTS = path.join(here, '..', '.venv', 'Scripts', 'edge-tts.exe');
const metaFile = (id) => path.join(clipDir, `${id}.json`);

function voice(def, text) {
  return tts({ edgeTts: EDGE_TTS, voice: script.voice, rate: script.rate, text, dir: path.join(outDir, 'slay-audio'), id: def.id });
}

async function boot(page, url) {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector(script.selectors.clashCard, { timeout: 60000 });
  await page.evaluate((z) => { document.getElementById('root').style.zoom = String(z); }, script.zoom);
  await installCursor(page);
}

/** Narration for this scene, or null when its feature is missing and it has no fallback line. */
async function lineFor(def, k) {
  if (!def.requires || (await k.has(def.requires))) return def.line;
  return def.fallback || null;
}

async function recordScene(browser, def, url) {
  const failures = [];
  const context = await browser.newContext({ viewport: { width: 1920, height: 960 }, locale: 'en-IN' });
  const page = await context.newPage();
  page.on('pageerror', (e) => failures.push({ scene: def.id, step: 'page error', selector: '', error: e.message.split('\n')[0] }));
  const raw = path.join(clipDir, `${def.id}-raw.mp4`);
  const cap = await startCapture(page, raw);
  const k = makeKit({ page, cap, selectors: script.selectors, sceneId: def.id, failures });
  try {
    await boot(page, url);
    await switchPack(k, 'in');
    const text = await lineFor(def, k);
    if (!text) {
      await cap.stop();
      return { id: def.id, skipped: `missing ${script.selectors[def.requires]}`, failures };
    }
    const audio = voice(def, text);
    const shot = SHOTS[def.id];
    if (shot.setup) await k.step('setup', () => shot.setup(k));
    await k.sleep(300);
    k.caption(def.tag, def.caption);
    cap.resume();
    await k.step('run', () => shot.run(k, def));
    const actionSec = cap.clock();
    await cap.until(audio.dur + 0.4);
    const dur = await cap.stop();
    const bands = await renderBands(browser, k.captions, clipDir, def.id);
    buildClip({ raw, bands, captions: k.captions, audio, dur, out: path.join(clipDir, `${def.id}.mp4`) });
    return { id: def.id, text, dur, actionSec, audioSec: audio.dur, failures };
  } finally {
    await context.close();
  }
}

async function recordAll(ids) {
  const server = opt.url ? null : await serveStatic(snapshotDist(path.resolve(opt.dist), path.join(outDir, 'slay-dist')), PORT);
  const url = opt.url || `http://127.0.0.1:${PORT}/`;
  const browser = await chromium.launch({ headless: true });
  try {
    for (const def of script.scenes.filter((s) => ids.includes(s.id))) {
      const t0 = Date.now();
      let meta;
      try {
        meta = await recordScene(browser, def, url);
      } catch (e) {
        meta = { id: def.id, skipped: `crashed: ${e.message.split('\n')[0]}`, failures: [{ scene: def.id, step: 'record', selector: '', error: e.message.split('\n')[0] }] };
      }
      meta.source = opt.url || path.resolve(opt.dist);
      fs.writeFileSync(metaFile(def.id), JSON.stringify(meta, null, 2));
      console.log(meta.skipped ? `  ${def.id}: SKIPPED (${meta.skipped})`
        : `  ${def.id}: ${meta.dur.toFixed(1)} s (action ${meta.actionSec.toFixed(1)}, voice ${meta.audioSec.toFixed(1)}) in ${Math.round((Date.now() - t0) / 1000)} s`);
    }
  } finally {
    await browser.close();
    server?.closeAllConnections();
    server?.close();
  }
}

const allIds = script.scenes.map((s) => s.id);
const ids = opt.scenes ? opt.scenes.split(',').map((s) => s.trim()) : allIds;
const unknown = ids.filter((id) => !SHOTS[id] || !allIds.includes(id));
if (unknown.length) throw new Error(`Unknown scene(s): ${unknown.join(', ')}. Known: ${allIds.join(', ')}`);

const checkOnly = opt.check && !opt.scenes && !opt.assemble;
if (!checkOnly && !opt.assemble) await recordAll(ids);

const all = allIds.filter((id) => fs.existsSync(metaFile(id))).map((id) => JSON.parse(fs.readFileSync(metaFile(id), 'utf8')));
const metas = all.filter((m) => !m.skipped);
if (!checkOnly) buildFinal({ metas, clipDir, outMp4: `${base}.mp4`, outSrt: `${base}.srt` });

const report = runCheck({ mp4: `${base}.mp4`, metas, failures: all.flatMap((m) => m.failures), dir: path.join(outDir, 'check') });
const missing = allIds.filter((id) => !metas.some((m) => m.id === id));
if (missing.length) report.issues.push(`scenes not in the video: ${missing.join(', ')}`);
const sources = new Set(metas.map((m) => m.source));
if (sources.size > 1) report.issues.push(`clips come from different builds: ${[...sources].join(' | ')}`);
fs.writeFileSync(path.join(outDir, 'slay-report.json'), JSON.stringify(report, null, 2));
console.log(`\n${base}.mp4  ${report.total.toFixed(1)} s, ${report.mb.toFixed(1)} MB, ${report.lufs} LUFS\nContact sheet: ${report.sheet}`);
console.log(report.issues.length ? `Issues:\n${report.issues.map((i) => `  - ${i}`).join('\n')}` : 'No issues found.');
if (report.issues.length) process.exitCode = 2;
