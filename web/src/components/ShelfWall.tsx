// The peacock-tiled apothecary shelf wall: family selector, medicine alcoves, animated pink clash link, and scroll hint.
import { CaretLeft, CaretRight } from '@phosphor-icons/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { DoseMap } from '../doseOverrides';
import type { Lang, UiStrings } from '../i18n';
import { LOOK_STRINGS } from '../i18n/look';
import type { BrandSummary, CountryCode, PersonItem, SaferSwapItem } from '../types';
import { Alcove, EmptyAlcove } from './Alcove';
import { ClashLink } from './ClashLink';
import { HouseholdTabs } from './HouseholdTabs';
import { assignShelfPalettes } from './MedicineArt';

interface ShelfWallProps {
  t: UiStrings;
  lang: Lang;
  country: CountryCode;
  people: readonly PersonItem[];
  activePerson: string;
  brands: readonly BrandSummary[];
  previewNames?: readonly string[];
  dosesByKey: DoseMap;
  swaps: readonly SaferSwapItem[];
  highlightKeys: readonly string[];
  focusIngredients?: readonly string[];
  linkTag: string;
  linkId: string;
  disabled?: boolean;
  onSelectPerson: (name: string) => void;
  onChangeDose: (key: string, next: number | null) => void;
  onRemoveBrand: (key: string) => void;
  onApplySwap: (oldKey: string, newKey: string) => void;
  onFocusSearch: () => void;
}

function previewToBrands(names: readonly string[]): BrandSummary[] {
  return names.map((name, i) => ({
    key: `preview-${i}`,
    name,
    manufacturer: '',
    form: 'tablet',
    source: '',
    ingredients: [],
  }));
}

export function ShelfWall(props: ShelfWallProps) {
  const {
    t,
    lang,
    country,
    people,
    activePerson,
    brands,
    previewNames,
    dosesByKey,
    swaps,
    highlightKeys,
    focusIngredients = [],
    linkTag,
    linkId,
    disabled,
    onSelectPerson,
    onChangeDose,
    onRemoveBrand,
    onApplySwap,
    onFocusSearch,
  } = props;

  const s = LOOK_STRINGS[lang];
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const shelfRef = useRef<HTMLDivElement | null>(null);
  const svgRefs = useRef<Map<string, SVGSVGElement | null>>(new Map());
  const [wideViewport, setWideViewport] = useState(() =>
    typeof window === 'undefined' ? true : window.innerWidth > 700
  );

  useEffect(() => {
    const onResize = () => setWideViewport(window.innerWidth > 700);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const isPreview = brands.length === 0 && Boolean(previewNames && previewNames.length > 0);
  const highlightSet = useMemo(() => new Set(highlightKeys), [highlightKeys]);
  const displayBrands = useMemo(() => {
    if (isPreview) return previewToBrands(previewNames!);
    if (highlightSet.size === 0) return brands;
    const hot = brands.filter((b) => highlightSet.has(b.key));
    const calm = brands.filter((b) => !highlightSet.has(b.key));
    return [...hot, ...calm];
  }, [isPreview, previewNames, brands, highlightSet]);

  useEffect(() => {
    scrollerRef.current?.scrollTo({ left: 0, behavior: 'auto' });
  }, [linkId]);
  const swapByBrand = useMemo(() => {
    const map = new Map<string, SaferSwapItem>();
    for (const sw of swaps) {
      if (!map.has(sw.forBrandKey)) map.set(sw.forBrandKey, sw);
    }
    return map;
  }, [swaps]);

  const count = displayBrands.length;
  const palettes = useMemo(
    () => {
      // By name, not by place: a pack keeps its colour when the clash moves it to the front.
      const sorted = displayBrands.map((b) => b.name).sort();
      const colours = assignShelfPalettes(sorted);
      return displayBrands.map((b) => colours[sorted.indexOf(b.name)]!);
    },
    [displayBrands]
  );
  const scrollable = wideViewport ? count > 4 : count > 2;
  const tallArch = wideViewport && count >= 4;

  const setSvgRef = useCallback(
    (key: string) => (el: SVGSVGElement | null) => {
      if (el) svgRefs.current.set(key, el);
      else svgRefs.current.delete(key);
    },
    []
  );

  const scrollShelf = (dir: -1 | 1) => {
    scrollerRef.current?.scrollBy({ left: dir * 240, behavior: 'smooth' });
  };

  return (
    <section className="mc-wall" aria-label={t.householdTitle}>
      <HouseholdTabs
        t={t}
        lang={lang}
        people={people}
        activePerson={activePerson}
        onSelect={onSelectPerson}
        disabled={disabled}
      />

      <div
        ref={scrollerRef}
        className={`mc-shelf-scroller${scrollable ? ' is-scrollable' : ''}`}
      >
        <div
          ref={shelfRef}
          className={`mc-shelf${scrollable ? ' is-wide' : ''}${count <= 2 ? ' is-few' : ''}`}
          style={{ '--n': Math.max(1, count) } as React.CSSProperties}
        >
          {count === 0 ? (
            <EmptyAlcove lang={lang} onAddClick={onFocusSearch} />
          ) : (
            displayBrands.map((brand, idx) => (
              <Alcove
                key={brand.key}
                brand={brand}
                country={country}
                lang={lang}
                hot={!isPreview && highlightSet.has(brand.key)}
                tall={tallArch}
                dose={dosesByKey[brand.key] ?? null}
                swap={swapByBrand.get(brand.key)}
                palette={palettes[idx]}
                focusIngredients={focusIngredients}
                preview={isPreview}
                svgRef={setSvgRef(brand.key)}
                onChangeDose={onChangeDose}
                onRemove={onRemoveBrand}
                onApplySwap={onApplySwap}
              />
            ))
          )}

          {!isPreview && highlightKeys.length > 0 && (
            <ClashLink
              shelfRef={shelfRef}
              svgRefs={svgRefs}
              highlightKeys={highlightKeys}
              brands={displayBrands}
              country={country}
              tagLabel={linkTag}
              tallArch={tallArch}
              linkKey={`${linkId}-${count}-${country}`}
            />
          )}
        </div>
      </div>

      {scrollable && (
        <div className="mc-scroll-hint" data-testid="shelf-scroll-hint">
          <span>{s.scrollHint(count)}</span>
          <div className="mc-scroll-arrows">
            <button type="button" className="mc-scroll-btn" aria-label={s.scrollLeft} onClick={() => scrollShelf(-1)}>
              <CaretLeft size={16} weight="duotone" aria-hidden="true" />
            </button>
            <button type="button" className="mc-scroll-btn" aria-label={s.scrollRight} onClick={() => scrollShelf(1)}>
              <CaretRight size={16} weight="duotone" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
