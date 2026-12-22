// Automated checker for the MedClash SLAY demo video, SRT, narration compliance,
// silence gaps, blank frames, freezes, loudness (-16 LUFS), and contact sheet generation.
// Usage: node demo/slay/check.mjs [path/to/video.mp4]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { detectSilences, FFMPEG, ffmpeg, probeMedia, probeSec } from './media.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const demoDir = path.resolve(__dirname, '..');

const LIMITS = { minSec: 150, maxSec: 175, maxMb: 100, freezeSec: 6, lufs: -16, lufsTol: 1.5 };

const FORBIDDEN_PATTERNS = [
  { label: 'word "safe"', re: /\bsafe\b/i },
  { label: '"100% offline"', re: /100%\s*offline/i },
  { label: '"40/40 beats"', re: /40\s*\/\s*40\s*beats/i },
  { label: 'AI "misses" clashes', re: /\b(?:ai|gemini)\b[^.\n]{0,40}\bmisses\b/i },
  { label: '"650 mg + 500 mg"', re: /650\s*mg\s*\+\s*500\s*mg/i },
  { label: 'impossible match percentage (>=101%)', re: /\b(?:[1-9]\d{2,})%/ },
  { label: 'match percentage aloud', re: /\b\d{1,3}\s*percent\b/i },
  { label: 'disallowed AI assistant name', re: /\b(?:claude|copilot|chatgpt|cursor|windsurf|openai)\b/i },
];

const REQUIRED_PATTERNS = [
  { label: 'medical disclaimer', re: /information only,\s*not medical advice/i },
  { label: 'honest blind score 36', re: /\b36\b/ },
  { label: 'honest blind score 26', re: /\b26\b/ },
  { label: 'honest blind score 37', re: /\b37\b/ },
  { label: 'scanner "please confirm"', re: /please confirm/i },
  { label: 'pharmacist guidance/gap', re: /pharmacist/i },
  { label: 'AI proposes, the graph proves', re: /AI proposes,\s*the graph proves/i },
];

function blankFrames(mp4) {
  // 1 frame per second over the app area only (caption band excluded). Blank = one flat colour,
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
  for (const m of metas || []) {
    const dur = m.dur ?? m.durationSec ?? 0;
    if (t < off + dur) return m.id;
    off += dur;
  }
  return metas?.at(-1)?.id ?? 'unknown';
}

function renderContactSheet(mp4, dir, total) {
  fs.mkdirSync(dir, { recursive: true });
  const n = 12;
  const picks = Array.from({ length: n }, (_, i) => Math.round(((i + 0.5) * total * 30) / n));
  const out = path.join(dir, 'sheet.png');
  ffmpeg(
    ['-i', mp4, '-vf', `select='${picks.map((p) => `eq(n\\,${p})`).join('+')}',scale=640:-1,tile=3x4`, '-frames:v', '1', '-fps_mode', 'vfr', out],
    'sheet'
  );
  return out;
}

export function runCheck({ mp4, metas = [], failures = [], dir }) {
  const issues = [];
  const total = probeSec(mp4);
  const mb = fs.statSync(mp4).size / 1048576;
  if (total < LIMITS.minSec || total > LIMITS.maxSec) {
    issues.push(`duration ${total.toFixed(1)} s outside ${LIMITS.minSec}-${LIMITS.maxSec} s`);
  }
  if (mb > LIMITS.maxMb) issues.push(`size ${mb.toFixed(1)} MB over ${LIMITS.maxMb} MB`);
  const blank = blankFrames(mp4);
  if (blank.length) issues.push(`blank frames at ${blank.map((t) => `${t}s (${sceneAt(metas, t)})`).join(', ')}`);
  for (const f of freezes(mp4)) {
    issues.push(`frozen ${f.sec} s at ${f.at} s (${sceneAt(metas, f.at)}): check it is a deliberate hold`);
  }
  const lufs = loudness(mp4);
  if (lufs == null || Math.abs(lufs - LIMITS.lufs) > LIMITS.lufsTol) {
    issues.push(`loudness ${lufs} LUFS (target ${LIMITS.lufs})`);
  }
  for (const m of metas) {
    const dur = m.dur ?? m.durationSec;
    if (m.audioSec != null && dur != null) {
      if (m.audioSec + 0.15 > dur - 0.1) {
        issues.push(`narration of ${m.id} (${m.audioSec.toFixed(2)} s) does not fit its clip (${dur.toFixed(2)} s)`);
      }
      if (dur - m.audioSec > 6) {
        issues.push(`${m.id}: ${(dur - m.audioSec).toFixed(1)} s of silence after the line (actions run long)`);
      }
    }
  }
  for (const f of failures) issues.push(`step failed: ${f.scene} / ${f.step} [${f.selector}] ${f.error}`);
  const sheet = dir ? renderContactSheet(mp4, dir, total) : null;
  return { total, mb, lufs, sheet, issues };
}

