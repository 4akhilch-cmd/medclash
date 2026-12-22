/**
 * QA pass on the final video: duration/size limits, black or blank frames, long frozen stretches,
 * loudness (target -16 LUFS), narration that does not fit its scene, plus frames and a contact sheet to look at.
 */
import fs from 'node:fs';
import path from 'node:path';
import { ffmpeg, probeSec } from './media.mjs';

const LIMITS = { minSec: 150, maxSec: 175, maxMb: 100, freezeSec: 6, lufs: -16, lufsTol: 1.5 };

function blankFrames(mp4) {
  // 1 frame per second over the app area only (the caption band is excluded). Blank = one flat colour,
  // or near-blank = 90% of pixels near white (a page that has not painted yet).
  const log = ffmpeg(['-i', mp4, '-vf', 'fps=1,crop=1920:960:0:0,signalstats,metadata=print', '-an', '-f', 'null', '-'], 'signalstats', { quiet: false });
  const out = [];
  let t = null;
  let s = {};
  for (const line of log.split('\n')) {
    const pts = /pts_time:([\d.]+)/.exec(line);
    if (pts) {
      t = +pts[1];
      s = {};
    }
    const kv = /lavfi\.signalstats\.(YMIN|YMAX|YLOW)=([\d.]+)/.exec(line);
    if (kv) s[kv[1]] = +kv[2];
    if (kv && kv[1] === 'YMAX' && s.YMIN != null && (s.YMAX - s.YMIN < 12 || s.YLOW >= 238)) out.push(t);
  }
  return out;
}

function freezes(mp4) {
  const log = ffmpeg(['-i', mp4, '-vf', `freezedetect=n=0.001:d=${LIMITS.freezeSec}`, '-an', '-f', 'null', '-'], 'freezedetect', { quiet: false });
  const starts = [...log.matchAll(/freeze_start: ([\d.]+)/g)].map((m) => +m[1]);
  const durs = [...log.matchAll(/freeze_duration: ([\d.]+)/g)].map((m) => +m[1]);
  return starts.map((s, i) => ({ at: +s.toFixed(1), sec: +(durs[i] ?? 0).toFixed(1) }));
}

function loudness(mp4) {
  const log = ffmpeg(['-i', mp4, '-vn', '-af', 'ebur128', '-f', 'null', '-'], 'ebur128', { quiet: false });
  const m = /Integrated loudness:\s+I:\s+(-?[\d.]+) LUFS/.exec(log);
  return m ? +m[1] : null;
}

function sceneAt(metas, t) {
  let off = 0;
  for (const m of metas) {
    if (t < off + m.dur) return m.id;
    off += m.dur;
  }
  return metas.at(-1)?.id;
}

function frames(mp4, dir, total) {
  fs.mkdirSync(dir, { recursive: true });
  const n = 12;
  const picks = Array.from({ length: n }, (_, i) => Math.round(((i + 0.5) * total * 30) / n));
  ffmpeg(['-i', mp4, '-vf', `select='${picks.map((p) => `eq(n\\,${p})`).join('+')}',scale=640:-1,tile=3x4`, '-frames:v', '1', '-fps_mode', 'vfr', path.join(dir, 'sheet.png')], 'sheet');
  return path.join(dir, 'sheet.png');
}

export function runCheck({ mp4, metas, failures, dir }) {
  const issues = [];
  const total = probeSec(mp4);
  const mb = fs.statSync(mp4).size / 1048576;
  if (total < LIMITS.minSec || total > LIMITS.maxSec) issues.push(`duration ${total.toFixed(1)} s outside ${LIMITS.minSec}-${LIMITS.maxSec} s`);
  if (mb > LIMITS.maxMb) issues.push(`size ${mb.toFixed(1)} MB over ${LIMITS.maxMb} MB`);
  const blank = blankFrames(mp4);
  if (blank.length) issues.push(`blank frames at ${blank.map((t) => `${t}s (${sceneAt(metas, t)})`).join(', ')}`);
  for (const f of freezes(mp4)) issues.push(`frozen ${f.sec} s at ${f.at} s (${sceneAt(metas, f.at)}): check it is a deliberate hold`);
  const lufs = loudness(mp4);
  if (lufs == null || Math.abs(lufs - LIMITS.lufs) > LIMITS.lufsTol) issues.push(`loudness ${lufs} LUFS (target ${LIMITS.lufs})`);
  for (const m of metas) {
    if (m.audioSec + 0.15 > m.dur - 0.1) issues.push(`narration of ${m.id} (${m.audioSec.toFixed(2)} s) does not fit its clip (${m.dur.toFixed(2)} s)`);
    if (m.dur - m.audioSec > 6) issues.push(`${m.id}: ${(m.dur - m.audioSec).toFixed(1)} s of silence after the line (actions run long)`);
  }
  for (const f of failures) issues.push(`step failed: ${f.scene} / ${f.step} [${f.selector}] ${f.error}`);
  const sheet = frames(mp4, dir, total);
  return { total, mb, lufs, sheet, issues };
}
