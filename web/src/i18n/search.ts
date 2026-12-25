// Localized loading copy for lazy brand search and country shelf switching (en / hi / te).
import type { Lang } from '../i18n';

export interface SearchStrings {
  searching: string;
  switchingShelf: string;
}

export const SEARCH_STRINGS: Record<Lang, SearchStrings> = {
  en: {
    searching: 'Searching…',
    switchingShelf: 'Loading medicines…',
  },
  hi: {
    searching: 'खोज रहे हैं…',
    switchingShelf: 'दवाइयाँ लोड हो रही हैं…',
  },
  te: {
    searching: 'వెతుకుతున్నాం…',
    switchingShelf: 'మందులు లోడ్ అవుతున్నాయి…',
  },
};
