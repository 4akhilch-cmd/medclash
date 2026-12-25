// The headline test: ten full shelves, three runs. Numbers come from `python eval/cabinet_check.py`.
import { ArrowRight, GitBranch, Robot, ShieldCheck, type Icon as PhosphorIcon } from '@phosphor-icons/react';
import type { Lang } from '../i18n';
import { SHELF_TEST_STRINGS } from '../i18n/shelfTest';

const KNOWN_CLASHES = 39;
const SHELF_KEYS = 'xanax05,percocet5325,fosamax70,benadrylallergyliquigels25,xzzzquilnighttimesleepaid25mg,eliquis5,coumadin5';

interface ShelfScore {
  tone: 'llm' | 'graph' | 'both';
  icon: PhosphorIcon;
  low: number;
  high: number;
}

const SCORES: readonly ShelfScore[] = [
  { tone: 'llm', icon: Robot, low: 25, high: 27 },
  { tone: 'graph', icon: GitBranch, low: 30, high: 30 },
  { tone: 'both', icon: ShieldCheck, low: 35, high: 36 },
];

export function ShelfTest({ lang }: { readonly lang: Lang }) {
  const s = SHELF_TEST_STRINGS[lang];
  const labels = { llm: s.ai, graph: s.graph, both: s.both };
  return (
    <div className="avg-suite-block" data-testid="shelf-test">
      <p className="avg-lead">{s.lead}</p>
      <ul className="avg-scores">
        {SCORES.map(({ tone, icon: Icon, low, high }) => (
          <li key={tone} className={`avg-row avg-${tone}`} data-testid={`shelf-row-${tone}`}>
            <span className="avg-label">
              <Icon size={20} weight="duotone" aria-hidden="true" />
              <span>{labels[tone]}</span>
            </span>
            <span className="avg-bar" aria-hidden="true">
              <span className="avg-fill" style={{ width: `${Math.round((low / KNOWN_CLASHES) * 100)}%` }} />
            </span>
            <strong className="avg-score">{s.range(low, high, KNOWN_CLASHES)}</strong>
          </li>
        ))}
      </ul>
      <div className="avg-shelf-example">
        <p>{s.example}</p>
        <a className="mc-btn mc-btn-primary" href={`#cabinet=${SHELF_KEYS}&country=us&focus=xanax05,percocet5325`} data-testid="open-shelf">
          {s.tryShelf} <ArrowRight size={16} weight="bold" aria-hidden="true" />
        </a>
        <p className="avg-shelf-hint">{s.tryHint}</p>
      </div>
      <p className="avg-sub">{s.fine}</p>
    </div>
  );
}
