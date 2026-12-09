import { spawn } from 'node:child_process';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import lighthouse from 'lighthouse';
import { chromium } from 'playwright';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const webDir = path.resolve(__dirname, '..');
const PORT = 4175;
const DEBUG_PORT = 9223;
const BASE_URL = `http://127.0.0.1:${PORT}`;

function waitForServer(url, timeoutMs = 20000) {
  const start = Date.now();
  return new Promise((resolve, reject) => {
    const attempt = () => {
      const req = http.get(url, (res) => {
        res.resume();
        if (res.statusCode && res.statusCode < 500) resolve();
        else if (Date.now() - start > timeoutMs) reject(new Error(`Status ${res.statusCode}`));
        else setTimeout(attempt, 250);
      });
      req.on('error', () => {
        if (Date.now() - start > timeoutMs) reject(new Error(`Timeout waiting for ${url}`));
        else setTimeout(attempt, 250);
      });
    };
    attempt();
  });
}

const serverProc = spawn(
  'npx',
  ['vite', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'],
  { cwd: webDir, stdio: 'ignore', shell: true }
);

let browser;
try {
  await waitForServer(BASE_URL);
  browser = await chromium.launch({
    headless: true,
    args: [`--remote-debugging-port=${DEBUG_PORT}`, '--no-sandbox'],
  });

  const runnerResult = await lighthouse(BASE_URL, {
    port: DEBUG_PORT,
    output: 'json',
    logLevel: 'error',
    onlyCategories: ['performance', 'accessibility'],
    formFactor: 'mobile',
    screenEmulation: {
      mobile: true,
      width: 390,
      height: 844,
      deviceScaleFactor: 2,
      disabled: false,
    },
  });

  if (!runnerResult?.lhr) {
    throw new Error('Lighthouse returned no report');
  }

  const perf = Math.round((runnerResult.lhr.categories.performance.score ?? 0) * 100);
  const a11y = Math.round((runnerResult.lhr.categories.accessibility.score ?? 0) * 100);
  const fcp = runnerResult.lhr.audits['first-contentful-paint']?.displayValue;
  const lcp = runnerResult.lhr.audits['largest-contentful-paint']?.displayValue;
  const tbt = runnerResult.lhr.audits['total-blocking-time']?.displayValue;
  const cls = runnerResult.lhr.audits['cumulative-layout-shift']?.displayValue;
  const si = runnerResult.lhr.audits['speed-index']?.displayValue;

  console.log('=== Lighthouse Mobile Report ===');
  console.log(`Performance:   ${perf}`);
  console.log(`Accessibility: ${a11y}`);
  console.log(`FCP: ${fcp} | LCP: ${lcp} | TBT: ${tbt} | CLS: ${cls} | SI: ${si}`);

  const longTasks = runnerResult.lhr.audits['long-tasks']?.details?.items ?? [];
  if (longTasks.length > 0) {
    console.log(`Long tasks (${longTasks.length}):`, longTasks.slice(0, 5).map((t) => `${Math.round(t.duration)}ms (${t.url})`).join(', '));
  }

  const failedA11y = Object.values(runnerResult.lhr.audits).filter(
    (a) => a.score !== null && a.score < 1 && runnerResult.lhr.categories.accessibility.auditRefs.some((r) => r.id === a.id)
  );
  if (failedA11y.length > 0) {
    console.log('\nAccessibility audit items < 1:');
    for (const a of failedA11y) {
      console.log(`  - ${a.id}: ${a.title}`);
    }
  }

  if (perf < 90 || a11y < 90) {
    console.error(`\nFAIL: Expected Performance >= 90 and Accessibility >= 90 (got ${perf} / ${a11y})`);
    process.exitCode = 1;
  }
} finally {
  if (browser) await browser.close();
  serverProc.kill();
}
