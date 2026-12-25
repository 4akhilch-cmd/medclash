// Collapsed database query behind a result. Quiet by default, a full button in "Under the hood" view.
import { Check, Code, Copy } from '@phosphor-icons/react';
import { useState } from 'react';
import type { UiStrings } from '../i18n';
import { useDismissable } from '../useDismissable';

interface QueryDetailsProps {
  t: UiStrings;
  cypher: string;
  querySource: string;
  params: Record<string, unknown>;
}

function CopyQueryButton({ t, text }: { t: UiStrings; text: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // The clipboard can be unavailable in restricted contexts.
    }
  };
  return (
    <button type="button" className="copy-btn" onClick={() => void copy()}>
      {copied ? <Check size={14} weight="duotone" aria-hidden="true" /> : <Copy size={14} weight="duotone" aria-hidden="true" />}
      {copied ? t.copiedLabel : t.copyLabel}
    </button>
  );
}

export function QueryDetails({ t, cypher, querySource, params }: QueryDetailsProps) {
  const paramsJson = JSON.stringify(params);
  const { isOpen, setContainer, summaryProps } = useDismissable<HTMLDetailsElement, HTMLElement>();
  return (
    <details ref={setContainer} open={isOpen} className="cypher-details hood-only">
      <summary {...summaryProps} className="cypher-toggle-btn">
        <Code size={15} weight="duotone" aria-hidden="true" />
        <span>{t.showCypher}</span>
      </summary>
      <div className="cypher-drawer">
        <div className="cypher-drawer-bar">
          <span className="cypher-file">{querySource}</span>
          <CopyQueryButton t={t} text={`${cypher}\n\n// Params:\n// ${paramsJson}`} />
        </div>
        <pre className="cypher-code" tabIndex={0}>
          {cypher}
        </pre>
        <div className="cypher-params">
          <span className="params-label">Params:</span>
          <code>{paramsJson}</code>
        </div>
      </div>
    </details>
  );
}
