// Warning for a painkiller, a blood pressure medicine and a water pill in one cabinet (queries/triple_risk.cypher).
import type { Lang } from '../i18n';
import { TRIPLE_RISK_STRINGS } from '../i18n/tripleRisk';
import { TRIPLE_SOURCES, tripleBrands, type TripleRisk } from '../tripleRisk';
import { CabinetLoadCard } from './CabinetLoadCard';

interface TripleRiskCardProps {
  risk: TripleRisk;
  sourceLabel: string;
  lang: Lang;
  selected?: boolean;
  onSelect?: () => void;
}

export function TripleRiskCard({ risk, sourceLabel, lang, selected = false, onSelect }: TripleRiskCardProps) {
  const s = TRIPLE_RISK_STRINGS[lang];
  return (
    <CabinetLoadCard
      testId="triple-risk"
      ariaLabel={s.sheetHeading}
      badge={s.badge}
      kind={s.kind}
      title={tripleBrands(risk).join(' + ')}
      members={risk.members.map((m) => ({
        key: `${m.role}-${m.brandKey}-${m.ingredient}`,
        role: s.roles[m.role],
        brand: m.brand,
        ingredient: m.ingredient,
      }))}
      body={s.body}
      pairNote={s.pairNote}
      todoLabel={s.todoLabel}
      todo={s.todo}
      sourceLabel={sourceLabel}
      sources={TRIPLE_SOURCES}
      queryFile="queries/triple_risk.cypher"
      selected={selected}
      onSelect={onSelect}
    />
  );
}
