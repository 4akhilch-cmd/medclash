// Sends a blind set to the live app's own second opinion, one run per case, and saves every answer.
// Usage: node scripts/eval-second-opinion.mjs [https://medclash.vercel.app] [heldout_v2|blind_v3|blind_v3_cabinets] [run number]   Then: python eval/blind_check.py
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const base = process.argv[2] ?? 'https://medclash.vercel.app';
const suite = process.argv[3] ?? 'heldout_v2';
const run = process.argv[4] ? `_run${process.argv[4]}` : '';
const outFile = path.join(root, 'eval', suite === 'heldout_v2' ? 'live_second_opinion.json' : `live_second_opinion_${suite}${run}.json`);
const PAUSE_MS = 7_800; // The live function allows 8 requests a minute.
const TRIES = 3; // A busy answer is asked again; a real answer is never replaced.

const cases = fs.readFileSync(path.join(root, 'eval', `${suite}.jsonl`), 'utf-8').trim().split('\n').map((l) => JSON.parse(l));
// The case file holds food keys; the app sends the food's written name.
const FOOD_NAMES = { grapefruitjuice: 'grapefruit juice' };
const saved = fs.existsSync(outFile) ? JSON.parse(fs.readFileSync(outFile, 'utf-8')).answers : [];
const answers = new Map(saved.map((a) => [a.id, a]));

async function ask({ country, brands, foods }) {
  const res = await fetch(`${base}/api/second-opinion`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: base },
    body: JSON.stringify({ country, brands, foods: foods.map((f) => FOOD_NAMES[f] ?? f), lang: 'en' }),
  });
  return { status: res.status, body: await res.json() };
}

for (const c of cases.filter((x) => !answers.has(x.id))) {
  for (let i = 0; i < TRIES; i += 1) {
    const { status, body } = await ask(c).catch((e) => ({ status: 0, body: { error: e.message } }));
    await new Promise((r) => setTimeout(r, PAUSE_MS));
    if (status !== 200) {
      console.log(`${c.id}: ${status} ${body.error ?? ''}`);
      continue;
    }
    answers.set(c.id, { id: c.id, model: body.model, asked_at: new Date().toISOString(), concerns: body.concerns, unrecognised: body.unrecognised });
    console.log(`${c.id}: ${body.model}, ${body.concerns.length} concerns`);
    const ordered = cases.flatMap((x) => answers.get(x.id) ?? []);
    fs.writeFileSync(outFile, `${JSON.stringify({ answers: ordered }, null, 1)}\n`);
    break;
  }
}
console.log(`${answers.size} of ${cases.length} answered`);
