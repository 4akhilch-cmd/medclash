// Benchmark comparison: a flat table, Gemini alone, the graph, and both together, on the same cabinets.
import { Bot, ExternalLink, GitBranch, ShieldCheck, Table2, X, type LucideIcon } from 'lucide-react';
import { useState } from 'react';
import type { Lang } from '../i18n';
import { AI_COMPARE_STRINGS, type AiCompareStrings } from '../i18n/aiCompare';
import { PUBLISHED, RESULTS_URL, sampleCases, scoreText, type LlmBaseline, type LlmCase } from '../llmBaseline';
import '../styles/ai-compare.css';
import { AiCompareCase } from './AiCompareCase';

interface AiVsGraphPanelProps {
  data: LlmBaseline;
  lang: Lang;
  onTryCase: (c: LlmCase) => void;
  onClose: () => void;
}

interface Row {
  tone: 'flat' | 'llm' | 'graph' | 'both';
  icon: LucideIcon;
  label: string;
  score: { strict: number; total: number; false_alarms?: number };
}

function rowsFor(data: LlmBaseline, s: AiCompareStrings): Row[] {
  const rows: Row[] = [
    { tone: 'flat', icon: Table2, label: s.flat, score: PUBLISHED.flat },
    { tone: 'llm', icon: Bot, label: s.ai, score: data.suites.ablation },
    { tone: 'graph', icon: GitBranch, label: s.graph, score: PUBLISHED.graph },
  ];
  return data.hybrid ? [...rows, { tone: 'both', icon: ShieldCheck, label: s.both, score: data.hybrid }] : rows;
}

function ScoreRow({ row, s }: { row: Row; s: AiCompareStrings }) {
  const { icon: Icon, label, score, tone } = row;
  const pct = score.total > 0 ? Math.round((score.strict / score.total) * 100) : 0;
  return (
    <li className={`avg-row avg-${tone}`} data-testid={`avg-row-${tone}`}>
      <span className="avg-label">
        <Icon size={14} aria-hidden="true" />
        <span>
          {label}
          {score.false_alarms !== undefined && <small className="avg-alarms">{s.falseAlarms(score.false_alarms)}</small>}
        </span>
      </span>
      <span className="avg-bar" aria-hidden="true">
        <span className="avg-fill" style={{ width: `${pct}%` }} />
      </span>
      <strong className="avg-score">{scoreText(score)}</strong>
    </li>
  );
}

function CaseBrowser({ cases, s, onTryCase }: { cases: LlmCase[]; s: AiCompareStrings; onTryCase: (c: LlmCase) => void }) {
  const [index, setIndex] = useState(0);
  const current = cases[index];
  if (!current) return null;
  return (
    <>
      <AiCompareCase c={current} s={s} onTry={() => onTryCase(current)} />
      {cases.length > 1 && (
        <div className="avg-nav" role="group" aria-label={s.casesLabel}>
          {cases.map((c, i) => (
            <button key={c.id} type="button" aria-pressed={i === index} className="avg-dot" onClick={() => setIndex(i)}>
              {c.id}
            </button>
          ))}
        </div>
      )}
    </>
  );
}

export function AiVsGraphPanel({ data, lang, onTryCase, onClose }: AiVsGraphPanelProps) {
  const s = AI_COMPARE_STRINGS[lang];
  const { ablation, blind_v2: blind } = data.suites;
  return (
    <section className="avg-container" aria-labelledby="avg-title" data-testid="ai-vs-graph-panel">
      <div className="avg-panel">
        <div className="avg-head">
          <h2 id="avg-title">{s.title}</h2>
          <button type="button" className="avg-close" onClick={onClose} aria-label={s.close}>
            <X size={16} aria-hidden="true" />
          </button>
        </div>
        <p className="avg-sub">{s.intro(ablation.total, data.models.join(', '))}</p>
        <ul className="avg-scores">
          {rowsFor(data, s).map((row) => (
            <ScoreRow key={row.tone} row={row} s={s} />
          ))}
        </ul>
        {blind && <p className="avg-blind">{s.blind(scoreText(blind), scoreText(PUBLISHED.graphBlind))}</p>}
        <CaseBrowser cases={sampleCases(data)} s={s} onTryCase={onTryCase} />
        <a className="avg-link" href={RESULTS_URL} target="_blank" rel="noopener noreferrer">
          {s.method} <ExternalLink size={12} aria-hidden="true" />
        </a>
      </div>
    </section>
  );
}
