/**
 * Private static server for the SLAY recorder: copies a built web/dist into demo/out/slay-dist/ first, so a
 * rebuild of web/dist by anyone else cannot change files under the recording. Same headers as vercel.json.
 */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.wasm': 'application/wasm',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
};

/** Copy `distDir` to `privateDir` (replacing an older private copy) and return the copy's path. */
export function snapshotDist(distDir, privateDir) {
  if (!fs.existsSync(path.join(distDir, 'index.html'))) throw new Error(`No index.html in ${distDir}: build web/ first`);
  fs.rmSync(privateDir, { recursive: true, force: true });
  fs.cpSync(distDir, privateDir, { recursive: true });
  return privateDir;
}

/** Serve `root` on 127.0.0.1:port with SPA fallback and cross-origin isolation headers. */
export function serveStatic(root, port) {
  const server = http.createServer((req, res) => {
    const urlPath = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    let file = path.join(root, path.normalize(urlPath).replace(/^([/\\])+/, ''));
    if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(root, 'index.html');
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream',
      'Cross-Origin-Opener-Policy': 'same-origin',
      'Cross-Origin-Embedder-Policy': 'require-corp',
      'Cache-Control': 'no-store',
    });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', () => resolve(server));
  });
}
