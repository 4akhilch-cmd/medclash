import { useCallback, useEffect, useState } from 'react';
import {
  Cpu,
  Play,
  Pulse,
  ShieldCheck,
  Terminal,
  WarningCircle,
  X,
} from '@phosphor-icons/react';
import { STRINGS, type Lang } from '../i18n';
import { trigramVector } from '../trigram';
import type {
  NamedQueryPreset,
  PlaygroundMode,
  PlaygroundPlanNode,
  PlaygroundResult,
} from '../types';
import type { MedClashWorkerClient } from '../workerClient';
import '../look/judge.css';

interface CypherPlaygroundDrawerProps {
  db: MedClashWorkerClient;
  selectedBrandKeys: string[];
  selectedFoodKeys: string[];
  activePerson: string;
  lang?: Lang;
}

function renderPlanLines(node: PlaygroundPlanNode | undefined, depth = 0, out: string[] = []): string[] {
  if (!node) return out;
  const indent = '  '.repeat(depth);
  const op = node.operator ?? 'Operator';
  const details = node.details ? ` — ${node.details}` : '';
  out.push(`${indent}• ${op}${details}`);
  if (Array.isArray(node.children)) {
    for (const child of node.children) {
      renderPlanLines(child, depth + 1, out);
    }
  }
  return out;
}

