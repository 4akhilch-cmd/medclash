// One apothecary arch niche on the glazed-peacock cabinet, with soft inner light, real glass vessel, and inline controls.
import { Plus } from '@phosphor-icons/react';
import { useId, type RefObject } from 'react';
import type { Lang } from '../i18n';
import { LOOK_STRINGS } from '../i18n/look';
import type { BrandSummary, CountryCode, SaferSwapItem } from '../types';
import { AlcoveControls } from './AlcoveControls';
import { MedicineArt, type MedPalette } from './MedicineArt';

export const MED_SCALE = 1.24;
export const ARCH_CROWN_Y = 24;
export const TALL_ARCH_UP = 88;

export function archPath(up: number, inset = 0): string {
  const x0 = 4 + inset;
  const x1 = 216 - inset;
  const r = (x1 - x0) / 2;
  const top = ARCH_CROWN_Y - up + inset;
  return `M${x0} 404V${top + r}A${r} ${r} 0 0 1 ${x1} ${top + r}V404Z`;
}

export function usFramePath(up: number, inset = 0): string {
  const x0 = 4 + inset;
  const x1 = 216 - inset;
  const top = ARCH_CROWN_Y - up + inset;
  const r = Math.max(12, 22 - inset);
  return `M${x0} 404V${top + r}Q${x0} ${top} ${x0 + r} ${top}H${x1 - r}Q${x1} ${top} ${x1} ${top + r}V404Z`;
}

export function nichePath(country: CountryCode, up: number, inset = 0): string {
  return country === 'us' ? usFramePath(up, inset) : archPath(up, inset);
}

function innerCrownPath(up: number): string {
  const top = ARCH_CROWN_Y - up + 8;
  return `M12 402V${top + 98}A98 98 0 0 1 208 ${top + 98}V402`;
}

interface AlcoveProps {
  brand: BrandSummary;
  country: CountryCode;
  lang: Lang;
  hot: boolean;
  tall: boolean;
  dose: number | null;
  swap?: SaferSwapItem;
  palette?: MedPalette;
  focusIngredients?: readonly string[];
  preview?: boolean;
  popoverAlign?: 'left' | 'center' | 'right';
  scrollerRef?: RefObject<HTMLDivElement | null>;
  svgRef?: (el: SVGSVGElement | null) => void;
  onChangeDose?: (key: string, next: number | null) => void;
  onRemove?: (key: string) => void;
  onApplySwap?: (oldKey: string, newKey: string) => void;
}

