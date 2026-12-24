// Sends each openly licensed real photo to the live AI photo reader once and saves what it answered.
// Usage: node scripts/eval-photo-ai.mjs [site]   (writes ../eval/results/photo_ai.json; about 7 requests a minute)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const site = process.argv[2] ?? 'https://medclash.vercel.app';
const dir = path.join(root, 'data', 'strips', 'open');
const out = path.join(root, 'eval', 'results', 'photo_ai.json');
const files = fs.readdirSync(dir).filter((f) => /^\d+-[a-z]+-/.test(f) && !/^\d+-blister-/.test(f)).sort();
const results = [];
for (const file of files) {
  const started = Date.now();
  const image = await sharp(path.join(dir, file)).rotate().resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 85 }).toBuffer();
  let answer = {};
  let status = 0;
  for (let i = 0; i < 3 && status !== 200; i++) {
    if (i > 0) await new Promise((r) => setTimeout(r, 20_000));
    const res = await fetch(`${site}/api/read-photo`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: site },
      body: JSON.stringify({ country: 'in', mimeType: 'image/jpeg', data: image.toString('base64') }),
    });
    status = res.status;
    answer = await res.json().catch(() => ({}));
  }
  const ms = Date.now() - started;
  results.push({ file, status, ms, ...answer });
  console.log(status, ms, file.slice(0, 45), JSON.stringify(answer.medicines ?? answer).slice(0, 260), answer.unreadable ?? '');
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, `${JSON.stringify({ site, date: new Date().toISOString().slice(0, 10), results }, null, 1)}\n`);
  await new Promise((r) => setTimeout(r, Math.max(0, 8_500 - ms)));
}
