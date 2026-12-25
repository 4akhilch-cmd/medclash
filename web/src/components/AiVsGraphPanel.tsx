// Benchmark comparison: blind test first (from eval/llm_baseline.json), 3 blind cases, then our own build set.
import {
  ArrowSquareOut,
  GitBranch,
  Robot,
  ShieldCheck,
  X,
  type Icon as PhosphorIcon,
} from '@phosphor-icons/react';
import { useState } from 'react';
import type { Lang } from '../i18n';
import type { CountryCode } from '../types';
import { AI_COMPARE_STRINGS, type AiCompareStrings } from '../i18n/aiCompare';
import {
  blindShowcaseCases,
  RESULTS_URL,
  scoreText,
  type BlindShowcaseCase,
  type LlmBaseline,
  type LlmCase,
  type LlmSuiteSummary,
  type SuiteSubScore,
} from '../llmBaseline';
import '../look/judge.css';
import { SHELF_TEST_STRINGS } from '../i18n/shelfTest';
import { useDismissable } from '../useDismissable';
import { useScrollIntoView } from '../useScrollIntoView';
import { AiCompareCase } from './AiCompareCase';
import { ShelfTest } from './ShelfTest';

interface AiVsGraphPanelProps {
  country?: CountryCode;
  data: LlmBaseline | null;
  lang: Lang;
  onTryCase: (c: LlmCase) => void;
  onClose: () => void;
}

interface Row {
  tone: 'llm' | 'graph' | 'both';
  icon: PhosphorIcon;
  label: string;
  score: SuiteSubScore;
  controls?: number;
}

function rowsForSuite(suite: LlmSuiteSummary, s: AiCompareStrings, fallbackHybrid?: SuiteSubScore): Row[] {
  const rows: Row[] = [
    { tone: 'llm', icon: Robot, label: s.ai, score: suite, controls: suite.negatives },
  ];
  if (suite.graph) {
    rows.push({ tone: 'graph', icon: GitBranch, label: s.graph, score: suite.graph, controls: suite.negatives });
  }
  const hybrid = suite.hybrid ?? fallbackHybrid;
  if (hybrid) {
    rows.push({ tone: 'both', icon: ShieldCheck, label: s.both, score: hybrid, controls: suite.negatives });
  }
  return rows;
}

function ScoreRow({ row, s, testPrefix }: { row: Row; s: AiCompareStrings; testPrefix: string }) {
  const { icon: Icon, label, score, tone, controls } = row;
  const pct = score.total > 0 ? Math.round((score.strict / score.total) * 100) : 0;
  return (
    <li className={`avg-row avg-${tone}`} data-testid={`${testPrefix}-${tone}`}>
      <span className="avg-label">
        <Icon size={20} weight="duotone" aria-hidden="true" />
        <span>
          {label}
          {score.false_alarms !== undefined && (
            <small className="avg-alarms">{s.falseAlarms(score.false_alarms, controls)}</small>
          )}
        </span>
      </span>
      <span className="avg-bar" aria-hidden="true">
        <span className="avg-fill" style={{ width: `${pct}%` }} />
      </span>
      <strong className="avg-score">{scoreText(score)}</strong>
    </li>
  );
}

function BlindCaseBrowser({
  cases,
  s,
  onTryCase,
}: {
  cases: BlindShowcaseCase[];
  s: AiCompareStrings;
  onTryCase: (c: LlmCase) => void;
}) {
  const [index, setIndex] = useState(0);
  const current = cases[index];
  if (!current) return null;
  return (
    <div className="avg-cases-block" data-testid="avg-blind-cases">
      <h3 className="avg-section-heading">{s.casesHeading}</h3>
      <div className="avg-nav" role="group" aria-label={s.casesLabel}>
        {cases.map((entry, i) => (
          <button
            key={entry.item.id}
            type="button"
            aria-pressed={i === index}
            className="avg-dot"
            data-testid={`avg-case-tab-${entry.kind}`}
            onClick={() => setIndex(i)}
          >
            {s.caseKindLabels[entry.kind]}
          </button>
        ))}
      </div>
      <AiCompareCase c={current.item} kind={current.kind} s={s} onTry={() => onTryCase(current.item)} />
    </div>
  );
}


