import {
  ArrowRightLeft,
  Cpu,
  Database,
  GitBranch,
  HardDrive,
  Play,
  Search,
  Terminal,
  X,
} from 'lucide-react';
import { useState } from 'react';
import type { GraphStats } from '../types';
import type { GuardrailProof } from '../db';

export interface JudgeModePanelProps {
  stats: GraphStats | null;
  storageMode: 'opfs' | 'memory';
  onDemoWasm: () => void;
  onDemoOpfs: () => void;
  onDemoCypherPaths: () => void;
  onDemoNotExistsSwap: () => void;
  onDemoHybridSearch: () => void;
  onDemoPlayground: () => void;
  onProveGuardrails?: () => Promise<GuardrailProof>;
  onClose: () => void;
}

/**
 * Compact Judge Mode panel (`?judge=1`) listing each Relate v1.6.0 feature used
 * with a one-click live demo button for each. Lazy-loaded only when `?judge=1` is set.
 */
export function JudgeModePanel({
  stats,
  storageMode,
  onDemoWasm,
  onDemoOpfs,
  onDemoCypherPaths,
  onDemoNotExistsSwap,
  onDemoHybridSearch,
  onDemoPlayground,
  onProveGuardrails,
  onClose,
}: JudgeModePanelProps) {
  const [proof, setProof] = useState<GuardrailProof | null>(null);
  const [proofBusy, setProofBusy] = useState(false);
  const items = [
    {
      id: 'wasm',
      icon: Database,
      title: 'Relate WASM Store (Web Worker)',
      meta: stats
        ? `${stats.nodes} nodes · ${stats.relationships} edges in ${stats.loadMs} ms`
        : 'Booting…',
      actionLabel: 'Load Grandpa',
      onClick: onDemoWasm,
    },
    {
      id: 'opfs',
      icon: HardDrive,
      title: 'OPFS Persistence (opfs://medclash)',
      meta: storageMode === 'opfs' ? 'OPFS Worker active' : 'In-memory fallback',
      actionLabel: 'Write TAKES edge',
      onClick: onDemoOpfs,
    },
    {
      id: 'paths',
      icon: GitBranch,
      title: 'Cypher 25 Multi-Hop + SPACE_APART',
      meta: '2–4 hop paths + Why a graph?',
      actionLabel: 'Dad + Grapefruit',
      onClick: onDemoCypherPaths,
    },
    {
      id: 'swaps',
      icon: ArrowRightLeft,
      title: 'NOT EXISTS Verified Swaps',
      meta: 'Zero-clash swap + 1-click Undo',
      actionLabel: 'Apply swap',
      onClick: onDemoNotExistsSwap,
    },
    {
      id: 'hybrid',
      icon: Search,
      title: 'Hybrid FULLTEXT + VECTOR Search',
      meta: '64-dim cosine trigram index',
      actionLabel: 'Try "Bruffen"',
      onClick: onDemoHybridSearch,
    },
    {
      id: 'playground',
      icon: Terminal,
      title: 'Playground EXPLAIN / PROFILE',
      meta: 'Read-only Cypher + wire timings',
      actionLabel: 'Open Playground',
      onClick: onDemoPlayground,
    },
  ];

  return (
    <section
      className="judge-mode-panel"
      aria-label="Judge Mode: Relate feature checklist and 1-click demos"
      data-testid="judge-mode-panel"
    >
      <div className="judge-mode-head">
        <div className="judge-mode-title-row">
          <span className="judge-mode-badge">
            <Cpu size={13} aria-hidden="true" />
            JUDGE MODE (?judge=1)
          </span>
          <h2 className="judge-mode-heading">Relate v1.6.0 Features — 1-Click Live Demos</h2>
        </div>
        <button
          type="button"
          className="tour-skip-btn"
          onClick={onClose}
          aria-label="Hide Judge Mode panel"
        >
          <X size={14} aria-hidden="true" />
          Hide
        </button>
      </div>

      <div className="judge-mode-grid">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.id} className="judge-feature-card">
              <div className="judge-feature-info">
                <span className="judge-feature-title">
                  <Icon size={14} aria-hidden="true" />
                  {item.title}
                </span>
                <span className="judge-feature-meta">{item.meta}</span>
              </div>
              <button
                type="button"
                className="judge-demo-btn"
                data-testid={`judge-demo-${item.id}`}
                onClick={item.onClick}
              >
                <Play size={11} aria-hidden="true" />
                {item.actionLabel}
              </button>
            </div>
          );
        })}
        {onProveGuardrails && (
          <div className="judge-feature-card" data-testid="judge-guardrails">
            <div className="judge-feature-info">
              <span className="judge-feature-title">
                <Cpu size={14} aria-hidden="true" />
                Try to break it: graph type + db.classify()
              </span>
              <span className="judge-feature-meta">
                {proof ? (
                  <>
                    {proof.schemaRejected ? 'Schema rejected a Brand with no name/country: ' : 'Schema: '}
                    <code>{proof.schemaMessage.slice(0, 90)}</code>
                    {' · '}DETACH DELETE classified <code>{proof.deleteType}</code> (write, blocked in the playground) · MATCH…RETURN classified <code>{proof.readType}</code> (read)
                  </>
                ) : (
                  'Writes a malformed node and classifies a DELETE, live in your browser'
                )}
              </span>
            </div>
            <button
              type="button"
              className="judge-demo-btn"
              data-testid="judge-demo-guardrails"
              disabled={proofBusy}
              onClick={async () => {
                setProofBusy(true);
                try { setProof(await onProveGuardrails()); } finally { setProofBusy(false); }
              }}
            >
              <Play size={11} aria-hidden="true" />
              Run
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
