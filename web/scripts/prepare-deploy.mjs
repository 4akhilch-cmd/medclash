// Assembles a ready-to-upload folder from dist/ and api/. It writes files only; it never deploys.
// Usage: node scripts/prepare-deploy.mjs <target-dir>   (run "npm run build" first; the target must be new or empty)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const webDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const distDir = path.join(webDir, 'dist');
const FUNCTIONS = ['second-opinion', 'read-photo', 'read-dish', 'read-note'];

function fail(message) {
  console.error(message);
  process.exit(1);
}

/** Same headers as the source config; no build step, and the page fallback leaves /api alone. */
function deployConfig() {
  const source = JSON.parse(fs.readFileSync(path.join(webDir, 'vercel.json'), 'utf-8'));
  return {
    buildCommand: '',
    outputDirectory: '.',
    framework: null,
    functions: Object.fromEntries(FUNCTIONS.map((f) => [`api/${f}.js`, source.functions[`api/${f}.ts`]])),
    headers: source.headers,
    rewrites: source.rewrites,
  };
}

/** One dependency-free ES module per function, so the host has no TypeScript or import paths to resolve. */
async function bundleFunction(target, name) {
  await build({
    configFile: false,
    root: webDir,
    logLevel: 'warn',
    publicDir: false,
    build: {
      ssr: path.join(webDir, 'api', `${name}.ts`),
      outDir: path.join(target, 'api'),
      emptyOutDir: false,
      target: 'node22',
      minify: false,
      rollupOptions: { output: { entryFileNames: `${name}.js` } },
    },
  });
}

const [arg] = process.argv.slice(2);
if (!arg) fail('Usage: node scripts/prepare-deploy.mjs <target-dir>');
const target = path.resolve(arg);
if (!fs.existsSync(path.join(distDir, 'index.html'))) fail('dist/ is missing. Run "npm run build" first.');
if (fs.existsSync(target) && fs.readdirSync(target).length > 0) fail(`${target} is not empty. Choose a new folder.`);

fs.cpSync(distDir, target, { recursive: true });
for (const name of FUNCTIONS) await bundleFunction(target, name);
const writeJson = (name, value) => fs.writeFileSync(path.join(target, name), `${JSON.stringify(value, null, 2)}\n`);
writeJson('vercel.json', deployConfig());
writeJson('package.json', { name: 'medclash-deploy', private: true, type: 'module' });
console.log(`Ready: ${target}`);
