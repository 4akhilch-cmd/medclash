import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');

function medclashAssetsPlugin(): Plugin {
  const virtualId = 'virtual:medclash-assets';
  const resolvedVirtualId = '\0' + virtualId;

  const queryNames = [
    'duplicate_ingredient',
    'same_class',
    'enzyme_clash',
    'direct_interaction',
    'blocked_escape',
    'high_risk_cabinet',
    'food_interaction',
    'spacing',
    'timetable',
    'safer_swap',
    'find_brand',
    'find_brand_hybrid',
    'household_cabinet',
  ];

  return {
    name: 'medclash-assets',
    resolveId(id) {
      if (id === virtualId) return resolvedVirtualId;
      return null;
    },
    load(id) {
      if (id !== resolvedVirtualId) return null;

      const exportCypherPath = path.join(repoRoot, 'data', 'export', 'medclash.cypher');
      const exportStatsPath = path.join(repoRoot, 'data', 'export', 'stats.json');
      const queriesDir = path.join(repoRoot, 'queries');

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

      const loadPack = (code: 'in' | 'us') => {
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
        return {
          cypher: packExists ? fs.readFileSync(packCypherPath, 'utf-8') : cypherText,
          source: packExists ? `data/export/packs/${code}/medclash.cypher` : cypherSource,
          stats: packStats ?? stats,
          hasRealData: packExists || hasRealData,
        };
      };

      const countryPacks = {
        in: loadPack('in'),
        us: loadPack('us'),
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
        `export const GRAPH_CYPHER = ${JSON.stringify(cypherText)};`,
        `export const EXPORT_STATS = ${JSON.stringify(stats)};`,
        `export const COUNTRY_PACKS = ${JSON.stringify(countryPacks)};`,
        `export const SHARED_QUERIES = ${JSON.stringify(queries)};`,
        `export const QUERY_SOURCES = ${JSON.stringify(querySources)};`,
      ].join('\n');
    },
  };
}

export default defineConfig({
  plugins: [react(), medclashAssetsPlugin()],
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
