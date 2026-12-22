// Brand search combobox with fuzzy trigram search, keyboard navigation, and optional voice input.
import { ingredientsText } from '../strength';
import { useEffect, useId, useRef, useState } from 'react';
import { Mic, MicOff, Plus, Search } from 'lucide-react';
import { STRINGS, type Lang, type UiStrings } from '../i18n';
import { normaliseQuery } from '../nameNormalise';
import { normalizeBrandKey } from '../trigram';
import { UnknownMedicine } from './UnknownMedicine';
import type { BrandSummary, CountryCode } from '../types';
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

function useVoiceSearch(
  voiceLocale: string,
  t: UiStrings,
  onTranscript: (text: string) => void
) {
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

interface SearchDropdownProps {
  listboxId: string;
  query: string;
  results: BrandSummary[];
  activeIndex: number;
  selectedKeys: string[];
  inCabinetTag: string;
  onHover: (idx: number) => void;
  onSelect: (brand: BrandSummary) => void;
}

function SearchDropdown(p: SearchDropdownProps) {
  return (
    <ul id={p.listboxId} role="listbox" className="search-dropdown">
      {p.results.map((brand, idx) => {
        const alreadyAdded = p.selectedKeys.includes(brand.key);
        const ingSummary = ingredientsText(brand.ingredients);
        return (
          <li
            key={brand.key}
            id={`${p.listboxId}-${idx}`}
            role="option"
            aria-selected={idx === p.activeIndex}
            className={`search-option ${idx === p.activeIndex ? 'is-active' : ''} ${alreadyAdded ? 'is-added' : ''}`}
            onMouseEnter={() => p.onHover(idx)}
            onMouseDown={(e) => {
              e.preventDefault();
              p.onSelect(brand);
            }}
          >
            <div className="option-main">
              <span className="option-name">{brand.name}</span>
              <span className="option-ings">{ingSummary || brand.form}</span>
            </div>
            <div className="option-right">
              <span className="option-action">
                {alreadyAdded ? p.inCabinetTag : <Plus size={14} aria-hidden="true" />}
              </span>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function didYouMeanName(query: string, top: BrandSummary | undefined): string | null {
  const typedKey = normalizeBrandKey(normaliseQuery(query));
  if (!top || !typedKey) return null;
  return top.key !== typedKey && !top.key.startsWith(typedKey) ? top.name : null;
}

function useBrandQuery(db: MedClashWorkerClient, query: string, open: boolean) {
  const [results, setResults] = useState<BrandSummary[]>([]);
  const [answered, setAnswered] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (!open && query.trim().length === 0) return;
    let cancelled = false;
    void db.findCloseBrands(query, 8).then((found) => {
      if (cancelled) return;
      setResults(found);
      setAnswered(query);
      setActiveIndex(0);
    });
    return () => {
      cancelled = true;
    };
  }, [db, query, open]);

  const notFound = query.trim().length >= 3 && answered === query && results.length === 0;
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
  actions: { open: () => void; close: () => void; setIndex: (fn: (i: number) => number) => void; pick: (b: BrandSummary) => void }
) {
  const n = results.length;
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    actions.open();
    const step = e.key === 'ArrowDown' ? 1 : -1;
    actions.setIndex((i) => (n > 0 ? (i + step + n) % n : 0));
  } else if (e.key === 'Enter' && n > 0) {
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

interface SearchFieldProps {
  ref: React.Ref<HTMLInputElement>;
  query: string;
  placeholder: string;
  open: boolean;
  listboxId: string;
  activeOptionId: string | undefined;
  voiceLocale: string;
  listening: boolean;
  onChange: (value: string) => void;
  onFocus: () => void;
  onKeyDown: (e: React.KeyboardEvent<HTMLInputElement>) => void;
  onVoiceToggle: () => void;
}

function SearchField({
  ref,
  query,
  placeholder,
  open,
  listboxId,
  activeOptionId,
  voiceLocale,
  listening,
  onChange,
  onFocus,
  onKeyDown,
  onVoiceToggle,
}: SearchFieldProps) {
  return (
    <div className="search-input-wrap">
      <Search size={17} className="search-icon" aria-hidden="true" />
      <input
        ref={ref}
        id="brand-search-input"
        type="text"
        className="search-input search-input-with-mic"
        value={query}
        onChange={(e) => onChange(e.target.value)}
        onFocus={onFocus}
        onKeyDown={onKeyDown}
        placeholder={placeholder}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-activedescendant={activeOptionId}
        autoComplete="off"
      />
      <button
        type="button"
        className={`voice-mic-btn ${listening ? 'is-listening' : ''}`}
        data-testid="voice-search-btn"
        aria-label={listening ? 'Stop voice input' : `Speak medicine name (${voiceLocale})`}
        aria-pressed={listening}
        title={`Voice search (${voiceLocale})`}
        onClick={onVoiceToggle}
      >
        {listening ? <MicOff size={16} aria-hidden="true" /> : <Mic size={16} aria-hidden="true" />}
      </button>
    </div>
  );
}

function SearchStatusNotes({
  voiceNote,
  suggestion,
  didYouMean,
}: {
  voiceNote: string | null;
  suggestion: string | null;
  didYouMean: (name: string) => string;
}) {
  return (
    <>
      {voiceNote && (
        <p className="voice-status-note" role="status" data-testid="voice-status-note">
          {voiceNote}
        </p>
      )}
      {suggestion && (
        <p className="voice-status-note" role="status" data-testid="did-you-mean">
          {didYouMean(suggestion)}
        </p>
      )}
    </>
  );
}

interface BrandSearchProps {
  db: MedClashWorkerClient;
  selectedKeys: string[];
  onAddBrand: (brand: BrandSummary) => void;
  lang?: Lang;
  country?: CountryCode;
  externalQuery?: string;
}

export function BrandSearch({
  db,
  selectedKeys,
  onAddBrand,
  lang = 'en',
  country = 'in',
  externalQuery,
}: BrandSearchProps) {
  const t = STRINGS[lang];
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

  const { results, notFound, activeIndex, setActiveIndex } = useBrandQuery(db, query, open);
  useOutsideDismiss(containerRef, () => setOpen(false));

  const voice = useVoiceSearch(voiceLocale, t, (transcript) => {
    setQuery(transcript);
    setOpen(true);
    inputRef.current?.focus();
  });

  const selectBrand = (brand: BrandSummary) => {
    if (!selectedKeys.includes(brand.key)) onAddBrand(brand);
    setQuery('');
    setOpen(false);
    inputRef.current?.focus();
  };

  const activeOptionId = open && results[activeIndex] ? `${listboxId}-${activeIndex}` : undefined;

  return (
    <div className="brand-search" ref={containerRef}>
      <label htmlFor="brand-search-input" className="field-label">
        {isUs ? t.searchLabelUs : t.searchLabel}
      </label>

      <SearchField
        ref={inputRef}
        query={query}
        placeholder={isUs ? t.searchPlaceholderUs : t.searchPlaceholder}
        open={open}
        listboxId={listboxId}
        activeOptionId={activeOptionId}
        voiceLocale={voiceLocale}
        listening={voice.listening}
        onChange={(val) => {
          setQuery(val);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={(e) =>
          handleComboboxKey(e, results, activeIndex, {
            open: () => setOpen(true),
            close: () => setOpen(false),
            setIndex: setActiveIndex,
            pick: selectBrand,
          })
        }
        onVoiceToggle={voice.toggle}
      />

      <p className="search-hint">{isUs ? t.smartSearchLabelUs : t.smartSearchLabel}</p>

      <SearchStatusNotes
        voiceNote={voice.voiceNote}
        suggestion={didYouMeanName(query, results[0])}
        didYouMean={t.didYouMean}
      />
      {notFound && (
        <UnknownMedicine key={query.trim()} name={query.trim()} db={db} selectedKeys={selectedKeys} lang={lang} canLookUp={isUs} />
      )}
      {open && results.length > 0 && (
        <SearchDropdown
          listboxId={listboxId}
          query={query}
          results={results}
          activeIndex={activeIndex}
          selectedKeys={selectedKeys}
          inCabinetTag={t.inCabinetTag}
          onHover={setActiveIndex}
          onSelect={selectBrand}
        />
      )}
    </div>
  );
}