function PlaygroundOutput({ result }: { result: PlaygroundResult }) {
  const planLines = result.planRoot ? renderPlanLines(result.planRoot) : [];
  if (result.error) {
    return (
      <div className="playground-output" data-testid="playground-output">
        <div className="pg-error" role="alert">
          <WarningCircle size={18} weight="duotone" aria-hidden="true" />
          <span>{result.error}</span>
        </div>
      </div>
    );
  }
  return (
    <div className="playground-output" data-testid="playground-output">
      <div className="playground-telemetry">
        <span className="pg-metric"><strong>Mode:</strong> {result.mode}</span>
        <span className="pg-metric"><strong>Elapsed:</strong> {result.elapsedMs.toFixed(2)} ms</span>
        <span className="pg-metric"><strong>Parse:</strong> {result.parseMs.toFixed(2)} ms</span>
        <span className="pg-metric"><strong>Plan:</strong> {result.planMs.toFixed(2)} ms</span>
        <span className="pg-metric"><strong>Execute:</strong> {result.executeMs.toFixed(2)} ms</span>
        <span className="pg-metric"><strong>Rows:</strong> {result.rows.length}</span>
      </div>

      {(planLines.length > 0 || result.operators.length > 0) && (
        <div className="playground-plan-box" data-testid="playground-plan">
          <div className="playground-subhead">
            Relate query plan {result.operators.length > 0 ? `(${result.operators.join(' · ')})` : ''}
          </div>
          {planLines.length > 0 && (
            <pre className="playground-plan-pre" tabIndex={0}>
              {planLines.join('\n')}
            </pre>
          )}
        </div>
      )}

      {result.columns.length > 0 && result.rows.length > 0 && (
        <div className="playground-table-wrap" tabIndex={0} role="region" aria-label="Query result rows">
          <table className="playground-table">
            <thead>
              <tr>
                {result.columns.map((col) => (
                  <th key={col}>{col}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {result.rows.map((row, rIdx) => (
                <tr key={rIdx}>
                  {result.columns.map((col) => {
                    const val = row[col];
                    const text =
                      val === null || val === undefined
                        ? '—'
                        : typeof val === 'object'
                          ? JSON.stringify(val)
                          : String(val);
                    return (
                      <td key={col}>
                        <code>{text.length > 160 ? `${text.slice(0, 159)}…` : text}</code>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

/**
 * In-browser Read-Only Cypher Playground Drawer backed directly by Relate WASM.
 * Preloaded with named MedClash queries and Run / Explain / Profile.
 */
export function CypherPlaygroundDrawer({
  db,
  selectedBrandKeys,
  selectedFoodKeys,
  activePerson,
  lang = 'en',
}: CypherPlaygroundDrawerProps) {
  const t = STRINGS[lang];
  const [open, setOpen] = useState(false);
  const [presets, setPresets] = useState<NamedQueryPreset[]>([]);
  const [activePresetId, setActivePresetId] = useState<string>('');
  const [cypher, setCypher] = useState('');
  const [paramsText, setParamsText] = useState('{}');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<PlaygroundResult | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);

  const buildDefaultParams = useCallback(
    (presetId: string): Record<string, unknown> => {
      const brands =
        selectedBrandKeys.length > 0 ? selectedBrandKeys : ['ecosprin75', 'voveran50', 'telma40'];
      const foods = selectedFoodKeys;
      if (presetId === 'find_brand_hybrid') {
        return { query: 'Dolo 650', vec: trigramVector('Dolo 650'), limit: 5 };
      }
      if (presetId === 'timetable') {
        const person = activePerson && activePerson !== 'Custom' ? activePerson : '';
        return { person, brands: person ? [] : brands };
      }
      if (presetId === 'safer_swap') {
        return { target: brands[0] ?? 'voveran50', others: brands.slice(1), foods };
      }
      if (presetId === 'duplicate_ingredient') return { brands };
      return { brands, foods };
    },
    [selectedBrandKeys, selectedFoodKeys, activePerson]
  );

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  useEffect(() => {
    if (!open || presets.length > 0) return;
    let cancelled = false;
    void db.getNamedQueryPresets().then((list) => {
      if (cancelled || list.length === 0) return;
      setPresets(list);
      const first = list[0]!;
      setActivePresetId(first.id);
      setCypher(first.cypher);
      setParamsText(JSON.stringify(buildDefaultParams(first.id), null, 2));
    });
    return () => {
      cancelled = true;
    };
  }, [open, presets.length, db, buildDefaultParams]);

  const handleSelectPreset = (preset: NamedQueryPreset) => {
    setActivePresetId(preset.id);
    setCypher(preset.cypher);
    setParamsText(JSON.stringify(buildDefaultParams(preset.id), null, 2));
    setResult(null);
    setParseError(null);
  };

  const handleExecute = async (mode: PlaygroundMode) => {
    setParseError(null);
    let parsedParams: Record<string, unknown> = {};
    try {
      const p = JSON.parse(paramsText.trim() || '{}');
      if (p && typeof p === 'object' && !Array.isArray(p)) {
        parsedParams = p as Record<string, unknown>;
      } else {
        setParseError('Params must be a JSON object (e.g. {"brands": ["dolo650"]}).');
        return;
      }
    } catch (err) {
      setParseError(`Invalid JSON params: ${err instanceof Error ? err.message : String(err)}`);
      return;
    }

    setBusy(true);
    try {
      setResult(await db.runReadOnlyPlayground(cypher, parsedParams, mode));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button
        type="button"
        className="utility-chip-btn playground-trigger-btn"
        data-testid="cypher-playground-btn"
        onClick={() => setOpen(true)}
      >
        <Terminal size={16} weight="duotone" aria-hidden="true" />
        {t.cypherPlayground}
      </button>

      {open && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cypher-playground-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpen(false);
          }}
        >
          <div className="playground-modal" data-testid="cypher-playground-modal">
            <div className="pg-modal-header">
              <div>
                <h2 id="cypher-playground-title" className="pg-modal-title">
                  <Terminal size={22} weight="duotone" aria-hidden="true" />
                  Relate WASM Cypher Playground (read-only)
                </h2>
                <p className="pg-modal-sub">
                  Run, <code>EXPLAIN</code>, or <code>PROFILE</code> any read-only Cypher 25 query
                  directly against the live in-browser Relate WebAssembly graph.
                </p>
              </div>
              <button
                type="button"
                className="doc-modal-close"
                onClick={() => setOpen(false)}
                aria-label="Close Cypher Playground"
              >
                <X size={20} weight="duotone" aria-hidden="true" />
              </button>
            </div>

            <div className="pg-modal-body">
              <div className="playground-presets" role="group" aria-label="Named MedClash queries">
                {presets.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className={`playground-preset-btn ${activePresetId === p.id ? 'is-active' : ''}`}
                    data-testid={`playground-preset-${p.id}`}
                    onClick={() => handleSelectPreset(p)}
                    title={p.description}
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              <div className="playground-editors">
                <div className="playground-field">
                  <label htmlFor="playground-cypher-input" className="playground-label">
                    Cypher query
                    <span className="readonly-badge">
                      <ShieldCheck size={14} weight="duotone" aria-hidden="true" /> Read-only enforced
                    </span>
                  </label>
                  <textarea
                    id="playground-cypher-input"
                    className="playground-textarea"
                    data-testid="playground-cypher-input"
                    rows={7}
                    value={cypher}
                    onChange={(e) => setCypher(e.target.value)}
                    spellCheck={false}
                  />
                </div>

                <div className="playground-field">
                  <label htmlFor="playground-params-input" className="playground-label">
                    Parameters (JSON)
                  </label>
                  <textarea
                    id="playground-params-input"
                    className="playground-textarea"
                    data-testid="playground-params-input"
                    rows={4}
                    value={paramsText}
                    onChange={(e) => setParamsText(e.target.value)}
                    spellCheck={false}
                  />
                </div>
              </div>

              <div className="playground-actions">
                <button
                  type="button"
                  className="pg-action-btn pg-action-btn-primary"
                  data-testid="playground-run-btn"
                  disabled={busy}
                  onClick={() => void handleExecute('run')}
                >
                  <Play size={16} weight="duotone" aria-hidden="true" />
                  Run
                </button>
                <button
                  type="button"
                  className="pg-action-btn"
                  data-testid="playground-explain-btn"
                  disabled={busy}
                  onClick={() => void handleExecute('explain')}
                >
                  <Cpu size={16} weight="duotone" aria-hidden="true" />
                  Explain
                </button>
                <button
                  type="button"
                  className="pg-action-btn"
                  data-testid="playground-profile-btn"
                  disabled={busy}
                  onClick={() => void handleExecute('profile')}
                >
                  <Pulse size={16} weight="duotone" aria-hidden="true" />
                  Profile
                </button>
              </div>

              {parseError && (
                <div className="pg-error" role="alert">
                  <WarningCircle size={18} weight="duotone" aria-hidden="true" />
                  <span>{parseError}</span>
                </div>
              )}

              {result && <PlaygroundOutput result={result} />}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
