import { useEffect, useId, useRef, useState } from 'react';
import { Mic, MicOff, Plus, Search, Sparkles } from 'lucide-react';
import type { MedClashWorkerClient } from '../workerClient';
import type { BrandSummary, CountryCode } from '../types';

import { STRINGS, type Lang } from '../i18n';
import { normaliseQuery } from '../nameNormalise';
import { normalizeBrandKey } from '../trigram';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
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

const VOICE_LOCALE: Record<Lang, string> = {
  en: 'en-IN',
  hi: 'hi-IN',
  te: 'te-IN',
};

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
  const voiceLocale = country === 'us' && lang === 'en' ? 'en-US' : VOICE_LOCALE[lang];
  const searchLabel = country === 'us' ? t.searchLabelUs : t.searchLabel;
  const searchPlaceholder = country === 'us' ? t.searchPlaceholderUs : t.searchPlaceholder;
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [results, setResults] = useState<BrandSummary[]>([]);
  const [listening, setListening] = useState(false);
  const [voiceNote, setVoiceNote] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const listboxId = useId();

  useEffect(() => {
    if (externalQuery && externalQuery.trim()) {
      setQuery(externalQuery);
      setOpen(true);
      inputRef.current?.focus();
    }
  }, [externalQuery]);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
    };
  }, []);

  const handleVoiceToggle = () => {
    if (listening) {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
      setListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    const SpeechRec = win.SpeechRecognition ?? win.webkitSpeechRecognition;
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
          setQuery(transcript);
          setOpen(true);
          setVoiceNote(t.voiceHeard(voiceLocale, transcript));
          inputRef.current?.focus();
        }
      };
      rec.onerror = () => {
        setListening(false);
        setVoiceNote(t.voiceError);
      };
      rec.onend = () => {
        setListening(false);
      };
      recognitionRef.current = rec;
      setVoiceNote(t.voiceListening(voiceLocale));
      setListening(true);
      rec.start();
    } catch {
      setListening(false);
      setVoiceNote(t.voiceUnsupported(voiceLocale));
    }
  };

  useEffect(() => {
    if (!open && query.trim().length === 0) return;
    let cancelled = false;
    void db.searchBrands(query, 8).then(({ results: found }) => {
      if (cancelled) return;
      setResults(found);
      setActiveIndex(0);
    });
    return () => {
      cancelled = true;
    };
  }, [db, query, open]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const selectBrand = (brand: BrandSummary) => {
    if (!selectedKeys.includes(brand.key)) {
      onAddBrand(brand);
    }
    setQuery('');
    setOpen(false);
    inputRef.current?.focus();
  };

  const top = results[0];
  const typedKey = normalizeBrandKey(normaliseQuery(query));
  const suggestion = top && typedKey && top.key !== typedKey && !top.key.startsWith(typedKey) ? top.name : null;

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setOpen(true);
      setActiveIndex((i) => (results.length > 0 ? (i + 1) % results.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setOpen(true);
      setActiveIndex((i) => (results.length > 0 ? (i - 1 + results.length) % results.length : 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (results.length > 0) {
        const pick = results[activeIndex] ?? results[0];
        if (pick) selectBrand(pick);
      }
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  return (
    <div className="brand-search" ref={containerRef}>
      <label htmlFor="brand-search-input" className="field-label">
        {searchLabel}
        <span className="vector-tag">
          <Sparkles size={11} />
          Relate vector SEARCH (64-dim trigram)
        </span>
      </label>

      <div className="search-input-wrap">
        <Search size={17} className="search-icon" aria-hidden="true" />
        <input
          ref={inputRef}
          id="brand-search-input"
          type="text"
          className="search-input search-input-with-mic"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={handleKeyDown}
          placeholder={searchPlaceholder}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={open}
          aria-controls={listboxId}
          aria-activedescendant={open && results[activeIndex] ? `${listboxId}-${activeIndex}` : undefined}
          autoComplete="off"
        />
        <button
          type="button"
          className={`voice-mic-btn ${listening ? 'is-listening' : ''}`}
          data-testid="voice-search-btn"
          aria-label={listening ? 'Stop voice input' : `Speak medicine name (${voiceLocale})`}
          aria-pressed={listening}
          title={`Voice search (${voiceLocale})`}
          onClick={handleVoiceToggle}
        >
          {listening ? <MicOff size={15} aria-hidden="true" /> : <Mic size={15} aria-hidden="true" />}
        </button>
      </div>

      {voiceNote && (
        <p className="voice-status-note" role="status" data-testid="voice-status-note">
          {voiceNote}
        </p>
      )}

      {suggestion && (
        <p className="voice-status-note" role="status" data-testid="did-you-mean">
          {t.didYouMean(suggestion)}
        </p>
      )}

      {open && results.length > 0 && (
        <ul id={listboxId} role="listbox" className="search-dropdown">
          {results.map((brand, idx) => {
            const alreadyAdded = selectedKeys.includes(brand.key);
            const ingSummary = brand.ingredients
              .map((i) => (i.mg ? `${i.name} ${i.mg}mg` : i.name))
              .join(' + ');
            return (
              <li
                key={brand.key}
                id={`${listboxId}-${idx}`}
                role="option"
                aria-selected={idx === activeIndex}
                className={`search-option ${idx === activeIndex ? 'is-active' : ''} ${alreadyAdded ? 'is-added' : ''}`}
                onMouseEnter={() => setActiveIndex(idx)}
                onMouseDown={(e) => {
                  e.preventDefault();
                  selectBrand(brand);
                }}
              >
                <div className="option-main">
                  <span className="option-name">{brand.name}</span>
                  <span className="option-ings">{ingSummary || brand.form}</span>
                </div>
                <div className="option-right">
                  {typeof brand.score === 'number' && query.trim().length > 0 && (
                    <span className="option-score" title="Cosine similarity score from Relate vector index">
                      {(brand.score * 100).toFixed(0)}%
                    </span>
                  )}
                  <span className="option-action">
                    {alreadyAdded ? t.inCabinetTag : <Plus size={14} />}
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
