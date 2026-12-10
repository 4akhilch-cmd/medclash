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
