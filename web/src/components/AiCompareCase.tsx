// One blind-test case: what Gemini answered alone, what the graph found, and a live run button when in graph.
import { GitBranch, Robot } from '@phosphor-icons/react';
import type { AiCompareStrings } from '../i18n/aiCompare';
import type { BlindCaseKind, LlmCase } from '../llmBaseline';

interface AiCompareCaseProps {
  c: LlmCase;
  kind: BlindCaseKind;
  s: AiCompareStrings;
  onTry: () => void;
}

function verdictText(verdict: string, s: AiCompareStrings): string {
  if (verdict === 'CLASH_FOUND') return s.clashFound;
  if (verdict === 'NO_CLASH_FOUND') return s.noClash;
  return verdict ? verdict.toLowerCase().replace(/_/g, ' ') : s.noAnswer;
}

function formatList(items: string[]): string {
  return items.map((x) => x.replace(/_/g, ' ')).join(', ');
}

export function AiCompareCase({ c, kind, s, onTry }: AiCompareCaseProps) {
  const canRunLocally = c.brand_keys.length > 0;
  const graphSummary = canRunLocally
    ? `${verdictText(c.graph_verdict, s)}${c.graph_rules.length > 0 ? ` (${formatList(c.graph_rules)})` : ''}`
    : s.notInGraph;

  return (
    <article className={`avg-case avg-case-${kind}`} data-testid={`avg-case-${c.id}`}>
      <div className="avg-case-head">
        <span className={`avg-case-badge avg-badge-${kind}`}>{s.caseKindLabels[kind]}</span>
        <span className="avg-case-id">{c.id}</span>
      </div>
      <h4 className="avg-case-title">{[...c.brands, ...c.foods].join(' + ')}</h4>
      <p className="avg-llm">
        <Robot size={18} weight="duotone" aria-hidden="true" /> <strong>{s.aiAnswer}</strong>{' '}
        {verdictText(c.llm_verdict, s)}
        {c.llm_types.length > 0 && ` (${formatList(c.llm_types)})`}
      </p>
      {c.llm_explanation && (
        <blockquote className="avg-quote" lang="en">
          {c.llm_explanation}
        </blockquote>
      )}
      <p className="avg-truth">
        <GitBranch size={18} weight="duotone" aria-hidden="true" /> <strong>{s.graphAnswer}</strong>{' '}
        {graphSummary}
      </p>
      {canRunLocally ? (
        <button type="button" className="avg-try" onClick={onTry} data-testid={`avg-try-${c.id}`}>
          {s.tryCase}
        </button>
      ) : (
        <p className="avg-not-runnable" data-testid={`avg-unlisted-${c.id}`}>
          {s.notInGraphHint}
        </p>
      )}
    </article>
  );
}
