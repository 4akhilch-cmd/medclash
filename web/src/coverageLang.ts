// The current UI language, read from <html lang> (set by useLanguage) for components that receive no lang prop.
import { useSyncExternalStore } from 'react';
import type { Lang } from './i18n';

function subscribe(onChange: () => void): () => void {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  return () => observer.disconnect();
}

function readLang(): Lang {
  const lang = document.documentElement.lang;
  return lang === 'hi' || lang === 'te' ? lang : 'en';
}

export function useDocumentLang(): Lang {
  return useSyncExternalStore(subscribe, readLang, () => 'en');
}
