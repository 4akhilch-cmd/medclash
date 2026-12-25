// Hooks and pure matching utilities for BrandSearch (fuzzy brand query, voice input, keyboard handling).
import { useEffect, useRef, useState } from 'react';
import { likeness } from '../closeName';
import type { Lang, UiStrings } from '../i18n';
import { MEAL_STRINGS } from '../i18n/meals';
import { findMeals } from '../meals';
import { normaliseQuery } from '../nameNormalise';
import { normalizeBrandKey } from '../trigram';
import type { BrandSummary, CountryCode, MealItem } from '../types';
import type { MedClashWorkerClient } from '../workerClient';

interface SpeechRecognitionEventLike {
  results: ArrayLike<{ 0: { transcript: string } }>;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;
type SpeechWindow = { SpeechRecognition?: SpeechRecognitionCtor; webkitSpeechRecognition?: SpeechRecognitionCtor };

const VOICE_LOCALE: Record<Lang, string> = { en: 'en-IN', hi: 'hi-IN', te: 'te-IN' };
export const MEAL_PREFIX = 'meal:';

function stopSafely(rec: SpeechRecognitionLike | null): void {
  try {
    rec?.stop();
  } catch {
    // ignore stop errors when recognizer already ended
  }
}

export function voiceLocaleFor(country: CountryCode, lang: Lang): string {
  return country === 'us' && lang === 'en' ? 'en-US' : VOICE_LOCALE[lang];
}

function buildVoiceRecognizer(
  Ctor: SpeechRecognitionCtor,
  voiceLocale: string,
  t: UiStrings,
  onTranscript: (text: string) => void,
  setListening: (v: boolean) => void,
  setVoiceNote: (v: string) => void
): SpeechRecognitionLike {
  const rec = new Ctor();
  rec.lang = voiceLocale;
  rec.interimResults = false;
  rec.maxAlternatives = 1;
  rec.onresult = (event) => {
    const transcript = event.results?.[0]?.[0]?.transcript?.trim() ?? '';
    if (transcript) {
      onTranscript(transcript);
      setVoiceNote(t.voiceHeard(voiceLocale, transcript));
    }
  };
  rec.onerror = () => {
    setListening(false);
    setVoiceNote(t.voiceError);
  };
  rec.onend = () => setListening(false);
  return rec;
}

export function useVoiceSearch(voiceLocale: string, t: UiStrings, onTranscript: (text: string) => void) {
  const [listening, setListening] = useState(false);
  const [voiceNote, setVoiceNote] = useState<string | null>(null);
  const recRef = useRef<SpeechRecognitionLike | null>(null);

  useEffect(() => () => stopSafely(recRef.current), []);

  const toggle = () => {
    if (listening) {
      stopSafely(recRef.current);
      setListening(false);
      return;
    }
    const win = window as unknown as SpeechWindow;
    const SpeechRec = win.SpeechRecognition ?? win.webkitSpeechRecognition;
    if (!SpeechRec) {
      setVoiceNote(t.voiceUnsupported(voiceLocale));
      return;
    }
    try {
      const rec = buildVoiceRecognizer(SpeechRec, voiceLocale, t, onTranscript, setListening, setVoiceNote);
      recRef.current = rec;
      setVoiceNote(t.voiceListening(voiceLocale));
      setListening(true);
      rec.start();
    } catch {
      setListening(false);
      setVoiceNote(t.voiceUnsupported(voiceLocale));
    }
  };

  return { listening, voiceNote, toggle };
}

export function didYouMeanName(query: string, top: BrandSummary | undefined): string | null {
  const typedKey = normalizeBrandKey(normaliseQuery(query));
  if (!top || !typedKey) return null;
  const topNameKey = normalizeBrandKey(top.name);
  const matchesKey = top.key === typedKey || top.key.startsWith(typedKey);
  const matchesName = topNameKey === typedKey || topNameKey.startsWith(typedKey);
  return !matchesKey && !matchesName ? top.name : null;
}

/** "doloo" is a misspelled Dolo; "pesto pasta" only happens to share letters with Bestor. */
export function looksLikeTypo(typed: string, name: string): boolean {
  const [a = '', ...rest] = typed.toLowerCase().split(/\s+/).filter((w) => !/^\d+$/.test(w));
  const b = name.toLowerCase().split(/\s+/)[0] ?? '';
  return rest.length === 0 && Math.abs(a.length - b.length) <= 2 && likeness(a, b) >= 0.6;
}

export function useBrandQuery(db: MedClashWorkerClient, query: string, open: boolean) {
  const [rawResults, setRawResults] = useState<BrandSummary[]>([]);
  const [answered, setAnswered] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const trimmed = query.trim();

  useEffect(() => {
    if (!open || trimmed.length === 0) return;
    let cancelled = false;
    void db.findCloseBrands(trimmed, 8).then((found) => {
      if (cancelled) return;
      setRawResults(found);
      setAnswered(trimmed);
      setActiveIndex(0);
    });
    return () => {
      cancelled = true;
    };
  }, [db, trimmed, open]);

  const searching = open && trimmed.length > 0 && answered !== trimmed;
  const results = open && trimmed.length > 0 && answered === trimmed ? rawResults : [];
  const notFound = trimmed.length >= 3 && answered === trimmed && results.length === 0;
  return { results, searching, notFound, activeIndex, setActiveIndex };
}

export function useOutsideDismiss(ref: React.RefObject<HTMLDivElement | null>, onDismiss: () => void) {
  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onDismiss();
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [ref, onDismiss]);
}

export function handleComboboxKey(
  e: React.KeyboardEvent<HTMLInputElement>,
  results: BrandSummary[],
  activeIndex: number,
  hasQuery: boolean,
  actions: { open: () => void; close: () => void; setIndex: (fn: (i: number) => number) => void; pick: (b: BrandSummary) => void }
) {
  const n = results.length;
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    if (!hasQuery) return;
    e.preventDefault();
    actions.open();
    const step = e.key === 'ArrowDown' ? 1 : -1;
    actions.setIndex((i) => (n > 0 ? (i + step + n) % n : 0));
  } else if (e.key === 'Enter' && n > 0 && hasQuery) {
    e.preventDefault();
    const match = results[activeIndex] ?? results[0];
    if (match) actions.pick(match);
  } else if (e.key === 'Escape') {
    actions.close();
  }
}

/** Meals share the medicine list, marked "Meal or drink" and placed first when the typed words match one. */
export function mealOptions(meals: MealItem[], query: string, lang: Lang): BrandSummary[] {
  return findMeals(meals, query).map((m) => ({
    key: `${MEAL_PREFIX}${m.key}`,
    name: m.names[lang],
    manufacturer: '',
    form: MEAL_STRINGS[lang].tag,
    source: '',
    ingredients: [],
  }));
}
