import {
  ArrowsLeftRight,
  Cpu,
  Database,
  GitBranch,
  HardDrive,
  MagnifyingGlass,
  Play,
  Terminal,
  X,
} from '@phosphor-icons/react';
import { useState } from 'react';
import type { GuardrailProof } from '../db';
import type { GraphStats } from '../types';
import { useDismissable } from '../useDismissable';
import '../look/judge.css';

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
  const { setContainer } = useDismissable<HTMLElement>({
    open: true,
    onOpenChange: (next) => {
      if (!next) onClose();
    },
    triggerSelector: '[data-testid="settings-toggle"]',
  });

  const items = [
    {
      id: 'wasm',
      icon: Database,
      title: 'Relate WASM store (Web Worker)',
      meta: stats
        ? `${stats.nodes} nodes · ${stats.relationships} edges in ${stats.loadMs} ms`
        : 'Booting…',
      actionLabel: 'Load Grandpa',
      onClick: onDemoWasm,
    },
    {
      id: 'opfs',
      icon: HardDrive,
      title: 'OPFS persistence (opfs://medclash)',
      meta: storageMode === 'opfs' ? 'OPFS Worker active' : 'In-memory fallback',
      actionLabel: 'Write TAKES edge',
      onClick: onDemoOpfs,
    },
    {
      id: 'paths',
      icon: GitBranch,
      title: 'Cypher 25 multi-hop and spacing',
      meta: '2–4 hop paths + Why a graph?',
      actionLabel: 'Dad + Grapefruit',
      onClick: onDemoCypherPaths,
    },
    {
      id: 'swaps',
      icon: ArrowsLeftRight,
      title: 'Graph-verified swap ideas',
      meta: 'Zero-clash swap + 1-click Undo',
      actionLabel: 'Apply swap',
      onClick: onDemoNotExistsSwap,
    },
    {
      id: 'hybrid',
      icon: MagnifyingGlass,
      title: 'Hybrid fulltext and vector search',
      meta: '64-dim cosine trigram index',
      actionLabel: 'Try "Bruffen"',
      onClick: onDemoHybridSearch,
    },
    {
      id: 'playground',
      icon: Terminal,
      title: 'Playground Explain and Profile',
      meta: 'Read-only Cypher + wire timings',
      actionLabel: 'Open Playground',
      onClick: onDemoPlayground,
    },
  ];

  return (
    <section
      ref={setContainer}
      className="judge-mode-panel"
      aria-label="Judge mode: Relate feature checklist and 1-click demos"
      data-testid="judge-mode-panel"
    >
      <div className="judge-mode-head">
        <div className="judge-mode-title-row">
          <span className="judge-mode-badge">
            <Cpu size={16} weight="duotone" aria-hidden="true" />
            Judge mode (?judge=1)
          </span>
          <h2 className="judge-mode-heading">Relate v1.6.0 features: live demos</h2>
        </div>
        <button
          type="button"
          className="judge-hide-btn"
          onClick={onClose}
          aria-label="Hide Judge Mode panel"
        >
          <X size={16} weight="duotone" aria-hidden="true" />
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
                  <Icon size={18} weight="duotone" aria-hidden="true" />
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
                <Play size={14} weight="duotone" aria-hidden="true" />
                {item.actionLabel}
              </button>
            </div>
          );
        })}

        {onProveGuardrails && (
          <div className="judge-feature-card" data-testid="judge-guardrails">
            <div className="judge-feature-info">
              <span className="judge-feature-title">
                <Cpu size={18} weight="duotone" aria-hidden="true" />
                Try to break it: graph type and db.classify()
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
                try {
                  setProof(await onProveGuardrails());
                } finally {
                  setProofBusy(false);
                }
              }}
            >
              <Play size={14} weight="duotone" aria-hidden="true" />
              Run
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
