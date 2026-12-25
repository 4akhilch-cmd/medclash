// A link can name the pair it promised, e.g. #cabinet=...&focus=zanaflex4,cipro500,
// so the warning the reader was told about is the one that opens.
import { useEffect, useState } from 'react';

export function readFocusKeys(hash: string): readonly string[] {
  const raw = new URLSearchParams(hash.replace(/^#/, '')).get('focus');
  return raw ? raw.split(',').map((k) => k.trim()).filter(Boolean) : [];
}

export function pickFocused<T extends { id: string; brandKeys: readonly string[] }>(
  findings: readonly T[],
  focusKeys: readonly string[]
): string | null {
  if (focusKeys.length === 0) return null;
  const hit = findings.find((f) => focusKeys.every((k) => f.brandKeys.includes(k)));
  return hit ? hit.id : null;
}

/** The focus keys of the hash now, kept current when a link swaps the cabinet in place. */
export function useHashFocusKeys(): readonly string[] {
  const [keys, setKeys] = useState(() => readFocusKeys(window.location.hash));
  useEffect(() => {
    const onChange = () => setKeys(readFocusKeys(window.location.hash));
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return keys;
}
