// App header: centered MedClash wordmark, right-aligned country/language/settings, and centered 4-tab navigation.
import {
  Cpu,
  GlobeHemisphereWest,
  SlidersHorizontal,
  TextAa,
  WifiSlash,
} from '@phosphor-icons/react';
import { useEffect, useRef, useState } from 'react';
import type { ResultsTab, StorageMode } from '../appTypes';
import { LANG_OPTIONS, type Lang, type UiStrings } from '../i18n';
import type { CountryCode } from '../types';
import type { MedClashWorkerClient } from '../workerClient';
import { ResultsTabs } from './ResultsTabs';

interface AppHeaderProps {
  t: UiStrings;
  db: MedClashWorkerClient | null;
  country: CountryCode;
  lang: Lang;
  elderMode: boolean;
  judgeMode: boolean;
  storageMode: StorageMode;
  activeTab: ResultsTab;
  clashCount: number | null;
  onSelectTab: (tab: ResultsTab) => void;
  onCountryChange: (c: CountryCode) => void;
  onLangChange: (l: Lang) => void;
  onElderModeChange: (v: boolean) => void;
  onToggleJudgeMode: () => void;
}

function enginePillTitle(t: UiStrings, db: MedClashWorkerClient | null, storageMode: StorageMode): string {
  if (!db) return 'Loading Relate WASM';
  const storage = storageMode === 'opfs' ? t.storageOpfs : t.storageInMemory;
  const { nodes, relationships, loadMs, cypherSource } = db.stats;
  return `${t.localEnginePill} · ${nodes} nodes · ${relationships} edges in ${loadMs} ms · ${storage} (${cypherSource})`;
}

function SettingsMenu(p: AppHeaderProps) {
  const { t, db, storageMode } = p;
  const detailsRef = useRef<HTMLDetailsElement | null>(null);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (detailsRef.current?.open && !detailsRef.current.contains(e.target as Node)) {
        detailsRef.current.open = false;
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && detailsRef.current?.open) detailsRef.current.open = false;
    };
    document.addEventListener('mousedown', onDoc);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  return (
    <details ref={detailsRef} className="mc-settings-wrap">
      <summary className="mc-settings-btn" data-testid="settings-toggle" aria-label={t.settingsBtn}>
        <SlidersHorizontal size={20} weight="duotone" aria-hidden="true" />
        <span className="mc-settings-label">{t.settingsBtn}</span>
      </summary>

      <div className="mc-settings-popover" role="region" aria-label={t.settingsBtn}>
        <label className={`mc-setting-item${p.elderMode ? ' is-active' : ''}`}>
          <input
            type="checkbox"
            role="switch"
            className="sr-only"
            checked={p.elderMode}
            data-testid="elder-mode-toggle"
            onChange={(e) => p.onElderModeChange(e.target.checked)}
          />
          <TextAa size={20} weight="duotone" aria-hidden="true" />
          <span>{t.largeTextLabel}</span>
          <span className="mc-switch-track" aria-hidden="true" />
        </label>

        <button
          type="button"
          className={`mc-setting-item${p.judgeMode ? ' is-active' : ''}`}
          aria-pressed={p.judgeMode}
          data-testid="under-the-hood-btn"
          onClick={p.onToggleJudgeMode}
        >
          <Cpu size={20} weight="duotone" aria-hidden="true" />
          <span>{t.underTheHood}</span>
        </button>

        <div
          className="mc-setting-status"
          data-testid="storage-mode-pill"
          data-storage-mode={storageMode}
          title={p.judgeMode ? enginePillTitle(t, db, storageMode) : undefined}
        >
          <WifiSlash size={18} weight="duotone" aria-hidden="true" />
          <span>{p.judgeMode && db ? t.engineReadyPill(db.stats.nodes) : t.worksOffline}</span>
        </div>
      </div>
    </details>
  );
}

function LocaleControls({
  t,
  db,
  country,
  lang,
  onCountryChange,
  onLangChange,
}: Pick<AppHeaderProps, 't' | 'db' | 'country' | 'lang' | 'onCountryChange' | 'onLangChange'>) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const langLabel = LANG_OPTIONS.find((o) => o.code === lang)?.nativeLabel ?? lang;
  const countryLabel = country === 'us' ? t.countryUs : t.countryIn;
  const compactCode = `${lang.toUpperCase()}, ${country.toUpperCase()}`;

  return (
    <div ref={wrapRef} className="mc-locale-wrap">
      <button
        type="button"
        className="mc-locale-mobile-btn"
        data-testid="locale-mobile-btn"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <GlobeHemisphereWest size={19} weight="duotone" aria-hidden="true" />
        <span>{compactCode}</span>
        <span className="sr-only"> ({langLabel}, {countryLabel})</span>
      </button>

      <div className={`mc-locale-group${open ? ' is-open' : ''}`}>
        <GlobeHemisphereWest size={21} weight="duotone" className="mc-locale-icon" aria-hidden="true" />

        <label className="mc-locale-field">
          <span className="mc-locale-field-title">Language</span>
          <span className="mc-select-wrap">
            <span className="mc-select-display" aria-hidden="true">
              {langLabel}
            </span>
            <select
              className="mc-select"
              aria-label="Language"
              data-testid="lang-select"
              value={lang}
              onChange={(e) => {
                onLangChange(e.target.value as Lang);
                setOpen(false);
              }}
            >
              {LANG_OPTIONS.map((opt) => (
                <option key={opt.code} value={opt.code}>
                  {opt.nativeLabel}
                </option>
              ))}
            </select>
          </span>
        </label>

        <span className="mc-locale-sep" aria-hidden="true">
          ,
        </span>

        <label className="mc-locale-field">
          <span className="mc-locale-field-title">{t.countryLabel}</span>
          <span className="mc-select-wrap">
            <span className="mc-select-display" aria-hidden="true">
              {countryLabel}
            </span>
            <select
              className="mc-select"
              aria-label={t.countryLabel}
              data-testid="country-select"
              value={country}
              disabled={!db}
              onChange={(e) => {
                onCountryChange(e.target.value as CountryCode);
                setOpen(false);
              }}
            >
              <option value="in">{t.countryIn}</option>
              <option value="us">{t.countryUs}</option>
            </select>
          </span>
        </label>
      </div>
    </div>
  );
}

export function AppHeader(p: AppHeaderProps) {
  return (
    <header className="mc-header">
      <div className="mc-logo" aria-label="MedClash">
        MedClash
      </div>

      <div className="mc-header-controls">
        <LocaleControls
          t={p.t}
          db={p.db}
          country={p.country}
          lang={p.lang}
          onCountryChange={p.onCountryChange}
          onLangChange={p.onLangChange}
        />

        <SettingsMenu {...p} />
      </div>

      <nav className="mc-nav" aria-label="Primary">
        <ResultsTabs
          t={p.t}
          lang={p.lang}
          activeTab={p.activeTab}
          clashCount={p.clashCount}
          onSelect={p.onSelectTab}
        />
      </nav>
    </header>
  );
}
