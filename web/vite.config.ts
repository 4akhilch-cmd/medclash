import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');
const rawWasmPath = path.join(__dirname, 'node_modules', '@relate', 'relate-wasm', 'relate_bg.wasm');
const rawWasmBytes = fs.existsSync(rawWasmPath) ? fs.statSync(rawWasmPath).size : 0;

const BRAND_VEC_RE =
  /^(CREATE \(:Brand \{key: ('(?:[^'\\]|\\.)*').*), vec: (vector\(\[[^\]]*\], 64, FLOAT32\))(.*)$/;

function splitPackForBrowser(cypherText: string): { seed: string; vec: string } {
  const seedLines: string[] = [];
  const vecRows: string[] = [];
  for (const line of cypherText.split(/\r?\n/)) {
    const m = BRAND_VEC_RE.exec(line.trim());
    if (m) {
      vecRows.push(`{k: ${m[2]}, v: ${m[3]}}`);
      seedLines.push(`${m[1]}${m[4]}`);
    } else {
      seedLines.push(line);
    }
  }
  const vecStmts: string[] = [];
  for (let i = 0; i < vecRows.length; i += 400) {
    vecStmts.push(
      `UNWIND [${vecRows.slice(i, i + 400).join(', ')}] AS row MATCH (b:Brand {key: row.k}) SET b.vec = row.v;`
    );
  }
  return { seed: seedLines.join('\n'), vec: vecStmts.join('\n') };
}

function readPackData(code: 'in' | 'us', fallbackCypher: string, fallbackSource: string, fallbackStats: Record<string, unknown> | null, fallbackHasReal: boolean) {
  const packCypherPath = path.join(repoRoot, 'data', 'export', 'packs', code, 'medclash.cypher');
  const packStatsPath = path.join(repoRoot, 'data', 'export', 'packs', code, 'stats.json');
  const packExists = fs.existsSync(packCypherPath);
  let packStats: Record<string, unknown> | null = null;
  if (fs.existsSync(packStatsPath)) {
    try {
      packStats = JSON.parse(fs.readFileSync(packStatsPath, 'utf-8'));
    } catch {
      packStats = null;
    }
  }
  const cypher = packExists ? fs.readFileSync(packCypherPath, 'utf-8') : fallbackCypher;
  const split = splitPackForBrowser(cypher);
  return {
    cypher,
    seed: split.seed,
    vec: split.vec,
    source: packExists ? `data/export/packs/${code}/medclash.cypher` : fallbackSource,
    stats: packStats ?? fallbackStats,
    hasRealData: packExists || fallbackHasReal,
  };
}

function medclashAssetsPlugin(): Plugin {
  const virtualId = 'virtual:medclash-assets';
  const resolvedVirtualId = '\0' + virtualId;
  const isVitest = Boolean(process.env.VITEST);
  let cachedPacks: Record<'in' | 'us', ReturnType<typeof readPackData>> | null = null;

  const queryNames = [
    'duplicate_ingredient',
    'same_class',
    'enzyme_clash',
    'direct_interaction',
    'blocked_escape',
    'high_risk_cabinet',
    'triple_risk',
    'brain_load',
    'nutrient_total',
    'food_interaction',
    'spacing',
    'timetable',
    'safer_swap',
    'find_brand',
    'find_brand_hybrid',
    'household_cabinet',
  ];

  const loadAll = () => {
    const exportCypherPath = path.join(repoRoot, 'data', 'export', 'medclash.cypher');
    const exportStatsPath = path.join(repoRoot, 'data', 'export', 'stats.json');
    const hasRealData = fs.existsSync(exportCypherPath);
    const cypherSource = hasRealData ? 'data/export/medclash.cypher' : 'web/src/fixture.cypher';
    const cypherText = hasRealData
      ? fs.readFileSync(exportCypherPath, 'utf-8')
      : fs.readFileSync(path.join(__dirname, 'src', 'fixture.cypher'), 'utf-8');
    let stats: Record<string, unknown> | null = null;
    if (fs.existsSync(exportStatsPath)) {
      try {
        stats = JSON.parse(fs.readFileSync(exportStatsPath, 'utf-8'));
      } catch {
        stats = null;
      }
    }
    cachedPacks = {
      in: readPackData('in', cypherText, cypherSource, stats, hasRealData),
      us: readPackData('us', cypherText, cypherSource, stats, hasRealData),
    };
    return { hasRealData, cypherSource, cypherText, stats, packs: cachedPacks };
  };

  return {
    name: 'medclash-assets',
    resolveId(id) {
      if (id === virtualId) return resolvedVirtualId;
      return null;
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.url === '/llm-baseline.json') {
          const evalBaseline = path.join(repoRoot, 'eval', 'llm_baseline.json');
          if (fs.existsSync(evalBaseline)) {
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.end(fs.readFileSync(evalBaseline, 'utf-8'));
            return;
          }
        }
        const m = /^\/packs\/(in|us)-(seed|vec)\.txt$/.exec(req.url ?? '');
        if (!m) return next();
        const packs = cachedPacks ?? loadAll().packs;
        const body = m[2] === 'seed' ? packs[m[1] as 'in' | 'us'].seed : packs[m[1] as 'in' | 'us'].vec;
        res.setHeader('Content-Type', 'text/plain; charset=utf-8');
        res.end(body);
      });
    },
    writeBundle() {
      if (isVitest) return;
      const distDir = path.join(__dirname, 'dist');
      if (!fs.existsSync(distDir)) return;
      const evalBaseline = path.join(repoRoot, 'eval', 'llm_baseline.json');
      if (fs.existsSync(evalBaseline)) {
        fs.copyFileSync(evalBaseline, path.join(distDir, 'llm-baseline.json'));
      }
      const packs = cachedPacks ?? loadAll().packs;
      const packsDir = path.join(distDir, 'packs');
      fs.mkdirSync(packsDir, { recursive: true });
      for (const code of ['in', 'us'] as const) {
        fs.writeFileSync(path.join(packsDir, `${code}-seed.txt`), packs[code].seed);
        fs.writeFileSync(path.join(packsDir, `${code}-vec.txt`), packs[code].vec);
      }
    },
    load(id) {
      if (id !== resolvedVirtualId) return null;

      const queriesDir = path.join(repoRoot, 'queries');
      const { hasRealData, cypherSource, cypherText, stats, packs } = loadAll();

      const countryPacks = {
        in: {
          cypher: isVitest ? packs.in.cypher : '',
          seedUrl: '/packs/in-seed.txt',
          vecUrl: '/packs/in-vec.txt',
          source: packs.in.source,
          stats: packs.in.stats,
          hasRealData: packs.in.hasRealData,
        },
        us: {
          cypher: isVitest ? packs.us.cypher : '',
          seedUrl: '/packs/us-seed.txt',
          vecUrl: '/packs/us-vec.txt',
          source: packs.us.source,
          stats: packs.us.stats,
          hasRealData: packs.us.hasRealData,
        },
      };

      const queries: Record<string, string> = {};
      const querySources: Record<string, string> = {};
      for (const name of queryNames) {
        const qPath = path.join(queriesDir, `${name}.cypher`);
        if (fs.existsSync(qPath)) {
          queries[name] = fs.readFileSync(qPath, 'utf-8');
          querySources[name] = `queries/${name}.cypher`;
        }
      }

      return [
        `export const HAS_REAL_DATA = ${JSON.stringify(hasRealData)};`,
        `export const CYPHER_SOURCE = ${JSON.stringify(cypherSource)};`,
        `export const GRAPH_CYPHER = ${JSON.stringify(isVitest ? cypherText : '')};`,
        `export const EXPORT_STATS = ${JSON.stringify(stats)};`,
        `export const COUNTRY_PACKS = ${JSON.stringify(countryPacks)};`,
        `export const SHARED_QUERIES = ${JSON.stringify(queries)};`,
        `export const QUERY_SOURCES = ${JSON.stringify(querySources)};`,
      ].join('\n');
    },
  };
}

