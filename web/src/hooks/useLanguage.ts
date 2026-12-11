// Language and elder-mode preferences, persisted in localStorage and mirrored onto <html>.
import { useEffect, useState } from 'react';
import { STRINGS, type Lang, type UiStrings } from '../i18n';

function readLang(): Lang {
  try {
    const saved = window.localStorage.getItem('medclash_lang');
    if (saved === 'en' || saved === 'hi' || saved === 'te') return saved;
  } catch {
    // ignore storage errors
  }
  return 'en';
}

function readElderMode(): boolean {
  try {
    return window.localStorage.getItem('medclash_elder_mode') === '1';
  } catch {
    return false;
  }
}

function writeStorage(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // ignore storage errors
  }
}

export function useLanguage(): { lang: Lang; setLang: (l: Lang) => void; t: UiStrings } {
  const [lang, setLang] = useState<Lang>(readLang);
  useEffect(() => {
    document.documentElement.lang = lang;
    writeStorage('medclash_lang', lang);
  }, [lang]);
  return { lang, setLang, t: STRINGS[lang] };
}

export function useElderMode(): { elderMode: boolean; setElderMode: (v: boolean) => void } {
  const [elderMode, setElderMode] = useState<boolean>(readElderMode);
  useEffect(() => {
    document.documentElement.classList.toggle('elder-mode', elderMode);
    writeStorage('medclash_elder_mode', elderMode ? '1' : '0');
  }, [elderMode]);
  return { elderMode, setElderMode };
}
