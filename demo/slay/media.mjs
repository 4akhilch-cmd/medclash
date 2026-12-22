// Media helpers: ffmpeg execution/probing, Edge TTS, caption strip rendering, scene muxing, concat, silencedetect, frame extraction, SRT.
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import ffmpegPath from 'ffmpeg-static';

export const FFMPEG = ffmpegPath || 'ffmpeg';

/** Run ffmpeg with a timeout; returns stderr text. Throws on failure. */
export function ffmpeg(args, label = 'ffmpeg', { quiet = true, timeoutMs = 600_000 } = {}) {
  const r = spawnSync(FFMPEG, ['-hide_banner', ...(quiet ? ['-loglevel', 'error'] : []), '-y', ...args], {
    encoding: 'utf8',
    timeout: timeoutMs,
    maxBuffer: 64 * 1024 * 1024,
  });
  if (r.status !== 0) {
    throw new Error(`ffmpeg ${label} failed (${r.status ?? r.error}): ${(r.stderr || '').slice(-600)}`);
  }
  return r.stderr || '';
}

/** Media duration in seconds (0 when unknown). */
export function probeSec(file) {
  const r = spawnSync(FFMPEG, ['-hide_banner', '-i', file], { encoding: 'utf8', timeout: 30_000 });
  const m = /Duration: (\d+):(\d+):([\d.]+)/.exec(r.stderr || '');
  return m ? +m[1] * 3600 + +m[2] * 60 + +m[3] : 0;
}

/** Voice one line with edge-tts (cached by voice + rate + text). */
export function tts({ edgeTts, voice, rate, text, dir, id }) {
  fs.mkdirSync(dir, { recursive: true });
  const hash = crypto.createHash('sha1').update(`${voice}|${rate}|${text}`).digest('hex').slice(0, 10);
  const file = path.join(dir, `${id}-${hash}.mp3`);
  if (!fs.existsSync(file) || fs.statSync(file).size < 1000) {
    const r = spawnSync(edgeTts, ['--voice', voice, `--rate=${rate}`, '--text', text, '--write-media', file], {
      encoding: 'utf8',
      timeout: 90_000,
    });
    if (r.status !== 0) throw new Error(`edge-tts failed for ${id}: ${r.stderr || r.error}`);
  }
  return { file, dur: probeSec(file) };
}

export function runFfmpeg(ffmpegBin, args, { timeoutMs = 120_000, label = 'ffmpeg' } = {}) {
  const bin = ffmpegBin || FFMPEG;
  const res = spawnSync(bin, args, { encoding: 'utf8', timeout: timeoutMs, maxBuffer: 64 * 1024 * 1024 });
  if (res.error) throw new Error(`${label} error: ${res.error.message}`);
  if (res.status !== 0) {
    const tail = (res.stderr || res.stdout || '').split('\n').slice(-18).join('\n');
    throw new Error(`${label} failed (exit ${res.status}):\n${tail}`);
  }
  return res;
}

export function probeMedia(ffmpegBin, filePath) {
  const bin = ffmpegBin || FFMPEG;
  const res = spawnSync(bin, ['-i', filePath], { encoding: 'utf8', timeout: 20_000 });
  const text = `${res.stderr || ''}\n${res.stdout || ''}`;
  const durMatch = /Duration:\s*(\d+):(\d+):([\d.]+)/.exec(text);
  const durationSec = durMatch
    ? Number(durMatch[1]) * 3600 + Number(durMatch[2]) * 60 + Number(durMatch[3])
    : 0;
  const videoLine = text.split('\n').find((l) => /Video:/.test(l)) ?? '';
  const sizeMatch = /(\d{3,4})x(\d{3,4})/.exec(videoLine);
  const hasAudio = /Audio:/.test(text);
  return {
    durationSec,
    width: sizeMatch ? Number(sizeMatch[1]) : 0,
    height: sizeMatch ? Number(sizeMatch[2]) : 0,
    hasAudio,
  };
}

