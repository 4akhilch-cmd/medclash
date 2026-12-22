/**
 * Crisp capture: Chromium's DevTools screencast (JPEG q92 at the real viewport size) piped into ffmpeg at a
 * constant frame rate. The latest frame is repeated on a fixed clock, so the clip timeline equals the
 * "content clock". pause()/resume() hide dead time (page loads, OCR) without any later trimming.
 */
import { spawn } from 'node:child_process';
import { FFMPEG } from './media.mjs';

const sleep = (ms) => new Promise((r) => setTimeout(r, Math.max(0, ms)));

export async function startCapture(page, file, { fps = 30, width = 1920, height = 960 } = {}) {
  const cdp = await page.context().newCDPSession(page);
  let latest = null;
  cdp.on('Page.screencastFrame', ({ data, sessionId }) => {
    latest = Buffer.from(data, 'base64');
    cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
  });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: width, maxHeight: height, everyNthFrame: 1 });

  const ff = spawn(FFMPEG, [
    '-hide_banner', '-loglevel', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(fps), '-i', '-',
    '-vf', `scale=${width}:${height}:flags=lanczos,format=yuv420p`, '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '12', file,
  ], { stdio: ['pipe', 'ignore', 'inherit'] });
  const closed = new Promise((resolve) => ff.on('close', resolve));

  let written = 0;
  let paused = true;
  let runMs = 0; // wall time spent un-paused
  let resumedAt = 0;
  const due = () => Math.floor(((paused ? runMs : runMs + Date.now() - resumedAt) * fps) / 1000);
  const timer = setInterval(() => {
    if (!latest) return;
    while (written < due()) {
      ff.stdin.write(latest);
      written += 1;
    }
  }, 8);

  return {
    clock: () => written / fps,
    running: () => !paused,
    pause() {
      if (paused) return;
      runMs += Date.now() - resumedAt;
      paused = true;
    },
    resume() {
      if (!paused) return;
      resumedAt = Date.now();
      paused = false;
    },
    async until(sec) {
      while (written / fps < sec) await sleep(10);
    },
    async stop() {
      this.pause();
      while (latest && written < due()) await sleep(10);
      clearInterval(timer);
      await cdp.send('Page.stopScreencast').catch(() => {});
      if (written === 0) ff.kill(); // skipped scene: nothing to encode
      else ff.stdin.end();
      await closed;
      return written / fps;
    },
  };
}
