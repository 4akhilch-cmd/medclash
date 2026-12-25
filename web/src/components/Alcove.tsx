// One Mughal-inspired apothecary arch on the peacock wall, with its medicine art, label, and inline dose/remove/swap menu.
import { ArrowsLeftRight, CaretDown, Plus, Trash } from '@phosphor-icons/react';
import { useId, useState } from 'react';
import { MAX_TABLETS_PER_DAY, stepDose } from '../doseOverrides';
import type { Lang } from '../i18n';
import { DOSE_STEPPER_STRINGS } from '../i18n/doseStepper';
import { LOOK_STRINGS } from '../i18n/look';
import { ingredientsText } from '../strength';
import type { BrandSummary, CountryCode, SaferSwapItem } from '../types';
import { MedicineArt, type MedPalette } from './MedicineArt';

export const MED_SCALE = 1.27;

export function archPath(up: number): string {
  const y = (v: number) => v - up;
  return `M4 420V${y(150)}C4 ${y(126)} 14 ${y(110)} 31 ${y(104)}C27 ${y(79)} 43 ${y(60)} 64 ${y(60)}C67 ${y(36)} 88 ${y(27)} 110 ${y(2)}C132 ${y(27)} 153 ${y(36)} 156 ${y(60)}C177 ${y(60)} 193 ${y(79)} 189 ${y(104)}C206 ${y(110)} 216 ${y(126)} 216 ${y(150)}V420Z`;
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
  svgRef?: (el: SVGSVGElement | null) => void;
  onChangeDose?: (key: string, next: number | null) => void;
  onRemove?: (key: string) => void;
  onApplySwap?: (oldKey: string, newKey: string) => void;
}

function AlcoveControls({
  brand,
  lang,
  dose,
  swap,
  onChangeDose,
  onRemove,
  onApplySwap,
}: Pick<AlcoveProps, 'brand' | 'lang' | 'dose' | 'swap' | 'onChangeDose' | 'onRemove' | 'onApplySwap'>) {
  const [open, setOpen] = useState(false);
  const s = LOOK_STRINGS[lang];
  const ds = DOSE_STEPPER_STRINGS[lang];
  const ingText = ingredientsText(brand.ingredients);
  const doseText = dose !== null ? s.dosePerDayShort(dose) : s.doseNotSetShort;

  return (
    <details
      className="mc-alcove-menu"
      open={open}
      onToggle={(e) => setOpen(e.currentTarget.open)}
    >
      <summary
        className="mc-alcove-dose"
        data-testid={`change-dose-${brand.key}`}
      >
        <span>{doseText}</span>
        <span className="sr-only">, {s.editMedicine(brand.name)}</span>
        <CaretDown size={13} weight="duotone" className="mc-alcove-caret" aria-hidden="true" />
      </summary>

      {open && (
        <div className="mc-alcove-popover" role="group" aria-label={ds.stepperGroup(brand.name)}>
          {ingText && <p className="mc-alcove-ings">{ingText}</p>}
          {onChangeDose && (
            <div className="mc-alcove-stepper">
              <span className="mc-alcove-step-label">{ds.tabletsPerDay}</span>
              <div className="mc-alcove-step-btns">
                <button
                  type="button"
                  className="mc-step-btn"
                  data-testid={`dose-dec-${brand.key}`}
                  disabled={dose === null}
                  aria-label={ds.decrease(brand.name)}
                  onClick={() => onChangeDose(brand.key, stepDose(dose, -1))}
                >
                  −
                </button>
                <span className="mc-step-val" data-testid={`dose-val-${brand.key}`} aria-live="polite">
                  {dose === null ? ds.notSet : String(dose)}
                </span>
                <button
                  type="button"
                  className="mc-step-btn"
                  data-testid={`dose-inc-${brand.key}`}
                  disabled={dose !== null && dose >= MAX_TABLETS_PER_DAY}
                  aria-label={ds.increase(brand.name)}
                  onClick={() => onChangeDose(brand.key, stepDose(dose, 1))}
                >
                  +
                </button>
              </div>
            </div>
          )}
          {swap && onApplySwap && (
            <button
              type="button"
              className="mc-alcove-action mc-alcove-swap"
              onClick={() => {
                onApplySwap(swap.forBrandKey, swap.swapBrandKey);
                setOpen(false);
              }}
            >
              <ArrowsLeftRight size={15} weight="duotone" aria-hidden="true" />
              <span>{s.swapIdeaShort(swap.swapBrand)}</span>
            </button>
          )}
          {onRemove && (
            <button
              type="button"
              className="mc-alcove-action mc-alcove-remove"
              aria-label={s.removeMedicine(brand.name)}
              onClick={() => onRemove(brand.key)}
            >
              <Trash size={15} weight="duotone" aria-hidden="true" />
              <span>{s.removeMedicine(brand.name)}</span>
            </button>
          )}
        </div>
      )}
    </details>
  );
}

