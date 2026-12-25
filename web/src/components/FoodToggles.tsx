// Clear foods & drinks strip under the peacock wall with country-aware food wording (US never shows Palak or Milk/Curd/Paneer).
import { CaretDown, ForkKnife, X } from '@phosphor-icons/react';
import type { Lang, UiStrings } from '../i18n';
import { foodLabelForCountry } from '../i18n/look';
import { MEAL_STRINGS } from '../i18n/meals';
import { mealNames } from '../meals';
import type { CountryCode, FoodItem, MealItem } from '../types';
import { useDismissable } from '../useDismissable';

interface FoodTogglesProps {
  t: UiStrings;
  lang?: Lang;
  country?: CountryCode;
  foods: FoodItem[];
  selectedKeys: string[];
  onToggle: (key: string) => void;
  meals?: MealItem[];
  /** Chosen meals with no warning, once the check has answered. */
  quietMeals?: MealItem[];
  onRemoveMeal?: (meal: MealItem) => void;
}

export function FoodToggles({
  t,
  lang = 'en',
  country = 'in',
  foods,
  selectedKeys,
  onToggle,
  meals = [],
  quietMeals = [],
  onRemoveMeal,
}: FoodTogglesProps) {
  const ms = MEAL_STRINGS[lang];
  const fromMeals = new Set(meals.flatMap((m) => m.foodKeys));
  const count = meals.length + selectedKeys.filter((k) => !fromMeals.has(k)).length;
  const { isOpen, setContainer, summaryProps } = useDismissable<HTMLDetailsElement, HTMLElement>({
    defaultOpen: selectedKeys.length + meals.length > 0,
  });
  return (
    <details
      ref={setContainer}
      className="mc-foods-disclosure"
      data-testid="foods-disclosure"
      open={isOpen}
    >
      <summary {...summaryProps} className="mc-foods-summary" data-testid="foods-toggle-btn">
        <ForkKnife size={18} weight="duotone" aria-hidden="true" />
        <span>
          {count > 0
            ? `${t.alsoHas} (${count})`
            : t.addFoodToggle()}
        </span>
        <CaretDown size={15} weight="duotone" className="mc-foods-caret" aria-hidden="true" />
      </summary>
      {meals.length > 0 && (
        <div className="mc-food-chips">
          {meals.map((meal) => (
            <button
              key={meal.key}
              type="button"
              className="mc-food-chip is-meal"
              data-testid={`meal-chip-${meal.key}`}
              aria-label={ms.remove(meal.names[lang])}
              onClick={() => onRemoveMeal?.(meal)}
            >
              {meal.names[lang]}
              <X size={14} weight="bold" aria-hidden="true" />
            </button>
          ))}
        </div>
      )}
      {quietMeals.length > 0 && (
        <p className="mc-meal-note" role="status">
          {ms.noWarning(mealNames(quietMeals, lang))}
        </p>
      )}
      <div className="mc-food-chips">
        {foods.map((food) => {
          const active = selectedKeys.includes(food.key);
          const label = foodLabelForCountry(food.key, food.name, lang, country, t.foodLabels);
          return (
            <button
              key={food.key}
              type="button"
              className={`mc-food-chip${active ? ' is-active' : ''}`}
              data-testid={`food-chip-${food.key}`}
              aria-pressed={active}
              onClick={() => onToggle(food.key)}
            >
              {label}
            </button>
          );
        })}
      </div>
    </details>
  );
}