function NicheDefs({ uid, hot, pathD }: { uid: string; hot: boolean; pathD: string }) {
  return (
    <defs>
      <linearGradient id={`${uid}-bg`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor={hot ? 'var(--niche-hot-top)' : 'var(--niche-top)'} />
        <stop offset="42%" stopColor={hot ? 'var(--niche-hot-mid)' : 'var(--niche-mid)'} />
        <stop offset="100%" stopColor={hot ? 'var(--niche-hot-bot)' : 'var(--niche-bot)'} />
      </linearGradient>
      <radialGradient id={`${uid}-glow`} cx="50%" cy="60%" r="54%">
        <stop offset="0%" stopColor="#FFFFFF" stopOpacity={hot ? '0.42' : '0.10'} />
        <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
      </radialGradient>
      <clipPath id={`${uid}-clip`}>
        <path d={pathD} />
      </clipPath>
    </defs>
  );
}

function NicheSvg({
  uid,
  brand,
  country,
  hot,
  up,
  palette,
  focusIngredients,
  svgRef,
}: Pick<AlcoveProps, 'brand' | 'country' | 'hot' | 'palette' | 'focusIngredients' | 'svgRef'> & {
  uid: string;
  up: number;
}) {
  const isUs = country === 'us';
  const d = nichePath(country, up);
  const stroke = hot ? 'var(--niche-hot-stroke)' : isUs ? 'var(--niche-us-stroke)' : 'var(--niche-stroke)';
  return (
    <svg ref={svgRef} className="mc-niche-svg" viewBox={`0 ${-up} 220 ${408 + up}`} preserveAspectRatio="xMidYMax meet" aria-label={brand.name}>
      <NicheDefs uid={uid} hot={hot} pathD={d} />
      <path d={d} fill={`url(#${uid}-bg)`} />
      <path d={d} fill={`url(#${uid}-glow)`} />
      <path d={d} fill="none" stroke={stroke} strokeWidth={isUs ? '1.8' : '2.2'} />
      {!isUs && (
        <path d={innerCrownPath(up)} fill="none" stroke={hot ? 'var(--niche-hot-stroke-inner)' : 'var(--niche-stroke-inner)'} strokeWidth="1.4" />
      )}
      <g clipPath={`url(#${uid}-clip)`}>
        <ellipse cx="110" cy="401" rx="76" ry="8" fill="#04191C" opacity={hot ? '0.18' : '0.32'} />
        <g data-med-art="true" transform={`translate(110 400) scale(${MED_SCALE}) translate(-110 -400)`}>
          <MedicineArt brand={brand} country={country} idPrefix={uid} palette={palette} focusIngredients={focusIngredients} />
        </g>
      </g>
    </svg>
  );
}

export function Alcove(props: AlcoveProps) {
  const { brand, country, lang, hot, tall, dose, swap, palette, focusIngredients, preview, svgRef } = props;
  const uid = useId().replace(/:/g, '');
  const up = tall ? TALL_ARCH_UP : 0;

  return (
    <div className={`mc-niche${hot ? ' is-hot' : ''}`} data-brand-key={brand.key} data-frame={country === 'us' ? 'apothecary' : 'arch'}>
      <NicheSvg uid={uid} brand={brand} country={country} hot={hot} up={up} palette={palette} focusIngredients={focusIngredients} svgRef={svgRef} />
      <div className="mc-niche-ledge" aria-hidden="true" />
      <div className="mc-niche-caption">
        <b className="chip-name mc-niche-name" title={brand.name}>
          {brand.name}
        </b>
        {preview ? (
          <span className="mc-alcove-dose is-static">{LOOK_STRINGS[lang].doseNotSetShort}</span>
        ) : (
          <AlcoveControls
            brand={brand} lang={lang} dose={dose} swap={swap} popoverAlign={props.popoverAlign}
            scrollerRef={props.scrollerRef} onChangeDose={props.onChangeDose} onRemove={props.onRemove} onApplySwap={props.onApplySwap}
          />
        )}
      </div>
    </div>
  );
}

export function EmptyAlcove({ lang, country = 'in', onAddClick }: { lang: Lang; country?: CountryCode; onAddClick: () => void }) {
  const uid = useId().replace(/:/g, '');
  const s = LOOK_STRINGS[lang];
  const isUs = country === 'us';
  const d = nichePath(country, 0);

  return (
    <div className="mc-niche mc-niche-empty" data-frame={isUs ? 'apothecary' : 'arch'}>
      <button type="button" className="mc-empty-arch-btn" onClick={onAddClick} aria-label={s.addEmptyArchTitle}>
        <svg className="mc-niche-svg" viewBox="0 0 220 408" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
          <NicheDefs uid={uid} hot={false} pathD={d} />
          <path d={d} fill={`url(#${uid}-bg)`} />
          <path d={d} fill="none" stroke={isUs ? 'var(--niche-us-stroke)' : 'var(--niche-stroke)'} strokeWidth={isUs ? '2' : '2.4'} strokeDasharray="8 6" />
        </svg>
        <span className="mc-empty-plus" aria-hidden="true">
          <Plus size={34} weight="duotone" />
        </span>
      </button>
      <div className="mc-niche-ledge" aria-hidden="true" />
      <div className="mc-niche-caption">
        <b className="mc-niche-name">{s.addEmptyArchTitle}</b>
        <span className="mc-alcove-dose is-static">{s.addEmptyArchHint}</span>
      </div>
    </div>
  );
}
