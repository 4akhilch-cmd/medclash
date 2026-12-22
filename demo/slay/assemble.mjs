/**
 * Clip and final assembly. Each scene clip = app capture (1920x960) + a caption band (1920x120) underneath,
 * so captions can never cover the app, + that scene's narration. The final video concatenates the clips,
 * normalises speech loudness to -16 LUFS (EBU R128) and writes an SRT from the narration lines.
 */
import fs from 'node:fs';
import path from 'node:path';
import { ffmpeg, formatSrtTime } from './media.mjs';

const BAND_H = 120;
const AUDIO_LEAD = 0.15;

function bandHtml(tag, text) {
  const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
  const pill = tag ? `<span style="flex-shrink:0;padding:7px 16px;border-radius:999px;background:#0f766e;color:#fff;font-size:19px;font-weight:800;letter-spacing:.03em;text-transform:uppercase">${esc(tag)}</span>` : '';
  return `<html><body style="margin:0;background:#0b1220"><div style="box-sizing:border-box;width:1920px;height:${BAND_H}px;
    border-top:3px solid #14b8a6;display:flex;align-items:center;gap:20px;padding:0 64px;color:#f8fafc;
    font-family:system-ui,-apple-system,'Segoe UI',sans-serif">${pill}<span style="font-size:27px;font-weight:600;line-height:1.3">${esc(text)}</span></div></body></html>`;
}

/** Render each caption event to a PNG band using a spare (unrecorded) page. */
export async function renderBands(browser, captions, dir, sceneId) {
  const page = await browser.newPage({ viewport: { width: 1920, height: BAND_H } });
  const files = [];
  for (const [i, c] of captions.entries()) {
    const file = path.join(dir, `${sceneId}-band-${i}.png`);
    await page.setContent(bandHtml(c.tag, c.text));
    await page.screenshot({ path: file });
    files.push(file);
  }
  await page.close();
  return files;
}

/** Mux one scene clip: capture + bands + narration padded to the clip length. */
export function buildClip({ raw, bands, captions, audio, dur, out }) {
  const inputs = ['-i', raw, ...bands.flatMap((b) => ['-i', b]), '-i', audio.file];
  const chain = [`[0:v]pad=1920:1080:0:0:color=0x0b1220[v0]`];
  captions.forEach((c, i) => {
    const end = i + 1 < captions.length ? captions[i + 1].t : dur + 1;
    chain.push(`[v${i}][${i + 1}:v]overlay=0:960:enable='between(t,${c.t.toFixed(3)},${end.toFixed(3)})'[v${i + 1}]`);
  });
  const ai = bands.length + 1;
  const ms = Math.round(AUDIO_LEAD * 1000);
  chain.push(`[${ai}:a]aresample=48000,aformat=channel_layouts=stereo,adelay=${ms}|${ms},apad,atrim=0:${dur.toFixed(3)}[aout]`);
  ffmpeg([...inputs, '-filter_complex', chain.join(';'), '-map', `[v${captions.length}]`, '-map', '[aout]',
    '-r', '30', '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', '-profile:v', 'high',
    '-c:a', 'aac', '-b:a', '160k', '-ar', '48000', '-t', dur.toFixed(3), out], `clip ${path.basename(out)}`);
}

/** Concatenate clips in order, loudness-normalise speech, write MP4 + SRT. */
export function buildFinal({ metas, clipDir, outMp4, outSrt }) {
  const list = path.join(clipDir, 'concat.txt');
  fs.writeFileSync(list, metas.map((m) => `file '${path.join(clipDir, `${m.id}.mp4`).replace(/\\/g, '/')}'`).join('\n'));
  ffmpeg(['-f', 'concat', '-safe', '0', '-i', list, '-c:v', 'copy', '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000',
    '-c:a', 'aac', '-b:a', '160k', '-ar', '48000', '-movflags', '+faststart', outMp4], 'final');
  const cues = [];
  let offset = 0;
  for (const m of metas) {
    const sentences = m.text.match(/[^.?!]+[.?!]?/g).map((x) => x.trim()).filter(Boolean);
    const chars = sentences.reduce((a, s) => a + s.length, 0);
    let t = offset + AUDIO_LEAD;
    for (const s of sentences) {
      const d = (m.audioSec * s.length) / chars;
      cues.push({ s: t, e: t + d, text: s });
      t += d;
    }
    offset += m.dur;
  }
  fs.writeFileSync(outSrt, cues.map((c, i) => `${i + 1}\n${formatSrtTime(c.s)} --> ${formatSrtTime(c.e - 0.04)}\n${c.text}\n`).join('\n'), 'utf-8');
  return { cues: cues.length, total: offset };
}

export const TIMING = { AUDIO_LEAD };
