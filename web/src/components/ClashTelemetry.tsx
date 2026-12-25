// Engine timing and plan for one clash query. Shown only in "Under the hood" view.
import { Cpu } from '@phosphor-icons/react';
import type { QueryTelemetry } from '../types';
import { useDismissable } from '../useDismissable';

const TIMINGS: ReadonlyArray<[label: string, key: 'elapsedMs' | 'parseMs' | 'planMs' | 'executeMs']> = [
  ['Elapsed', 'elapsedMs'],
  ['Parse', 'parseMs'],
  ['Plan', 'planMs'],
  ['Execute', 'executeMs'],
];

export function ClashTelemetry({ telemetry }: { telemetry: QueryTelemetry }) {
  const firstOperator = telemetry.operators[0];
  const { isOpen, setContainer, summaryProps } = useDismissable<HTMLDetailsElement, HTMLElement>();
  return (
    <details ref={setContainer} open={isOpen} className="engine-pill-details">
      <summary {...summaryProps} className="engine-pill-btn" data-testid="under-the-hood-pill" title="Query timings and plan operators">
        <Cpu size={14} weight="duotone" aria-hidden="true" />
        <span>
          {telemetry.elapsedMs.toFixed(1)} ms{firstOperator ? ` · ${firstOperator}` : ''}
        </span>
      </summary>
      <div className="engine-telemetry-drawer" data-testid="under-the-hood-drawer">
        <div className="engine-metrics-row">
          {TIMINGS.map(([label, key]) => (
            <span key={key}>
              <strong>{label}:</strong> {telemetry[key].toFixed(2)} ms
            </span>
          ))}
        </div>
        {firstOperator && (
          <div className="engine-ops-row">
            <strong>Relate plan:</strong> <code>{telemetry.operators.join(' → ')}</code>
          </div>
        )}
      </div>
    </details>
  );
}
