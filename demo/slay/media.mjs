/** ffmpeg + edge-tts helpers for the SLAY recorder. */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import ffmpegPath from 'ffmpeg-static';

export const FFMPEG = ffmpegPath || 'ffmpeg';

/** Run ffmpeg with a timeout; returns stderr text. Throws on failure. */
export function ffmpeg(args, label, { quiet = true, timeoutMs = 600000 } = {}) {
  const r = spawnSync(FFMPEG, ['-hide_banner', ...(quiet ? ['-loglevel', 'error'] : []), '-y', ...args], {
    encoding: 'utf8',
    timeout: timeoutMs,
    maxBuffer: 64 * 1024 * 1024,
  });
  if (r.status !== 0) throw new Error(`ffmpeg ${label} failed (${r.status ?? r.error}): ${(r.stderr || '').slice(-600)}`);
  return r.stderr || '';
}

/** Media duration in seconds (0 when unknown). */
export function probeSec(file) {
  const r = spawnSync(FFMPEG, ['-hide_banner', '-i', file], { encoding: 'utf8', timeout: 30000 });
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
      timeout: 90000,
    });
    if (r.status !== 0) throw new Error(`edge-tts failed for ${id}: ${r.stderr || r.error}`);
  }
  return { file, dur: probeSec(file) };
}

export function formatSrtTime(sec) {
  const c = Math.max(0, Math.round(sec * 1000));
  const pad = (n, len = 2) => String(n).padStart(len, '0');
  return `${pad(Math.floor(c / 3600000))}:${pad(Math.floor((c % 3600000) / 60000))}:${pad(Math.floor((c % 60000) / 1000))},${pad(c % 1000, 3)}`;
}
