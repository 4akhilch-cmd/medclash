// Reconciled AI answer area: language-mismatch notice (no auto-refetch), findings grouped clearly, and caveats.
import { Translate } from '@phosphor-icons/react';
import { useMemo } from 'react';
import type { Lang } from '../i18n';
import { LOOK_STRINGS } from '../i18n/look';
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
  liveAiNames?: readonly string[];
  onShowClash: (clash: ClashItem) => void;
}

export function SecondOpinionResult({ outcome, items, clashes, s, lang, liveAiNames = [], onShowClash }: SecondOpinionResultProps) {
  const { opinion } = outcome;
  const ls = LOOK_STRINGS[lang];
  const { findings, nothingFound } = useMemo(
    () => reconcile(opinion.concerns, clashes, items),
    [opinion, clashes, items]
  );
  const langDiffers = outcome.lang !== lang;

  return (
    <div className="so-result" data-testid="so-result">
      {langDiffers && (
        <p className="so-lang-note" data-testid="so-lang-note">
          <Translate size={16} weight="duotone" aria-hidden="true" />
          <span>{ls.aiEarlierLang(ls.langName[outcome.lang])}</span>
        </p>
      )}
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
              liveAiNames={liveAiNames}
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
