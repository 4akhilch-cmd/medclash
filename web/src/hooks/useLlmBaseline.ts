// Loads the recorded Gemini benchmark after first paint settles; null until (or unless) it is available.
import { useEffect, useState } from 'react';
import { loadBaseline, type LlmBaseline } from '../llmBaseline';

export function useLlmBaseline(enabled = true): LlmBaseline | null {
  const [data, setData] = useState<LlmBaseline | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let live = true;
    const timer = window.setTimeout(() => {
      void loadBaseline().then((d) => {
        if (live) setData(d);
      });
    }, 600);
    return () => {
      live = false;
      window.clearTimeout(timer);
    };
  }, [enabled]);
  return data;
}
