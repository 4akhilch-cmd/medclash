// Household member tabs (Mom, Dad, Grandpa, Custom) with roving keyboard navigation.
import type { UiStrings } from '../i18n';
import { handleTabListKeyDown } from '../tabKeys';
import type { PersonItem } from '../types';

interface HouseholdTabsProps {
  t: UiStrings;
  people: readonly PersonItem[];
  activePerson: string;
  onSelect: (name: string) => void;
  disabled?: boolean;
}

export function HouseholdTabs({ t, people, activePerson, onSelect, disabled = false }: HouseholdTabsProps) {
  return (
    <div
      className="household-tabs"
      role="tablist"
      aria-label="Household members"
      onKeyDown={handleTabListKeyDown}
    >
      {people.map((person) => (
        <button
          key={person.name}
          type="button"
          role="tab"
          aria-selected={activePerson === person.name}
          disabled={disabled}
          className={`household-btn ${activePerson === person.name ? 'is-active' : ''}`}
          onClick={() => onSelect(person.name)}
        >
          <span className="person-name">{person.name}</span>
          {person.age ? <span className="person-age">{person.age}y</span> : null}
          <span className="person-count">{person.brands.length}</span>
        </button>
      ))}
      <button
        type="button"
        role="tab"
        aria-selected={activePerson === 'Custom'}
        disabled={disabled}
        className={`household-btn ${activePerson === 'Custom' ? 'is-active' : ''}`}
        onClick={() => onSelect('Custom')}
      >
        <span className="person-name">{t.customTab}</span>
      </button>
    </div>
  );
}
