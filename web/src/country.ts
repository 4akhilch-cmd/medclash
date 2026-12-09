import type { CountryCode } from './types';

export const COUNTRY_STORAGE_KEY = 'medclash_country';

/**
 * Resolve the default country pack from URL `?country=`, saved preference,
 * or browser locale (en-US -> 'us', en-IN or hi or te -> 'in', anything else -> 'us').
 */
export function detectDefaultCountry(
  locales?: readonly string[],
  search?: string,
  stored?: string | null
): CountryCode {
  try {
    const queryStr = search ?? (typeof window !== 'undefined' ? window.location.search : '');
    const param = new URLSearchParams(queryStr).get('country')?.toLowerCase();
    if (param === 'us' || param === 'in') return param;
    const hashStr = typeof window !== 'undefined' ? window.location.hash : '';
    const hashParam = new URLSearchParams(hashStr.replace(/^#/, '')).get('country')?.toLowerCase();
    if (hashParam === 'us' || hashParam === 'in') return hashParam;
  } catch {
    // ignore URL errors
  }

  const saved =
    stored !== undefined
      ? stored
      : typeof window !== 'undefined'
        ? (() => {
            try {
              return window.localStorage.getItem('medclash_country');
            } catch {
              return null;
            }
          })()
        : null;
  if (saved === 'us' || saved === 'in') return saved;

  const list =
    locales ??
    (typeof navigator !== 'undefined'
      ? navigator.languages?.length
        ? navigator.languages
        : [navigator.language]
      : []);

  for (const raw of list) {
    const loc = String(raw || '').toLowerCase();
    if (/-in\b/.test(loc) || /^(hi|te)(-|$)/.test(loc)) {
      return 'in';
    }
    if (/-us\b/.test(loc)) {
      return 'us';
    }
  }
  return 'us';
}

/** Persist the chosen country in localStorage and in the URL hash (#country=us), keeping any cabinet params. */
export function persistCountry(country: CountryCode): void {
  try {
    window.localStorage.setItem(COUNTRY_STORAGE_KEY, country);
  } catch {
    // ignore storage errors
  }
  try {
    const params = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    params.set('country', country);
    window.history.replaceState(
      null,
      '',
      window.location.pathname + window.location.search + '#' + params.toString()
    );
  } catch {
    // ignore history errors
  }
}
