import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  Cpu,
  Database,
  Download,
  HardDrive,
  Languages,
  Link2,
  Network,
  Pill,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Trash2,
  User,
  Utensils,
  X,
} from 'lucide-react';
import { bootBrowserDb, type MedClashDb } from './db';
import { LANG_OPTIONS, STRINGS, type Lang } from './i18n';
import { connectOpfsWorker, type OpfsBridge } from './opfsSync';
import { encodeCabinetHash, parseCabinetHash } from './shareHash';
import type { BrandSummary, FoodItem, PersonItem } from './types';
import { BrandSearch } from './components/BrandSearch';
import { CaregiverAskDrawer } from './components/CaregiverAskDrawer';
import { ClashCard } from './components/ClashCard';
import { DoctorVisitSheet } from './components/DoctorVisitSheet';
import { GraphExplorer } from './components/GraphExplorer';
import { SaferSwapCard } from './components/SaferSwapCard';
import { StripScanner } from './components/StripScanner';

export function App() {
  const [db, setDb] = useState<MedClashDb | null>(null);
  const [bootError, setBootError] = useState<string | null>(null);
  const [allBrands, setAllBrands] = useState<BrandSummary[]>([]);
  const [foods, setFoods] = useState<FoodItem[]>([]);
  const [people, setPeople] = useState<PersonItem[]>([]);

  const [activeTab, setActiveTab] = useState<'checker' | 'explorer'>('checker');
  const [activePerson, setActivePerson] = useState<string>('Grandpa');
  const [selectedBrandKeys, setSelectedBrandKeys] = useState<string[]>([]);
  const [selectedFoodKeys, setSelectedFoodKeys] = useState<string[]>([]);
  const [opfsBridge, setOpfsBridge] = useState<OpfsBridge | null>(null);
  const [storageMode, setStorageMode] = useState<'opfs' | 'memory'>('memory');
  const [linkCopied, setLinkCopied] = useState(false);
  const [lastSwapDiff, setLastSwapDiff] = useState<{
    oldKey: string;
    newKey: string;
    fromBrand: string;
    toBrand: string;
    beforeClashes: number;
    afterClashes: number;
    elapsedMs: number;
  } | null>(null);
  const [lang, setLang] = useState<Lang>(() => {
    try {
      const saved = window.localStorage.getItem('medclash_lang');
      if (saved === 'en' || saved === 'hi' || saved === 'te') return saved;
    } catch {
      // ignore storage errors
    }
    return 'en';
  });

  const t = STRINGS[lang];

  useEffect(() => {
    document.documentElement.lang = lang;
    try {
      window.localStorage.setItem('medclash_lang', lang);
    } catch {
      // ignore storage errors
    }
  }, [lang]);

  useEffect(() => {
    bootBrowserDb()
      .then((instance) => {
        setDb(instance);
        const brandsList = instance.getAllBrands();
        const foodsList = instance.listFoods();
        const peopleList = instance.listPeople();
        setAllBrands(brandsList);
        setFoods(foodsList);
        setPeople(peopleList);

        const parsedHash = parseCabinetHash(
          window.location.hash,
          brandsList.map((b) => b.key),
          foodsList.map((f) => f.key)
        );
        if (parsedHash) {
          setActivePerson('Custom');
          setSelectedBrandKeys(parsedHash.brandKeys);
          setSelectedFoodKeys(parsedHash.foodKeys);
        } else {
          const defaultPerson = peopleList.find((p) => p.name === 'Grandpa') ?? peopleList[0];
          if (defaultPerson) {
            setActivePerson(defaultPerson.name);
            setSelectedBrandKeys(defaultPerson.brands.map((b) => b.key));
          }
        }

        // Connect dedicated Web Worker for OPFS persistence (opfs://medclash) with graceful fallback
        void connectOpfsWorker().then((bridge) => {
          setOpfsBridge(bridge);
          setStorageMode(bridge.storageMode);
          if (bridge.storageMode === 'opfs' && bridge.persistedTakes.length > 0) {
            for (const edge of bridge.persistedTakes) {
              try {
                instance.recordPersonTakes(edge.person, edge.brandKey, edge.dose, edge.since);
              } catch {
                // ignore unknown brand key
              }
            }
            const refreshed = instance.listPeople();
            setPeople(refreshed);
          }
        });
      })
      .catch((err) => {
        setBootError(err instanceof Error ? err.message : String(err));
      });
  }, []);

  useEffect(() => {
    if (allBrands.length === 0) return;
    const onHashChange = () => {
      const parsed = parseCabinetHash(
        window.location.hash,
        allBrands.map((b) => b.key),
        foods.map((f) => f.key)
      );
      if (parsed) {
        setLastSwapDiff(null);
        setActivePerson('Custom');
        setSelectedBrandKeys(parsed.brandKeys);
        setSelectedFoodKeys(parsed.foodKeys);
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [allBrands, foods]);

  const brandByKey = useMemo(() => {
    const map = new Map<string, BrandSummary>();
    for (const b of allBrands) map.set(b.key, b);
    return map;
  }, [allBrands]);

  const checkResult = useMemo(() => {
    if (!db) return { clashes: [], swaps: [], elapsedMs: 0 };
    return db.checkCabinet(selectedBrandKeys, selectedFoodKeys);
  }, [db, selectedBrandKeys, selectedFoodKeys]);

  const clashingBrandKeys = useMemo(() => {
    const severityByBrand = new Map<string, 'major' | 'moderate'>();
    for (const c of checkResult.clashes) {
      for (const bk of c.brandKeys) {
        const cur = severityByBrand.get(bk);
        if (cur !== 'major') {
          severityByBrand.set(bk, c.severity);
        }
      }
    }
    return severityByBrand;
  }, [checkResult.clashes]);

  const majorCount = checkResult.clashes.filter((c) => c.severity === 'major').length;
  const moderateCount = checkResult.clashes.filter((c) => c.severity === 'moderate').length;

  const handleSelectPerson = (personName: string) => {
    setLastSwapDiff(null);
    setActivePerson(personName);
    if (personName === 'Custom') {
      setSelectedBrandKeys([]);
      setSelectedFoodKeys([]);
      return;
    }
    const person = people.find((p) => p.name === personName);
    if (person) {
      setSelectedBrandKeys(person.brands.map((b) => b.key));
      setSelectedFoodKeys([]);
    }
  };

  const handleAddBrand = (brand: BrandSummary) => {
    setLastSwapDiff(null);
    setActivePerson('Custom');
    setSelectedBrandKeys((prev) => (prev.includes(brand.key) ? prev : [...prev, brand.key]));
  };

  const handleAddBrands = (brands: BrandSummary[]) => {
    if (brands.length === 0) return;
    setLastSwapDiff(null);
    setActivePerson('Custom');
    setSelectedBrandKeys((prev) => {
      const next = [...prev];
      for (const b of brands) {
        if (!next.includes(b.key)) next.push(b.key);
      }
      return next;
    });
  };

  const handleRemoveBrand = (key: string) => {
    setLastSwapDiff(null);
    setActivePerson('Custom');
    setSelectedBrandKeys((prev) => prev.filter((k) => k !== key));
  };

  const handleToggleFood = (key: string) => {
    setLastSwapDiff(null);
    setSelectedFoodKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const handleApplySwap = (oldKey: string, newKey: string) => {
    if (!db) return;
    const beforeClashes = checkResult.clashes.length;
    const nextKeys = selectedBrandKeys.filter((k) => k !== oldKey);
    if (!nextKeys.includes(newKey)) nextKeys.push(newKey);
    const afterCheck = db.checkCabinet(nextKeys, selectedFoodKeys);

    setActivePerson('Custom');
    setSelectedBrandKeys(nextKeys);
    setLastSwapDiff({
      oldKey,
      newKey,
      fromBrand: brandByKey.get(oldKey)?.name ?? oldKey,
      toBrand: brandByKey.get(newKey)?.name ?? newKey,
      beforeClashes,
      afterClashes: afterCheck.clashes.length,
      elapsedMs: afterCheck.elapsedMs,
    });
    requestAnimationFrame(() => {
      const banner = document.querySelector('[data-testid="swap-diff-banner"]');
      if (banner) {
        banner.scrollIntoView({ behavior: 'smooth', block: 'center' });
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    });
  };

  const handleUndoSwap = () => {
    if (!lastSwapDiff) return;
    const { oldKey, newKey } = lastSwapDiff;
    setSelectedBrandKeys((prev) => {
      const next = prev.filter((k) => k !== newKey);
      return next.includes(oldKey) ? next : [...next, oldKey];
    });
    setLastSwapDiff(null);
  };

  const handleShareLink = async () => {
    const hash = encodeCabinetHash(selectedBrandKeys, selectedFoodKeys);
    const url = `${window.location.origin}${window.location.pathname}${hash}`;
    try {
      window.history.replaceState(null, '', hash || window.location.pathname);
      await navigator.clipboard.writeText(url);
    } catch {
      // ignore clipboard errors
    }
    setLinkCopied(true);
    setTimeout(() => setLinkCopied(false), 2200);
  };

  const handleDownloadCypher = () => {
    if (!db) return;
    const cypher = db.exportHouseholdCypher();
    const blob = new Blob([cypher], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'medclash-household.cypher';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleHouseholdMutated = (personName?: string) => {
    if (!db) return;
    const refreshed = db.listPeople();
    setPeople(refreshed);
    if (personName) {
      const p = refreshed.find((x) => x.name.toLowerCase() === personName.toLowerCase());
      if (p) {
        setActivePerson(p.name);
        setSelectedBrandKeys(p.brands.map((b) => b.key));
        setSelectedFoodKeys([]);
      }
    }
  };

  const handleResetDemo = async () => {
    if (opfsBridge) {
      await opfsBridge.resetDemo();
    }
    window.location.hash = '';
    window.location.reload();
  };

  const caregiverDbAdapter = useMemo(() => {
    if (!db) return null;
    return {
      listPeople: () => db.listPeople(),
      listFoods: () => db.listFoods(),
      searchBrands: (q: string, limit?: number) => db.searchBrands(q, limit),
      checkCabinet: (b: string[], f: string[]) => db.checkCabinet(b, f),
      recordPersonTakes: (person: string, brandKey: string, dose?: string, since?: string) => {
        const res = db.recordPersonTakes(person, brandKey, dose, since);
        if (opfsBridge) {
          void opfsBridge.recordTakes(res.person, res.brandKey, dose, since);
        }
        return res;
      },
    };
  }, [db, opfsBridge]);

  if (bootError) {
    return (
      <div className="boot-screen">
        <div className="boot-card boot-error">
          <AlertCircle size={32} />
          <h1>Could not start Relate WASM</h1>
          <p>MedClash runs an in-browser Relate graph database. Please reload or check console logs.</p>
          <pre>{bootError}</pre>
        </div>
      </div>
    );
  }

  if (!db) {
    return (
      <div className="boot-screen">
        <div className="boot-card">
          <div className="spinner" aria-hidden="true" />
          <h1>Booting Relate WASM…</h1>
          <p>Loading Indian medicine knowledge graph into browser memory (100% local, zero API keys).</p>
        </div>
      </div>
    );
  }

  return (
    <div className="app-shell">
      <div className="disclaimer-banner" role="note" aria-label="Medical disclaimer">
        <ShieldAlert size={16} aria-hidden="true" />
        <span>
          <strong>{t.disclaimerStrong}</strong> {t.disclaimerRest}
        </span>
      </div>

      <header className="app-header">
        <div className="header-inner">
          <div className="brand-mark">
            <div className="logo-badge" aria-hidden="true">
              <Network size={20} />
            </div>
            <div>
              <h1 className="app-title">MedClash</h1>
              <p className="app-subtitle">{t.subtitle}</p>
            </div>
          </div>

          <div className="header-right-controls">
            <div className="lang-switcher" role="group" aria-label="Language">
              <Languages size={14} className="lang-icon" aria-hidden="true" />
              {LANG_OPTIONS.map((opt) => (
                <button
                  key={opt.code}
                  type="button"
                  className={`lang-btn ${lang === opt.code ? 'is-active' : ''}`}
                  aria-pressed={lang === opt.code}
                  data-testid={`lang-btn-${opt.code}`}
                  onClick={() => setLang(opt.code)}
                >
                  {opt.nativeLabel}
                </button>
              ))}
            </div>

            <div className="engine-telemetry" title={`Loaded from ${db.stats.cypherSource}`}>
              <span className="telemetry-pill">
                <Cpu size={13} />
                {t.localEnginePill}
              </span>
              <span
                className={`telemetry-pill ${storageMode === 'opfs' ? 'telemetry-opfs' : ''}`}
                data-testid="storage-mode-pill"
                title={
                  storageMode === 'opfs'
                    ? 'Relate WASM OPFS Worker active (opfs://medclash) — household survives reload'
                    : `Running in-memory${opfsBridge?.fallbackReason ? ` (${opfsBridge.fallbackReason})` : ''}`
                }
              >
                <HardDrive size={13} />
                {storageMode === 'opfs' ? 'Saved on this device' : 'In-memory'}
              </span>
              <span className="telemetry-pill">
                <Database size={13} />
                {db.stats.nodes} nodes · {db.stats.relationships} edges in {db.stats.loadMs} ms
              </span>
            </div>
          </div>
        </div>
      </header>

      <main className="main-container">
        <section className="cabinet-panel" aria-label="Medicine cabinet builder">
          <div className="panel-card">
            <div className="section-head">
              <h2 className="section-title">
                <User size={17} />
                {t.householdTitle}
              </h2>
              <span className="section-hint">{t.householdHint}</span>
            </div>

            <div className="household-tabs" role="tablist" aria-label="Household members">
              {people.map((person) => (
                <button
                  key={person.name}
                  type="button"
                  role="tab"
                  aria-selected={activePerson === person.name}
                  className={`household-btn ${activePerson === person.name ? 'is-active' : ''}`}
                  onClick={() => handleSelectPerson(person.name)}
                >
                  <span className="person-name">{person.name}</span>
                  {person.age ? <span className="person-age">{person.age}y</span> : null}
                  <span className="person-count">{person.brands.length}</span>
                </button>
              ))}
              <button
                type="button"
                role="tab"
                aria-selected={activePerson === 'Custom'}
                className={`household-btn ${activePerson === 'Custom' ? 'is-active' : ''}`}
                onClick={() => handleSelectPerson('Custom')}
              >
                <span className="person-name">{t.customTab}</span>
              </button>
            </div>

            <div className="divider" />

            <BrandSearch
              db={db}
              selectedKeys={selectedBrandKeys}
              onAddBrand={handleAddBrand}
              lang={lang}
            />

            <div className="scanner-row">
              <StripScanner
                db={db}
                selectedKeys={selectedBrandKeys}
                onAddBrands={handleAddBrands}
                strings={t.scanner}
              />
              {caregiverDbAdapter && (
                <CaregiverAskDrawer
                  db={caregiverDbAdapter}
                  onHouseholdMutated={handleHouseholdMutated}
                />
              )}
            </div>

            <div className="cabinet-utility-row">
              <button
                type="button"
                className="utility-chip-btn"
                data-testid="share-cabinet-btn"
                disabled={selectedBrandKeys.length === 0}
                onClick={() => void handleShareLink()}
              >
                {linkCopied ? <Check size={13} /> : <Link2 size={13} />}
                {linkCopied ? 'Link copied!' : 'Share cabinet link'}
              </button>
              <button
                type="button"
                className="utility-chip-btn"
                data-testid="download-cypher-btn"
                onClick={handleDownloadCypher}
              >
                <Download size={13} />
                Download Cypher
              </button>
              {storageMode === 'opfs' && (
                <button
                  type="button"
                  className="utility-chip-btn"
                  data-testid="reset-demo-btn"
                  onClick={() => void handleResetDemo()}
                >
                  <RotateCcw size={13} />
                  Reset demo
                </button>
              )}
            </div>

            <div className="chips-section">
              <div className="chips-header">
                <span className="field-label-plain">
                  <Pill size={14} />
                  {t.inCabinet(selectedBrandKeys.length)}
                </span>
                {selectedBrandKeys.length > 0 && (
                  <button
                    type="button"
                    className="clear-btn"
                    onClick={() => {
                      setActivePerson('Custom');
                      setSelectedBrandKeys([]);
                      setSelectedFoodKeys([]);
                    }}
                  >
                    <Trash2 size={13} />
                    {t.clearAll}
                  </button>
                )}
              </div>

              {selectedBrandKeys.length === 0 ? (
                <p className="empty-chips-hint">{t.emptyCabinetHint}</p>
              ) : (
                <div className="chips-list">
                  {selectedBrandKeys.map((key) => {
                    const b = brandByKey.get(key);
                    const sev = clashingBrandKeys.get(key);
                    const ingText = b?.ingredients
                      .map((i) => (i.mg ? `${i.name} ${i.mg}mg` : i.name))
                      .join(' + ');
                    return (
                      <div
                        key={key}
                        className={`brand-chip ${sev ? `chip-${sev}` : ''}`}
                      >
                        <div className="chip-body">
                          <span className="chip-name">{b?.name ?? key}</span>
                          {ingText && <span className="chip-ings">{ingText}</span>}
                        </div>
                        <button
                          type="button"
                          className="chip-remove"
                          onClick={() => handleRemoveBrand(key)}
                          aria-label={`Remove ${b?.name ?? key}`}
                        >
                          <X size={14} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="divider" />

            <div className="foods-section">
              <span className="field-label-plain">
                <Utensils size={14} />
                {t.alsoHas}
              </span>
              <div className="food-toggles">
                {foods.map((food) => {
                  const active = selectedFoodKeys.includes(food.key);
                  return (
                    <button
                      key={food.key}
                      type="button"
                      className={`food-chip ${active ? 'is-active' : ''}`}
                      aria-pressed={active}
                      onClick={() => handleToggleFood(food.key)}
                    >
                      {food.name}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        <section className="results-panel" aria-label="Clash analysis results">
          <div className="view-tabs" role="tablist" aria-label="Results view">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'checker'}
              className={`view-tab-btn ${activeTab === 'checker' ? 'is-active' : ''}`}
              onClick={() => setActiveTab('checker')}
            >
              <ShieldAlert size={15} />
              {t.tabClashPaths}
              <span className="view-tab-count">{checkResult.clashes.length}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'explorer'}
              className={`view-tab-btn ${activeTab === 'explorer' ? 'is-active' : ''}`}
              onClick={() => setActiveTab('explorer')}
            >
              <Network size={15} />
              {t.tabGraphExplorer}
            </button>

            <div className="view-tabs-spacer" />

            <DoctorVisitSheet
              personName={activePerson === 'Custom' ? t.customTab : activePerson}
              brands={selectedBrandKeys
                .map((k) => brandByKey.get(k))
                .filter((b): b is BrandSummary => Boolean(b))}
              foods={foods.filter((f) => selectedFoodKeys.includes(f.key))}
              clashes={checkResult.clashes}
              swaps={checkResult.swaps}
              lang={lang}
            />
          </div>

          {activeTab === 'explorer' ? (
            <GraphExplorer
              db={db}
              brandKeys={selectedBrandKeys}
              foodKeys={selectedFoodKeys}
            />
          ) : (
            <>
              <div className="results-summary-bar">
                <div className="summary-metrics">
                  <div className={`metric-badge ${majorCount > 0 ? 'metric-major' : 'metric-neutral'}`}>
                    <strong>{majorCount}</strong> {t.metricMajor}
                  </div>
                  <div className={`metric-badge ${moderateCount > 0 ? 'metric-moderate' : 'metric-neutral'}`}>
                    <strong>{moderateCount}</strong> {t.metricModerate}
                  </div>
                  <div className={`metric-badge ${checkResult.swaps.length > 0 ? 'metric-swap' : 'metric-neutral'}`}>
                    <strong>{checkResult.swaps.length}</strong> {t.metricSwaps}
                  </div>
                </div>
                <span className="query-timing">
                  <Activity size={13} />
                  {t.checkedIn(checkResult.elapsedMs)}
                </span>
              </div>

              {lastSwapDiff && (
                <div className="swap-diff-banner" data-testid="swap-diff-banner" role="status">
                  <div className="swap-diff-main">
                    <Sparkles size={16} className="swap-diff-icon" />
                    <div>
                      <strong>
                        Applied swap: {lastSwapDiff.fromBrand} <ArrowRight size={13} className="inline-arrow" />{' '}
                        {lastSwapDiff.toBrand}
                      </strong>
                      <span className="swap-diff-counts">
                        Clashes:{' '}
                        <span className="count-before">{lastSwapDiff.beforeClashes}</span>{' '}
                        →{' '}
                        <span className="count-after">{lastSwapDiff.afterClashes}</span>{' '}
                        (re-checked in {lastSwapDiff.elapsedMs} ms via Relate WASM)
                      </span>
                    </div>
                  </div>
                  <button type="button" className="swap-undo-btn" onClick={handleUndoSwap}>
                    <RotateCcw size={13} />
                    Undo
                  </button>
                </div>
              )}

              {selectedBrandKeys.length === 0 ? (
                <div className="empty-state-card">
                  <Pill size={30} className="empty-icon" />
                  <h2>{t.emptyStateTitle}</h2>
                  <p>{t.emptyStateDesc}</p>
                  <div className="quick-demos">
                    <button
                      type="button"
                      className="demo-pill"
                      onClick={() => handleSelectPerson('Grandpa')}
                    >
                      {t.demoGrandpa}
                    </button>
                    <button
                      type="button"
                      className="demo-pill"
                      onClick={() => handleSelectPerson('Mom')}
                    >
                      {t.demoMom}
                    </button>
                    <button
                      type="button"
                      className="demo-pill"
                      onClick={() => {
                        setActivePerson('Custom');
                        setSelectedBrandKeys(['atorva10']);
                        setSelectedFoodKeys(['grapefruitjuice']);
                      }}
                    >
                      {t.demoAtorva}
                    </button>
                  </div>
                </div>
              ) : checkResult.clashes.length === 0 ? (
                <div className="empty-state-card no-clash-card">
                  <CheckCircle2 size={32} className="no-clash-icon" />
                  <h2>{t.noClashTitle}</h2>
                  <p>{t.noClashBody(selectedBrandKeys.length, selectedFoodKeys.length)}</p>
                  <p className="no-clash-note">{t.noClashNote}</p>
                </div>
              ) : (
                <>
                  <div className="clashes-list">
                    {checkResult.clashes.map((clash) => (
                      <ClashCard key={clash.id} clash={clash} lang={lang} />
                    ))}
                  </div>

                  {checkResult.swaps.length > 0 && (
                    <div className="swaps-section">
                      <h2 className="swaps-heading">{t.swapsHeading}</h2>
                      <div className="swaps-grid">
                        {checkResult.swaps.map((swap) => (
                          <SaferSwapCard
                            key={`${swap.forBrandKey}-${swap.swapBrandKey}`}
                            swap={swap}
                            onApplySwap={handleApplySwap}
                            lang={lang}
                          />
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
            </>
          )}
        </section>
      </main>

      <footer className="app-footer">
        <p>{t.footerText}</p>
      </footer>
    </div>
  );
}
