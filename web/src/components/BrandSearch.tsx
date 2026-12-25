// Unified Add bar combobox: fuzzy trigram brand search, Photo, Speak, and Paste a list triggers.
import { MagnifyingGlass } from '@phosphor-icons/react';
import { useEffect, useId, useState, type ReactNode } from 'react';
import { STRINGS, type Lang } from '../i18n';
import { LOOK_STRINGS } from '../i18n/look';
import { normalizeBrandKey } from '../trigram';
import type { BrandSummary, CountryCode, MealItem } from '../types';
import { useDismissable } from '../useDismissable';
import { useNarrowScreen } from '../useNarrowScreen';
import type { MedClashWorkerClient } from '../workerClient';
import {
  MEAL_PREFIX,
  didYouMeanName,
  handleComboboxKey,
  looksLikeTypo,
  mealOptions,
  useBrandQuery,
  useVoiceSearch,
  voiceLocaleFor,
} from './brandSearchHelpers';
import { SearchDropdown, SearchExtras, VoiceButton } from './SearchDropdown';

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

const NO_MEALS: MealItem[] = [];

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
  const [query, setQuery] = useState('');
  const [prevSeed, setPrevSeed] = useState<string | undefined>(undefined);
  const [open, setOpen] = useState(false);
  const [unknownSubmitNonce, setUnknownSubmitNonce] = useState(0);
  const { focusTrigger, setContainer, setTrigger } = useDismissable<HTMLDivElement, HTMLInputElement>({
    open,
    onOpenChange: setOpen,
  });
  const listboxId = useId();
  const seeded = externalQuery?.trim() ?? '';

  if (seeded && externalQuery !== prevSeed) {
    setPrevSeed(externalQuery);
    setQuery(seeded);
    setOpen(true);
  }
  useEffect(() => {
    if (seeded) focusTrigger();
  }, [seeded, focusTrigger]);

  const dish = query.trim();
  const hasQuery = dish.length > 0;
  const { results: brands, searching, notFound: noBrand, activeIndex, setActiveIndex } = useBrandQuery(db, query, open);
  const mealHits = open ? mealOptions(meals, query, lang) : [];
  const results = [...mealHits, ...brands].slice(0, 8);
  const notFound = noBrand && mealHits.length === 0;
  const addedKeys = [...selectedKeys, ...selectedMeals.map((m) => `${MEAL_PREFIX}${m.key}`)];

  const voice = useVoiceSearch(voiceLocaleFor(country, lang), t, (transcript) => {
    setQuery(transcript);
    setOpen(transcript.trim().length > 0);
    focusTrigger();
  });

  const selectBrand = (brand: BrandSummary) => {
    if (!addedKeys.includes(brand.key)) {
      const meal = meals.find((m) => `${MEAL_PREFIX}${m.key}` === brand.key);
      if (meal) onToggleMeal?.(meal);
      else onAddBrand(brand);
    }
    setQuery('');
    setOpen(false);
    focusTrigger();
  };

  const showDropdown = open && hasQuery && (results.length > 0 || searching);
  const showOptions = open && hasQuery && results.length > 0;
  const activeOptionId = showOptions && results[activeIndex] ? `${listboxId}-${activeIndex}` : undefined;
  const exactBrand = brands.some((b) => normalizeBrandKey(b.name) === normalizeBrandKey(dish));
  const guess = didYouMeanName(query, brands[0]);
  const typo = guess !== null && looksLikeTypo(dish, guess);
  const maybeDish = open && !searching && dish.length >= 3 && mealHits.length === 0 && !exactBrand && !typo && (notFound || guess !== null);

  return (
    <div className="mc-add-wrap" ref={setContainer}>
      <div className="mc-add-bar">
        <label htmlFor="brand-search-input" className="mc-add-label">
          <MagnifyingGlass size={22} weight="duotone" className="mc-add-search-icon" aria-hidden="true" />
          <span className="sr-only">{country === 'us' ? t.searchLabelUs : t.searchLabel}</span>
          <input
            ref={setTrigger} id="brand-search-input" type="text" className="mc-add-input" value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setOpen(e.target.value.trim().length > 0);
            }}
            onFocus={() => {
              if (hasQuery) setOpen(true);
            }}
            onKeyDown={(e) =>
              handleComboboxKey(e, results, activeIndex, hasQuery, {
                open: () => setOpen(true),
                close: () => setOpen(false),
                setIndex: setActiveIndex,
                pick: selectBrand,
                submitUnknown: notFound ? () => setUnknownSubmitNonce((n) => n + 1) : undefined,
              })
            }
            placeholder={narrow ? ls.addMedPlaceholderShort : ls.addMedPlaceholder}
            role="combobox" aria-autocomplete="list" aria-expanded={showOptions}
            aria-controls={showOptions ? listboxId : undefined} aria-activedescendant={activeOptionId} autoComplete="off"
          />
        </label>
        <div className="mc-add-actions">
          {photoSlot}
          <VoiceButton listening={voice.listening} label={ls.addSpeak} onToggle={voice.toggle} />
          {pasteSlot}
        </div>
      </div>

      {showDropdown && (
        <SearchDropdown
          listboxId={listboxId} results={results} searching={searching} activeIndex={activeIndex}
          selectedKeys={addedKeys} inCabinetTag={t.inCabinetTag} lang={lang} onHover={setActiveIndex} onSelect={selectBrand}
        />
      )}

      <SearchExtras
        dish={dish} db={db} selectedKeys={selectedKeys} lang={lang} country={country}
        voiceNote={voice.voiceNote} suggestion={hasQuery && typo && mealHits.length === 0 ? guess : null}
        notFound={notFound} maybeDish={maybeDish} submitNonce={unknownSubmitNonce}
        onAddLiveBrand={selectBrand}
        onAddMeal={(meal) => {
          onToggleMeal?.(meal);
          setQuery('');
          setOpen(false);
        }}
      />
    </div>
  );
}
