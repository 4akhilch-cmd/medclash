// The peacock-tiled apothecary shelf wall: family selector, medicine alcoves, animated pink clash link, and scroll hint.
import { CaretLeft, CaretRight } from '@phosphor-icons/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { DoseMap } from '../doseOverrides';
import type { Lang, UiStrings } from '../i18n';
import { DOSE_STRIP_STRINGS } from '../i18n/doseStrip';
import { FORMULARY_STRINGS } from '../i18n/formulary';
import { LOOK_STRINGS } from '../i18n/look';
import { SEARCH_STRINGS } from '../i18n/search';
import { shelfAnswerSource } from '../liveFormulary';
import type { AnswerSource, BrandSummary, CountryCode, PersonItem, SaferSwapItem } from '../types';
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
  answerSource?: AnswerSource;
  disabled?: boolean;
  switching?: boolean;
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

function useWideViewport(): boolean {
  const [wide, setWide] = useState(() => (typeof window === 'undefined' ? true : window.innerWidth > 700));
  useEffect(() => {
    const onResize = () => setWide(window.innerWidth > 700);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return wide;
}

function useScrollMetrics(scrollerRef: React.RefObject<HTMLDivElement | null>, depKey: string) {
  const [metrics, setMetrics] = useState({ left: false, right: false, width: 0 });
  const update = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const width = Math.round(el.clientWidth);
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    setMetrics({ left: el.scrollLeft > 4, right: maxScroll > 4 && el.scrollLeft < maxScroll - 4, width });
  }, [scrollerRef]);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const raf = requestAnimationFrame(update);
    el.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(update) : null;
    ro?.observe(el);
    return () => {
      cancelAnimationFrame(raf);
      el.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
      ro?.disconnect();
    };
  }, [scrollerRef, update, depKey]);

  return metrics;
}

