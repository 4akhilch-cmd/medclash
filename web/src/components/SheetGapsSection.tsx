// Doctor sheet section: the pairs we could not fully check, so a pharmacist sees the gaps.
import { pairDetail } from '../coverageDetail';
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
              {g.a.name} + {g.b.name} ({pairDetail(g, s)})
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
