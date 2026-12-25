// Daily totals of shared vitamins and minerals: over the limit first, the rest folded away (queries/nutrient_total.cypher).
import { CaretDown, Pill } from '@phosphor-icons/react';
import type { Lang } from '../i18n';
import { NUTRIENT_STRINGS, type NutrientStrings } from '../i18n/nutrients';
import { formatNutrientAmount, type NutrientEntryBase, type NutrientOverItem, type NutrientTotals } from '../nutrientTotals';
import { useDismissable } from '../useDismissable';
import '../look/nutrients.css';

const amount = (n: NutrientEntryBase, mg: number) => formatNutrientAmount(mg, n.displayUnit, n.ingredientKey);

function OverRow({ item, s }: { item: NutrientOverItem; s: NutrientStrings }) {
  const line = item.basis === 'daily' ? s.perDay : s.oneOfEach;
  return (
    <li className="mc-nutrient-over" data-testid={`nutrient-over-${item.ingredientKey}`}>
      <strong className="mc-nutrient-name">{s.overTitle(item.ingredient)}</strong>
      <span>{line(amount(item, item.totalMg), amount(item, item.limitMg))}</span>
      <span className="mc-nutrient-from">
        {s.from}: {item.products.map((p) => p.brand).join(' + ')}
      </span>
      <a href={item.source} target="_blank" rel="noopener noreferrer" className="source-link">
        {s.source} {new URL(item.source).hostname.replace(/^www\./, '')}
      </a>
    </li>
  );
}

export function NutrientTotalsCard({ nutrients, lang }: { nutrients: NutrientTotals; lang: Lang }) {
  const s = NUTRIENT_STRINGS[lang];
  const { isOpen: notesOpen, setContainer: setNotesContainer, summaryProps: notesSummary } =
    useDismissable<HTMLDetailsElement, HTMLElement>();
  const { over, within, unknown } = nutrients;
  const rest = within.length + unknown.length;
  if (over.length + rest === 0) return null;
  return (
    <section className={`mc-nutrients${over.length > 0 ? ' is-over' : ''}`} data-testid="nutrient-totals">
      <h2 className="mc-nutrients-title">
        <Pill size={20} weight="duotone" aria-hidden="true" />
        {s.heading}
      </h2>
      {over.length > 0 && (
        <>
          <ul>
            {over.map((item) => (
              <OverRow key={item.ingredientKey} item={item} s={s} />
            ))}
          </ul>
          <p className="mc-nutrient-advice">{s.advice}</p>
        </>
      )}
      {rest > 0 && (
        <details ref={setNotesContainer} open={notesOpen}>
          <summary {...notesSummary}>
            {s.notesTitle(rest)}
            <CaretDown size={16} weight="duotone" aria-hidden="true" />
          </summary>
          <ul>
            {within.map((n) => (
              <li key={n.ingredientKey}>{s.withinLine(n.ingredient, amount(n, n.totalMg), amount(n, n.limitMg))}</li>
            ))}
            {unknown.map((n) => (
              <li key={n.ingredientKey}>{s.unknownLine(n.ingredient, s.reasons[n.reason])}</li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