export function detectSilences(ffmpegBin, filePath, { noiseDb = -35, minDurSec = 1.5 } = {}) {
  const bin = ffmpegBin || FFMPEG;
  const res = spawnSync(
    bin,
    ['-i', filePath, '-af', `silencedetect=noise=${noiseDb}dB:d=${minDurSec}`, '-f', 'null', '-'],
    { encoding: 'utf8', timeout: 60_000, maxBuffer: 64 * 1024 * 1024 }
  );
  const lines = `${res.stderr || ''}`.split(/\r?\n/);
  const gaps = [];
  let pendingStart = null;
  for (const line of lines) {
    const s = /silence_start:\s*([\d.]+)/.exec(line);
    if (s) pendingStart = Number(s[1]);
    const e = /silence_end:\s*([\d.]+)\s*\|\s*silence_duration:\s*([\d.]+)/.exec(line);
    if (e) {
      gaps.push({
        start: pendingStart ?? Math.max(0, Number(e[1]) - Number(e[2])),
        end: Number(e[1]),
        duration: Number(e[2]),
      });
      pendingStart = null;
    }
  }
  if (pendingStart !== null) {
    const { durationSec } = probeMedia(bin, filePath);
    if (durationSec > pendingStart) {
      gaps.push({ start: pendingStart, end: durationSec, duration: durationSec - pendingStart });
    }
  }
  return gaps;
}

/**
 * Renders a crisp dedicated bottom caption strip PNG (outside the app viewport so captions NEVER cover UI).
 */
export async function renderCaptionBarPng(browser, { badge, caption, width = 1920, height = 76, outPath }) {
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const esc = (s) =>
    String(s)
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;');
  await page.setContent(
    `<!doctype html><html><body style="margin:0;width:${width}px;height:${height}px;background:#0b1220;border-top:3px solid #14b8a6;box-sizing:border-box;display:flex;align-items:center;gap:20px;padding:0 36px;font-family:'Segoe UI',system-ui,-apple-system,sans-serif;overflow:hidden;">
      <span style="flex-shrink:0;padding:8px 16px;border-radius:999px;background:#0f766e;color:#f8fafc;font-size:16px;font-weight:800;letter-spacing:0.05em;white-space:nowrap;">${esc(badge)}</span>
      <span style="color:#f1f5f9;font-size:23px;font-weight:600;line-height:1.25;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(caption)}</span>
    </body></html>`
  );
  await page.screenshot({ path: outPath, type: 'png' });
  await ctx.close();
}

/**
 * Composites 1920x1004 recorded app clip + 1920x76 caption bar PNG at y=1004 + scene WAV into 1920x1080 MP4.
 */
export function composeSceneMp4(
  ffmpegBin,
  { rawWebm, audioWav, captionPng, trimStartSec = 0, targetDurationSec, viewportHeight = 1004, outMp4 }
) {
  const bin = ffmpegBin || FFMPEG;
  const dur = Math.max(1, targetDurationSec);
  const filter = [
    `[0:v]trim=start=${Math.max(0, trimStartSec).toFixed(3)},setpts=PTS-STARTPTS,fps=30,scale=1920:${viewportHeight}:force_original_aspect_ratio=decrease,pad=1920:1080:(ow-iw)/2:0:color=#0b1220,tpad=stop_mode=clone:stop_duration=4,trim=duration=${dur.toFixed(3)},setpts=PTS-STARTPTS[base]`,
    `[base][1:v]overlay=0:${viewportHeight}:shortest=1,format=yuv420p[vout]`,
  ].join(';');

  runFfmpeg(
    bin,
    [
      '-y',
      '-i', rawWebm,
      '-loop', '1', '-i', captionPng,
      '-i', audioWav,
      '-filter_complex', filter,
      '-map', '[vout]',
      '-map', '2:a',
      '-t', dur.toFixed(3),
      '-c:v', 'libx264',
      '-preset', 'fast',
      '-crf', '20',
      '-pix_fmt', 'yuv420p',
      '-r', '30',
      '-c:a', 'aac',
      '-b:a', '192k',
      '-ar', '48000',
      '-ac', '2',
      '-movflags', '+faststart',
      outMp4,
    ],
    { timeoutMs: 120_000, label: `compose ${path.basename(outMp4)}` }
  );
  return probeMedia(bin, outMp4);
}

