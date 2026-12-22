// Results tab bar (Clash paths / Daily schedule / Graph explorer) plus the doctor-visit sheet button.
import { CalendarClock, Network, ShieldAlert } from 'lucide-react';
import type { ReactNode } from 'react';
import type { ResultsTab } from '../appTypes';
import type { UiStrings } from '../i18n';
import { handleTabListKeyDown } from '../tabKeys';

interface ResultsTabsProps {
  t: UiStrings;
  activeTab: ResultsTab;
  clashCount: number | null;
  onSelect: (tab: ResultsTab) => void;
  actions: ReactNode;
}

export function ResultsTabs({ t, activeTab, clashCount, onSelect, actions }: ResultsTabsProps) {
  const tabProps = (tab: ResultsTab) => ({
    id: `tab-${tab}`,
    type: 'button' as const,
    role: 'tab',
    'aria-selected': activeTab === tab,
    'aria-controls': `panel-${tab}`,
    className: `view-tab-btn ${activeTab === tab ? 'is-active' : ''}`,
    onClick: () => onSelect(tab),
  });
  return (
    <div className="view-tabs-bar">
      <div className="view-tabs" role="tablist" aria-label="Results view" onKeyDown={handleTabListKeyDown}>
        <button {...tabProps('checker')}>
          <ShieldAlert size={15} aria-hidden="true" />
          {t.tabClashPaths}
          {clashCount !== null && <span className="view-tab-count">{clashCount}</span>}
        </button>
        <button {...tabProps('schedule')}>
          <CalendarClock size={15} aria-hidden="true" />
          {t.tabDailySchedule}
        </button>
        <button {...tabProps('explorer')}>
          <Network size={15} aria-hidden="true" />
          {t.tabGraphExplorer}
        </button>
      </div>
      <div className="view-tabs-actions">{actions}</div>
    </div>
  );
}