function collectPrecacheFiles(dir: string, root: string, out: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    const rel = path.relative(root, full).split(path.sep).join('/');
    if (entry.isDirectory()) {
      if (rel === 'tessdata' || rel === 'api' || rel === 'brands-ext') continue;
      collectPrecacheFiles(full, root, out);
      continue;
    }
    if (rel === 'sw.js' || rel === 'precache-manifest.json' || rel.endsWith('.map') || rel.endsWith('.br')) continue;
    // The social preview image is only for link previews, never needed offline.
    if (rel === 'og-image.png') continue;
    out.push(`/${rel}`);
  }
  return out;
}

function writeBrotliCopy(filePath: string): void {
  if (!fs.existsSync(filePath)) return;
  const raw = fs.readFileSync(filePath);
  const br = zlib.brotliCompressSync(raw, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 9 } });
  fs.writeFileSync(`${filePath}.br`, br);
}

function precacheManifestPlugin(): Plugin {
  const distDir = path.join(__dirname, 'dist');
  const cacheNameMarker = "const CACHE_NAME = 'medclash-pwa-dev';";
  const assetsMarker =
    "const PRECACHE_ASSETS = ['/', '/index.html', '/favicon.svg', '/manifest.webmanifest'];";

  return {
    name: 'medclash-precache-manifest',
    apply: 'build',
    closeBundle() {
      const indexPath = path.join(distDir, 'index.html');
      const assetsDir = path.join(distDir, 'assets');
      if (fs.existsSync(indexPath) && fs.existsSync(assetsDir)) {
        const wasmFile = fs.readdirSync(assetsDir).find((f) => /^relate_bg-.*\.wasm$/.test(f));
        if (wasmFile) {
          writeBrotliCopy(path.join(assetsDir, wasmFile));
          const tag = `<link rel="preload" href="/assets/${wasmFile}" as="fetch" crossorigin fetchpriority="high" />`;
          const html = fs.readFileSync(indexPath, 'utf-8');
          if (!html.includes(`/assets/${wasmFile}`)) {
            fs.writeFileSync(indexPath, html.replace('</head>', `    ${tag}\n  </head>`));
          }
        }
      }
      for (const code of ['us', 'in'] as const) {
        writeBrotliCopy(path.join(distDir, 'packs', `${code}-seed.txt`));
      }

      const swPath = path.join(distDir, 'sw.js');
      if (!fs.existsSync(swPath)) return;

      const files = collectPrecacheFiles(distDir, distDir).sort();
      const hash = crypto.createHash('sha256');
      for (const urlPath of files) {
        hash.update(urlPath);
        hash.update(fs.readFileSync(path.join(distDir, urlPath.slice(1))));
      }
      const version = hash.digest('hex').slice(0, 12);
      const cacheName = `medclash-pwa-${version}`;
      const assets = ['/', ...files];

      fs.writeFileSync(
        path.join(distDir, 'precache-manifest.json'),
        `${JSON.stringify({ version, cacheName, assets }, null, 2)}\n`
      );

      const swSource = fs.readFileSync(swPath, 'utf-8');
      if (!swSource.includes(cacheNameMarker) || !swSource.includes(assetsMarker)) {
        throw new Error('sw.js is missing precache injection markers');
      }
      const stamped = swSource
        .replace(cacheNameMarker, `const CACHE_NAME = ${JSON.stringify(cacheName)};`)
        .replace(assetsMarker, `const PRECACHE_ASSETS = ${JSON.stringify(assets, null, 2)};`);
      fs.writeFileSync(swPath, stamped);
    },
  };
}

