// Records real answers for the preset households by running the deployed function's own code against Gemini.
// Usage: GEMINI_API_KEY=... node scripts/record-second-opinions.mjs [--force] [recording-id ...]
// Existing recordings are kept unless --force is given. A failed call is skipped, never filled in.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const webDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outFile = path.join(webDir, 'public', 'second-opinions.json');
const packsDir = path.resolve(webDir, '..', 'data', 'export', 'packs');
const ORIGIN = 'http://localhost';
const PAUSE_MS = 15_000;

const unquote = (s) => s.replace(/\\'/g, "'");

/** Reads the preset households and brand names from the exported graph, so the recordings match the app. */
function presetCabinets(country) {
  const cypher = fs.readFileSync(path.join(packsDir, country, 'medclash.cypher'), 'utf-8');
  const names = new Map();
  for (const m of cypher.matchAll(/\(:Brand \{key: '([^']+)', name: '((?:[^'\\]|\\.)*)'/g)) names.set(m[1], unquote(m[2]));
  const people = new Map();
  for (const m of cypher.matchAll(/\(p:Person \{name: '([^']+)'\}\), \(b:Brand \{key: '([^']+)'\}\) CREATE \(p\)-\[:TAKES/g)) {
    people.set(m[1], [...(people.get(m[1]) ?? []), names.get(m[2])]);
  }
  return [...people].map(([person, brands]) => ({ id: `${country}-${person.toLowerCase()}`, country, brands, foods: [] }));
}

const cabinets = [
  { id: 'in-dolo-sinarest', country: 'in', brands: ['Dolo 650', 'Sinarest'], foods: [] },
  ...presetCabinets('in'),
  ...presetCabinets('us'),
];

function loadExisting() {
  return fs.existsSync(outFile) ? JSON.parse(fs.readFileSync(outFile, 'utf-8')).recordings : [];
}

async function ask(POST, { country, brands, foods }) {
  const request = new Request(`${ORIGIN}/api/second-opinion`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: ORIGIN },
    body: JSON.stringify({ country, brands, foods, lang: 'en' }),
  });
  const started = Date.now();
  const res = await POST(request);
  return { status: res.status, body: await res.json(), seconds: ((Date.now() - started) / 1000).toFixed(1) };
}

const args = process.argv.slice(2);
const force = args.includes('--force');
const wanted = args.filter((a) => !a.startsWith('--'));
const recordings = new Map(loadExisting().map((r) => [r.id, r]));
const todo = cabinets.filter((c) => (wanted.length === 0 || wanted.includes(c.id)) && (force || !recordings.has(c.id)));

const vite = await createServer({ root: webDir, configFile: false, server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
try {
  const { POST } = await vite.ssrLoadModule('/api/second-opinion.ts');
  for (const [i, cabinet] of todo.entries()) {
    if (i > 0) await new Promise((r) => setTimeout(r, PAUSE_MS));
    const { status, body, seconds } = await ask(POST, cabinet);
    if (status !== 200) {
      console.log(`${cabinet.id}: skipped (${body.error}, ${seconds} s)`);
      continue;
    }
    recordings.set(cabinet.id, { ...cabinet, lang: 'en', recorded_at: new Date().toISOString().slice(0, 10), opinion: body });
    console.log(`${cabinet.id}: ${body.model}, ${body.concerns.length} concerns, ${seconds} s`);
    const ordered = cabinets.flatMap((c) => recordings.get(c.id) ?? []);
    fs.writeFileSync(outFile, `${JSON.stringify({ version: 1, recordings: ordered }, null, 2)}\n`);
  }
} finally {
  await vite.close();
}
