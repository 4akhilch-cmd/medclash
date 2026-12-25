// "Is this a meal?" AI names the foods in a dish we do not list; the person adds it, then the graph checks it.
import { ForkKnife, Plus } from '@phosphor-icons/react';
import { useState } from 'react';
import { MAX_DISH_CHARS } from '../../api/_lib/dish';
import { mealFromAi, readDish, type DishOutcome } from '../dishAi';
import { STRINGS, type Lang } from '../i18n';
import { foodLabelForCountry } from '../i18n/look';
import { MEAL_STRINGS } from '../i18n/meals';
import type { CountryCode, MealItem } from '../types';

interface DishReaderProps {
  readonly dish: string;
  readonly lang: Lang;
  readonly country: CountryCode;
  readonly onAdd: (meal: MealItem) => void;
}

function dishStatusText(
  outcome: DishOutcome | null,
  hasReading: boolean,
  dish: string,
  foods: string | undefined,
  s: (typeof MEAL_STRINGS)[Lang]
): string | null {
  if (hasReading) return foods ? s.dishHas(dish, foods) : s.dishNone(dish);
  if (!outcome) return null;
  return outcome.ok ? s.dishUnknown(dish) : s.dishFailed;
}

export function DishReader({ dish, lang, country, onAdd }: DishReaderProps) {
  const s = MEAL_STRINGS[lang];
  const [asking, setAsking] = useState(false);
  const [outcome, setOutcome] = useState<DishOutcome | null>(null);
  if (dish.length > MAX_DISH_CHARS) return null;

  const ask = async () => {
    setAsking(true);
    setOutcome(await readDish({ country, dish }));
    setAsking(false);
  };
  const reading = outcome?.ok && outcome.reading.known ? outcome.reading : null;
  const labels = STRINGS[lang].foodLabels;
  const foods = reading?.foods.map((k) => foodLabelForCountry(k, k, lang, country, labels)).join(', ');
  const statusText = dishStatusText(outcome, Boolean(reading), dish, foods, s);

  return (
    <div className="mc-dish" data-testid="dish-reader">
      {!reading && (
        <>
          <button type="button" className="mc-btn mc-btn-secondary" onClick={() => void ask()} disabled={asking}>
            <ForkKnife size={16} weight="duotone" aria-hidden="true" /> {asking ? s.reading : s.askDish(dish)}
          </button>
          <p className="unknown-medicine-note">{s.dishPrivacy}</p>
        </>
      )}
      <div role="status">{statusText && <p>{statusText}</p>}</div>
      {reading && (
        <button type="button" className="mc-btn mc-btn-primary" onClick={() => onAdd(mealFromAi(dish, reading))}>
          <Plus size={16} weight="bold" aria-hidden="true" /> {s.addDish(dish)}
        </button>
      )}
    </div>
  );
}
