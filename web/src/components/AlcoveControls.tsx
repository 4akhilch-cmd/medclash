// Inline dose stepper, swap shortcut, and remove action popover for a shelf alcove.
import { ArrowSquareOut, ArrowsLeftRight, CaretDown, Trash } from '@phosphor-icons/react';
import type { RefObject } from 'react';
import { MAX_TABLETS_PER_DAY, stepDose } from '../doseOverrides';
import type { Lang } from '../i18n';
import { DOSE_STEPPER_STRINGS } from '../i18n/doseStepper';
import { FORMULARY_STRINGS } from '../i18n/formulary';
import { LOOK_STRINGS } from '../i18n/look';
import { brandAnswerSource } from '../liveFormulary';
import { ingredientsText } from '../strength';
import type { BrandSummary, SaferSwapItem } from '../types';
import { useDismissable } from '../useDismissable';

export interface AlcoveControlsProps {
  brand: BrandSummary;
  lang: Lang;
  dose: number | null;
  swap?: SaferSwapItem;
  popoverAlign?: 'left' | 'center' | 'right';
  scrollerRef?: RefObject<HTMLDivElement | null>;
  onChangeDose?: (key: string, next: number | null) => void;
  onRemove?: (key: string) => void;
  onApplySwap?: (oldKey: string, newKey: string) => void;
}

function DoseStepper({
  brand,
  lang,
  dose,
  onChangeDose,
}: Pick<AlcoveControlsProps, 'brand' | 'lang' | 'dose' | 'onChangeDose'>) {
  if (!onChangeDose) return null;
  const ds = DOSE_STEPPER_STRINGS[lang];
  return (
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
  );
}

type PopoverProps = Pick<
  AlcoveControlsProps,
  'brand' | 'lang' | 'dose' | 'swap' | 'onChangeDose' | 'onRemove' | 'onApplySwap'
> & { alignClass: string; onClose: () => void };

function AlcovePopover({ brand, lang, dose, swap, alignClass, onChangeDose, onRemove, onApplySwap, onClose }: PopoverProps) {
  const s = LOOK_STRINGS[lang];
  const fs = FORMULARY_STRINGS[lang];
  const src = brandAnswerSource(brand);
  const ingText = ingredientsText(brand.ingredients);
  return (
    <div className={`mc-alcove-popover${alignClass}`} role="group" aria-label={DOSE_STEPPER_STRINGS[lang].stepperGroup(brand.name)}>
      {ingText && <p className="mc-alcove-ings">{ingText}</p>}
      <p className="mc-alcove-source-note">
        <span>{fs.sourcePhrase[src]}</span>
        {brand.liveLabelUrl && (
          <>
            {' · '}
            <a href={brand.liveLabelUrl} target="_blank" rel="noopener noreferrer" className="source-link">
              {fs.liveLabelLink} <ArrowSquareOut size={12} weight="duotone" aria-hidden="true" />
            </a>
          </>
        )}
      </p>
      <DoseStepper brand={brand} lang={lang} dose={dose} onChangeDose={onChangeDose} />
      {swap && onApplySwap && (
        <button
          type="button"
          className="mc-alcove-action mc-alcove-swap"
          onClick={() => { onApplySwap(swap.forBrandKey, swap.swapBrandKey); onClose(); }}
        >
          <ArrowsLeftRight size={15} weight="duotone" aria-hidden="true" />
          <span>{s.swapIdeaShort(swap.swapBrand)}</span>
        </button>
      )}
      {onRemove && (
        <button type="button" className="mc-alcove-action mc-alcove-remove" aria-label={s.removeMedicine(brand.name)} onClick={() => onRemove(brand.key)}>
          <Trash size={15} weight="duotone" aria-hidden="true" />
          <span>{s.removeMedicine(brand.name)}</span>
        </button>
      )}
    </div>
  );
}

export function AlcoveControls(p: AlcoveControlsProps) {
  const { brand, lang, dose, popoverAlign = 'left', scrollerRef } = p;
  const { isOpen, close, setContainer, summaryProps } = useDismissable<HTMLDetailsElement, HTMLElement>({
    scrollContainerRef: scrollerRef,
  });
  const s = LOOK_STRINGS[lang];
  const fs = FORMULARY_STRINGS[lang];
  const src = brandAnswerSource(brand);
  const doseText = dose !== null ? s.dosePerDayShort(dose) : s.doseNotSetShort;
  const alignClass = popoverAlign === 'left' ? '' : ` is-align-${popoverAlign}`;

  return (
    <div className="mc-alcove-row">
      <details ref={setContainer} className="mc-alcove-menu" open={isOpen}>
        <summary {...summaryProps} className="mc-alcove-dose" data-testid={`change-dose-${brand.key}`}>
          <span>{doseText}</span>
          <span className="sr-only">, {s.editMedicine(brand.name)}</span>
          <CaretDown size={12} weight="bold" className="mc-alcove-caret" aria-hidden="true" />
        </summary>
        {isOpen && (
          <AlcovePopover
            brand={brand} lang={lang} dose={dose} swap={p.swap} alignClass={alignClass}
            onChangeDose={p.onChangeDose} onRemove={p.onRemove} onApplySwap={p.onApplySwap} onClose={() => close(false)}
          />
        )}
      </details>
      {src !== 'graph' && (
        <span className={`mc-alcove-source is-${src}`} data-testid={`alcove-source-${brand.key}`} data-source={src}>
          {fs.sourcePhrase[src]}
        </span>
      )}
    </div>
  );
}
