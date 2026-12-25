// Shared whole-cabinet multi-medicine warning card reused by TripleRiskCard and BrainLoadCard.
import { ChatCircleDots, ShieldWarning } from '@phosphor-icons/react';
import { BRAIN_SOURCE, brainBrands, type BrainLoad } from '../brainLoad';
import type { Lang } from '../i18n';
import { BRAIN_LOAD_STRINGS } from '../i18n/brainLoad';

export interface CabinetLoadMember {
  key: string;
  role?: string;
  brand: string;
  ingredient: string;
}

export interface CabinetLoadCardProps {
  testId: string;
  ariaLabel: string;
  badge: string;
  kind: string;
  title: string;
  members: readonly CabinetLoadMember[];
  body: string;
  pairNote: string;
  todoLabel: string;
  todo: string;
  sourceLabel: string;
  sources: readonly { name: string; url: string }[];
  queryFile: string;
  selected?: boolean;
  onSelect?: () => void;
}

export function CabinetLoadCard(p: CabinetLoadCardProps) {
  return (
    <article
      className={`clash-card mc-detail-card clash-major triple-card${p.selected ? ' is-selected' : ''}`}
      data-testid={p.testId}
      aria-label={p.ariaLabel}
      onClick={p.onSelect}
    >
      <div className="mc-card-grid">
        <div className="mc-card-primary">
          <div className="mc-card-badges">
            <span className="mc-pill mc-pill-major">
              <ShieldWarning size={14} weight="duotone" aria-hidden="true" />
              {p.badge}
            </span>
            <span className="mc-pill mc-pill-calm">{p.kind}</span>
          </div>
          <h3 className="mc-detail-title">{p.title}</h3>
          <ul className="mc-hero-triple-list">
            {p.members.map((m) => (
              <li key={m.key}>
                {m.role && <span className="mc-triple-role">{m.role}</span>}
                <strong>{m.brand}</strong>
                <span className="mc-triple-ing">{m.ingredient}</span>
              </li>
            ))}
          </ul>
          <p className="mc-detail-consequence">{p.body}</p>
        </div>
        <div className="mc-card-aside">
          <p className="mc-detail-action">
            <ChatCircleDots size={18} weight="duotone" aria-hidden="true" />
            <span>
              <strong>{p.todoLabel}</strong> {p.todo}
            </span>
          </p>
          <p className="triple-note">{p.pairNote}</p>
          <p className="triple-sources">
            {p.sourceLabel}{' '}
            {p.sources.map((src, i) => (
              <span key={src.url}>
                {i > 0 && ' · '}
                <a href={src.url} target="_blank" rel="noopener noreferrer" className="source-link">
                  {src.name}
                </a>
                <span className="print-only-url"> ({src.url})</span>
              </span>
            ))}
          </p>
          <p className="triple-sources hood-only">
            <code>{p.queryFile}</code>
          </p>
        </div>
      </div>
    </article>
  );
}

interface BrainLoadCardProps {
  load: BrainLoad;
  sourceLabel: string;
  lang: Lang;
  selected?: boolean;
  onSelect?: () => void;
}

export function BrainLoadCard({ load, sourceLabel, lang, selected = false, onSelect }: BrainLoadCardProps) {
  const s = BRAIN_LOAD_STRINGS[lang];
  return (
    <CabinetLoadCard
      testId="brain-load"
      ariaLabel={s.sheetHeading}
      badge={s.badge}
      kind={s.kind}
      title={brainBrands(load).join(' + ')}
      members={load.members.map((m) => ({
        key: `${m.brandKey}-${m.ingredient}`,
        brand: m.brand,
        ingredient: m.ingredient,
      }))}
      body={s.body}
      pairNote={s.pairNote}
      todoLabel={s.todoLabel}
      todo={s.todo}
      sourceLabel={sourceLabel}
      sources={[BRAIN_SOURCE]}
      queryFile="queries/brain_load.cypher"
      selected={selected}
      onSelect={onSelect}
    />
  );
}
