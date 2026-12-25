// Lazy-loaded "Under the hood" panel with the one-click Relate feature demos.
import { lazy } from 'react';
import { SafeSuspense } from './CrashGuard';
import type { StorageMode } from '../appTypes';
import type { MedClashWorkerClient } from '../workerClient';

const JudgeModePanel = lazy(() =>
  import('./JudgeModePanel').then((m) => ({ default: m.JudgeModePanel }))
);

export interface JudgeDemoActions {
  wasm: () => void;
  cypherPaths: () => void;
  notExistsSwap: () => void;
  hybridSearch: () => void;
  close: () => void;
}

interface JudgeModeSectionProps {
  db: MedClashWorkerClient | null;
  storageMode: StorageMode;
  actions: JudgeDemoActions;
}

function clickByTestId(testId: string): void {
  document.querySelector<HTMLButtonElement>(`[data-testid="${testId}"]`)?.click();
}

function openPlayground(): void {
  const menu = document.querySelector<HTMLDetailsElement>('[data-testid="dev-export-menu"]');
  if (menu && !menu.open) {
    document.querySelector<HTMLElement>('[data-testid="dev-export-summary"]')?.click();
  }
  requestAnimationFrame(() => clickByTestId('cypher-playground-btn'));
}

export function JudgeModeSection({ db, storageMode, actions }: JudgeModeSectionProps) {
  return (
    <div className="judge-mode-container">
      <SafeSuspense fallback={null}>
        <JudgeModePanel
          stats={db?.stats ?? null}
          storageMode={storageMode}
          onDemoWasm={actions.wasm}
          onDemoOpfs={() => clickByTestId('ask-assistant-btn')}
          onDemoCypherPaths={actions.cypherPaths}
          onDemoNotExistsSwap={actions.notExistsSwap}
          onDemoHybridSearch={actions.hybridSearch}
          onDemoPlayground={openPlayground}
          onProveGuardrails={db ? () => db.proveGuardrails() : undefined}
          onClose={actions.close}
        />
      </SafeSuspense>
    </div>
  );
}
