// Draws every synthetic strip image used by the scanner: the in-app samples and the benchmark set.
// Run with: node scripts/make-scan-samples.mjs   (the images are committed, so tests never need to redraw them)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const webDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const samplesDir = path.join(webDir, 'public', 'samples');
const benchmarkDir = path.join(webDir, 'tests', 'fixtures', 'scan');
const W = 900;
const H = 420;

const escape = (s) => s.replaceAll('&', '&amp;');

/** Fine foil hatching plus a row of blister pockets, so the image reads as a strip and not a web banner. */
function foil() {
  const pockets = Array.from({ length: 6 }, (_, i) => {
    const x = 95 + i * 142;
    return `<ellipse cx="${x}" cy="352" rx="54" ry="34" fill="url(#pocket)" stroke="#a5afba" stroke-width="2"/>
      <ellipse cx="${x - 14}" cy="340" rx="20" ry="8" fill="#ffffff" opacity="0.75"/>`;
  });
  return `<rect width="${W}" height="${H}" fill="url(#foil)"/>
    <rect width="${W}" height="${H}" fill="url(#hatch)"/>${pockets.join('')}`;
}

const DEFS = `<defs>
  <linearGradient id="foil" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#e9edf1"/><stop offset="0.5" stop-color="#d3dae1"/><stop offset="1" stop-color="#eef1f4"/>
  </linearGradient>
  <radialGradient id="pocket"><stop offset="0" stop-color="#f7f9fb"/><stop offset="1" stop-color="#c3ccd5"/></radialGradient>
  <pattern id="hatch" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
    <line x1="0" y1="0" x2="0" y2="9" stroke="#bcc6cf" stroke-width="1" opacity="0.55"/>
  </pattern>
  <radialGradient id="glare"><stop offset="0" stop-color="#fff"/><stop offset="0.62" stop-color="#fff" stop-opacity="0.97"/>
    <stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
</defs>`;

