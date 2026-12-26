// App header: centered MedClash wordmark, right-aligned theme/country/language/settings, and 4-tab navigation.
import {
  Cpu,
  GlobeHemisphereWest,
  SlidersHorizontal,
  TextAa,
  WifiSlash,
} from '@phosphor-icons/react';
import type { ResultsTab, StorageMode } from '../appTypes';
import type { ThemePref } from '../hooks/useTheme';
import { LANG_OPTIONS, type Lang, type UiStrings } from '../i18n';
import type { CountryCode } from '../types';
import { useDismissable } from '../useDismissable';
import type { MedClashWorkerClient } from '../workerClient';
import { ResultsTabs } from './ResultsTabs';
import { ThemeToggle } from './ThemeToggle';

interface AppHeaderProps {
  t: UiStrings;
  db: MedClashWorkerClient | null;
  country: CountryCode;
  lang: Lang;
  theme: ThemePref;
  elderMode: boolean;
  judgeMode: boolean;
  storageMode: StorageMode;
  activeTab: ResultsTab;
  clashCount: number | null;
  onSelectTab: (tab: ResultsTab) => void;
  onCountryChange: (c: CountryCode) => void;
  onLangChange: (l: Lang) => void;
  onCycleTheme: () => void;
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
  const { isOpen, close, setContainer, summaryProps } = useDismissable<HTMLDetailsElement, HTMLElement>();

  return (
    <details ref={setContainer} open={isOpen} className="mc-settings-wrap">
      <summary
        {...summaryProps}
        className={`mc-settings-btn${isOpen ? ' is-open' : ''}`}
        data-testid="settings-toggle"
        aria-label={t.settingsBtn}
      >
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
          aria-expanded={p.judgeMode}
          aria-pressed={p.judgeMode}
          data-testid="under-the-hood-btn"
          onClick={() => {
            close(false);
            p.onToggleJudgeMode();
          }}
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
  const { isOpen, close, setContainer, triggerProps } = useDismissable<HTMLDivElement, HTMLButtonElement>();
  const langLabel = LANG_OPTIONS.find((o) => o.code === lang)?.nativeLabel ?? lang;
  const countryLabel = country === 'us' ? t.countryUs : t.countryIn;
  const compactCode = `${lang.toUpperCase()}, ${country.toUpperCase()}`;

  return (
    <div ref={setContainer} className="mc-locale-wrap">
      <button
        {...triggerProps}
        type="button"
        className="mc-locale-mobile-btn"
        data-testid="locale-mobile-btn"
      >
        <GlobeHemisphereWest size={19} weight="duotone" aria-hidden="true" />
        <span>{compactCode}</span>
        <span className="sr-only"> ({langLabel}, {countryLabel})</span>
      </button>

      <div className={`mc-locale-group${isOpen ? ' is-open' : ''}`}>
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
                close(false);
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
                close(false);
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
      <div className="mc-brand">
        <div className="mc-logo" aria-label="MedClash">
          MedClash
        </div>
        <p className="mc-logo-sub" data-testid="header-subtitle">
          {p.t.subtitle}
        </p>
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

        <ThemeToggle lang={p.lang} theme={p.theme} onCycle={p.onCycleTheme} />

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
