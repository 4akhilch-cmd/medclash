/**
 * MedClash SLAY demo recorder (scene-by-scene, 2:44 shot order, 1920x1080 H.264 + AAC + SRT).
 * Script, captions and selectors: slay-narration.json. Shot list: slay/shots.mjs.
 *
 * Usage (from repo root or demo/):
 *   node demo/record-slay.mjs                         # Record all scenes & write DRAFT: demo/out/medclash-slay-draft.mp4 + .srt
 *   node demo/record-slay.mjs --final                 # Record all scenes & write FINAL: demo/out/medclash-slay.mp4 + .srt
 *   node demo/record-slay.mjs --scene <scene-id>      # Record a single scene only (fast retry / recovery on timeout)
 *   node demo/record-slay.mjs --scenes <id1,id2>      # Re-record listed scenes, then re-assemble if all clips exist
 *   node demo/record-slay.mjs --assemble-only         # Stitch existing scene clips in demo/out/scenes/ into MP4 + SRT (alias: --assemble)
 *   node demo/record-slay.mjs --frames                # Extract 1 frame every 5s into demo/out/frames/
 *   node demo/record-slay.mjs --check                 # Check the existing video (or check after recording/assembling)
 * Options: --dist <folder> (default ../web/dist; a private copy is served), --url <address> (record a deployed site instead).
 *
 * Own-voice option:
 *   If demo/slay/voice/<scene-id>.wav or .m4a exists, it replaces synthetic TTS for that scene
 *   and the scene pacing automatically fits the recording's length. See demo/slay/VOICE-SCRIPT.md.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { checkVideo } from './slay/check.mjs';
import {
  composeSceneMp4,
  concatScenesMp4,
  extractFramesEvery,
  FFMPEG,
  renderCaptionBarPng,
  writeSrt,
} from './slay/media.mjs';
import { serveStatic, snapshotDist } from './slay/server.mjs';
import { SCENE_HANDLERS } from './slay/shots.mjs';
import { prepareSceneAudio } from './slay/tts.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');
const narrationPath = path.join(__dirname, 'slay-narration.json');
const outDir = path.join(__dirname, 'out');
const scenesWorkDir = path.join(outDir, 'scenes');
const framesDir = path.join(outDir, 'frames');
const voiceDir = path.join(__dirname, 'slay', 'voice');
const ffmpeg = FFMPEG;

const PORT = 4179;
const SCENE_TIMEOUT_MS = 95_000;

function parseArgs(argv) {
  const opts = {
    dist: path.join(repoRoot, 'web', 'dist'),
    url: null,
    final: false,
    assembleOnly: false,
    frames: false,
    check: false,
    sceneIds: [],
    usedScenesList: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--final') opts.final = true;
    else if (a === '--assemble-only' || a === '--assemble') opts.assembleOnly = true;
    else if (a === '--frames') opts.frames = true;
    else if (a === '--check') opts.check = true;
    else if (a === '--dist' && argv[i + 1]) opts.dist = path.resolve(argv[++i]);
    else if (a === '--url' && argv[i + 1]) opts.url = argv[++i];
    else if (a === '--scene' && argv[i + 1]) opts.sceneIds.push(argv[++i]);
    else if (a === '--scenes' && argv[i + 1]) {
      opts.usedScenesList = true;
      for (const id of argv[++i].split(',').map((s) => s.trim()).filter(Boolean)) {
        opts.sceneIds.push(id);
      }
    }
  }
  return opts;
}

async function withTimeout(promise, ms, label) {
  let timer;
  try {
    return await Promise.race([
      promise,
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error(`Timeout after ${ms}ms in ${label}`)), ms);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

async function recordSingleScene(browser, spec, scene, { baseUrl, sourceLabel }) {
  const handler = SCENE_HANDLERS[scene.id];
  if (!handler) throw new Error(`No shot handler registered for scene "${scene.id}"`);

  const sceneDir = path.join(scenesWorkDir, scene.id);
  fs.mkdirSync(sceneDir, { recursive: true });

  // 1. Prepare audio (uses demo/slay/voice/<id>.wav|.m4a if present, else synthetic SAPI TTS).
  const audio = prepareSceneAudio(scene, {
    workDir: sceneDir,
    voiceDir,
    voiceConfig: spec.voice,
    ffmpeg,
  });
  console.log(
    `[${scene.id}] audio=${audio.source}${audio.ownVoiceFile ? ` (${path.basename(audio.ownVoiceFile)})` : ''} dur=${audio.durationSec.toFixed(2)}s`
  );
  if (audio.internalGaps.length > 0) {
    console.warn('  ! internal audio gaps >1.2s:', audio.internalGaps);
  }

  // 2. Render dedicated bottom caption strip PNG (outside app viewport -> never covers UI).
  const captionPng = path.join(sceneDir, 'caption.png');
  await renderCaptionBarPng(browser, {
    badge: scene.badge,
    caption: scene.caption,
    width: spec.outputSize.width,
    height: spec.captionBarHeight,
    outPath: captionPng,
  });

  // 3. Record isolated Playwright browser clip at 1920x1004, synced to audio.durationSec.
  const vw = spec.viewport.width;
  const vh = spec.viewport.height;
  const pageErrors = [];
  const context = await browser.newContext({
    viewport: { width: vw, height: vh },
    locale: 'en-US',
    recordVideo: { dir: sceneDir, size: { width: vw, height: vh } },
  });
  const page = await context.newPage();
  page.on('pageerror', (e) => pageErrors.push(e.message.split('\n')[0]));
  const video = page.video();
  const videoStartMs = Date.now();
  let contentStartMs = videoStartMs;
  const markContentStart = () => {
    contentStartMs = Date.now();
  };

  try {
    await withTimeout(
      handler({
        page,
        baseUrl,
        durationSec: audio.durationSec,
        markContentStart,
      }),
      SCENE_TIMEOUT_MS,
      `scene ${scene.id}`
    );
  } finally {
    await context.close();
  }

  const rawWebm = await video.path();
  const trimStartSec = Math.max(0, (contentStartMs - videoStartMs) / 1000);
  const outMp4 = path.join(scenesWorkDir, `${scene.id}.mp4`);

  // 4. Composite 1920x1004 app video + 1920x76 caption strip + scene WAV into 1920x1080 MP4.
  const info = composeSceneMp4(ffmpeg, {
    rawWebm,
    audioWav: audio.audioPath,
    captionPng,
    trimStartSec,
    targetDurationSec: audio.durationSec,
    viewportHeight: vh,
    outMp4,
  });
  fs.rmSync(rawWebm, { force: true });

  const meta = {
    id: scene.id,
    number: scene.number,
    badge: scene.badge,
    caption: scene.caption,
    displayText: scene.displayText,
    audioSource: audio.source,
    ownVoiceFile: audio.ownVoiceFile ? path.relative(repoRoot, audio.ownVoiceFile) : null,
    trimStartSec: Number(trimStartSec.toFixed(3)),
    durationSec: Number(info.durationSec.toFixed(3)),
    source: sourceLabel,
    pageErrors,
    mp4Path: path.relative(repoRoot, outMp4),
  };
  fs.writeFileSync(path.join(scenesWorkDir, `${scene.id}.meta.json`), JSON.stringify(meta, null, 2), 'utf8');
  console.log(`[${scene.id}] rendered ${info.width}x${info.height} ${info.durationSec.toFixed(2)}s (trimmed ${trimStartSec.toFixed(2)}s setup)`);
  if (pageErrors.length) console.warn(`  ! page errors in ${scene.id}:`, pageErrors);
  return meta;
}

function runChecksAndReport({ finalMp4, finalSrt, metas = [] }) {
  const res = checkVideo({
    mp4Path: finalMp4,
    srtPath: finalSrt,
    narrationPath,
    ffmpeg,
    metas,
    sheetDir: path.join(outDir, 'check'),
  });
  const sources = new Set(metas.map((m) => m.source).filter(Boolean));
  if (sources.size > 1) {
    res.warnings.push(`WARN: clips come from different builds: ${[...sources].join(' | ')}`);
  }
  const pageErrors = metas.flatMap((m) => (m.pageErrors || []).map((err) => `${m.id}: ${err}`));
  if (pageErrors.length) {
    res.warnings.push(`WARN: page errors observed during recording: ${pageErrors.join(' | ')}`);
  }
  fs.writeFileSync(
    path.join(outDir, 'slay-report.json'),
    JSON.stringify(
      {
        ok: res.ok,
        mp4: finalMp4,
        durationSec: res.info?.durationSec ?? 0,
        mb: res.mb ?? 0,
        lufs: res.lufs ?? null,
        sheet: res.sheet ?? null,
        checks: res.checks,
        warnings: res.warnings,
        failures: res.failures,
      },
      null,
      2
    ),
    'utf8'
  );
  console.log('\n--- Checker report ---');
  for (const line of res.checks) console.log(line);
  for (const line of res.warnings) console.warn(line);
  for (const line of res.failures) console.error(line);
  if (res.sheet) console.log(`Contact sheet: ${res.sheet}`);
  if (!res.ok) process.exitCode = 1;
}

function allScenesPresent(spec) {
  return spec.scenes.every(
    (sc) =>
      fs.existsSync(path.join(scenesWorkDir, `${sc.id}.mp4`)) &&
      fs.existsSync(path.join(scenesWorkDir, `${sc.id}.meta.json`))
  );
}

function loadExistingMetas(spec) {
  const metas = [];
  for (const sc of spec.scenes) {
    const metaFile = path.join(scenesWorkDir, `${sc.id}.meta.json`);
    if (fs.existsSync(metaFile)) metas.push(JSON.parse(fs.readFileSync(metaFile, 'utf8')));
  }
  return metas;
}

function assembleAll(spec, { isFinal, extractFrames, runCheck }) {
  const mp4s = [];
  const metas = [];
  for (const sc of spec.scenes) {
    const mp4 = path.join(scenesWorkDir, `${sc.id}.mp4`);
    const metaFile = path.join(scenesWorkDir, `${sc.id}.meta.json`);
    if (!fs.existsSync(mp4) || !fs.existsSync(metaFile)) {
      throw new Error(`Missing rendered scene "${sc.id}". Record it first with --scene ${sc.id}`);
    }
    mp4s.push(mp4);
    metas.push(JSON.parse(fs.readFileSync(metaFile, 'utf8')));
  }

  const baseName = isFinal ? 'medclash-slay' : 'medclash-slay-draft';
  const finalMp4 = path.join(outDir, `${baseName}.mp4`);
  const finalSrt = path.join(outDir, `${baseName}.srt`);
  const manifestPath = path.join(outDir, `${baseName}-scenes.json`);

  const info = concatScenesMp4(ffmpeg, mp4s, finalMp4);
  const cueCount = writeSrt(metas, finalSrt);

  let cursor = 0;
  const timeline = metas.map((m) => {
    const startSec = Number(cursor.toFixed(3));
    cursor += m.durationSec;
    return { ...m, startSec, endSec: Number(cursor.toFixed(3)) };
  });
  fs.writeFileSync(
    manifestPath,
    JSON.stringify(
      {
        mode: isFinal ? 'final' : 'draft',
        totalDurationSec: Number(info.durationSec.toFixed(3)),
        width: info.width,
        height: info.height,
        scenes: timeline,
      },
      null,
      2
    ),
    'utf8'
  );
  console.log(
    `\nAssembled ${isFinal ? 'FINAL' : 'DRAFT'}: ${finalMp4} (${info.width}x${info.height}, ${info.durationSec.toFixed(2)}s, ${cueCount} SRT cues)`
  );

  if (extractFrames) {
    const frames = extractFramesEvery(ffmpeg, finalMp4, framesDir, 5);
    console.log(`Extracted ${frames.length} frames (every 5s) into ${framesDir}`);
  }

  if (runCheck) {
    runChecksAndReport({ finalMp4, finalSrt, metas });
  }
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const spec = JSON.parse(fs.readFileSync(narrationPath, 'utf8'));
  fs.mkdirSync(scenesWorkDir, { recursive: true });

  const checkOnly = opts.check && !opts.assembleOnly && opts.sceneIds.length === 0 && !opts.frames;
  if (checkOnly) {
    const baseName = opts.final ? 'medclash-slay' : 'medclash-slay-draft';
    runChecksAndReport({
      finalMp4: path.join(outDir, `${baseName}.mp4`),
      finalSrt: path.join(outDir, `${baseName}.srt`),
      metas: loadExistingMetas(spec),
    });
    return;
  }

  if (opts.assembleOnly && opts.sceneIds.length === 0) {
    assembleAll(spec, { isFinal: opts.final, extractFrames: opts.frames, runCheck: opts.check });
    return;
  }

  const allIds = spec.scenes.map((s) => s.id);
  const unknown = opts.sceneIds.filter((id) => !SCENE_HANDLERS[id] || !allIds.includes(id));
  if (unknown.length) {
    throw new Error(`Unknown scene(s): ${unknown.join(', ')}. Known: ${allIds.join(', ')}`);
  }

  const targetScenes =
    opts.sceneIds.length > 0
      ? spec.scenes.filter((s) => opts.sceneIds.includes(s.id))
      : spec.scenes;

  const server = opts.url
    ? null
    : await serveStatic(snapshotDist(opts.dist, path.join(outDir, 'slay-dist')), PORT);
  const baseUrl = (opts.url || `http://127.0.0.1:${PORT}`).replace(/\/+$/, '');
  const sourceLabel = opts.url || opts.dist;

  let browser;
  try {
    browser = await chromium.launch({ headless: true });
    for (const scene of targetScenes) {
      await recordSingleScene(browser, spec, scene, { baseUrl, sourceLabel });
    }
  } finally {
    if (browser) await browser.close();
    server?.closeAllConnections();
    server?.close();
  }

  const shouldAssemble =
    opts.sceneIds.length === 0 ||
    opts.assembleOnly ||
    (opts.usedScenesList && allScenesPresent(spec));
  if (shouldAssemble) {
    assembleAll(spec, { isFinal: opts.final, extractFrames: opts.frames, runCheck: opts.check });
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
