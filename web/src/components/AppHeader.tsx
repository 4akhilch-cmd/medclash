// App header: brand mark plus the settings (country, language, large text, Under the hood).
// On small screens the settings fold behind one button.
import { Cpu, Globe, Languages, Network, Settings2, Type, WifiOff } from 'lucide-react';
import { useId, useState } from 'react';
import type { StorageMode } from '../appTypes';
import { LANG_OPTIONS, type Lang, type UiStrings } from '../i18n';
import type { CountryCode } from '../types';
import type { MedClashWorkerClient } from '../workerClient';

interface AppHeaderProps {
  t: UiStrings;
  db: MedClashWorkerClient | null;
  country: CountryCode;
  lang: Lang;
  elderMode: boolean;
  judgeMode: boolean;
  storageMode: StorageMode;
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

function LocaleSelects(p: AppHeaderProps) {
  const { t, db } = p;
  return (
    <>
      <label className="lang-select-wrap country-select-wrap">
        <Globe size={14} className="lang-icon" aria-hidden="true" />
        <select
          className="lang-select"
          aria-label={t.countryLabel}
          data-testid="country-select"
          value={p.country}
          disabled={!db}
          onChange={(e) => p.onCountryChange(e.target.value as CountryCode)}
        >
          <option value="in">{t.countryIn}</option>
          <option value="us">{t.countryUs}</option>
        </select>
      </label>

      <label className="lang-select-wrap">
        <Languages size={14} className="lang-icon" aria-hidden="true" />
        <select
          className="lang-select"
          aria-label="Language"
          data-testid="lang-select"
          value={p.lang}
          onChange={(e) => p.onLangChange(e.target.value as Lang)}
        >
          {LANG_OPTIONS.map((opt) => (
            <option key={opt.code} value={opt.code}>
              {opt.nativeLabel}
            </option>
          ))}
        </select>
      </label>
    </>
  );
}

export function AppHeader(p: AppHeaderProps) {
  const { t, db, storageMode } = p;
  const settingsId = useId();
  const [settingsOpen, setSettingsOpen] = useState(false);
  return (
    <header className="app-header">
      <div className="header-inner">
        <div className="brand-mark">
          <div className="logo-badge" aria-hidden="true">
            <Network size={20} />
          </div>
          <div>
            <span className="app-title">MedClash</span>
            <p className="app-subtitle">{t.subtitle}</p>
          </div>
        </div>

        <button
          type="button"
          className="settings-toggle"
          data-testid="settings-toggle"
          aria-expanded={settingsOpen}
          aria-controls={settingsId}
          onClick={() => setSettingsOpen((v) => !v)}
        >
          <Settings2 size={18} aria-hidden="true" />
          {t.settingsBtn}
        </button>

        <div id={settingsId} className={`header-right-controls ${settingsOpen ? 'is-open' : ''}`}>
          <LocaleSelects {...p} />

          <label
            className={`elder-mode-btn ${p.elderMode ? 'is-active' : ''}`}
            title="Toggle larger text, high contrast, and bigger tap targets"
          >
            <input
              type="checkbox"
              role="switch"
              className="sr-only"
              checked={p.elderMode}
              data-testid="elder-mode-toggle"
              onChange={(e) => p.onElderModeChange(e.target.checked)}
            />
            <Type size={14} aria-hidden="true" />
            <span>{t.largeTextLabel}</span>
          </label>

          <button
            type="button"
            className={`elder-mode-btn ${p.judgeMode ? 'is-active' : ''}`}
            aria-pressed={p.judgeMode}
            data-testid="under-the-hood-btn"
            onClick={p.onToggleJudgeMode}
          >
            <Cpu size={14} aria-hidden="true" />
            <span>{t.underTheHood}</span>
          </button>

          <div className="engine-telemetry">
            <span
              className={`telemetry-pill ${storageMode === 'opfs' ? 'telemetry-opfs' : ''}`}
              data-testid="storage-mode-pill"
              data-storage-mode={storageMode}
              title={p.judgeMode ? enginePillTitle(t, db, storageMode) : undefined}
            >
              <WifiOff size={13} aria-hidden="true" />
              {p.judgeMode && db ? t.engineReadyPill(db.stats.nodes) : t.worksOffline}
            </span>
          </div>
        </div>
      </div>
    </header>
  );
}
