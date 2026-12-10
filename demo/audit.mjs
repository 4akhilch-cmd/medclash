/** Lighthouse (perf/a11y/best-practices, mobile + desktop) and axe on the production build. node audit.mjs */
import { spawn } from 'node:child_process';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const web = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'web');
const imp = (p) => import(pathToFileURL(path.join(web, 'node_modules', p)).href);
const lighthouse = (await imp('lighthouse/core/index.js')).default;
const { chromium } = await imp('playwright/index.mjs');
const AxeBuilder = (await imp('@axe-core/playwright/dist/index.mjs')).default ?? (await imp('@axe-core/playwright/dist/index.js')).default;
const PORT = 4190, DBG = 9333, URL0 = `http://127.0.0.1:${PORT}`;
const srv = spawn('npx', ['vite', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { cwd: web, stdio: 'ignore', shell: true });
const up = async () => { for (let i = 0; i < 80; i++) { try { await new Promise((r, j) => http.get(URL0, (x) => { x.resume(); r(); }).on('error', j)); return; } catch { await new Promise((r) => setTimeout(r, 250)); } } };
let b;
try {
  await up();
  b = await chromium.launch({ args: [`--remote-debugging-port=${DBG}`] });
  for (const mode of ['mobile', 'desktop']) {
    const r = await lighthouse(URL0, { port: DBG, output: 'json', logLevel: 'error', onlyCategories: ['performance', 'accessibility', 'best-practices'], formFactor: mode, screenEmulation: mode === 'mobile' ? { mobile: true, width: 390, height: 844, deviceScaleFactor: 2, disabled: false } : { mobile: false, width: 1350, height: 940, deviceScaleFactor: 1, disabled: false } });
    const c = r.lhr.categories;
    console.log(mode, 'perf', Math.round(c.performance.score * 100), 'a11y', Math.round(c.accessibility.score * 100), 'bp', Math.round(c['best-practices'].score * 100),
      'LCP', r.lhr.audits['largest-contentful-paint'].displayValue, 'TBT', r.lhr.audits['total-blocking-time'].displayValue, 'CLS', r.lhr.audits['cumulative-layout-shift'].displayValue);
    for (const cat of Object.values(c)) for (const ref of cat.auditRefs) { const a = r.lhr.audits[ref.id]; if (a.score !== null && a.score < 1 && ref.weight > 0) console.log('   <1:', cat.id, ref.id, a.score); }
  }
  for (const [vp, loc] of [[{ width: 1280, height: 800 }, 'en-US'], [{ width: 390, height: 844 }, 'en-US'], [{ width: 1280, height: 800 }, 'en-IN']]) {
    const ctx = await b.newContext({ viewport: vp, locale: loc }); const p = await ctx.newPage();
    await p.goto(URL0); await p.waitForSelector('.clash-card', { timeout: 30000 }); await p.waitForTimeout(1000);
    const res = await new AxeBuilder({ page: p }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice']).analyze();
    console.log('axe', vp.width, loc, 'violations', res.violations.length, res.violations.map((v) => `${v.id}(${v.impact})x${v.nodes.length}`).join(','));
    await ctx.close();
  }
} finally { if (b) await b.close(); srv.kill(); }
