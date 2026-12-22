// Doctor sheet section: the pairs we have too little data to check, so a pharmacist sees the gaps.
import { COVERAGE_STRINGS } from '../i18n/coverage';
import type { Lang } from '../i18n';
import type { PairCell } from '../pairMatrix';

export function SheetGapsSection({ gaps, lang }: { gaps: PairCell[]; lang: Lang }) {
  const s = COVERAGE_STRINGS[lang];
  if (gaps.length === 0) return null;
  return (
    <section className="sheet-section" data-testid="sheet-coverage-gaps">
      <h3>
        {s.sheetHeading} ({gaps.length})
      </h3>
      <p>{s.sheetIntro}</p>
      <ul className="sheet-questions-list">
        {gaps.map((g) => (
          <li key={`${g.a.key}+${g.b.key}`}>
            <span className="sheet-checkbox" aria-hidden="true">☐</span>
            <span>
              {g.a.name} + {g.b.name} ({s.noDataFor(g.unknown.join(', '))})
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