function ShelfScrollHint({ count, lang, onScroll }: { count: number; lang: Lang; onScroll: (dir: -1 | 1) => void }) {
  const s = LOOK_STRINGS[lang];
  return (
    <div className="mc-scroll-hint" data-testid="shelf-scroll-hint">
      <span>{s.scrollHint(count)}</span>
      <div className="mc-scroll-arrows">
        <button type="button" className="mc-scroll-btn" aria-label={s.scrollLeft} onClick={() => onScroll(-1)}>
          <CaretLeft size={16} weight="duotone" aria-hidden="true" />
        </button>
        <button type="button" className="mc-scroll-btn" aria-label={s.scrollRight} onClick={() => onScroll(1)}>
          <CaretRight size={16} weight="duotone" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

function orderShelfBrands(
  brands: readonly BrandSummary[],
  previewNames: readonly string[] | undefined,
  highlightSet: Set<string>,
  switching: boolean
): { displayBrands: BrandSummary[]; isPreview: boolean } {
  if (switching) return { displayBrands: [], isPreview: false };
  const isPreview = brands.length === 0 && Boolean(previewNames && previewNames.length > 0);
  if (isPreview) return { displayBrands: previewToBrands(previewNames!), isPreview: true };
  if (highlightSet.size === 0) return { displayBrands: [...brands], isPreview: false };
  const hot = brands.filter((b) => highlightSet.has(b.key));
  const calm = brands.filter((b) => !highlightSet.has(b.key));
  return { displayBrands: [...hot, ...calm], isPreview: false };
}

function useShelfItems(props: ShelfWallProps) {
  const { brands, previewNames, swaps, highlightKeys, switching = false } = props;
  const highlightSet = useMemo(() => new Set(highlightKeys), [highlightKeys]);
  const { displayBrands, isPreview } = useMemo(
    () => orderShelfBrands(brands, previewNames, highlightSet, switching),
    [brands, previewNames, highlightSet, switching]
  );
  const swapByBrand = useMemo(() => {
    const map = new Map<string, SaferSwapItem>();
    for (const sw of swaps) if (!map.has(sw.forBrandKey)) map.set(sw.forBrandKey, sw);
    return map;
  }, [swaps]);
  const palettes = useMemo(() => {
    const sorted = displayBrands.map((b) => b.name).sort();
    const colours = assignShelfPalettes(sorted);
    return displayBrands.map((b) => colours[sorted.indexOf(b.name)]!);
  }, [displayBrands]);
  return { highlightSet, displayBrands, isPreview, swapByBrand, palettes };
}

function ShelfNiches({
  props, displayBrands, isPreview, highlightSet, swapByBrand, palettes, tallArch, scrollerRef, setSvgRef,
}: {
  props: ShelfWallProps;
  displayBrands: BrandSummary[];
  isPreview: boolean;
  highlightSet: Set<string>;
  swapByBrand: Map<string, SaferSwapItem>;
  palettes: ReturnType<typeof assignShelfPalettes>;
  tallArch: boolean;
  scrollerRef: React.RefObject<HTMLDivElement | null>;
  setSvgRef: (key: string) => (el: SVGSVGElement | null) => void;
}) {
  const { lang, country, dosesByKey, focusIngredients = [], switching = false, onChangeDose, onRemoveBrand, onApplySwap, onFocusSearch } = props;
  if (switching) {
    return (
      <div className="mc-shelf-loading" role="status" data-testid="shelf-switching">
        <span className="mc-shelf-spinner" aria-hidden="true" />
        <span>{SEARCH_STRINGS[lang].switchingShelf}</span>
      </div>
    );
  }
  if (displayBrands.length === 0) return <EmptyAlcove lang={lang} country={country} onAddClick={onFocusSearch} />;
  const total = displayBrands.length;
  return displayBrands.map((brand, idx) => (
    <Alcove
      key={brand.key} brand={brand} country={country} lang={lang} hot={!isPreview && highlightSet.has(brand.key)}
      tall={tallArch} dose={dosesByKey[brand.key] ?? null} swap={swapByBrand.get(brand.key)} palette={palettes[idx]}
      focusIngredients={focusIngredients} preview={isPreview}
      popoverAlign={total === 1 ? 'center' : idx === 0 ? 'left' : idx === total - 1 ? 'right' : 'center'}
      scrollerRef={scrollerRef} svgRef={setSvgRef(brand.key)}
      onChangeDose={onChangeDose} onRemove={onRemoveBrand} onApplySwap={onApplySwap}
    />
  ));
}

export function ShelfWall(props: ShelfWallProps) {
  const { t, lang, country, people, activePerson, highlightKeys, linkTag, linkId, answerSource, disabled, switching = false, onSelectPerson } = props;
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const shelfRef = useRef<HTMLDivElement | null>(null);
  const svgRefs = useRef<Map<string, SVGSVGElement | null>>(new Map());
  const wideViewport = useWideViewport();
  const { highlightSet, displayBrands, isPreview, swapByBrand, palettes } = useShelfItems(props);
  useEffect(() => { scrollerRef.current?.scrollTo({ left: 0, behavior: 'auto' }); }, [linkId, country]);
  const count = displayBrands.length;
  const resolvedSource = answerSource ?? shelfAnswerSource(displayBrands);
  const scrollable = wideViewport ? count > 4 : count > 3;
  const tallArch = false;
  const edges = useScrollMetrics(scrollerRef, `${count}-${country}-${wideViewport}`);
  const setSvgRef = useCallback((key: string) => (el: SVGSVGElement | null) => {
    if (el) svgRefs.current.set(key, el); else svgRefs.current.delete(key);
  }, []);
  const scrollShelf = (dir: -1 | 1) => scrollerRef.current?.scrollBy({ left: dir * Math.max(200, Math.round((scrollerRef.current?.clientWidth ?? 240) * 0.85)), behavior: 'smooth' });
  const frameClass = ['mc-shelf-frame', scrollable && edges.left ? 'has-left-fade' : '', scrollable && edges.right ? 'has-right-fade' : ''].filter(Boolean).join(' ');
  const shelfStyle = { '--n': Math.max(1, count), ...(edges.width > 0 ? { '--scroller-w': `${edges.width}px` } : {}) } as React.CSSProperties;

  return (
    <section className="mc-wall" data-country={country} aria-label={t.householdTitle}>
      <div className="mc-fam-bar">
        <HouseholdTabs t={t} lang={lang} people={people} activePerson={activePerson} onSelect={onSelectPerson} disabled={disabled || switching} />
        {count > 0 && (
          <div className="mc-fam-meta">
            <span className="mc-fam-count">{DOSE_STRIP_STRINGS[lang].medicineCount(count)}</span>
            {!isPreview && (
              <span
                className={`mc-shelf-source is-${resolvedSource}`}
                data-testid="shelf-answer-source"
                data-source={resolvedSource}
              >
                {FORMULARY_STRINGS[lang].sourcePhrase[resolvedSource]}
              </span>
            )}
          </div>
        )}
      </div>
      <div className={frameClass}>
        <div ref={scrollerRef} className={`mc-shelf-scroller${scrollable ? ' is-scrollable' : ''}`}>
          <div ref={shelfRef} className={`mc-shelf${scrollable ? ' is-wide' : ''}${count <= 2 ? ' is-few' : ''}`} style={shelfStyle}>
            <ShelfNiches props={props} displayBrands={displayBrands} isPreview={isPreview} highlightSet={highlightSet} swapByBrand={swapByBrand} palettes={palettes} tallArch={tallArch} scrollerRef={scrollerRef} setSvgRef={setSvgRef} />
            {!isPreview && !switching && highlightKeys.length > 0 && (
              <ClashLink shelfRef={shelfRef} svgRefs={svgRefs} highlightKeys={highlightKeys} brands={displayBrands} country={country} tagLabel={linkTag} tallArch={tallArch} linkKey={`${linkId}-${count}-${country}`} />
            )}
          </div>
        </div>
      </div>
      {scrollable && <ShelfScrollHint count={count} lang={lang} onScroll={scrollShelf} />}
    </section>
  );
}