function brotliPreviewPlugin(): Plugin {
  const distDir = path.join(__dirname, 'dist');
  return {
    name: 'medclash-brotli-preview',
    configurePreviewServer(server) {
      server.middlewares.use((req, res, next) => {
        const urlPath = (req.url ?? '').split('?')[0] ?? '';
        const accept = String(req.headers['accept-encoding'] ?? '');
        if (!accept.includes('br') || (!urlPath.endsWith('.wasm') && !urlPath.endsWith('-seed.txt'))) return next();
        const brFile = path.join(distDir, `${urlPath.slice(1)}.br`);
        if (!fs.existsSync(brFile)) return next();
        res.setHeader('Content-Encoding', 'br');
        res.setHeader('Vary', 'Accept-Encoding');
        res.setHeader('Content-Type', urlPath.endsWith('.wasm') ? 'application/wasm' : 'text/plain; charset=utf-8');
        if (urlPath.endsWith('.wasm')) res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        const body = fs.readFileSync(brFile);
        res.setHeader('Content-Length', String(body.length));
        res.end(body);
      });
    },
  };
}

export default defineConfig({
  define: {
    __MEDCLASH_WASM_RAW_BYTES__: JSON.stringify(rawWasmBytes),
  },
  plugins: [react(), medclashAssetsPlugin(), precacheManifestPlugin(), brotliPreviewPlugin()],
  worker: {
    format: 'es',
    plugins: () => [medclashAssetsPlugin()],
  },
  server: {
    headers: {
      'Cross-Origin-Opener-Policy': 'same-origin',
      'Cross-Origin-Embedder-Policy': 'credentialless',
    },
  },
  preview: {
    headers: {
      'Cross-Origin-Opener-Policy': 'same-origin',
      'Cross-Origin-Embedder-Policy': 'credentialless',
    },
  },
  optimizeDeps: {
    exclude: ['@relate/relate-wasm'],
  },
  assetsInclude: ['**/*.wasm', '**/*.cypher'],
  build: {
    target: 'es2022',
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/cytoscape')) return 'cytoscape';
          if (id.includes('node_modules/lucide-react')) return 'lucide';
          if (
            id.includes('node_modules/react/') ||
            id.includes('node_modules/react-dom/') ||
            id.includes('node_modules/scheduler/')
          ) {
            return 'react-vendor';
          }
          return undefined;
        },
      },
    },
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
});
