// Judge Mode ("Under the hood") toggle, enabled by ?judge=1, plus the hybrid-search demo seed.
import { useCallback, useState } from 'react';

function readJudgeFlag(): boolean {
  try {
    return new URLSearchParams(window.location.search).get('judge') === '1';
  } catch {
    return false;
  }
}

export function useJudgeMode() {
  const [judgeMode, setJudgeMode] = useState<boolean>(readJudgeFlag);
  const [judgeSearchSeed, setJudgeSearchSeed] = useState<string>('');

  /** Types a seed query into the brand search for a moment (hybrid-search demo). */
  const seedSearch = useCallback((seed: string) => {
    setJudgeSearchSeed(seed);
    window.setTimeout(() => setJudgeSearchSeed(''), 300);
  }, []);

  return { judgeMode, setJudgeMode, judgeSearchSeed, seedSearch };
}
