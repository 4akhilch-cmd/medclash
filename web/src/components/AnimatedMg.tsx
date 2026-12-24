// SSR-safe count-up number using @number-flow/react; respects prefers-reduced-motion.
import { useSyncExternalStore } from 'react';
import NumberFlow from '@number-flow/react';

interface AnimatedMgProps {
  value: number;
  suffix?: string;
}

const subscribe = () => () => undefined;
const getClientMotion = () =>
  typeof window !== 'undefined' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const getServerMotion = () => false;

export function AnimatedMg({ value, suffix = ' mg' }: AnimatedMgProps) {
  const canAnimate = useSyncExternalStore(subscribe, getClientMotion, getServerMotion);

  if (!canAnimate) {
    return (
      <span>
        {value.toLocaleString('en-US')}
        {suffix}
      </span>
    );
  }
  return <NumberFlow value={value} suffix={suffix} format={{ useGrouping: true }} />;
}
