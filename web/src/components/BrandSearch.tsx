// Unified Add bar combobox: fuzzy trigram brand search, Photo, Speak, and Paste a list triggers.
import { useNarrowScreen } from '../useNarrowScreen';
import { MagnifyingGlass, Microphone, MicrophoneSlash, Plus } from '@phosphor-icons/react';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { STRINGS, type Lang, type UiStrings } from '../i18n';
import { extSourceLabel } from '../i18n/brandsExt';
import { LOOK_STRINGS } from '../i18n/look';
import { likeness } from '../closeName';
import { normaliseQuery } from '../nameNormalise';
import { ingredientsText } from '../strength';
import { normalizeBrandKey } from '../trigram';
import { MEAL_STRINGS } from '../i18n/meals';
import { findMeals } from '../meals';
import type { BrandSummary, CountryCode, MealItem } from '../types';
import type { MedClashWorkerClient } from '../workerClient';
import { DishReader } from './DishReader';
import { UnknownMedicine } from './UnknownMedicine';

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

function getSpeechCtor(): SpeechRecognitionCtor | undefined {
  const win = window as unknown as SpeechWindow;
  return win.SpeechRecognition ?? win.webkitSpeechRecognition;
}

function stopSafely(rec: SpeechRecognitionLike | null): void {
  try {
    rec?.stop();
  } catch {
    // ignore stop errors when recognizer already ended
  }
}

