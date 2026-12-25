// UI subcomponents for BrandSearch: dropdown with loading indicator, voice trigger, and status extras.
import { Microphone, MicrophoneSlash, Plus } from '@phosphor-icons/react';
import { STRINGS, type Lang } from '../i18n';
import { extSourceLabel } from '../i18n/brandsExt';
import { SEARCH_STRINGS } from '../i18n/search';
import { ingredientsText } from '../strength';
import type { BrandSummary, CountryCode, MealItem } from '../types';
import type { MedClashWorkerClient } from '../workerClient';
import { DishReader } from './DishReader';
import { UnknownMedicine } from './UnknownMedicine';

export function SearchDropdown({
  listboxId, results, searching, activeIndex, selectedKeys, inCabinetTag, lang, onHover, onSelect,
}: {
  listboxId: string;
  results: BrandSummary[];
  searching: boolean;
  activeIndex: number;
  selectedKeys: string[];
  inCabinetTag: string;
  lang: Lang;
  onHover: (idx: number) => void;
  onSelect: (brand: BrandSummary) => void;
}) {
  return (
    <div className="mc-search-dropdown">
      {results.length > 0 && (
        <ul id={listboxId} role="listbox" className="mc-search-list">
          {results.map((brand, idx) => {
            const alreadyAdded = selectedKeys.includes(brand.key);
            const ingSummary = ingredientsText(brand.ingredients);
            return (
              <li
                key={brand.key} id={`${listboxId}-${idx}`} role="option" aria-selected={idx === activeIndex}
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
                    <span className="option-ext-source" data-testid="ext-brand-source">{extSourceLabel(brand.extSource, lang)}</span>
                  )}
                </div>
                <span className="option-action">
                  {alreadyAdded ? inCabinetTag : <Plus size={16} weight="duotone" aria-hidden="true" />}
                </span>
              </li>
            );
          })}
        </ul>
      )}
      {searching && (
        <div className="mc-search-loading" role="status" aria-live="polite" data-testid="search-loading">
          <span className="so-spinner" aria-hidden="true" />
          <span>{SEARCH_STRINGS[lang].searching}</span>
        </div>
      )}
    </div>
  );
}

export function VoiceButton({ listening, label, onToggle }: { listening: boolean; label: string; onToggle: () => void }) {
  return (
    <button
      type="button"
      className={`mc-add-btn${listening ? ' is-listening' : ''}`}
      data-testid="voice-search-btn"
      aria-label={listening ? 'Stop voice input' : label}
      aria-pressed={listening}
      onClick={onToggle}
    >
      {listening ? <MicrophoneSlash size={20} weight="duotone" aria-hidden="true" /> : <Microphone size={20} weight="duotone" aria-hidden="true" />}
      <span className="mc-add-btn-text">{label}</span>
    </button>
  );
}

export function SearchExtras({
  dish, db, selectedKeys, lang, country, voiceNote, suggestion, notFound, maybeDish, submitNonce, onAddMeal, onAddLiveBrand,
}: {
  dish: string;
  db: MedClashWorkerClient;
  selectedKeys: string[];
  lang: Lang;
  country: CountryCode;
  voiceNote: string | null;
  suggestion: string | null;
  notFound: boolean;
  maybeDish: boolean;
  submitNonce?: number;
  onAddMeal: (meal: MealItem) => void;
  onAddLiveBrand?: (brand: BrandSummary) => void;
}) {
  const t = STRINGS[lang];
  return (
    <>
      {voiceNote && <p className="mc-add-status" role="status" data-testid="voice-status-note">{voiceNote}</p>}
      {suggestion && <p className="mc-add-status" role="status" data-testid="did-you-mean">{t.didYouMean(suggestion)}</p>}
      {notFound && (
        <UnknownMedicine
          key={dish} name={dish} db={db} selectedKeys={selectedKeys} lang={lang}
          canLookUp submitNonce={submitNonce} onAddBrand={onAddLiveBrand}
        />
      )}
      {maybeDish && <DishReader key={`dish-${dish}`} dish={dish} lang={lang} country={country} onAdd={onAddMeal} />}
    </>
  );
}
