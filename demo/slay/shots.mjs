/**
 * SLAY shot list. Every scene starts from a fresh page (India pack, Grandpa loaded) so any one scene can be
 * re-recorded alone. `setup` runs while the capture is paused; `run` is what the viewer sees.
 */

const PACK_TIMEOUT = 40000;

async function pillTitle(k) {
  return (await k.sel('enginePill').first().getAttribute('title').catch(() => '')) || '';
}

/** Switch country and wait until the engine pill reports a different graph and a clash card is shown. */
export async function switchPack(k, code, { visible = false } = {}) {
  const sel = k.sel('countrySelect');
  if ((await sel.inputValue()) === code) return;
  if (visible) {
    await k.moveTo(sel, 18);
    await k.sleep(400);
  }
  const before = await pillTitle(k);
  await sel.selectOption(code);
  await k.cut(async () => {
    await k.page.waitForFunction(({ b, css }) => {
      const t = document.querySelector(css)?.getAttribute('title') || '';
      return /nodes/.test(t) && t.split(' edges')[0] !== b.split(' edges')[0] && !!document.querySelector('.clash-card');
    }, { b: before, css: '[data-testid="storage-mode-pill"]' }, { timeout: PACK_TIMEOUT });
    await k.sleep(700);
  });
}

async function selectPerson(k, name, pause = 1200) {
  await k.tab(name).first().click();
  await k.sleep(pause);
}

async function addBySearch(k, text) {
  const input = k.sel('searchInput');
  await input.click();
  await input.fill(text);
  await k.sel('searchOption').first().waitFor({ timeout: 8000 });
  await k.sel('searchOption').first().click();
  await k.sleep(800);
}

const bar = (label, hit, total, color) => `<div style="display:flex;align-items:center;gap:18px;margin:12px 0">
  <div style="width:320px;font-size:26px;color:#cbd5e1;font-weight:700">${label}</div>
  <div style="flex:1;height:44px;border-radius:10px;background:#1e293b;overflow:hidden">
    <div style="width:${Math.max(4, Math.round((hit / total) * 100))}%;height:100%;background:${color}"></div></div>
  <div style="width:120px;text-align:right;font-size:34px;font-weight:900">${hit}/${total}</div></div>`;
const GREEN = 'linear-gradient(90deg,#10b981,#06b6d4)';

const RESULTS_CARD = `<div style="width:1500px;color:#f8fafc;font-family:system-ui,'Segoe UI',sans-serif">
  <div style="font-size:22px;color:#34d399;font-weight:800;letter-spacing:.06em">REPRODUCIBLE OFFLINE BENCHMARKS · eval/RESULTS.md</div>
  <h1 style="font-size:54px;margin:14px 0 24px;font-weight:900">Same 40 household cabinets</h1>
  ${bar('Flat pairwise table', 9, 40, 'linear-gradient(90deg,#ef4444,#f97316)')}${bar('MedClash graph', 40, 40, GREEN)}
  <h2 style="font-size:34px;margin:36px 0 8px">Blind set, written after the build</h2>
  ${bar('MedClash graph', 24, 40, GREEN)}
  <p style="font-size:28px;color:#ccfbf1;font-weight:700;margin:14px 0 0">0 false alarms on 6 negative controls · misses published in eval/HELDOUT-V2.md</p></div>`;

const END_CARD = `<div style="text-align:center;color:#f8fafc;font-family:system-ui,'Segoe UI',sans-serif;padding:0 120px">
  <div style="font-size:32px;color:#34d399;font-weight:800;letter-spacing:.08em">MEDCLASH</div>
  <h1 style="font-size:80px;line-height:1.1;margin:26px 0 22px;font-weight:900">Catch the double dose<br>before it happens.</h1>
  <p style="font-size:46px;color:#5eead4;margin:0;font-weight:800">medclash.vercel.app</p>
  <p style="font-size:28px;color:#cbd5e1;margin:22px 0 0">AI proposes, the graph proves · runs in your browser · no account</p>
  <p style="font-size:28px;color:#fbbf24;margin-top:40px;font-weight:700">Information only, not medical advice. Talk to your pharmacist.</p></div>`;

