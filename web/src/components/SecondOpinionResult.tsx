// The answer area of the second opinion panel: the reconciled findings and the caveats.
import { useMemo } from 'react';
import type { Lang } from '../i18n';
import type { SecondOpinionStrings } from '../i18n/secondOpinion';
import type { OpinionOutcome } from '../secondOpinionClient';
import type { CabinetItem } from '../secondOpinionNames';
import { reconcile } from '../secondOpinionReconcile';
import type { ClashItem } from '../types';
import { SecondOpinionFinding } from './SecondOpinionFinding';

interface SecondOpinionResultProps {
  outcome: Exclude<OpinionOutcome, { kind: 'unavailable' }>;
  items: CabinetItem[];
  clashes: ClashItem[];
  s: SecondOpinionStrings;
  lang: Lang;
  onShowClash: (clash: ClashItem) => void;
}

export function SecondOpinionResult({ outcome, items, clashes, s, lang, onShowClash }: SecondOpinionResultProps) {
  const { opinion } = outcome;
  const { findings, nothingFound } = useMemo(
    () => reconcile(opinion.concerns, clashes, items),
    [opinion, clashes, items]
  );
  return (
    <div className="so-result" data-testid="so-result">
      {nothingFound ? (
        <p className="so-nothing" data-testid="so-nothing">
          {s.nothing}
        </p>
      ) : (
        <ul className="so-findings">
          {findings.map((f) => (
            <SecondOpinionFinding
              key={f.id}
              finding={f}
              s={s}
              lang={lang}
              reasonLang={outcome.lang}
              onShowClash={onShowClash}
            />
          ))}
        </ul>
      )}
      {opinion.unrecognised.length > 0 && <p className="so-note">{s.unrecognised(opinion.unrecognised.join(', '))}</p>}
      <p className="so-note">{s.footnote}</p>
    </div>
  );
}
