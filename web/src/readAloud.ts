// Pure helpers for Web Speech API read-aloud: locale matching, clash/schedule speech scripts, and active speaker lock.
import { clashAction, clashConsequence, combinationTitle } from './clashCopy';
import type { ClashGroup } from './clashGroups';
import { computeDayTotals, dayTimeLabel, unplacedText } from './dayTotals';
import { parseDoseFact } from './doseFacts';
import { localizePersonName, STRINGS, type Lang } from './i18n';
import { CLASH_CARD_STRINGS } from './i18n/clashCard';
import { DAY_SCHEDULE_STRINGS } from './i18n/daySchedule';
import { READ_ALOUD_STRINGS } from './i18n/readAloud';
import { TIMETABLE_SLOTS } from './timetable';
import type { CountryCode, TimetableResult } from './types';

export interface VoiceLike {
  lang: string;
  name: string;
  default?: boolean;
}

/** Target BCP-47 speech locale for the current language and country. */
export function speechLocaleFor(lang: Lang, country: CountryCode = 'in'): string {
  if (lang === 'hi') return 'hi-IN';
  if (lang === 'te') return 'te-IN';
  return country === 'us' ? 'en-US' : 'en-IN';
}

function normTag(tag: string): string {
  return tag.trim().toLowerCase().replace(/_/g, '-');
}

/**
 * Picks a browser voice matching the current language.
 * Returns null if no voice exists for that language, so the UI never reads Hindi/Telugu with an English voice.
 */
export function findVoiceForLanguage<T extends VoiceLike>(
  voices: readonly T[],
  lang: Lang,
  country: CountryCode = 'in'
): T | null {
  if (voices.length === 0) return null;
  const target = speechLocaleFor(lang, country).toLowerCase();
  const exact = voices.find((v) => normTag(v.lang) === target);
  if (exact) return exact;

  if (lang === 'en') {
    const alt = country === 'us' ? 'en-in' : 'en-us';
    const altVoice = voices.find((v) => normTag(v.lang) === alt);
    if (altVoice) return altVoice;
    return voices.find((v) => normTag(v.lang) === 'en' || normTag(v.lang).startsWith('en-')) ?? null;
  }

  return voices.find((v) => normTag(v.lang) === lang || normTag(v.lang).startsWith(`${lang}-`)) ?? null;
}

/** True when window.speechSynthesis and SpeechSynthesisUtterance are present. */
export function hasSpeechSynthesis(): boolean {
  if (typeof window === 'undefined') return false;
  const synth = window.speechSynthesis;
  return (
    Boolean(synth) &&
    typeof synth.speak === 'function' &&
    typeof synth.cancel === 'function' &&
    typeof SpeechSynthesisUtterance !== 'undefined'
  );
}

const mg = (n: number) => n.toLocaleString('en-US');

/** Plain-language spoken summary for one clash card. Never calls anything safe. */
export function buildClashSpeechText(group: ClashGroup, lang: Lang): string {
  const t = STRINGS[lang];
  const cc = CLASH_CARD_STRINGS[lang];
  const ra = READ_ALOUD_STRINGS[lang];
  const badge = group.severity === 'major' ? t.majorClashBadge : t.moderateClashBadge;
  const title = combinationTitle(group.lead);
  const parts: string[] = [`${badge}. ${title}.`];

  const dose = parseDoseFact(group.lead);
  if (dose?.kind === 'daily') {
    const verdict = dose.isOver
      ? cc.overLimit(mg(dose.overMg))
      : dose.totalMg === dose.limitMg
        ? cc.atLimit
        : cc.withinLimit;
    parts.push(`${cc.perDay(mg(dose.totalMg))} ${cc.fromBoth(dose.ingredient)}.`);
    if (dose.breakdown) parts.push(`${cc.doseBreakdown(dose.breakdown)}.`);
    parts.push(`${cc.adultLimit(mg(dose.limitMg))}. ${verdict}.`);
  } else if (dose?.kind === 'combined') {
    parts.push(`${cc.perCombinedDose(mg(dose.totalMg))} ${cc.oneOfEach(dose.ingredient)}. ${cc.dailyUnknown}.`);
  }

  parts.push(clashConsequence(group.lead, lang));
  for (const other of group.others) {
    parts.push(`${cc.also}: ${clashConsequence(other, lang)}`);
  }
  parts.push(`${cc.whatToDo}: ${clashAction(group, lang)}`);
  parts.push(ra.disclaimer);
  return parts.join(' ');
}

/** Plain-language spoken summary for the daily schedule. Never calls anything safe. */
export function buildScheduleSpeechText(timetable: TimetableResult, lang: Lang, country: CountryCode = 'in'): string {
  const t = STRINGS[lang];
  const ds = DAY_SCHEDULE_STRINGS[lang];
  const ra = READ_ALOUD_STRINGS[lang];
  const heading = timetable.person ? `${t.tabDailySchedule}: ${localizePersonName(timetable.person, lang)}.` : `${t.tabDailySchedule}.`;
  const parts: string[] = [heading];

  if (!timetable.feasible) {
    parts.push(t.scheduleConflictTitle);
    for (const c of timetable.conflicts) {
      parts.push(`${c.brand} and ${c.other}: ${c.reason}`);
    }
    parts.push(ra.disclaimer);
    return parts.join(' ');
  }

  const totals = computeDayTotals(timetable);
  for (const d of totals) {
    if (d.overAt) {
      parts.push(ds.overTitle(d.ingredient, dayTimeLabel(d.overAt, lang, country)));
      parts.push(ds.overDetail(mg(d.totalMg), mg(d.limitMg)));
    } else {
      parts.push(ds.withinDetail(d.ingredient, mg(d.totalMg), mg(d.limitMg)));
    }
  }
  for (const u of timetable.unplacedDoses ?? []) {
    parts.push(unplacedText(u, lang));
  }

  for (const slot of TIMETABLE_SLOTS) {
    const items = timetable.slots[slot.key] ?? [];
    if (items.length === 0) continue;
    const names = items.map((p) => (p.repeat ? `${p.brandName} (${ds.nextDose})` : p.brandName)).join(', ');
    parts.push(`${dayTimeLabel(slot.key, lang, country)}: ${names}.`);
  }

  parts.push(ra.disclaimer);
  return parts.join(' ');
}

// Single-speaker coordinator so starting a second Read aloud cleanly stops the first.
const speakerListeners = new Set<(id: string | null) => void>();

export function setActiveSpeaker(id: string | null): void {
  for (const fn of speakerListeners) fn(id);
}

export function subscribeActiveSpeaker(fn: (id: string | null) => void): () => void {
  speakerListeners.add(fn);
  return () => {
    speakerListeners.delete(fn);
  };
}

export function stopActiveSpeech(): void {
  if (hasSpeechSynthesis()) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore synthesis cancel errors
    }
  }
  setActiveSpeaker(null);
}