export const SHOTS = {
  danger: {
    setup: (k) => selectPerson(k, 'Mom'),
    run: async (k) => {
      const total = k.sel('clashCard').first().getByText(/4,100\s*mg/).first();
      await k.step('push in on 4,100 mg', () => k.punch(total, 1.45), 'clashCard');
      await k.sleep(4000);
      await k.step('pull back', () => k.punch(total, 1), 'clashCard');
    },
  },
  intro: {
    setup: (k) => selectPerson(k, 'Mom'),
    run: async (k) => {
      await k.step('hover the 40/40 result', () => k.moveTo(k.sel('heroProof'), 20), 'heroProof');
      await k.sleep(2200);
      await k.step('play the path', () => k.playFirstPath(3200), 'playPath');
    },
  },
  ai: {
    setup: (k) => selectPerson(k, 'Mom'),
    run: async (k, def) => {
      await k.step('ask for the AI second opinion', () => k.click(k.sel('aiOpinionBtn'), 1200), 'aiOpinionBtn');
      await k.step('wait for the reconciled verdict', () => k.cut(() => k.sel('aiAgree').first().waitFor({ timeout: 60000 })), 'aiAgree');
      k.caption(def.tag, def.caption2);
      await k.step('point at the agreement', () => k.moveTo(k.sel('aiAgree'), 18), 'aiAgree');
      await k.sleep(3500);
    },
  },
  us: {
    run: async (k) => {
      await k.step('switch to the US pack', () => switchPack(k, 'us', { visible: true }), 'countrySelect');
      await k.step('open Mom', () => k.click(k.tab('Mom'), 900), 'householdTab');
      await k.step('play the path', () => k.playFirstPath(2600), 'playPath');
    },
  },
  scan: {
    setup: (k) => selectPerson(k, 'Custom', 600),
    run: async (k) => {
      await k.step('open the scanner', () => k.click(k.sel('scanBtn'), 400), 'scanBtn');
      await k.step('pick the Sinarest strip', () => k.click(k.sel('sampleStrip'), 900), 'sampleStrip');
      await k.step('OCR match', () => k.cut(() => k.sel('ocrMatch').first().waitFor({ timeout: 40000 })), 'ocrMatch');
      await k.sleep(1800);
      await k.step('add to cabinet', () => k.click(k.sel('ocrConfirm'), 900), 'ocrConfirm');
    },
  },
  typo: {
    setup: async (k) => {
      await selectPerson(k, 'Custom', 600);
      await addBySearch(k, 'Sinarest');
    },
    run: async (k) => {
      await k.step('type the spoken name', async () => {
        await k.click(k.sel('searchInput'), 200);
        await k.page.keyboard.type('dolo six fifty', { delay: 85 });
        await k.sel('searchOption').first().waitFor({ timeout: 8000 });
      }, 'searchInput');
      await k.sleep(1400);
      await k.step('pick Dolo 650', () => k.click(k.sel('searchOption').first(), 900), 'searchOption');
      await k.step('show the clash', () => k.moveTo(k.sel('clashCard').first().locator('h2, h3').first(), 18), 'clashCard');
      await k.sleep(1800);
    },
  },
  swap: {
    run: async (k, def) => {
      await k.step('open Dad', () => k.click(k.tab('Dad'), 900), 'householdTab');
      await k.step('apply the proven swap', async () => {
        await k.moveTo(k.sel('swapApply'), 18);
        await k.sleep(1600);
        await k.click(k.sel('swapApply').first(), 2600);
      }, 'swapApply');
      await k.scrollTop();
      k.caption(def.tag, def.caption2);
      await k.step('open Grandpa', () => k.click(k.tab('Grandpa'), 900), 'householdTab');
      await k.step('show the refusal', () => k.moveTo(k.sel('swapRefusal'), 18), 'swapRefusal');
      await k.sleep(2500);
    },
  },
  ask: {
    run: async (k) => {
      await k.step('open the assistant', () => k.click(k.sel('askBtn'), 500), 'askBtn');
      await k.step('type the question', async () => {
        await k.click(k.sel('askInput'), 150);
        await k.page.keyboard.type('Can Grandpa take Brufen for knee pain?', { delay: 38 });
      }, 'askInput');
      await k.step('submit', () => k.click(k.sel('askSubmit'), 300), 'askSubmit');
      await k.step('show the answer', async () => {
        await k.sel('askAnswer').first().waitFor({ timeout: 10000 });
        await k.moveTo(k.sel('askAnswer').first(), 16);
      }, 'askAnswer');
      await k.sleep(2200);
    },
  },
  lang: {
    run: async (k) => {
      const lang = k.sel('langSelect');
      await k.step('switch to Hindi', async () => {
        await k.moveTo(lang, 18);
        await lang.selectOption('hi');
      }, 'langSelect');
      await k.sleep(1500);
      const elder = k.page.locator('label', { has: k.sel('elderToggle') });
      await k.step('large text', () => k.click(elder, 1400), 'elderToggle');
      await k.step('flash Telugu', async () => {
        await lang.selectOption('te');
        await k.sleep(1500);
        await lang.selectOption('hi');
      }, 'langSelect');
      await k.step('open the doctor sheet', () => k.click(k.sel('doctorSheetBtn'), 1200), 'doctorSheetBtn');
      await k.page.mouse.wheel(0, 300);
      await k.sleep(1200);
    },
  },
  limits: {
    run: async (k) => {
      const notes = k.sel('scopeNotes');
      await k.step('open the scope notes', () => k.click(notes.locator('summary'), 900), 'scopeNotes');
      await k.step('point at the limits', () => k.moveTo(notes.locator('li', { hasText: 'Adult label doses only' }), 18), 'scopeNotes');
      await k.sleep(3000);
      await k.step('point at coverage', () => k.moveTo(notes.locator('li', { hasText: 'not checked' }), 18), 'scopeNotes');
      await k.sleep(2000);
    },
  },
  evidence: {
    run: async (k, def) => {
      await k.step('under the hood', () => k.click(k.sel('hoodBtn'), 1500), 'hoodBtn');
      await k.step('open the playground', async () => {
        await k.click(k.sel('playgroundOpen'), 500);
        await k.sel('playgroundModal').first().waitFor({ timeout: 10000 });
      }, 'playgroundOpen');
      await k.step('run a read-only query', () => k.click(k.sel('playgroundRun'), 2000), 'playgroundRun');
      await k.step('try a write', async () => {
        await k.sel('playgroundInput').fill("CREATE (:Brand {key:'x'})");
        await k.click(k.sel('playgroundRun'), 2200);
      }, 'playgroundInput');
      k.caption(def.tag, def.caption2);
      await k.overlay(RESULTS_CARD, 'slay-results-card');
      await k.sleep(5000);
    },
  },
  close: {
    setup: (k) => k.overlay(END_CARD, 'slay-end-card'),
    run: (k) => k.sleep(1500),
  },
};
