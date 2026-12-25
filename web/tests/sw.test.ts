import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.resolve(__dirname, '../dist');
const manifestPath = path.join(distDir, 'precache-manifest.json');
const distSwPath = path.join(distDir, 'sw.js');

describe('Service Worker build-time precache manifest', () => {
  it('generates a versioned precache manifest with JS, CSS, worker graph bundle, and WASM', () => {
    expect(fs.existsSync(manifestPath), 'Run vite build before sw.test.ts').toBe(true);
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8')) as {
      version: string;
      cacheName: string;
      assets: string[];
    };

    expect(manifest.version).toMatch(/^[a-f0-9]{12}$/);
    expect(manifest.cacheName).toBe(`medclash-pwa-${manifest.version}`);
    expect(manifest.assets).toContain('/');
    expect(manifest.assets).toContain('/index.html');
    expect(manifest.assets.some((a) => /^\/assets\/index-.*\.js$/.test(a))).toBe(true);
    expect(manifest.assets.some((a) => /^\/assets\/index-.*\.css$/.test(a))).toBe(true);
    expect(manifest.assets.some((a) => /^\/assets\/relateEngine\.worker-.*\.js$/.test(a))).toBe(true);
    expect(manifest.assets.some((a) => /^\/assets\/relate_bg-.*\.wasm$/.test(a))).toBe(true);
    expect(manifest.assets.some((a) => a.startsWith('/api/'))).toBe(false);
    expect(manifest.assets.some((a) => a.startsWith('/brands-ext/'))).toBe(false);
    expect(manifest.assets).not.toContain('/sw.js');
  });

  it('stamps versioned cacheName + asset list into dist/sw.js and never caches /api/*', () => {
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8')) as {
      cacheName: string;
      assets: string[];
    };
    const sw = fs.readFileSync(distSwPath, 'utf-8');

    expect(sw).toContain(`const CACHE_NAME = "${manifest.cacheName}";`);
    expect(sw).not.toContain("medclash-pwa-dev");
    expect(sw).toContain("pathname.startsWith('/api/')");
    expect(sw).toContain('caches.delete(k)');
    for (const asset of manifest.assets) {
      expect(sw).toContain(JSON.stringify(asset));
    }
  });
});