function EarlierTests({
  data,
  s,
  country,
  onTryCase,
}: {
  readonly data: LlmBaseline;
  readonly s: AiCompareStrings;
  readonly country?: CountryCode;
  readonly onTryCase: (c: LlmCase) => void;
}) {
  const { ablation, blind_v2: blind } = data.suites;
  const blindRows = blind ? rowsForSuite(blind, s) : [];
  const ownRows = rowsForSuite(ablation, s, data.hybrid);
  const showcase = blindShowcaseCases(data, country);
  return (
    <>
        {blind && (
        <div className="avg-suite-block" data-testid="avg-blind-section">
          <h3 className="avg-section-heading">{s.blindHeading(blind.total)}</h3>
          <p className="avg-sub">{s.blindIntro(blind.total, data.models.join(', '))}</p>
          <ul className="avg-scores">
            {blindRows.map((row) => (
              <ScoreRow key={row.tone} row={row} s={s} testPrefix="avg-blind-row" />
            ))}
          </ul>
          {blind.negatives !== undefined && blind.false_alarms !== undefined && (
            <p className="avg-controls-note" data-testid="avg-blind-controls">
              {s.blindControlsNote(blind.false_alarms, blind.negatives)}
            </p>
          )}
          <div className="avg-honest-note" data-testid="avg-why-pair">
            <strong>{s.whyPairTitle}:</strong> {s.whyPairBody}
          </div>
          <div className="avg-honest-note" data-testid="avg-live-run">
            <strong>{s.liveTitle}:</strong> {s.liveBody}
          </div>
        </div>
      )}

      <BlindCaseBrowser cases={showcase} s={s} onTryCase={onTryCase} />

      <div className="avg-own-block" data-testid="avg-own-section">
        <h3 className="avg-section-heading">{s.ownHeading(ablation.total)}</h3>
        <p className="avg-sub">{s.ownNote}</p>
        <ul className="avg-scores">
          {ownRows.map((row) => (
            <ScoreRow key={row.tone} row={row} s={s} testPrefix="avg-own-row" />
          ))}
        </ul>
      </div>
    </>
  );
}

export function AiVsGraphPanel({ data, lang, country, onTryCase, onClose }: AiVsGraphPanelProps) {
  const s = AI_COMPARE_STRINGS[lang];
  const panelRef = useScrollIntoView<HTMLDivElement>();
  const { setContainer } = useDismissable<HTMLElement>({
    open: true,
    onOpenChange: (next) => {
      if (!next) onClose();
    },
    triggerSelector: '[data-testid="ai-vs-graph-btn"]',
  });
  const { isOpen: earlierOpen, setContainer: setEarlierContainer, summaryProps: earlierSummary } =
    useDismissable<HTMLDetailsElement, HTMLElement>();

  return (
    <section
      ref={setContainer}
      className="avg-container"
      aria-labelledby="avg-title"
      data-testid="ai-vs-graph-panel"
      data-lang={lang}
    >
      <div ref={panelRef} className="avg-panel">
        <div className="avg-head">
          <h2 id="avg-title">{SHELF_TEST_STRINGS[lang].title}</h2>
          <button type="button" className="avg-close" onClick={onClose} aria-label={s.close}>
            <X size={20} weight="duotone" aria-hidden="true" />
          </button>
        </div>

        <ShelfTest lang={lang} onOpenShelf={onClose} />

        {data && (
          <details ref={setEarlierContainer} open={earlierOpen} className="avg-earlier" data-testid="avg-earlier">
            <summary {...earlierSummary}>{SHELF_TEST_STRINGS[lang].earlier}</summary>
            <EarlierTests data={data} s={s} country={country} onTryCase={onTryCase} />
          </details>
        )}

        <a className="avg-link" href={RESULTS_URL} target="_blank" rel="noopener noreferrer">
          {s.method} <ArrowSquareOut size={16} weight="duotone" aria-hidden="true" />
        </a>
      </div>
    </section>
  );
}
