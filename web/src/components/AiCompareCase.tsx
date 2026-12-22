// One benchmark case: what Gemini answered on its own, what was expected, and a button to run it live.
import { Bot, Check, GitBranch, X } from 'lucide-react';
import type { AiCompareStrings } from '../i18n/aiCompare';
import type { LlmCase } from '../llmBaseline';

interface AiCompareCaseProps {
  c: LlmCase;
  s: AiCompareStrings;
  onTry: () => void;
}

function verdictText(verdict: string, s: AiCompareStrings): string {
  if (verdict === 'CLASH_FOUND') return s.clashFound;
  if (verdict === 'NO_CLASH_FOUND') return s.noClash;
  return verdict ? verdict.toLowerCase().replace(/_/g, ' ') : s.noAnswer;
}

export function AiCompareCase({ c, s, onTry }: AiCompareCaseProps) {
  const ResultIcon = c.strict_pass ? Check : X;
  return (
    <article className="avg-case avg-case-neutral" data-testid={`avg-case-${c.id}`}>
      <h3 className="avg-case-title">{[...c.brands, ...c.foods].join(' + ')}</h3>
      <p className="avg-llm">
        <Bot size={14} aria-hidden="true" /> <strong>{s.aiAnswer}</strong> {verdictText(c.llm_verdict, s)}
        {c.llm_types.length > 0 && ` (${c.llm_types.join(', ').replace(/_/g, ' ')})`}
      </p>
      {c.llm_explanation && (
        <blockquote className="avg-quote" lang="en">
          {c.llm_explanation}
        </blockquote>
      )}
      <p className="avg-truth">
        <GitBranch size={14} aria-hidden="true" /> <strong>{s.expected}</strong> {c.expected_rule.replace(/_/g, ' ')}
      </p>
      <p className="avg-truth">
        <ResultIcon size={14} aria-hidden="true" /> {c.strict_pass ? s.matched : s.notMatched}
      </p>
      <button type="button" className="avg-try" onClick={onTry} data-testid={`avg-try-${c.id}`}>
        {s.tryCase}
      </button>
    </article>
  );
}
