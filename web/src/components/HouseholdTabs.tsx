// Household member pills inside the peacock wall (3D faces for Mom/Dad/Grandpa, initial for others, Add/Custom).
import { Plus } from '@phosphor-icons/react';
import { useEffect, useRef } from 'react';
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

const KNOWN_FACES = new Set(['mom', 'dad', 'grandpa']);
const PERSON_ORDER: Record<string, number> = { mom: 0, dad: 1, grandpa: 2 };

export function orderPeople(people: readonly PersonItem[]): PersonItem[] {
  return [...people].sort((a, b) => {
    const ra = PERSON_ORDER[a.name.trim().toLowerCase()] ?? 99;
    const rb = PERSON_ORDER[b.name.trim().toLowerCase()] ?? 99;
    return ra !== rb ? ra - rb : a.name.localeCompare(b.name);
  });
}

function PersonAvatar({ name }: { name: string }) {
  const key = name.trim().toLowerCase();
  if (KNOWN_FACES.has(key)) {
    return <img src={`/look/${key}.png`} alt="" className="mc-fam-avatar" width={38} height={38} />;
  }
  const initial = name.trim().charAt(0).toUpperCase() || '?';
  return (
    <span className="mc-fam-initial" aria-hidden="true">
      {initial}
    </span>
  );
}

export function HouseholdTabs({
  t,
  lang = 'en',
  people,
  activePerson,
  onSelect,
  disabled = false,
}: HouseholdTabsProps) {
  const ordered = orderPeople(people);
  const rowRef = useRef<HTMLDivElement | null>(null);
  // On a phone the row scrolls sideways: keep the chosen tab in view without moving the page.
  useEffect(() => {
    const row = rowRef.current;
    const tab = row?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (row && tab) row.scrollLeft = tab.offsetLeft - row.offsetLeft - (row.clientWidth - tab.offsetWidth) / 2;
  }, [activePerson]);
  return (
    <div
      ref={rowRef}
      className="mc-fam"
      role="tablist"
      aria-label={t.householdTitle}
      onKeyDown={handleTabListKeyDown}
    >
      {ordered.map((person) => {
        const active = activePerson === person.name;
        return (
          <button
            key={person.name}
            type="button"
            role="tab"
            aria-selected={active}
            disabled={disabled}
            className={`household-btn mc-fam-btn${active ? ' is-active' : ''}`}
            onClick={() => onSelect(person.name)}
          >
            <PersonAvatar name={person.name} />
            <span className="person-name">{localizePersonName(person.name, lang)}</span>
          </button>
        );
      })}
      <button
        type="button"
        role="tab"
        aria-selected={activePerson === 'Custom'}
        disabled={disabled}
        className={`household-btn mc-fam-btn mc-fam-custom${activePerson === 'Custom' ? ' is-active' : ''}`}
        onClick={() => onSelect('Custom')}
      >
        <span className="mc-fam-initial mc-fam-plus" aria-hidden="true">
          <Plus size={18} weight="duotone" />
        </span>
        <span className="person-name">{t.customTab}</span>
      </button>
    </div>
  );
}
