import { test, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { initSync, RelateDb } from '@relate/relate-wasm';
import { batchSeedStatements, splitBrandVectors } from '../src/seedBatch';
const split = (txt: string) => { const st: string[] = []; let buf = ''; for (const l of txt.split(/\r?\n/).map(s => s.trim()).filter(s => s && !s.startsWith('//'))) { buf = buf ? buf + '\n' + l : l; if (l.endsWith(';')) { st.push(buf); buf = ''; } } return st; };
const sig = (db: RelateDb) => ['MATCH (n) RETURN labels(n)[0] AS l, count(*) AS c ORDER BY l', 'MATCH ()-[r]->() RETURN type(r) AS t, count(*) AS c ORDER BY t', 'MATCH (n) WITH labels(n)[0] AS l, properties(n) AS p RETURN l, p ORDER BY l, coalesce(p.key, p.name)', 'MATCH (a)-[r]->(b) WITH type(r) AS t, coalesce(a.key,a.name) AS s, coalesce(b.key,b.name) AS d, properties(r) AS p RETURN t, s, d, p ORDER BY t, s, d', 'MATCH (b:Brand)-[r:CONTAINS]->(i) RETURN sum(r.mg) AS mg, count(DISTINCT b.country) AS cc', 'MATCH ()-[r:INTERACTS_WITH]->() RETURN collect(DISTINCT r.severity) AS s, count(r.source) AS src'].map(q => JSON.stringify(JSON.parse(db.execute(q, null)).rows ?? JSON.parse(db.execute(q, null)))).join('\n');
test.each(['in', 'us'])('batched seed equals original (%s)', (c) => {
  initSync({ module: readFileSync(require.resolve('@relate/relate-wasm/relate_bg.wasm')) });
  const st = split(readFileSync(`../data/export/packs/${c}/medclash.cypher`, 'utf8'));
  const run = (list: string[]) => { const db = new RelateDb(false, null, undefined as unknown as never); const t = performance.now(); for (const s of list) { const r = JSON.parse(db.execute(s, null)); if (r.error) throw new Error(r.error + ' :: ' + s.slice(0, 200)); } return { db, ms: Math.round(performance.now() - t) }; };
  const a = run(st), b = run(batchSeedStatements(st, 400));
  expect(b.ms).toBeLessThan(a.ms);
  const A=sig(a.db).split('\n'), B=sig(b.db).split('\n'); const v = splitBrandVectors(st); expect(v.vectors.length).toBeGreaterThan(0); expect(v.seed.join('')).not.toContain('vector('); expect(sig(run([...batchSeedStatements(v.seed), ...v.vectors]).db).split('\n')).toEqual(A); A.forEach((x,i)=>{ if(x!==B[i]) console.log('DIFF',i,'\nA',x.slice(0,600),'\nB',B[i].slice(0,600)); }); expect(B).toEqual(A);
});
