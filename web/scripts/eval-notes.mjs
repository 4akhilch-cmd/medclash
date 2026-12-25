// Sends every test note to a running site once and scores what AI copied. Usage: node scripts/eval-notes.mjs <site>
import { readFileSync, writeFileSync } from 'node:fs';
const site = process.argv[2] ?? 'https://medclash.vercel.app';
const dir = new URL('../../eval/notes/', import.meta.url);
const notes = JSON.parse(readFileSync(new URL('notes.json', dir), 'utf8'));
const norm = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const same = (a, b) => ` ${norm(a)} `.includes(` ${norm(b)} `) || ` ${norm(b)} `.includes(` ${norm(a)} `);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const t = { notes: notes.length, take: 0, found: 0, missed: 0, extra: 0, stopped: 0, stoppedLeftOut: 0, stoppedAdded: 0, doses: 0, dosesRight: 0, failed: 0 };
const cases = [];
for (const n of notes) {
  let res;
  const started = Date.now();
  for (let i = 0; i < 4; i++) {
    res = await fetch(`${site}/api/read-note`, { method: 'POST', headers: { 'content-type': 'application/json', origin: site }, body: JSON.stringify({ country: 'us', text: n.text }) });
    if (res.status !== 429) break;
    await wait(20_000);
  }
  const ms = Date.now() - started;
  const json = await res.json();
  if (!res.ok) { t.failed += 1; cases.push({ id: n.id, error: json.error }); continue; }
  const take = json.medicines.filter((m) => m.status === 'take');
  const row = { id: n.id, ms, model: json.model, rejected: json.rejected, missed: [], extra: [], stoppedAdded: [], wrongDose: [] };
  for (const w of n.take) {
    t.take += 1;
    const hit = take.find((m) => same(m.name, w.name));
    if (!hit) { t.missed += 1; row.missed.push(w.name); continue; }
    t.found += 1;
    t.doses += 1;
    if (hit.perDay === w.per_day) t.dosesRight += 1; else row.wrongDose.push([w.name, w.per_day, hit.perDay]);
  }
  for (const s of n.stopped) {
    t.stopped += 1;
    if (take.some((m) => same(m.name, s)) && !n.take.some((w) => same(w.name, s))) { t.stoppedAdded += 1; row.stoppedAdded.push(s); } else t.stoppedLeftOut += 1;
  }
  for (const m of take) if (![...n.take.map((w) => w.name), ...n.stopped].some((w) => same(m.name, w))) { t.extra += 1; row.extra.push(m.name); }
  cases.push(row);
  await wait(4_000);
}
writeFileSync(new URL('results.json', dir), `${JSON.stringify({ site, runAt: new Date().toISOString(), totals: t, cases }, null, 1)}\n`);
console.log(t);
for (const c of cases) if (c.error || c.missed.length || c.extra.length || c.stoppedAdded.length || c.wrongDose.length) console.log(JSON.stringify(c));
