/**
 * Batch the generated seed script (one CREATE per node, one MATCH..CREATE per relationship)
 * into a few large UNWIND statements. Relate parses and plans each statement, so 3,000 tiny
 * statements cost ~2 ms each; batching cuts browser boot several-fold. Anything that does not
 * match the known shapes is passed through unchanged, in order.
 */
const NODE_RE = /^CREATE \(:(\w+) (\{.*\})\);$/s;
const REL_RE =
  /^MATCH \((\w+):(\w+) \{(\w+): ('(?:[^'\\]|\\.)*'|[^{}]+?)\}\), \((\w+):(\w+) \{(\w+): ('(?:[^'\\]|\\.)*'|[^{}]+?)\}\) CREATE \(\1\)-\[:(\w+)( \{.*\})?\]->\(\5\);$/s;

export function batchSeedStatements(statements: string[], chunk = 400): string[] {
  const out: string[] = [];
  let groupKey = '';
  let items: string[] = [];
  let template = '';
  const flush = () => {
    for (let i = 0; i < items.length; i += chunk) {
      out.push(template.replace('$ITEMS', items.slice(i, i + chunk).join(', ')));
    }
    items = [];
    groupKey = '';
  };
  for (const s of statements) {
    const n = NODE_RE.exec(s);
    const r = n ? null : REL_RE.exec(s);
    if (n) {
      const key = `N:${n[1]}`;
      if (key !== groupKey) { flush(); groupKey = key; template = `UNWIND [$ITEMS] AS row CREATE (n:${n[1]}) SET n = row;`; }
      items.push(n[2]!);
    } else if (r) {
      const [, , l1, k1, v1, , l2, k2, v2, rel, props] = r;
      const key = `R:${l1}.${k1}:${l2}.${k2}:${rel}`;
      if (key !== groupKey) {
        flush(); groupKey = key;
        template = `UNWIND [$ITEMS] AS row MATCH (a:${l1} {${k1}: row.s}), (b:${l2} {${k2}: row.d}) CREATE (a)-[x:${rel}]->(b) SET x = row.p;`;
      }
      items.push(`{s: ${v1}, d: ${v2}, p: ${props ? props.trim() : '{}'}}`);
    } else {
      flush();
      out.push(s);
    }
  }
  flush();
  return out;
}

const BRAND_VEC_RE = /^(CREATE \(:Brand \{key: ('(?:[^'\\]|\\.)*').*), vec: (vector\(\[[^\]]*\], 64, FLOAT32\))(.*)$/s;

/**
 * Only name search needs the brand vectors, and they are half of the load time.
 * Splits them out so the first clash can show before they are added.
 */
export function splitBrandVectors(statements: string[], chunk = 400): { seed: string[]; vectors: string[] } {
  const rows: string[] = [];
  const seed = statements.map((s) => {
    const m = BRAND_VEC_RE.exec(s);
    if (!m) return s;
    rows.push(`{k: ${m[2]}, v: ${m[3]}}`);
    return `${m[1]}${m[4]}`;
  });
  const vectors: string[] = [];
  for (let i = 0; i < rows.length; i += chunk) {
    vectors.push(`UNWIND [${rows.slice(i, i + chunk).join(', ')}] AS row MATCH (b:Brand {key: row.k}) SET b.vec = row.v;`);
  }
  return { seed, vectors };
}
