// Steps through a list one item at a time; -1 means nothing is playing.
import { useCallback, useEffect, useRef, useState } from 'react';

const STEP_MS = 1100;

export function useStepPlayback(total: number): { active: number; toggle: () => void } {
  const [active, setActive] = useState(-1);
  const timer = useRef<number | undefined>(undefined);

  const stop = useCallback(() => {
    window.clearInterval(timer.current);
    timer.current = undefined;
    setActive(-1);
  }, []);

  useEffect(() => () => window.clearInterval(timer.current), []);

  const toggle = useCallback(() => {
    if (timer.current !== undefined) {
      stop();
      return;
    }
    let current = 0;
    setActive(0);
    timer.current = window.setInterval(() => {
      current += 1;
      if (current >= total) stop();
      else setActive(current);
    }, STEP_MS);
  }, [stop, total]);

  return { active, toggle };
}
