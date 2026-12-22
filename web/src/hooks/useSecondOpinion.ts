// State for the opt-in AI second opinion. A request is sent only from ask(), never on render or cabinet change.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { OpinionRequest } from '../../api/_lib/schema';
import { cabinetSignature, getSecondOpinion, type OpinionOutcome } from '../secondOpinionClient';

interface Entry {
  signature: string;
  outcome: OpinionOutcome | null;
}

export interface SecondOpinionState {
  loading: boolean;
  outcome: OpinionOutcome | null;
  ask: (opts?: { timeoutMs?: number }) => void;
}

export function useSecondOpinion(request: OpinionRequest): SecondOpinionState {
  const signature = cabinetSignature(request);
  const [entry, setEntry] = useState<Entry | null>(null);
  const controller = useRef<AbortController | null>(null);

  // An answer in flight for the previous cabinet is no longer wanted.
  useEffect(() => () => controller.current?.abort(), [signature]);

  const ask = useCallback((opts?: { timeoutMs?: number }) => {
    controller.current?.abort();
    const current = new AbortController();
    controller.current = current;
    setEntry({ signature, outcome: null });
    void getSecondOpinion(request, { signal: current.signal, timeoutMs: opts?.timeoutMs }).then((outcome) => {
      if (controller.current !== current) return;
      setEntry(current.signal.aborted ? null : { signature, outcome });
    });
  }, [request, signature]);

  const active = entry?.signature === signature ? entry : null;
  return { loading: active !== null && active.outcome === null, outcome: active?.outcome ?? null, ask };
}
