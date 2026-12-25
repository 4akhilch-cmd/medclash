// Localized labels for the 3-state light / dark / system theme switch (English, Hindi, Telugu).
import type { Lang } from '../i18n';
import type { ThemePref } from '../hooks/useTheme';

export interface ThemeStrings {
  label: string;
  states: Record<ThemePref, string>;
  switchTo: (current: string, next: string) => string;
}

export const THEME_STRINGS: Record<Lang, ThemeStrings> = {
  en: {
    label: 'Theme',
    states: {
      system: 'System theme',
      light: 'Light theme',
      dark: 'Dark theme',
    },
    switchTo: (current, next) => `${current}. Switch to ${next}`,
  },
  hi: {
    label: 'थीम',
    states: {
      system: 'सिस्टम थीम',
      light: 'हल्की थीम',
      dark: 'गहरी थीम',
    },
    switchTo: (current, next) => `${current}। ${next} पर बदलें`,
  },
  te: {
    label: 'థీమ్',
    states: {
      system: 'సిస్టమ్ థీమ్',
      light: 'లైట్ థీమ్',
      dark: 'డార్క్ థీమ్',
    },
    switchTo: (current, next) => `${current}. ${next} కు మార్చండి`,
  },
};
