// Collapsible "also has" food toggles (grapefruit juice, alcohol, ...).
import { ChevronDown, Utensils } from 'lucide-react';
import type { UiStrings } from '../i18n';
import type { FoodItem } from '../types';

interface FoodTogglesProps {
  t: UiStrings;
  foods: FoodItem[];
  selectedKeys: string[];
  onToggle: (key: string) => void;
}

export function FoodToggles({ t, foods, selectedKeys, onToggle }: FoodTogglesProps) {
  return (
    <details
      className="foods-disclosure"
      data-testid="foods-disclosure"
      open={selectedKeys.length > 0 ? true : undefined}
    >
      <summary className="foods-toggle-summary" data-testid="foods-toggle-btn">
        <Utensils size={14} aria-hidden="true" />
        <span>
          {selectedKeys.length > 0
            ? `${t.alsoHas} (${selectedKeys.length})`
            : t.addFoodToggle(foods.length)}
        </span>
        <ChevronDown size={14} className="disclosure-chevron" aria-hidden="true" />
      </summary>
      <div className="food-toggles">
        {foods.map((food) => {
          const active = selectedKeys.includes(food.key);
          return (
            <button
              key={food.key}
              type="button"
              className={`food-chip ${active ? 'is-active' : ''}`}
              data-testid={`food-chip-${food.key}`}
              aria-pressed={active}
              onClick={() => onToggle(food.key)}
            >
              {t.foodLabels[food.key] ?? food.name}
            </button>
          );
        })}
      </div>
    </details>
  );
}
