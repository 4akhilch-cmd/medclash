// One reconciled finding: state chip, the items, the AI's reason and, when proved, links to the graph cards.
import { Bot, GitBranch, ShieldCheck, type LucideIcon } from 'lucide-react';
import { localizeClash, type Lang } from '../i18n';
import type { SecondOpinionStrings } from '../i18n/secondOpinion';
import type { Finding, FindingState } from '../secondOpinionReconcile';
import type { ClashItem } from '../types';

interface SecondOpinionFindingProps {
  finding: Finding;
  s: SecondOpinionStrings;
  lang: Lang;
  /** Language the model wrote its reasons in; it differs from the UI for recorded answers. */
  reasonLang: Lang;
  onShowClash: (clash: ClashItem) => void;
}

const ICONS: Record<FindingState, LucideIcon> = { confirmed: ShieldCheck, ai_only: Bot, graph_only: GitBranch };

function GraphProof({ clash, s, lang, onShow }: { clash: ClashItem; s: SecondOpinionStrings; lang: Lang; onShow: () => void }) {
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

export function SecondOpinionFinding({ finding, s, lang, reasonLang, onShowClash }: SecondOpinionFindingProps) {
  const { state, items, concerns, clashes, otherGraphReason } = finding;
  const Icon = ICONS[state];
  const { chip, note } = s.states[state];
  return (
    <li className={`so-finding so-${state}`} data-testid={`so-finding-${state}`}>
      <div className="so-finding-head">
        <span className="so-chip">
          <Icon size={14} aria-hidden="true" />
          {chip}
        </span>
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
      {note && <p className="so-note">{note}</p>}
      {otherGraphReason && <p className="so-note">{s.otherReason}</p>}
    </li>
  );
}
