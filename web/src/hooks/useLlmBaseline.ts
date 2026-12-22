// Loads the recorded Gemini benchmark once; null until (or unless) it is available.
import { useEffect, useState } from 'react';
import { loadBaseline, type LlmBaseline } from '../llmBaseline';

export function useLlmBaseline(): LlmBaseline | null {
  const [data, setData] = useState<LlmBaseline | null>(null);
  useEffect(() => {
    let live = true;
    void loadBaseline().then((d) => {
      if (live) setData(d);
    });
    return () => {
      live = false;
    };
  }, []);
  return data;
}