export function Alcove(props: AlcoveProps) {
  const { brand, country, lang, hot, tall, dose, swap, palette, focusIngredients, preview, svgRef } = props;
  const uid = useId().replace(/:/g, '');
  const up = tall ? 105 : 0;
  const d = archPath(up);

  return (
    <div className={`mc-niche${hot ? ' is-hot' : ''}`} data-brand-key={brand.key}>
      <svg
        ref={svgRef}
        className="mc-niche-svg"
        viewBox={`0 ${-up} 220 ${432 + up}`}
        preserveAspectRatio="xMidYMax meet"
        aria-label={brand.name}
      >
        <defs>
          <linearGradient id={`${uid}-bg`} x2="0" y2="1">
            <stop stopColor={hot ? '#D9A9BC' : '#08464A'} />
            <stop offset=".45" stopColor={hot ? '#F6DFE8' : '#0F5F63'} />
            <stop offset="1" stopColor={hot ? '#FFF3F7' : '#1A7B7C'} />
          </linearGradient>
          <clipPath id={`${uid}-clip`}>
            <path d={d} />
          </clipPath>
        </defs>
        <path d={d} fill={`url(#${uid}-bg)`} />
        <path d={d} fill="none" stroke="#D9A441" strokeWidth="3.5" />
        <g clipPath={`url(#${uid}-clip)`}>
          <ellipse cx="112" cy="405" rx="96" ry="10" fill="#04272B" opacity=".28" />
          <g data-med-art="true" transform={`translate(110 402) scale(${MED_SCALE}) translate(-110 -402)`}>
            <MedicineArt
              brand={brand}
              country={country}
              idPrefix={uid}
              palette={palette}
              focusIngredients={focusIngredients}
            />
          </g>
        </g>
        <rect y="402" width="220" height="14" fill="#E9BC62" />
        <rect y="416" width="220" height="7" fill="#A97418" />
      </svg>

      <div className="mc-niche-caption">
        <b className="chip-name mc-niche-name" title={brand.name}>
          {brand.name}
        </b>
        {preview ? (
          <span className="mc-alcove-dose is-static">{LOOK_STRINGS[lang].doseNotSetShort}</span>
        ) : (
          <AlcoveControls
            brand={brand}
            lang={lang}
            dose={dose}
            swap={swap}
            onChangeDose={props.onChangeDose}
            onRemove={props.onRemove}
            onApplySwap={props.onApplySwap}
          />
        )}
      </div>
    </div>
  );
}

export function EmptyAlcove({ lang, onAddClick }: { lang: Lang; onAddClick: () => void }) {
  const uid = useId().replace(/:/g, '');
  const s = LOOK_STRINGS[lang];
  const d = archPath(0);

  return (
    <div className="mc-niche mc-niche-empty">
      <button
        type="button"
        className="mc-empty-arch-btn"
        onClick={onAddClick}
        aria-label={s.addEmptyArchTitle}
      >
        <svg className="mc-niche-svg" viewBox="0 0 220 432" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-ebg`} x2="0" y2="1">
              <stop stopColor="#08464A" />
              <stop offset=".5" stopColor="#0F5F63" />
              <stop offset="1" stopColor="#166E70" />
            </linearGradient>
          </defs>
          <path d={d} fill={`url(#${uid}-ebg)`} />
          <path d={d} fill="none" stroke="#D9A441" strokeWidth="3.5" strokeDasharray="8 6" />
          <rect y="402" width="220" height="14" fill="#E9BC62" />
          <rect y="416" width="220" height="7" fill="#A97418" />
        </svg>
        <span className="mc-empty-plus" aria-hidden="true">
          <Plus size={36} weight="duotone" />
        </span>
      </button>
      <div className="mc-niche-caption">
        <b className="mc-niche-name">{s.addEmptyArchTitle}</b>
        <span className="mc-alcove-dose is-static">{s.addEmptyArchHint}</span>
      </div>
    </div>
  );
}
