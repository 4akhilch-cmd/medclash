// Navigation tabs (Warnings, Day plan, Why, For the doctor): centered under MedClash on desktop, fixed dock on phones.
import { Graph, ShieldWarning, Stethoscope, SunHorizon } from '@phosphor-icons/react';
import type { ReactNode } from 'react';
import type { ResultsTab } from '../appTypes';
import type { Lang, UiStrings } from '../i18n';
import { LOOK_STRINGS } from '../i18n/look';
import { handleTabListKeyDown } from '../tabKeys';

interface ResultsTabsProps {
  t: UiStrings;
  lang?: Lang;
  activeTab: ResultsTab;
  clashCount: number | null;
  onSelect: (tab: ResultsTab) => void;
  actions?: ReactNode;
}

export function ResultsTabs({ lang = 'en', activeTab, onSelect, actions }: ResultsTabsProps) {
  const s = LOOK_STRINGS[lang];
  const tabProps = (tab: ResultsTab) => ({
    id: `tab-${tab}`,
    type: 'button' as const,
    role: 'tab',
    'aria-selected': activeTab === tab,
    'aria-controls': `panel-${tab}`,
    className: `mc-tab-btn${activeTab === tab ? ' is-active' : ''}`,
    onClick: () => onSelect(tab),
  });

  return (
    <div className="mc-tabs-bar">
      <div className="mc-tabs" role="tablist" aria-label="Results view" onKeyDown={handleTabListKeyDown}>
        <button {...tabProps('checker')}>
          <ShieldWarning size={22} weight="duotone" className="mc-tab-icon" aria-hidden="true" />
          <span className="mc-tab-label">{s.tabWarnings}</span>
        </button>
        <button {...tabProps('schedule')}>
          <SunHorizon size={22} weight="duotone" className="mc-tab-icon" aria-hidden="true" />
          <span className="mc-tab-label">{s.tabDayPlan}</span>
        </button>
        <button {...tabProps('explorer')}>
          <Graph size={22} weight="duotone" className="mc-tab-icon" aria-hidden="true" />
          <span className="mc-tab-label">{s.tabWhy}</span>
        </button>
        <button {...tabProps('doctor')}>
          <Stethoscope size={22} weight="duotone" className="mc-tab-icon" aria-hidden="true" />
          <span className="mc-tab-label mc-tab-full">{s.tabDoctor}</span>
          <span className="mc-tab-label mc-tab-short">{s.tabDoctorShort}</span>
        </button>
      </div>
      {actions && <div className="view-tabs-actions">{actions}</div>}
    </div>
  );
}