export function checkVideo({
  mp4Path,
  srtPath,
  narrationPath = path.join(demoDir, 'slay-narration.json'),
  ffmpeg: ffmpegBin = FFMPEG,
  metas = [],
  sheetDir = null,
} = {}) {
  const failures = [];
  const checks = [];
  const warnings = [];
  const ok = (msg) => checks.push(`PASS: ${msg}`);
  const fail = (msg) => failures.push(`FAIL: ${msg}`);

  if (!fs.existsSync(narrationPath)) {
    fail(`Missing narration file: ${narrationPath}`);
  } else {
    const spec = JSON.parse(fs.readFileSync(narrationPath, 'utf8'));
    const joinedDisplay = spec.scenes.map((s) => `${s.badge ?? s.tag ?? ''} ${s.caption ?? ''} ${s.displayText ?? s.line ?? ''}`).join('\n');
    const joinedTts = spec.scenes.map((s) => s.ttsText ?? s.line ?? '').join('\n');
    const before = failures.length;
    for (const rule of FORBIDDEN_PATTERNS) {
      if (rule.re.test(joinedDisplay) || rule.re.test(joinedTts)) {
        fail(`Narration violates rule (${rule.label})`);
      }
    }
    for (const req of REQUIRED_PATTERNS) {
      if (!req.re.test(joinedDisplay)) {
        fail(`Narration missing required content (${req.label})`);
      }
    }
    if (failures.length === before) ok(`Narration compliance clean (${spec.scenes.length} scenes)`);
  }

  if (!mp4Path || !fs.existsSync(mp4Path)) {
    fail(`Missing MP4: ${mp4Path}`);
    return { ok: false, checks, warnings, failures };
  }

  const info = probeMedia(ffmpegBin, mp4Path);
  const mb = fs.statSync(mp4Path).size / 1048576;

  if (info.width === 1920 && info.height === 1080) {
    ok('Resolution 1920x1080');
  } else {
    fail(`Expected 1920x1080, got ${info.width}x${info.height}`);
  }

  if (info.hasAudio) {
    ok('Audio track present');
  } else {
    fail('Audio track missing');
  }

  if (info.durationSec >= LIMITS.minSec && info.durationSec <= LIMITS.maxSec) {
    ok(`Duration ${info.durationSec.toFixed(2)}s (within ${LIMITS.minSec}s–${LIMITS.maxSec}s / 2:30–2:55)`);
  } else {
    fail(`Duration ${info.durationSec.toFixed(2)}s is outside ${LIMITS.minSec}s–${LIMITS.maxSec}s (2:30–2:55)`);
  }

  if (mb <= LIMITS.maxMb) {
    ok(`File size ${mb.toFixed(1)} MB (<= ${LIMITS.maxMb} MB)`);
  } else {
    fail(`File size ${mb.toFixed(1)} MB exceeds ${LIMITS.maxMb} MB`);
  }

  const gaps = detectSilences(ffmpegBin, mp4Path, { noiseDb: -35, minDurSec: 1.5 });
  if (gaps.length === 0) {
    ok('No silence gaps > 1.5s (ffmpeg silencedetect)');
  } else {
    for (const g of gaps) {
      fail(`Silence gap ${g.duration.toFixed(2)}s at ${g.start.toFixed(2)}s–${g.end.toFixed(2)}s`);
    }
  }

  const blank = blankFrames(mp4Path);
  if (blank.length === 0) {
    ok('No blank or unpainted frames detected');
  } else {
    fail(`Blank frames at ${blank.map((t) => `${t}s (${sceneAt(metas, t)})`).join(', ')}`);
  }

  const frozen = freezes(mp4Path);
  if (frozen.length === 0) {
    ok(`No frozen stretches >= ${LIMITS.freezeSec}s`);
  } else {
    for (const f of frozen) {
      warnings.push(`WARN: Frozen ${f.sec}s at ${f.at}s (${sceneAt(metas, f.at)}): check it is a deliberate hold`);
    }
  }

  const lufs = loudness(mp4Path);
  if (lufs != null && Math.abs(lufs - LIMITS.lufs) <= LIMITS.lufsTol) {
    ok(`Integrated loudness ${lufs} LUFS (target ${LIMITS.lufs} +/- ${LIMITS.lufsTol})`);
  } else if (lufs != null) {
    warnings.push(`WARN: Integrated loudness ${lufs} LUFS (target ${LIMITS.lufs} +/- ${LIMITS.lufsTol})`);
  }

  const sheet = sheetDir && info.durationSec > 0 ? renderContactSheet(mp4Path, sheetDir, info.durationSec) : null;

  if (srtPath && fs.existsSync(srtPath)) {
    const srt = fs.readFileSync(srtPath, 'utf8');
    const cues = srt.trim().split(/\r?\n\r?\n/).filter(Boolean);
    if (cues.length >= 11) {
      ok(`SRT present (${cues.length} cues)`);
    } else {
      fail(`SRT has too few cues (${cues.length})`);
    }
    for (const rule of FORBIDDEN_PATTERNS) {
      if (rule.re.test(srt)) fail(`SRT violates rule (${rule.label})`);
    }
  } else {
    fail(`Missing SRT: ${srtPath}`);
  }

  return { ok: failures.length === 0, checks, warnings, failures, info, mb, lufs, blank, frozen, gaps, sheet };
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  const targetMp4 = process.argv[2] || path.join(demoDir, 'out', 'medclash-slay-draft.mp4');
  const targetSrt = targetMp4.replace(/\.mp4$/i, '.srt');
  const result = checkVideo({ mp4Path: targetMp4, srtPath: targetSrt });
  for (const line of result.checks) console.log(line);
  for (const line of result.warnings) console.warn(line);
  for (const line of result.failures) console.error(line);
  process.exit(result.ok ? 0 : 1);
}
