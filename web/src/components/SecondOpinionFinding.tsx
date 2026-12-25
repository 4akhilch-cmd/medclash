// One reconciled AI finding: clearly marks what the graph proved, what it could not verify, and what the AI missed.
import { CheckCircle, Graph, WarningCircle } from '@phosphor-icons/react';
import { localizeClash, type Lang } from '../i18n';
import { FORMULARY_STRINGS } from '../i18n/formulary';
import type { SecondOpinionStrings } from '../i18n/secondOpinion';
import type { Finding, FindingState } from '../secondOpinionReconcile';
import type { ClashItem } from '../types';

interface SecondOpinionFindingProps {
  finding: Finding;
  s: SecondOpinionStrings;
  lang: Lang;
  reasonLang: Lang;
  liveAiNames?: readonly string[];
  onShowClash: (clash: ClashItem) => void;
}

function StateIcon({ state }: { state: FindingState }) {
  if (state === 'confirmed') return <CheckCircle size={17} weight="duotone" aria-hidden="true" />;
  if (state === 'ai_only') return <WarningCircle size={17} weight="duotone" aria-hidden="true" />;
  return <Graph size={17} weight="duotone" aria-hidden="true" />;
}

function GraphProof({
  clash,
  s,
  lang,
  onShow,
}: {
  clash: ClashItem;
  s: SecondOpinionStrings;
  lang: Lang;
  onShow: () => void;
}) {
  const { title } = localizeClash(clash, lang);
  return (
    <p className="so-line">
      <strong>{s.graphSays}</strong> {title}.{' '}
      <button type="button" className="so-proof-link" onClick={onShow} aria-label={`${s.showProof}: ${title}`}>
        {s.showProof}
      </button>
    </p>
  );
}

export function SecondOpinionFinding({
  finding,
  s,
  lang,
  reasonLang,
  liveAiNames = [],
  onShowClash,
}: SecondOpinionFindingProps) {
  const { state, items, concerns, clashes, otherGraphReason, aiNamedForAnotherReason } = finding;
  const { chip, note } = s.states[state];
  const fromLiveLabelAi =
    state === 'ai_only' &&
    liveAiNames.some((n) => items.some((i) => i.toLowerCase().includes(n.toLowerCase()) || n.toLowerCase().includes(i.toLowerCase())));
  return (
    <li className={`so-finding so-${state}`} data-testid={`so-finding-${state}`}>
      <div className="so-finding-head">
        <span className="so-chip">
          <StateIcon state={state} />
          {chip}
        </span>
        {fromLiveLabelAi && (
          <span className="so-source-label-ai" data-testid="so-source-label-ai">
            {FORMULARY_STRINGS[lang].aiFallbackChip}
          </span>
        )}
        <strong className="so-items">{items.join(' + ')}</strong>
      </div>
      {concerns.map((c) => (
        <p key={`${c.type}:${c.reason}`} className="so-line">
          <strong>{s.aiSays}</strong> <span lang={reasonLang}>{c.reason}</span>
        </p>
      ))}
      {clashes.map((clash) => (
        <GraphProof key={clash.id} clash={clash} s={s} lang={lang} onShow={() => onShowClash(clash)} />
      ))}
      {note && <p className="so-note">{aiNamedForAnotherReason ? s.aiNamedOtherReason : note}</p>}
      {otherGraphReason && <p className="so-note">{s.otherReason}</p>}
    </li>
  );
}
