// Roving keyboard navigation (arrows, Home, End) for role="tablist" containers.
import type { KeyboardEvent } from 'react';

const NAV_KEYS = ['ArrowRight', 'ArrowLeft', 'Home', 'End'];

function nextTabIndex(key: string, current: number, count: number): number {
  if (key === 'ArrowRight') return (current + 1) % count;
  if (key === 'ArrowLeft') return (current - 1 + count) % count;
  if (key === 'Home') return 0;
  return count - 1;
}

export function handleTabListKeyDown(e: KeyboardEvent<HTMLDivElement>): void {
  if (!NAV_KEYS.includes(e.key)) return;
  const tabs = Array.from(
    e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]:not(:disabled)')
  );
  const currentIdx = tabs.indexOf(document.activeElement as HTMLButtonElement);
  if (tabs.length === 0 || currentIdx === -1) return;

  e.preventDefault();
  const nextTab = tabs[nextTabIndex(e.key, currentIdx, tabs.length)];
  nextTab?.focus();
  nextTab?.click();
}
