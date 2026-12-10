/**
 * Shared benchmark card (HTML string) used by the demo recorder and the gallery script.
 * Every number comes from a real run: eval/RESULTS.md (main 40 cases) and eval/HELDOUT-V2.md (blind v2).
 */
export const BENCH = {
  main: { relate: 40, flat: 9, total: 40 },
  positives: { relate: 34, flat: 5, total: 34 },
  traps: { relate: 30, flat: 0, total: 30 },
  blind: { relate: 23, flat: 12, total: 40, falseAlarms: 0, negatives: 6 },
  pythonTests: '48 + 24',
  webTests: 37,
};

const bar = (label, n, total, kind) => {
  const pct = Math.max(6, Math.round((n / total) * 100));
  const bg = kind === 'relate' ? 'linear-gradient(90deg,#10b981,#06b6d4)' : 'linear-gradient(90deg,#ef4444,#f97316)';
  return `<div style="display:flex;align-items:center;gap:14px;margin:8px 0">
    <div style="width:${pct}%;min-width:260px;padding:12px 18px;border-radius:10px;background:${bg};font-weight:800;font-size:25px;color:#fff;white-space:nowrap">${label}: ${n}/${total}</div></div>`;
};

export function benchmarkHtml({ width = 1600, height = 1000 } = {}) {
  const s = width / 1600;
  return `<div style="box-sizing:border-box;width:${width}px;height:${height}px;padding:${60 * s}px ${80 * s}px;background:linear-gradient(135deg,#0b1220 0%,#12303a 100%);color:#f8fafc;font-family:system-ui,'Segoe UI',sans-serif;zoom:${s}">
  <div style="display:inline-block;padding:8px 18px;border:1px solid #10b981;border-radius:999px;color:#34d399;font-weight:800;letter-spacing:.04em;font-size:18px">REPRODUCIBLE OFFLINE BENCHMARKS · ZERO API KEYS</div>
  <h1 style="font-size:54px;margin:22px 0 4px;font-weight:900">Why a graph? Flat pairwise table vs. MedClash on Relate</h1>
  <p style="margin:0 0 26px;color:#94a3b8;font-size:22px">India and United States packs · python eval/benchmark.py</p>
  <h2 style="font-size:28px;margin:18px 0 2px">Main benchmark (40 cases)</h2>
  ${bar('MedClash on Relate', BENCH.main.relate, BENCH.main.total, 'relate')}
  ${bar('Flat pairwise table', BENCH.main.flat, BENCH.main.total, 'flat')}
  <h2 style="font-size:28px;margin:26px 0 2px">Blind held-out v2 (40 cases, never tuned against)</h2>
  ${bar('MedClash on Relate', BENCH.blind.relate, BENCH.blind.total, 'relate')}
  ${bar('Flat pairwise table', BENCH.blind.flat, BENCH.blind.total, 'flat')}
  <p style="margin:10px 0 0;font-size:24px;color:#ccfbf1;font-weight:700">0 false alarms on ${BENCH.blind.negatives} negative controls · scored as-is, coverage gaps published in eval/HELDOUT-V2.md</p>
  <div style="position:absolute;left:${80 * s}px;right:${80 * s}px;bottom:${44 * s}px;display:flex;justify-content:space-between;color:#94a3b8;font-size:19px">
    <span>${BENCH.pythonTests} Python tests · ${BENCH.webTests} web tests · Information only, not medical advice.</span><span>Built on Relate by Neo4j</span></div>
  </div>`;
}
