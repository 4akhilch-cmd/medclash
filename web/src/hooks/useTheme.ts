// Light / dark / system theme preference, persisted in localStorage and mirrored onto <html>.
import { useCallback, useEffect, useState } from 'react';

export type ThemePref = 'system' | 'light' | 'dark';

export const THEME_STORAGE_KEY = 'medclash_theme';
const THEME_CYCLE: readonly ThemePref[] = ['system', 'light', 'dark'];

export function parseThemePref(value: string | null | undefined): ThemePref {
  return value === 'light' || value === 'dark' || value === 'system' ? value : 'light';
}

export function nextThemePref(current: ThemePref): ThemePref {
  const idx = THEME_CYCLE.indexOf(current);
  return THEME_CYCLE[(idx + 1) % THEME_CYCLE.length] ?? 'light';
}

export function readStoredTheme(): ThemePref {
  try {
    return parseThemePref(window.localStorage.getItem(THEME_STORAGE_KEY));
  } catch {
    return 'light';
  }
}

export function resolveEffectiveTheme(pref: ThemePref): 'light' | 'dark' {
  if (pref === 'light' || pref === 'dark') return pref;
  if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
    return 'dark';
  }
  return 'light';
}

export function applyThemeToDocument(pref: ThemePref): void {
  if (typeof document === 'undefined') return;
  const effective = resolveEffectiveTheme(pref);
  document.documentElement.dataset.theme = pref;
  document.documentElement.dataset.resolvedTheme = effective;
  document.documentElement.style.colorScheme = effective;
  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (meta) meta.content = effective === 'dark' ? '#071A1D' : '#0f766e';
}

export function initThemeFromStorage(): void {
  applyThemeToDocument(readStoredTheme());
}

function persistTheme(pref: ThemePref): void {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, pref);
  } catch {
    // ignore storage errors
  }
}

export function useTheme(): { theme: ThemePref; setTheme: (t: ThemePref) => void; cycleTheme: () => void } {
  const [theme, setThemeState] = useState<ThemePref>(readStoredTheme);

  useEffect(() => {
    applyThemeToDocument(theme);
  }, [theme]);

  useEffect(() => {
    if (theme !== 'system' || typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => applyThemeToDocument('system');
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [theme]);

  const setTheme = useCallback((next: ThemePref) => {
    persistTheme(next);
    setThemeState(next);
  }, []);

  const cycleTheme = useCallback(() => {
    setThemeState((cur) => {
      const next = nextThemePref(cur);
      persistTheme(next);
      return next;
    });
  }, []);
  return { theme, setTheme, cycleTheme };
}
