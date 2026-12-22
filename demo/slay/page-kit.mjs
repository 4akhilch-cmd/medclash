/**
 * Page helpers for one recorded scene: selectors from slay-narration.json, a smooth visible cursor,
 * caption events (rendered later into a band BELOW the app, so they never cover a clash card),
 * cuts (hidden dead time) and a failure list that names the scene, step and selector.
 */
const sleep = (ms) => new Promise((r) => setTimeout(r, Math.max(0, ms)));

export function makeKit({ page, cap, selectors, sceneId, failures }) {
  const captions = [];
  const kit = {
    page,
    sleep,
    sel(name) {
      const css = selectors[name];
      if (!css) throw new Error(`no selector named "${name}" in slay-narration.json`);
      return page.locator(css);
    },
    async has(name) {
      return (await kit.sel(name).count().catch(() => 0)) > 0;
    },
    caption(tag, text) {
      captions.push({ t: cap.clock(), tag, text });
    },
    captions,
    async cut(fn) {
      const wasRunning = cap.running();
      cap.pause();
      try {
        return await fn();
      } finally {
        if (wasRunning) cap.resume();
      }
    },
    /** Run one named step; a failure is recorded with its selector and the scene goes on. */
    async step(label, fn, selectorName) {
      try {
        return await fn();
      } catch (e) {
        const msg = String(e.message || e).split('\n')[0];
        failures.push({ scene: sceneId, step: label, selector: selectorName ? selectors[selectorName] : '', error: msg });
        console.warn(`  ! ${sceneId} / ${label}: ${msg}`);
        return undefined;
      }
    },
    async moveTo(locator, steps = 16) {
      await locator.first().evaluate((el) => {
        const r = el.getBoundingClientRect();
        if (r.top < 40 || r.bottom > window.innerHeight - 20) el.scrollIntoView({ block: 'center' });
      });
      await sleep(200);
      const box = await locator.first().boundingBox();
      if (!box) throw new Error('element has no box (hidden?)');
      const pt = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
      await page.mouse.move(pt.x, pt.y, { steps });
      return pt;
    },
    async click(locator, pauseAfterMs = 250) {
      const pt = await kit.moveTo(locator);
      await sleep(120);
      await page.mouse.click(pt.x, pt.y);
      await sleep(pauseAfterMs);
    },
    tab(name) {
      return kit.sel('householdTab').filter({ hasText: name });
    },
    async scrollTop() {
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'smooth' }));
      await sleep(450);
    },
    async closeModals() {
      for (let i = 0; i < 2; i += 1) {
        await page.keyboard.press('Escape').catch(() => {});
        await sleep(120);
      }
    },
    async playFirstPath(waitMs = 2400) {
      const btn = kit.sel('playPath').first();
      if (await btn.count()) await kit.click(btn, waitMs);
    },
    /** Camera push-in: smoothly enlarge the real UI around an element (scale 1 resets). Text stays sharp. */
    async punch(locator, scale) {
      await locator.first().evaluate((el, s) => {
        const root = document.getElementById('root');
        const r = el.getBoundingClientRect();
        const z = Number(root.style.zoom) || 1;
        const o = root.getBoundingClientRect();
        document.documentElement.style.overflow = s === 1 ? '' : 'hidden';
        if (s !== 1) root.style.transformOrigin = `${(r.left + r.width / 2 - o.left) / z}px ${(r.top + r.height / 2 - o.top) / z}px`;
        root.style.transition = 'transform 1.1s cubic-bezier(0.22, 1, 0.36, 1)';
        root.style.transform = s === 1 ? '' : `scale(${s})`;
      }, scale);
      await sleep(1200);
    },
    async overlay(html, id) {
      await page.evaluate(({ h, i }) => {
        const o = document.createElement('div');
        o.id = i;
        Object.assign(o.style, { position: 'fixed', inset: '0', zIndex: '99990', background: '#0b1220', display: 'flex', alignItems: 'center', justifyContent: 'center' });
        o.innerHTML = h;
        document.body.appendChild(o);
        const c = document.getElementById('medclash-demo-cursor');
        if (c) c.style.display = 'none';
      }, { h: html, i: id });
    },
  };
  return kit;
}

export async function installCursor(page) {
  await page.evaluate(() => {
    if (document.getElementById('medclash-demo-cursor')) return;
    const c = document.createElement('div');
    c.id = 'medclash-demo-cursor';
    Object.assign(c.style, {
      position: 'fixed', left: '960px', top: '480px', width: '26px', height: '26px', marginLeft: '-13px', marginTop: '-13px',
      borderRadius: '50%', background: 'rgba(20, 184, 166, 0.35)', border: '3px solid #0f766e',
      boxShadow: '0 0 0 3px rgba(255,255,255,0.85), 0 4px 12px rgba(0,0,0,0.3)', pointerEvents: 'none', zIndex: '100000',
      transition: 'transform 0.12s ease',
    });
    document.body.appendChild(c);
    window.addEventListener('mousemove', (e) => { c.style.left = `${e.clientX}px`; c.style.top = `${e.clientY}px`; });
    window.addEventListener('mousedown', () => { c.style.transform = 'scale(0.75)'; });
    window.addEventListener('mouseup', () => { c.style.transform = 'scale(1)'; });
  });
}