/** `glare` is an optional [cx, cy, rx, ry] hotspot in image pixels. */
function stripSvg({ name, strength = '', line2, accent = '#0b57c4', dark = false, glare }) {
  const panel = dark ? accent : '#ffffff';
  const ink = dark ? '#ffffff' : '#10182b';
  const size = name.length + strength.length > 18 ? 58 : 82;
  const spot = glare
    ? `<ellipse cx="${glare[0]}" cy="${glare[1]}" rx="${glare[2]}" ry="${glare[3]}" fill="url(#glare)"/>`
    : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${DEFS}${foil()}
    <rect x="28" y="28" width="${W - 56}" height="262" rx="10" fill="${panel}"/>
    <rect x="28" y="28" width="16" height="262" fill="${accent}"/>
    <g font-family="Arial, Helvetica, sans-serif" fill="${ink}">
      <text x="74" y="142" font-size="${size}" font-weight="700">${escape(name)}${escape(strength)}</text>
      <text x="74" y="204" font-size="34" font-weight="600">${escape(line2)}</text>
      <text x="74" y="258" font-size="22" opacity="0.75">Sample image, not a real pack</text>
    </g>${spot}</svg>`;
}

const APP_SAMPLES = {
  'dolo-650': { name: 'DOLO', strength: '-650', line2: 'Paracetamol Tablets IP 650 mg' },
  'ecosprin-75': { name: 'ECOSPRIN', strength: '-75', line2: 'Aspirin Tablets IP 75 mg', accent: '#0f766e' },
  sinarest: { name: 'SINAREST', line2: 'Paracetamol 500 mg + Phenylephrine 10 mg', accent: '#b91c1c' },
  'ecosprin-glare': {
    name: 'ECOSPRIN', strength: '-75', line2: 'Aspirin Tablets IP', accent: '#0f766e', glare: [585, 155, 165, 125],
  },
  'tylenol-500': { name: 'TYLENOL Extra Strength', line2: 'Acetaminophen 500 mg Caplets', accent: '#dc2626' },
  nyquil: { name: 'NyQuil Severe Cold & Flu', line2: 'Acetaminophen 325 mg + Dextromethorphan', accent: '#15803d' },
  'plavix-75': { name: 'PLAVIX', strength: ' 75 mg', line2: 'Clopidogrel Tablets USP', accent: '#1d4ed8' },
  'eliquis-glare': {
    name: 'ELIQUIS', strength: ' 2.5 mg', line2: 'Apixaban Tablets', accent: '#9a3412', glare: [570, 130, 160, 110],
  },
};

/** `truth` is the catalogue key, or null when the printed medicine is not in the catalogue. */
const BENCHMARK_PACKS = [
  { id: 'dolo-650', pack: 'in', truth: 'dolo650', name: 'DOLO', strength: '-650', line2: 'Paracetamol Tablets IP 650 mg' },
  { id: 'ecosprin-75', pack: 'in', truth: 'ecosprin75', name: 'ECOSPRIN', strength: '-75', line2: 'Aspirin Tablets IP 75 mg' },
  { id: 'ecosprin-150', pack: 'in', truth: 'ecosprin150', name: 'ECOSPRIN', strength: ' 150', line2: 'Aspirin Tablets IP', dark: true },
  { id: 'ecosprin-av-75', pack: 'in', truth: 'ecosprin-av75', name: 'ECOSPRIN-AV', strength: ' 75', line2: 'Aspirin and Atorvastatin Capsules' },
  { id: 'telma-40', pack: 'in', truth: 'telma40', name: 'TELMA', strength: ' 40', line2: 'Telmisartan Tablets IP 40 mg', accent: '#7c2d12' },
  { id: 'telma-h', pack: 'in', truth: 'telma-h', name: 'TELMA-H', line2: 'Telmisartan and Hydrochlorothiazide Tablets' },
  { id: 'brufen-400', pack: 'in', truth: 'brufen400', name: 'BRUFEN', strength: ' 400', line2: 'Ibuprofen Tablets IP 400 mg', accent: '#be185d', dark: true },
  { id: 'glycomet-500', pack: 'in', truth: 'glycomet500', name: 'GLYCOMET', strength: ' 500', line2: 'Metformin Hydrochloride Tablets IP' },
  { id: 'sinarest', pack: 'in', truth: 'sinarest', name: 'SINAREST', line2: 'Paracetamol 500 mg + Phenylephrine 10 mg' },
  { id: 'amlong-5', pack: 'in', truth: 'amlong5', name: 'AMLONG', strength: ' 5', line2: 'Amlodipine Tablets IP 5 mg' },
  { id: 'plavix-75', pack: 'us', truth: 'plavix75', name: 'PLAVIX', strength: ' 75 mg', line2: 'Clopidogrel Tablets USP' },
  { id: 'eliquis-2.5', pack: 'us', truth: 'eliquis25', name: 'ELIQUIS', strength: ' 2.5 mg', line2: 'Apixaban Tablets', accent: '#9a3412' },
  { id: 'unlisted-dolo-500', pack: 'in', truth: null, name: 'DOLO', strength: '-500', line2: 'Paracetamol Tablets IP 500 mg' },
  { id: 'unlisted-telma-80', pack: 'in', truth: null, name: 'TELMA', strength: ' 80', line2: 'Telmisartan Tablets IP 80 mg' },
  { id: 'unlisted-combiflam-plus', pack: 'in', truth: null, name: 'COMBIFLAM', strength: ' PLUS', line2: 'Ibuprofen and Paracetamol Tablets' },
  { id: 'unlisted-ecosprin-gold', pack: 'in', truth: null, name: 'ECOSPRIN', strength: ' GOLD 75', line2: 'Aspirin Capsules', dark: true },
];

/** Deterministic grain, so redrawing the set gives the same pixels. */
function grain(amplitude) {
  let seed = 7;
  const data = Buffer.alloc(W * H * 4);
  for (let i = 0; i < W * H; i++) {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    data.fill(seed % 256, i * 4, i * 4 + 3);
    data[i * 4 + 3] = amplitude;
  }
  return { input: data, raw: { width: W, height: H, channels: 4 } };
}

const render = (spec) => sharp(Buffer.from(stripSvg(spec)));

const CONDITIONS = {
  clean: async (spec) => render(spec),
  blur: async (spec) => render(spec).blur(4.5),
  rotated: async (spec) => render(spec).rotate(9, { background: '#4b5563' }),
  glare: async (spec) => render({ ...spec, glare: [430, 110, 120, 80] }),
  'low-contrast': async (spec) => render(spec).linear(0.13, 150),
  'dim-noisy': async (spec) => sharp(await render(spec).composite([grain(150)]).png().toBuffer()).linear(0.45, 10).blur(1.2),
};

async function main() {
  fs.mkdirSync(benchmarkDir, { recursive: true });
  for (const [id, spec] of Object.entries(APP_SAMPLES)) {
    await render(spec).png({ palette: true, quality: 90 }).toFile(path.join(samplesDir, `${id}.png`));
  }
  const labels = [];
  for (const spec of BENCHMARK_PACKS) {
    for (const [condition, draw] of Object.entries(CONDITIONS)) {
      const file = `${spec.id}--${condition}.jpg`;
      const image = await draw(spec);
      await image.jpeg({ quality: 72 }).toFile(path.join(benchmarkDir, file));
      labels.push({ file, condition, pack: spec.pack, truth: spec.truth });
    }
  }
  fs.writeFileSync(path.join(benchmarkDir, 'labels.json'), `${JSON.stringify(labels, null, 1)}\n`);
  console.log(`${Object.keys(APP_SAMPLES).length} app samples, ${labels.length} benchmark images`);
}

await main();
