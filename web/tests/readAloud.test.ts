import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { groupClashes } from '../src/clashGroups';
import { bootNodeDb } from '../src/db';
import { READ_ALOUD_STRINGS } from '../src/i18n/readAloud';
import {
  buildClashSpeechText,
  buildScheduleSpeechText,
  findVoiceForLanguage,
  hasSpeechSynthesis,
  speechLocaleFor,
  type VoiceLike,
} from '../src/readAloud';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const wasmBytes = fs.readFileSync(path.resolve(__dirname, '../node_modules/@relate/relate-wasm/relate_bg.wasm'));
const db = bootNodeDb(wasmBytes, undefined, 'in');

describe('Read aloud helpers', () => {
  it('maps locales accurately for en-IN, en-US, hi-IN, and te-IN', () => {
    expect(speechLocaleFor('en', 'in')).toBe('en-IN');
    expect(speechLocaleFor('en', 'us')).toBe('en-US');
    expect(speechLocaleFor('hi', 'in')).toBe('hi-IN');
    expect(speechLocaleFor('te', 'in')).toBe('te-IN');
  });

  it('matches a voice in the current language and refuses a wrong-language fallback', () => {
    const voices: VoiceLike[] = [
      { lang: 'en-US', name: 'US English' },
      { lang: 'en-IN', name: 'Indian English' },
      { lang: 'hi-IN', name: 'Hindi India' },
    ];
    expect(findVoiceForLanguage(voices, 'en', 'in')?.name).toBe('Indian English');
    expect(findVoiceForLanguage(voices, 'en', 'us')?.name).toBe('US English');
    expect(findVoiceForLanguage(voices, 'hi', 'in')?.name).toBe('Hindi India');
    // No Telugu voice installed -> must return null instead of reading Telugu with English!
    expect(findVoiceForLanguage(voices, 'te', 'in')).toBeNull();
    // No Hindi voice in an English-only browser -> must return null!
    expect(findVoiceForLanguage([{ lang: 'en-US', name: 'US English' }], 'hi', 'in')).toBeNull();
    // Empty voices -> null
    expect(findVoiceForLanguage([], 'en', 'in')).toBeNull();
  });

  it('reports false for speechSynthesis when running in Node (no window.speechSynthesis)', () => {
    expect(hasSpeechSynthesis()).toBe(false);
  });

  it.each(['en', 'hi', 'te'] as const)('builds clash speech text in %s with disclaimer and never says safe', (lang) => {
    const groups = groupClashes(db.checkCabinet(['dolo650', 'sinarest'], [], 'Mom').clashes);
    const text = buildClashSpeechText(groups[0]!, lang);
    expect(text).toContain('Dolo 650');
    expect(text).toContain('4,100');
    expect(text).toContain(READ_ALOUD_STRINGS[lang].disclaimer);
    expect(text.toLowerCase()).not.toMatch(/\bsafe\b/);
  });

  it.each(['en', 'hi', 'te'] as const)('builds daily schedule speech text in %s with disclaimer and never says safe', (lang) => {
    const tt = db.buildDailyTimetable('Mom', []);
    const text = buildScheduleSpeechText(tt, lang);
    expect(text).toContain({ en: 'Mom', hi: 'माँ', te: 'అమ్మ' }[lang]);
    expect(text).toContain('Dolo 650');
    expect(text).toContain('4,100');
    expect(text).toContain(READ_ALOUD_STRINGS[lang].disclaimer);
    expect(text.toLowerCase()).not.toMatch(/\bsafe\b/);
  });

  it('provides one-line no-voice copy in en, hi, and te without saying safe', () => {
    for (const lang of ['en', 'hi', 'te'] as const) {
      const s = READ_ALOUD_STRINGS[lang];
      const msg = s.noVoice(s.languageName);
      expect(msg.length).toBeGreaterThan(10);
      expect(msg.toLowerCase()).not.toMatch(/\bsafe\b/);
    }
  });
});
