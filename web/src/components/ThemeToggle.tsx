// Small icon-sized 3-state theme switch (system / light / dark) for the top bar.
import { CircleHalf, Moon, Sun } from '@phosphor-icons/react';
import { nextThemePref, type ThemePref } from '../hooks/useTheme';
import type { Lang } from '../i18n';
import { THEME_STRINGS } from '../i18n/theme';

interface ThemeToggleProps {
  lang: Lang;
  theme: ThemePref;
  onCycle: () => void;
}

function ThemeIcon({ theme }: { theme: ThemePref }) {
  if (theme === 'light') return <Sun size={19} weight="duotone" aria-hidden="true" />;
  if (theme === 'dark') return <Moon size={19} weight="duotone" aria-hidden="true" />;
  return <CircleHalf size={19} weight="duotone" aria-hidden="true" />;
}

export function ThemeToggle({ lang, theme, onCycle }: ThemeToggleProps) {
  const s = THEME_STRINGS[lang];
  const current = s.states[theme];
  const next = s.states[nextThemePref(theme)];
  const label = s.switchTo(current, next);

  return (
    <button
      type="button"
      className="mc-theme-btn"
      data-testid="theme-toggle"
      data-theme-pref={theme}
      aria-label={label}
      title={label}
      onClick={onCycle}
    >
      <ThemeIcon theme={theme} />
    </button>
  );
}