export function concatScenesMp4(ffmpegBin, sceneMp4Paths, outMp4) {
  const bin = ffmpegBin || FFMPEG;
  const listPath = `${outMp4}.concat.txt`;
  const lines = sceneMp4Paths.map((p) => `file '${path.resolve(p).replace(/\\/g, '/').replace(/'/g, "'\\''")}'`);
  fs.writeFileSync(listPath, `${lines.join('\n')}\n`, 'utf8');
  try {
    runFfmpeg(
      bin,
      [
        '-y',
        '-f', 'concat',
        '-safe', '0',
        '-i', listPath,
        '-c:v', 'libx264',
        '-preset', 'medium',
        '-crf', '19',
        '-pix_fmt', 'yuv420p',
        '-r', '30',
        '-c:a', 'aac',
        '-b:a', '192k',
        '-ar', '48000',
        '-ac', '2',
        '-movflags', '+faststart',
        outMp4,
      ],
      { timeoutMs: 180_000, label: 'concat scenes' }
    );
  } finally {
    fs.rmSync(listPath, { force: true });
  }
  return probeMedia(bin, outMp4);
}

export function extractFramesEvery(ffmpegBin, mp4Path, outDir, intervalSec = 5) {
  const bin = ffmpegBin || FFMPEG;
  fs.mkdirSync(outDir, { recursive: true });
  for (const f of fs.readdirSync(outDir)) {
    if (/^frame-\d+\.(png|jpg)$/.test(f)) fs.rmSync(path.join(outDir, f), { force: true });
  }
  runFfmpeg(
    bin,
    ['-y', '-i', mp4Path, '-vf', `fps=1/${intervalSec},scale=1280:720`, '-q:v', '3', path.join(outDir, 'frame-%03d.jpg')],
    { timeoutMs: 90_000, label: 'extract frames' }
  );
  return fs
    .readdirSync(outDir)
    .filter((f) => /^frame-\d+\.jpg$/.test(f))
    .sort()
    .map((f) => path.join(outDir, f));
}

export function formatSrtTime(sec) {
  const ms = Math.max(0, Math.round(sec * 1000));
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  const s = Math.floor((ms % 60_000) / 1000);
  const rem = ms % 1000;
  const pad = (n, len = 2) => String(n).padStart(len, '0');
  return `${pad(h)}:${pad(m)}:${pad(s)},${pad(rem, 3)}`;
}

export function writeSrt(sceneMetaList, srtPath) {
  const cues = [];
  let cursor = 0;
  for (const sc of sceneMetaList) {
    const start = cursor;
    const end = cursor + sc.durationSec;
    cursor = end;
    const speechEnd = Math.max(start + 0.5, end - 0.18);
    const sentences = (sc.displayText.match(/[^.?!]+[.?!]?/g) || [sc.displayText])
      .map((x) => x.trim())
      .filter(Boolean);
    const totalWords = sentences.reduce((a, x) => a + x.split(/\s+/).length, 0) || 1;
    let t = start;
    for (const sentence of sentences) {
      const words = sentence.split(/\s+/).length;
      const d = ((speechEnd - start) * words) / totalWords;
      cues.push({ start: t, end: Math.min(speechEnd, t + d), text: sentence });
      t += d;
    }
  }
  const body = cues
    .map((c, idx) => `${idx + 1}\n${formatSrtTime(c.start)} --> ${formatSrtTime(Math.max(c.start + 0.1, c.end - 0.04))}\n${c.text}\n`)
    .join('\n');
  fs.writeFileSync(srtPath, body, 'utf8');
  return cues.length;
}
