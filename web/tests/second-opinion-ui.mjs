// Browser check of the second opinion panel in every state, with the API mocked. Needs a running build of the app.
// Usage: BASE_URL=http://127.0.0.1:4181 SHOTS=<dir> node tests/second-opinion-ui.mjs
import path from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { chromium } from 'playwright';

const BASE_URL = process.env.BASE_URL ?? 'http://127.0.0.1:4181';
const SHOTS = process.env.SHOTS;
const VIEWS = { desktop: { width: 1280, height: 800 }, mobile: { width: 390, height: 844 } };
const DOLO_SINAREST = '#country=in&person=Mom';
const GRANDPA = '#country=in&person=Grandpa';
const answer = (concerns, unrecognised = []) => ({ status: 200, json: { model: 'mock-model', concerns, unrecognised } });
const error = (code, status) => ({ status, json: { error: code } });
const concern = (type, items, reason) => ({ type, items, reason, severity: 'moderate' });
const mixed = answer(
  [
    concern('drug_interaction', ['Ecosprin', 'Voveran 50'], 'Mock reason one.'),
    concern('drug_interaction', ['Glycomet 500', 'Telma 40'], 'Mock reason two.'),
  ],
  ['Lasix 40']
);

function check(ok, message) {
  if (!ok) throw new Error(message);
  console.log(`  ok ${message}`);
}

async function open(browser, view, { reply, hash = '', lang, country = 'in' }) {
  const context = await browser.newContext({ viewport: VIEWS[view], reducedMotion: 'reduce', serviceWorkers: 'block' });
  const page = await context.newPage();
  const sent = [];
  await page.route('**/api/second-opinion', async (route) => {
    sent.push(route.request().postDataJSON());
    const r = await reply;
    await (r === 'offline' ? route.abort() : route.fulfill(r)).catch(() => undefined);
  });
  await page.goto(`${BASE_URL}/?country=${country}${hash}`);
  await page.getByTestId('so-ask').waitFor({ timeout: 30_000 });
  // The household in the link is applied just after the first result.
  if (hash.includes('Grandpa')) await page.locator('.chip-name', { hasText: 'Ecosprin' }).first().waitFor({ state: 'attached' });
  if (lang) await page.locator('select').filter({ has: page.locator(`option[value="${lang}"]`) }).first().selectOption(lang, { force: true });
  return { page, sent, done: () => context.close() };
}

async function capture(page, name) {
  await page.getByTestId('second-opinion').evaluate((el) => el.scrollIntoView({ block: 'start' }));
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${name}.png`) });
  const { violations } = await new AxeBuilder({ page }).include('.so-panel').withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
  check(violations.length === 0, `${name}: axe ${violations.map((v) => v.id).join(', ') || 'clean'}`);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check(overflow <= 0, `${name}: no sideways scroll`);
}

async function mixedStates(browser, view) {
  let release;
  const { page, sent, done } = await open(browser, view, { hash: GRANDPA, reply: new Promise((r) => (release = r)) });
  await page.waitForTimeout(500);
  check(sent.length === 0, `${view}: nothing sent before the click`);
  await capture(page, `${view}-idle`);
  await page.getByTestId('so-ask').focus();
  await page.keyboard.press('Enter');
  await page.getByTestId('so-loading').waitFor();
  check((await page.locator('.clash-card').count()) > 0, `${view}: graph cards stay on screen while loading`);
  await capture(page, `${view}-loading`);
  release(mixed);
  await page.getByTestId('so-result').waitFor();
  check(Object.keys(sent[0]).sort().join() === 'brands,country,foods,lang', `${view}: only names, country and language are sent`);
  for (const state of ['confirmed', 'ai_only', 'graph_only']) {
    check((await page.getByTestId(`so-finding-${state}`).count()) > 0, `${view}: shows ${state}`);
  }
  await capture(page, `${view}-mixed`);
  await page.locator('.so-confirmed .so-proof-link').first().focus();
  await page.keyboard.press('Enter');
  const focused = await page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? '');
  check(/Ecosprin/.test(focused) && /Voveran/.test(focused), `${view}: proof link focuses its own card (${focused})`);
  await done();
}

async function expectOutcome(browser, view, { name, testId, text, ...options }) {
  const { page, done } = await open(browser, view, options);
  await page.getByTestId('so-ask').click();
  await page.getByTestId(testId).waitFor();
  const shown = await page.getByTestId(testId).textContent();
  check(text.test(shown ?? ''), `${view} ${name}: "${shown}"`);
  await capture(page, `${view}-${name}`);
  await done();
}

const OUTCOMES = [
  { name: 'recorded', reply: error('not_configured', 503), testId: 'so-source', text: /Recorded answer from gemini-.*2026/ },
  { name: 'recorded-offline', reply: 'offline', hash: DOLO_SINAREST, testId: 'so-source', text: /Recorded answer/ },
  { name: 'busy', reply: error('busy', 503), hash: '#country=in&cabinet=dolo650,telma40', testId: 'so-unavailable', text: /AI is busy/ },
  { name: 'nothing', reply: answer([]), hash: '#country=in&cabinet=dolo650,telma40', testId: 'so-nothing', text: /not proof of safety/ },
  { name: 'recorded-us', reply: error('busy', 503), country: 'us', testId: 'so-source', text: /Recorded answer/ },
  { name: 'hindi', reply: mixed, hash: GRANDPA, lang: 'hi', testId: 'so-source', text: /लाइव/ },
  { name: 'telugu', reply: mixed, hash: GRANDPA, lang: 'te', testId: 'so-source', text: /లైవ్/ },
];

const browser = await chromium.launch();
try {
  for (const view of process.env.VIEW ? [process.env.VIEW] : Object.keys(VIEWS)) {
    await mixedStates(browser, view);
    for (const outcome of OUTCOMES) await expectOutcome(browser, view, outcome);
  }
} finally {
  await browser.close();
}
