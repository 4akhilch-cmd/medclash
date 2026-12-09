/**
 * Generate 3 crisp, realistic Indian medicine strip PNGs via HTML5 Canvas
 * into `../web/public/samples/` for offline OCR testing and "Try a sample".
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.resolve(__dirname, '..', 'web', 'public', 'samples');
fs.mkdirSync(outDir, { recursive: true });

const SAMPLES = [
  {
    file: 'dolo-650.png',
    brand: 'DOLO-650',
    subtitle: 'Paracetamol Tablets IP 650 mg',
    mfg: 'MICRO LABS LIMITED · 15 TABLETS',
    accent: '#0b5ed7',
    bg: '#f8fafc',
  },
  {
    file: 'sinarest.png',
    brand: 'SINAREST',
    subtitle: 'Paracetamol 500 mg + Phenylephrine 10 mg',
    mfg: 'CENTAUR PHARMACEUTICALS · COLD & FLU',
    accent: '#b91c1c',
    bg: '#fffbeb',
  },
  {
    file: 'ecosprin-75.png',
    brand: 'ECOSPRIN-75',
    subtitle: 'Aspirin Gastro-resistant Tablets IP 75 mg',
    mfg: 'USV PRIVATE LIMITED · 14 TABLETS',
    accent: '#0f766e',
    bg: '#f0fdf4',
  },
];

const browser = await chromium.launch({ channel: 'chrome', headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 900, height: 340 } });

  for (const s of SAMPLES) {
    const dataUrl = await page.evaluate((sample) => {
      const canvas = document.createElement('canvas');
      canvas.width = 900;
      canvas.height = 340;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('No 2d context');

      // Blister foil card background
      ctx.fillStyle = sample.bg;
      ctx.fillRect(0, 0, 900, 340);

      // Outer strip border
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 4;
      ctx.strokeRect(18, 18, 864, 304);

      // Left accent bar (classic Indian strip band)
      ctx.fillStyle = sample.accent;
      ctx.fillRect(18, 18, 22, 304);

      // Subtle blister perforations on top/bottom
      ctx.fillStyle = '#cbd5e1';
      for (let x = 70; x < 860; x += 48) {
        ctx.beginPath();
        ctx.arc(x, 36, 4, 0, Math.PI * 2);
        ctx.arc(x, 304, 4, 0, Math.PI * 2);
        ctx.fill();
      }

      // Main brand name (high contrast, clean sans-serif for 95%+ OCR)
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 74px Arial, Helvetica, sans-serif';
      ctx.fillText(sample.brand, 72, 146);

      // Generic composition line
      ctx.fillStyle = '#1e293b';
      ctx.font = '600 32px Arial, Helvetica, sans-serif';
      ctx.fillText(sample.subtitle, 72, 206);

      // Manufacturer & pack info
      ctx.fillStyle = '#334155';
      ctx.font = '600 22px Arial, Helvetica, sans-serif';
      ctx.fillText(sample.mfg, 72, 260);

      return canvas.toDataURL('image/png');
    }, s);

    const base64 = dataUrl.replace(/^data:image\/png;base64,/, '');
    const outPath = path.join(outDir, s.file);
    fs.writeFileSync(outPath, Buffer.from(base64, 'base64'));
    console.log(`Generated ${outPath}`);
  }
} finally {
  await browser.close();
}
