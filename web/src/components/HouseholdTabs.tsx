// Household member tabs (Mom, Dad, Grandpa, Custom) with roving keyboard navigation.
import { localizePersonName, type Lang, type UiStrings } from '../i18n';
import { handleTabListKeyDown } from '../tabKeys';
import type { PersonItem } from '../types';

interface HouseholdTabsProps {
  t: UiStrings;
  lang?: Lang;
  people: readonly PersonItem[];
  activePerson: string;
  onSelect: (name: string) => void;
  disabled?: boolean;
}

export function HouseholdTabs({ t, lang = 'en', people, activePerson, onSelect, disabled = false }: HouseholdTabsProps) {
  return (
    <div
      className="household-tabs"
      role="tablist"
      aria-label={t.householdTitle}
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
          <span className="person-name">{localizePersonName(person.name, lang)}</span>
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