function useVoiceSearch(voiceLocale: string, t: UiStrings, onTranscript: (text: string) => void) {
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
    const SpeechRec = getSpeechCtor();
    if (!SpeechRec) {
      setVoiceNote(t.voiceUnsupported(voiceLocale));
      return;
    }
    try {
      const rec = new SpeechRec();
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

function SearchDropdown({
  listboxId,
  results,
  activeIndex,
  selectedKeys,
  inCabinetTag,
  lang,
  onHover,
  onSelect,
}: {
  listboxId: string;
  results: BrandSummary[];
  activeIndex: number;
  selectedKeys: string[];
  inCabinetTag: string;
  lang: Lang;
  onHover: (idx: number) => void;
  onSelect: (brand: BrandSummary) => void;
}) {
  return (
    <ul id={listboxId} role="listbox" className="mc-search-dropdown">
      {results.map((brand, idx) => {
        const alreadyAdded = selectedKeys.includes(brand.key);
        const ingSummary = ingredientsText(brand.ingredients);
        return (
          <li
            key={brand.key}
            id={`${listboxId}-${idx}`}
            role="option"
            aria-selected={idx === activeIndex}
            className={`mc-search-option${idx === activeIndex ? ' is-active' : ''}${alreadyAdded ? ' is-added' : ''}`}
            onMouseEnter={() => onHover(idx)}
            onMouseDown={(e) => {
              e.preventDefault();
              onSelect(brand);
            }}
          >
            <div className="option-main">
              <span className="option-name">{brand.name}</span>
              <span className="option-ings">{ingSummary || brand.form}</span>
              {brand.extSource && (
                <span className="option-ext-source" data-testid="ext-brand-source">
                  {extSourceLabel(brand.extSource, lang)}
                </span>
              )}
            </div>
            <span className="option-action">
              {alreadyAdded ? inCabinetTag : <Plus size={16} weight="duotone" aria-hidden="true" />}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

function didYouMeanName(query: string, top: BrandSummary | undefined): string | null {
  const typedKey = normalizeBrandKey(normaliseQuery(query));
  if (!top || !typedKey) return null;
  const topNameKey = normalizeBrandKey(top.name);
  const matchesKey = top.key === typedKey || top.key.startsWith(typedKey);
  const matchesName = topNameKey === typedKey || topNameKey.startsWith(typedKey);
  return !matchesKey && !matchesName ? top.name : null;
}

/** "doloo" is a misspelled Dolo; "pesto pasta" only happens to share letters with Bestor. */
function looksLikeTypo(typed: string, name: string): boolean {
  const [a = '', ...rest] = typed.toLowerCase().split(/\s+/).filter((w) => !/^\d+$/.test(w));
  const b = name.toLowerCase().split(/\s+/)[0] ?? '';
  return rest.length === 0 && Math.abs(a.length - b.length) <= 2 && likeness(a, b) >= 0.6;
}

function useBrandQuery(db: MedClashWorkerClient, query: string, open: boolean) {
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

  const results = open && trimmed.length > 0 ? rawResults : [];
  const notFound = trimmed.length >= 3 && answered === trimmed && results.length === 0;
  return { results, notFound, activeIndex, setActiveIndex };
}

function useOutsideDismiss(ref: React.RefObject<HTMLDivElement | null>, onDismiss: () => void) {
  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onDismiss();
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [ref, onDismiss]);
}

function handleComboboxKey(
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

function voiceLocaleFor(country: CountryCode, lang: Lang): string {
  return country === 'us' && lang === 'en' ? 'en-US' : VOICE_LOCALE[lang];
}

interface BrandSearchProps {
  meals?: MealItem[];
  selectedMeals?: MealItem[];
  onToggleMeal?: (meal: MealItem) => void;
  db: MedClashWorkerClient;
  selectedKeys: string[];
  onAddBrand: (brand: BrandSummary) => void;
  lang?: Lang;
  country?: CountryCode;
  externalQuery?: string;
  photoSlot?: ReactNode;
  pasteSlot?: ReactNode;
}

const MEAL_PREFIX = 'meal:';
const NO_MEALS: MealItem[] = [];

/** Meals share the medicine list, marked "Meal or drink" and placed first when the typed words match one. */
function mealOptions(meals: MealItem[], query: string, lang: Lang): BrandSummary[] {
  return findMeals(meals, query).map((m) => ({
    key: `${MEAL_PREFIX}${m.key}`,
    name: m.names[lang],
    manufacturer: '',
    form: MEAL_STRINGS[lang].tag,
    source: '',
    ingredients: [],
  }));
}

export function BrandSearch({
  meals = NO_MEALS,
  selectedMeals = NO_MEALS,
  onToggleMeal,
  db,
  selectedKeys,
  onAddBrand,
  lang = 'en',
  country = 'in',
  externalQuery,
  photoSlot,
  pasteSlot,
}: BrandSearchProps) {
  const t = STRINGS[lang];
  const ls = LOOK_STRINGS[lang];
  const narrow = useNarrowScreen();
  const isUs = country === 'us';
  const voiceLocale = voiceLocaleFor(country, lang);
  const [query, setQuery] = useState('');
  const [prevSeed, setPrevSeed] = useState<string | undefined>(undefined);
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const listboxId = useId();
  const seeded = externalQuery?.trim() ?? '';

  if (seeded && externalQuery !== prevSeed) {
    setPrevSeed(externalQuery);
    setQuery(seeded);
    setOpen(true);
  }

  useEffect(() => {
    if (seeded) inputRef.current?.focus();
  }, [seeded]);

  const hasQuery = query.trim().length > 0;
  const { results: brands, notFound: noBrand, activeIndex, setActiveIndex } = useBrandQuery(db, query, open);
  const mealHits = open ? mealOptions(meals, query, lang) : [];
  const results = [...mealHits, ...brands].slice(0, 8);
  const notFound = noBrand && mealHits.length === 0;
  const addedKeys = [...selectedKeys, ...selectedMeals.map((m) => `${MEAL_PREFIX}${m.key}`)];
  useOutsideDismiss(containerRef, () => setOpen(false));

  const voice = useVoiceSearch(voiceLocale, t, (transcript) => {
    setQuery(transcript);
    setOpen(transcript.trim().length > 0);
    inputRef.current?.focus();
  });

  const selectBrand = (brand: BrandSummary) => {
    if (!addedKeys.includes(brand.key)) {
      const meal = meals.find((m) => `${MEAL_PREFIX}${m.key}` === brand.key);
      if (meal) onToggleMeal?.(meal);
      else onAddBrand(brand);
    }
    setQuery('');
    setOpen(false);
    inputRef.current?.focus();
  };

  const showList = open && hasQuery && results.length > 0;
  const activeOptionId = showList && results[activeIndex] ? `${listboxId}-${activeIndex}` : undefined;
  const dish = query.trim();
  const exactBrand = brands.some((b) => normalizeBrandKey(b.name) === normalizeBrandKey(dish));
  /** A name we do not list as a meal may still be one, even when some medicine is spelled a little like it. */
  const guess = didYouMeanName(query, brands[0]);
  const typo = guess !== null && looksLikeTypo(dish, guess);
  const maybeDish = open && dish.length >= 3 && mealHits.length === 0 && !exactBrand && !typo && (notFound || guess !== null);
  const suggestion = hasQuery && typo && mealHits.length === 0 ? guess : null;

  return (
    <div className="mc-add-wrap" ref={containerRef}>
      <div className="mc-add-bar">
        <label htmlFor="brand-search-input" className="mc-add-label">
          <MagnifyingGlass size={22} weight="duotone" className="mc-add-search-icon" aria-hidden="true" />
          <span className="sr-only">{isUs ? t.searchLabelUs : t.searchLabel}</span>
          <input
            ref={inputRef}
            id="brand-search-input"
            type="text"
            className="mc-add-input"
            value={query}
            onChange={(e) => {
              const val = e.target.value;
              setQuery(val);
              setOpen(val.trim().length > 0);
            }}
            onFocus={() => {
              if (query.trim().length > 0) setOpen(true);
            }}
            onKeyDown={(e) =>
              handleComboboxKey(e, results, activeIndex, hasQuery, {
                open: () => setOpen(true),
                close: () => setOpen(false),
                setIndex: setActiveIndex,
                pick: selectBrand,
              })
            }
            placeholder={narrow ? ls.addMedPlaceholderShort : ls.addMedPlaceholder}
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={showList}
            aria-controls={listboxId}
            aria-activedescendant={activeOptionId}
            autoComplete="off"
          />
        </label>

        <div className="mc-add-actions">
          {photoSlot}
          <button
            type="button"
            className={`mc-add-btn${voice.listening ? ' is-listening' : ''}`}
            data-testid="voice-search-btn"
            aria-label={voice.listening ? 'Stop voice input' : ls.addSpeak}
            aria-pressed={voice.listening}
            onClick={voice.toggle}
          >
            {voice.listening ? (
              <MicrophoneSlash size={20} weight="duotone" aria-hidden="true" />
            ) : (
              <Microphone size={20} weight="duotone" aria-hidden="true" />
            )}
            <span className="mc-add-btn-text">{ls.addSpeak}</span>
          </button>
          {pasteSlot}
        </div>
      </div>

      {showList && (
        <SearchDropdown
          listboxId={listboxId}
          results={results}
          activeIndex={activeIndex}
          selectedKeys={addedKeys}
          inCabinetTag={t.inCabinetTag}
          lang={lang}
          onHover={setActiveIndex}
          onSelect={selectBrand}
        />
      )}

      {voice.voiceNote && (
        <p className="mc-add-status" role="status" data-testid="voice-status-note">
          {voice.voiceNote}
        </p>
      )}
      {suggestion && (
        <p className="mc-add-status" role="status" data-testid="did-you-mean">
          {t.didYouMean(suggestion)}
        </p>
      )}
      {notFound && (
        <UnknownMedicine
          key={query.trim()}
          name={query.trim()}
          db={db}
          selectedKeys={selectedKeys}
          lang={lang}
          canLookUp={isUs}
        />
      )}
      {maybeDish && (
        <DishReader
          key={`dish-${dish}`}
          dish={dish}
          lang={lang}
          country={country}
          onAdd={(meal) => {
            onToggleMeal?.(meal);
            setQuery('');
            setOpen(false);
          }}
        />
      )}
    </div>
  );
}
