import { lazy, startTransition, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertCircle,
  ArrowRight,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronDown,
  Cpu,
  Download,
  Globe,
  Languages,
  Link2,
  Network,
  Pill,
  Play,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Trash2,
  Type,
  User,
  Utensils,
  Wrench,
  X,
} from 'lucide-react';
import type { CheckCabinetResult, MedClashWorkerClient } from './workerClient';
import { LANG_OPTIONS, STRINGS, type Lang } from './i18n';
import type { OpfsBridge } from './opfsSync';
import { encodeCabinetHash, parseCabinetHash } from './shareHash';
import type { BrandSummary, CountryCode, FoodItem, PersonItem, TimetableResult } from './types';
import { detectDefaultCountry, persistCountry } from './country';
import { BrandSearch } from './components/BrandSearch';
import { CaregiverAskDrawer } from './components/CaregiverAskDrawer';
import { ClashCard } from './components/ClashCard';
import { CypherPlaygroundDrawer } from './components/CypherPlaygroundDrawer';
import { DoctorVisitSheet } from './components/DoctorVisitSheet';
import { GuidedTour, TOUR_STORAGE_KEY, type TourStep } from './components/GuidedTour';
import { SaferSwapCard } from './components/SaferSwapCard';
import { ScopeNotes } from './components/ScopeNotes';
import { SwapRefusalCard } from './components/SwapRefusalCard';
import { StripScanner } from './components/StripScanner';

const GraphExplorer = lazy(() => import('./components/GraphExplorer'));
const TimetableView = lazy(() =>
  import('./components/TimetableView').then((m) => ({ default: m.TimetableView }))
);
const WhyGraphCompare = lazy(() =>
  import('./components/WhyGraphCompare').then((m) => ({ default: m.WhyGraphCompare }))
);
const JudgeModePanel = lazy(() =>
  import('./components/JudgeModePanel').then((m) => ({ default: m.JudgeModePanel }))
);

function handleTabListKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
  if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft' && e.key !== 'Home' && e.key !== 'End') {
    return;
  }
  const tabs = Array.from(
    e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]:not(:disabled)')
  );
  if (tabs.length === 0) return;
  const currentIdx = tabs.indexOf(document.activeElement as HTMLButtonElement);
  if (currentIdx === -1) return;

  e.preventDefault();
  let nextIdx = currentIdx;
  if (e.key === 'ArrowRight') nextIdx = (currentIdx + 1) % tabs.length;
  else if (e.key === 'ArrowLeft') nextIdx = (currentIdx - 1 + tabs.length) % tabs.length;
  else if (e.key === 'Home') nextIdx = 0;
  else if (e.key === 'End') nextIdx = tabs.length - 1;

  const nextTab = tabs[nextIdx];
  nextTab?.focus();
  nextTab?.click();
}

export function App() {
  const [db, setDb] = useState<MedClashWorkerClient | null>(null);
  const [bootError, setBootError] = useState<string | null>(null);
  const [allBrands, setAllBrands] = useState<BrandSummary[]>([]);
  const [foods, setFoods] = useState<FoodItem[]>([]);
  const [people, setPeople] = useState<PersonItem[]>([]);
  const [country, setCountry] = useState<CountryCode>(() => detectDefaultCountry());
  const initialCountryRef = useRef<CountryCode>(country);
  const [checkResult, setCheckResult] = useState<CheckCabinetResult>({
    clashes: [],
    swaps: [],
    elapsedMs: 0,
  });
  const [timetable, setTimetable] = useState<TimetableResult | null>(null);
  const lastCheckedSigRef = useRef<string>('');
  const lastTimetableSigRef = useRef<string>('');

  const [activeTab, setActiveTab] = useState<'checker' | 'schedule' | 'explorer'>('checker');
  const [showWhyGraph, setShowWhyGraph] = useState(false);
  const [judgeSearchSeed, setJudgeSearchSeed] = useState<string>('');
  const [judgeMode, setJudgeMode] = useState<boolean>(() => {
    try {
      return new URLSearchParams(window.location.search).get('judge') === '1';
    } catch {
      return false;
    }
  });
  const [elderMode, setElderMode] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('medclash_elder_mode') === '1';
    } catch {
      return false;
    }
  });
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

  // Collapsed by default so the first clash card is immediately visible above the fold
  const [tourOpen, setTourOpen] = useState<boolean>(false);
  const [tourStep, setTourStep] = useState<TourStep>(1);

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
    document.documentElement.classList.toggle('elder-mode', elderMode);
    try {
      window.localStorage.setItem('medclash_elder_mode', elderMode ? '1' : '0');
    } catch {
      // ignore storage errors
    }
  }, [elderMode]);

  // Boot Relate WASM + knowledge graph inside a dedicated Web Worker (0 ms main-thread TBT)
  useEffect(() => {
    let cancelled = false;
    const startBoot = () => {
      void import('./workerClient')
        .then(({ bootWorkerClient }) => bootWorkerClient(initialCountryRef.current))
        .then(async ({ client, boot }) => {
          if (cancelled) return;
          const hasHash = Boolean(window.location.hash && window.location.hash.includes('cabinet='));
          if (hasHash) {
            const brandsList = await client.getAllBrands();
            if (cancelled) return;
            const parsedHash = parseCabinetHash(
              window.location.hash,
              brandsList.map((b) => b.key),
              boot.foods.map((f) => f.key)
            );
            const hashCheck = parsedHash
              ? await client.checkCabinet(parsedHash.brandKeys, parsedHash.foodKeys)
              : boot.initialCheck;
            if (cancelled) return;
            startTransition(() => {
              setDb(client);
              setFoods(boot.foods);
              setPeople(boot.people);
              setAllBrands(brandsList);
              if (parsedHash) {
                lastCheckedSigRef.current = `${parsedHash.brandKeys.join(',')}|${parsedHash.foodKeys.join(',')}`;
                setActivePerson('Custom');
                setSelectedBrandKeys(parsedHash.brandKeys);
                setSelectedFoodKeys(parsedHash.foodKeys);
                setCheckResult(hashCheck);
              }
            });
          } else {
            lastCheckedSigRef.current = `${boot.initialBrandKeys.join(',')}|`;
            lastTimetableSigRef.current = `${boot.initialPerson}|${boot.initialBrandKeys.join(',')}`;
            startTransition(() => {
              setDb(client);
              setFoods(boot.foods);
              setPeople(boot.people);
              setAllBrands(boot.initialBrands);
              setActivePerson(boot.initialPerson);
              setSelectedBrandKeys(boot.initialBrandKeys);
              setCheckResult(boot.initialCheck);
              setTimetable(boot.initialTimetable);
            });
          }

          // Connect dedicated Web Worker for OPFS persistence after initial render settles
          window.setTimeout(() => {
            if (cancelled) return;
            void import('./opfsSync')
              .then(({ connectOpfsWorker }) => connectOpfsWorker())
              .then(async (bridge) => {
                if (cancelled) return;
                setOpfsBridge(bridge);
                setStorageMode(bridge.storageMode);
                if (bridge.storageMode === 'opfs' && bridge.persistedTakes.length > 0) {
                  for (const edge of bridge.persistedTakes) {
                    try {
                      await client.recordPersonTakes(edge.person, edge.brandKey, edge.dose, edge.since);
                    } catch {
                      // ignore unknown brand key
                    }
                  }
                  const refreshed = await client.listPeople();
                  if (!cancelled) setPeople(refreshed);
                }
              });
          }, 1500);
        })
        .catch((err) => {
          if (!cancelled) {
            setBootError(err instanceof Error ? err.message : String(err));
          }
        });
    };

    const timer = window.setTimeout(startBoot, 0);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    if (!db) return;
    const onHashChange = () => {
      void db.getAllBrands().then((fullBrands) => {
        const parsed = parseCabinetHash(
          window.location.hash,
          fullBrands.map((b) => b.key),
          foods.map((f) => f.key)
        );
        if (parsed) {
          setAllBrands(fullBrands);
          setLastSwapDiff(null);
          setActivePerson('Custom');
          setSelectedBrandKeys(parsed.brandKeys);
          setSelectedFoodKeys(parsed.foodKeys);
        }
      });
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [db, foods]);

  const brandByKey = useMemo(() => {
    const map = new Map<string, BrandSummary>();
    for (const b of allBrands) map.set(b.key, b);
    return map;
  }, [allBrands]);

  useEffect(() => {
    if (!db || selectedBrandKeys.length === 0) return;
    const missing = selectedBrandKeys.filter((k) => !brandByKey.has(k));
    if (missing.length === 0) return;
    let cancelled = false;
    void db.getBrandsByKeys(missing).then((fetched) => {
      if (cancelled || fetched.length === 0) return;
      setAllBrands((prev) => {
        const seen = new Set(prev.map((b) => b.key));
        const next = [...prev];
        for (const b of fetched) {
          if (!seen.has(b.key)) {
            seen.add(b.key);
            next.push(b);
          }
        }
        return next;
      });
    });
    return () => {
      cancelled = true;
    };
  }, [db, selectedBrandKeys, brandByKey]);

  useEffect(() => {
    if (!db) return;
    if (selectedBrandKeys.length === 0) {
      lastCheckedSigRef.current = '';
      setCheckResult({ clashes: [], swaps: [], elapsedMs: 0 });
      return;
    }
    const sig = `${selectedBrandKeys.join(',')}|${selectedFoodKeys.join(',')}`;
    if (sig === lastCheckedSigRef.current) return;
    lastCheckedSigRef.current = sig;
    let cancelled = false;
    void db.checkCabinet(selectedBrandKeys, selectedFoodKeys).then((res) => {
      if (!cancelled) {
        startTransition(() => setCheckResult(res));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [db, selectedBrandKeys, selectedFoodKeys]);

  useEffect(() => {
    if (!db) return;
    if (selectedBrandKeys.length === 0) {
      lastTimetableSigRef.current = '';
      setTimetable(null);
      return;
    }
    const sig = `${activePerson}|${selectedBrandKeys.join(',')}`;
    if (sig === lastTimetableSigRef.current) return;
    lastTimetableSigRef.current = sig;
    let cancelled = false;
    void db.buildDailyTimetable(activePerson, selectedBrandKeys).then((tt) => {
      if (!cancelled) {
        startTransition(() => setTimetable(tt));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [db, activePerson, selectedBrandKeys]);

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

  const persistTourDone = useCallback(() => {
    try {
      window.localStorage.setItem(TOUR_STORAGE_KEY, '1');
    } catch {
      // ignore storage errors
    }
  }, []);

  const handleSwitchCountry = useCallback(
    async (next: CountryCode, personName?: string) => {
      if (!db) return;
      if (next === country && !personName) return;
      let nextPeople = people;
      let nextFoods = foods;
      if (next !== country) {
        const boot = await db.switchCountry(next);
        nextPeople = boot.people;
        nextFoods = boot.foods;
        setCountry(next);
        persistCountry(next);
        setFoods(nextFoods);
        setPeople(nextPeople);
        setAllBrands(boot.initialBrands);
        lastCheckedSigRef.current = '';
        lastTimetableSigRef.current = '';
        setTimetable(null);
        setCheckResult({ clashes: [], swaps: [], elapsedMs: 0 });
        setSelectedFoodKeys([]);
        setLastSwapDiff(null);
        setActivePerson(boot.initialPerson);
        setSelectedBrandKeys(boot.initialBrandKeys);
      }
      if (personName) {
        const person = nextPeople.find((p) => p.name === personName);
        if (person) {
          setActivePerson(person.name);
          setSelectedBrandKeys(person.brands.map((b) => b.key));
          setSelectedFoodKeys([]);
        }
      }
    },
    [db, country, people, foods]
  );

  const handleSelectPerson = useCallback(
    (personName: string) => {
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
    },
    [people]
  );

  // Deep link to a household member: #country=in&person=Mom opens that cabinet with its real doses.
  const personLinkDoneRef = useRef(false);
  useEffect(() => {
    if (!db || personLinkDoneRef.current) return;
    personLinkDoneRef.current = true;
    const person = new URLSearchParams(window.location.hash.replace(/^#/, '')).get('person');
    if (person && people.some((p) => p.name === person)) handleSelectPerson(person);
  }, [db, people, handleSelectPerson]);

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

  const handleApplySwap = useCallback(
    (oldKey: string, newKey: string) => {
      if (!db) return;
      const beforeClashes = checkResult.clashes.length;
      const nextKeys = selectedBrandKeys.filter((k) => k !== oldKey);
      if (!nextKeys.includes(newKey)) nextKeys.push(newKey);

      setActivePerson('Custom');
      setSelectedBrandKeys(nextKeys);

      void db.checkCabinet(nextKeys, selectedFoodKeys).then((afterCheck) => {
        setCheckResult(afterCheck);
        setLastSwapDiff({
          oldKey,
          newKey,
          fromBrand: brandByKey.get(oldKey)?.name ?? oldKey,
          toBrand: brandByKey.get(newKey)?.name ?? newKey,
          beforeClashes,
          afterClashes: afterCheck.clashes.length,
          elapsedMs: afterCheck.elapsedMs,
        });
        if (tourOpen && tourStep !== 'done') {
          setTourStep('done');
          persistTourDone();
        }
        requestAnimationFrame(() => {
          const banner = document.querySelector('[data-testid="swap-diff-banner"]');
          if (banner) {
            banner.scrollIntoView({ behavior: 'smooth', block: 'center' });
          } else {
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }
        });
      });
    },
    [db, checkResult.clashes.length, selectedBrandKeys, selectedFoodKeys, brandByKey, tourOpen, tourStep, persistTourDone]
  );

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
    const hash = encodeCabinetHash(selectedBrandKeys, selectedFoodKeys, country);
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
    void db.exportHouseholdCypher().then((cypher) => {
      const blob = new Blob([cypher], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'medclash-household.cypher';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    });
  };

  const handleHouseholdMutated = (personName?: string) => {
    if (!db) return;
    void db.listPeople().then((refreshed) => {
      setPeople(refreshed);
      if (personName) {
        const p = refreshed.find((x) => x.name.toLowerCase() === personName.toLowerCase());
        if (p) {
          setActivePerson(p.name);
          setSelectedBrandKeys(p.brands.map((b) => b.key));
          setSelectedFoodKeys([]);
        }
      }
    });
  };

  const handleResetDemo = async () => {
    if (opfsBridge) {
      await opfsBridge.resetDemo();
    }
    window.location.hash = '';
    window.location.reload();
  };

  const handleAskCaregiver = useCallback(
    async (question: string) => {
      if (!db) {
        throw new Error('Relate WASM is still loading');
      }
      const answer = await db.askCaregiver(question);
      if (answer.intent === 'remember' && answer.recorded && opfsBridge) {
        void opfsBridge.recordTakes(answer.recorded.person, answer.recorded.brandKey);
      }
      return answer;
    },
    [db, opfsBridge]
  );

  // Judge Mode "Apply swap": a refused cabinet (e.g. Grandpa: ARB + diuretic) has no swaps, so the
  // demo switches to Dad (clopidogrel + omeprazole) and applies his first swap once it is computed.
  const pendingSwapDemoRef = useRef(false);
  const handleSwapDemo = () => {
    setActiveTab('checker');
    const firstSwap = checkResult.swaps[0];
    if (firstSwap) {
      handleApplySwap(firstSwap.forBrandKey, firstSwap.swapBrandKey);
      return;
    }
    pendingSwapDemoRef.current = true;
    handleSelectPerson('Dad');
  };
  useEffect(() => {
    const firstSwap = checkResult.swaps[0];
    if (!pendingSwapDemoRef.current || !firstSwap) return;
    pendingSwapDemoRef.current = false;
    handleApplySwap(firstSwap.forBrandKey, firstSwap.swapBrandKey);
  }, [checkResult, handleApplySwap]);

  // Guided tour handlers
  const handleStartTour = () => {
    setActiveTab('checker');
    setTourStep(1);
    setTourOpen(true);
  };

  const handleTourSkip = useCallback(() => {
    setTourOpen(false);
    persistTourDone();
  }, [persistTourDone]);

  const handleTourStep1 = () => {
    setActiveTab('checker');
    void handleSwitchCountry('us', 'Mom').then(() => setTourStep(2));
  };

  const handleTourStep2 = () => {
    setActiveTab('checker');
    setTourStep(3);
    requestAnimationFrame(() => {
      const firstClash = document.querySelector('.clash-card');
      if (firstClash) {
        firstClash.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    });
  };

  const handleTourStep3 = () => {
    setActiveTab('checker');
    void handleSwitchCountry('in', 'Mom').then(() => {
      setTourStep('done');
      persistTourDone();
      requestAnimationFrame(() => {
        document.querySelector('.clash-card')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
    });
  };

  const selectedBrandsList = useMemo(
    () =>
      selectedBrandKeys
        .map((k) => brandByKey.get(k))
        .filter((b): b is BrandSummary => Boolean(b)),
    [selectedBrandKeys, brandByKey]
  );

  const selectedFoodsList = useMemo(
    () => foods.filter((f) => selectedFoodKeys.includes(f.key)),
    [foods, selectedFoodKeys]
  );


  if (bootError) {
    return (
      <div className="boot-screen">
        <div className="boot-card boot-error" role="alert">
          <AlertCircle size={32} aria-hidden="true" />
          <h1>Could not start Relate WASM</h1>
          <p>MedClash runs an in-browser Relate graph database. Please reload or check console logs.</p>
          <pre>{bootError}</pre>
        </div>
      </div>
    );
  }

  return (
    <div className="app-shell">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <aside className="disclaimer-banner" aria-label="Medical disclaimer">
        <ShieldAlert size={16} aria-hidden="true" />
        <span>
          <strong>{t.disclaimerStrong}</strong> {t.disclaimerRest}
        </span>
      </aside>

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

          <div className="header-right-controls">
            <label className="lang-select-wrap country-select-wrap">
              <Globe size={14} className="lang-icon" aria-hidden="true" />
              <select
                className="lang-select"
                aria-label={t.countryLabel}
                data-testid="country-select"
                value={country}
                disabled={!db}
                onChange={(e) => void handleSwitchCountry(e.target.value as CountryCode)}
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
                value={lang}
                onChange={(e) => setLang(e.target.value as Lang)}
              >
                {LANG_OPTIONS.map((opt) => (
                  <option key={opt.code} value={opt.code}>
                    {opt.nativeLabel}
                  </option>
                ))}
              </select>
            </label>

            <label
              className={`elder-mode-btn ${elderMode ? 'is-active' : ''}`}
              title="Toggle larger text, high contrast, and bigger tap targets"
            >
              <input
                type="checkbox"
                role="switch"
                className="sr-only"
                checked={elderMode}
                data-testid="elder-mode-toggle"
                onChange={(e) => setElderMode(e.target.checked)}
              />
              <Type size={14} aria-hidden="true" />
              <span>{t.largeTextLabel}</span>
            </label>

            <button
              type="button"
              className={`elder-mode-btn ${judgeMode ? 'is-active' : ''}`}
              aria-pressed={judgeMode}
              data-testid="under-the-hood-btn"
              title="Show the Relate features behind this app, with live demos"
              onClick={() => setJudgeMode((v) => !v)}
            >
              <Cpu size={14} aria-hidden="true" />
              <span>Under the hood</span>
            </button>

            <div className="engine-telemetry">
              <span
                className={`telemetry-pill ${storageMode === 'opfs' ? 'telemetry-opfs' : ''}`}
                data-testid="storage-mode-pill"
                data-storage-mode={storageMode}
                title={
                  db
                    ? `${t.localEnginePill} · ${db.stats.nodes} nodes · ${db.stats.relationships} edges in ${db.stats.loadMs} ms · ${storageMode === 'opfs' ? t.storageOpfs : t.storageInMemory} (${db.stats.cypherSource})`
                    : 'Loading Relate WASM'
                }
              >
                <Cpu size={13} aria-hidden="true" />
                {db
                  ? `Relate WASM · ${db.stats.nodes} nodes`
                  : t.localEnginePill}
              </span>
            </div>
          </div>
        </div>
      </header>

      <section className="hero-strip" aria-label="Introduction">
        <div className="hero-inner">
          <div className="hero-copy">
            <h1 className="hero-headline" data-testid="hero-headline">{t.heroHeadline}</h1>
            <p className="hero-tagline" data-testid="hero-tagline">
              {t.heroTagline}
            </p>
          </div>
          {!tourOpen && (
            <button
              type="button"
              className="hero-demo-btn"
              data-testid="try-demo-btn"
              onClick={handleStartTour}
            >
              <Play size={14} aria-hidden="true" />
              <span>{t.tryDemoBtn}</span>
            </button>
          )}
        </div>
      </section>

      {judgeMode && (
        <div className="judge-mode-container">
          <Suspense fallback={null}>
            <JudgeModePanel
              stats={db?.stats ?? null}
              storageMode={storageMode}
              onDemoWasm={() => {
                setActiveTab('checker');
                handleSelectPerson('Grandpa');
              }}
              onDemoOpfs={() => {
                const btn = document.querySelector<HTMLButtonElement>('[data-testid="ask-assistant-btn"]');
                btn?.click();
              }}
              onDemoCypherPaths={() => {
                setActiveTab('checker');
                handleSelectPerson('Dad');
                setSelectedFoodKeys(['grapefruitjuice']);
                setShowWhyGraph(true);
              }}
              onDemoNotExistsSwap={handleSwapDemo}
              onDemoHybridSearch={() => {
                setJudgeSearchSeed('Bruffen');
                window.setTimeout(() => setJudgeSearchSeed(''), 300);
              }}
              onDemoPlayground={() => {
                const menu = document.querySelector<HTMLDetailsElement>(
                  '[data-testid="dev-export-menu"]'
                );
                if (menu) menu.open = true;
                const btn = document.querySelector<HTMLButtonElement>(
                  '[data-testid="cypher-playground-btn"]'
                );
                btn?.click();
              }}
              onProveGuardrails={db ? () => db.proveGuardrails() : undefined}
              onClose={() => setJudgeMode(false)}
            />
          </Suspense>
        </div>
      )}

      {tourOpen && (
        <div className="tour-container">
          <GuidedTour
            open={tourOpen}
            step={tourStep}
            ready={Boolean(db)}
            hasGrandpa={Boolean(db)}
            clashCount={checkResult.clashes.length}
            hasSwaps={checkResult.swaps.length > 0}
            lang={lang}
            onStep1SelectGrandpa={handleTourStep1}
            onStep2InspectClash={handleTourStep2}
            onStep3ApplySwap={handleTourStep3}
            onSkip={handleTourSkip}
            onFinish={handleTourSkip}
            onSetStep={setTourStep}
          />
        </div>
      )}

      <main id="main-content" className="main-container">
        <section className="cabinet-panel" aria-label="Medicine cabinet builder">
          <div className="panel-card">
            <div className="section-head">
              <h2 className="section-title">
                <User size={17} aria-hidden="true" />
                {t.householdTitle}
              </h2>
              <span className="section-hint">{t.householdHint}</span>
            </div>

            <div
              className="household-tabs"
              role="tablist"
              aria-label="Household members"
              onKeyDown={handleTabListKeyDown}
            >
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

            {db ? (
              <BrandSearch
                key={country}
                db={db}
                selectedKeys={selectedBrandKeys}
                onAddBrand={handleAddBrand}
                lang={lang}
                country={country}
                externalQuery={judgeSearchSeed}
              />
            ) : (
              <div className="engine-loading-inline" role="status">
                <div className="spinner spinner-sm" aria-hidden="true" />
                <span>Booting Relate WASM knowledge graph locally…</span>
              </div>
            )}

            <div className="scanner-row">
              {db && (
                <StripScanner
                  db={db}
                  selectedKeys={selectedBrandKeys}
                  onAddBrands={handleAddBrands}
                  strings={t.scanner}
                  country={country}
                />
              )}
              {db && (
                <CaregiverAskDrawer
                  onAsk={handleAskCaregiver}
                  onHouseholdMutated={handleHouseholdMutated}
                  lang={lang}
                />
              )}
            </div>

            <div className="chips-section">
              <div className="chips-header">
                <span className="field-label-plain">
                  <Pill size={14} aria-hidden="true" />
                  {t.inCabinet(selectedBrandKeys.length)}
                </span>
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
                          <X size={14} aria-hidden="true" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <details
              className="foods-disclosure"
              data-testid="foods-disclosure"
              open={selectedFoodKeys.length > 0 ? true : undefined}
            >
              <summary className="foods-toggle-summary" data-testid="foods-toggle-btn">
                <Utensils size={14} aria-hidden="true" />
                <span>
                  {selectedFoodKeys.length > 0
                    ? `${t.alsoHas} (${selectedFoodKeys.length})`
                    : t.addFoodToggle(foods.length)}
                </span>
                <ChevronDown size={14} className="disclosure-chevron" aria-hidden="true" />
              </summary>
              <div className="food-toggles">
                {foods.map((food) => {
                  const active = selectedFoodKeys.includes(food.key);
                  const label = t.foodLabels[food.key] ?? food.name;
                  return (
                    <button
                      key={food.key}
                      type="button"
                      className={`food-chip ${active ? 'is-active' : ''}`}
                      data-testid={`food-chip-${food.key}`}
                      aria-pressed={active}
                      onClick={() => handleToggleFood(food.key)}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </details>

            <details className="dev-export-menu" data-testid="dev-export-menu">
              <summary className="dev-export-summary" data-testid="dev-export-summary">
                <Wrench size={13} aria-hidden="true" />
                <span>{t.devExportMenu}</span>
                <ChevronDown size={14} className="disclosure-chevron" aria-hidden="true" />
              </summary>
              <div className="cabinet-utility-row">
                <button
                  type="button"
                  className="utility-chip-btn"
                  data-testid="share-cabinet-btn"
                  disabled={selectedBrandKeys.length === 0}
                  onClick={() => void handleShareLink()}
                >
                  {linkCopied ? <Check size={13} aria-hidden="true" /> : <Link2 size={13} aria-hidden="true" />}
                  {linkCopied ? t.linkCopied : t.shareCabinetLink}
                </button>
                <button
                  type="button"
                  className="utility-chip-btn"
                  data-testid="download-cypher-btn"
                  disabled={!db}
                  onClick={handleDownloadCypher}
                >
                  <Download size={13} aria-hidden="true" />
                  {t.downloadCypher}
                </button>
                {db && (
                  <CypherPlaygroundDrawer
                    db={db}
                    selectedBrandKeys={selectedBrandKeys}
                    selectedFoodKeys={selectedFoodKeys}
                    activePerson={activePerson}
                    lang={lang}
                  />
                )}
                {selectedBrandKeys.length > 0 && (
                  <button
                    type="button"
                    className="utility-chip-btn"
                    data-testid="clear-cabinet-btn"
                    onClick={() => {
                      setActivePerson('Custom');
                      setSelectedBrandKeys([]);
                      setSelectedFoodKeys([]);
                    }}
                  >
                    <Trash2 size={13} aria-hidden="true" />
                    {t.clearAll}
                  </button>
                )}
                {storageMode === 'opfs' && (
                  <button
                    type="button"
                    className="utility-chip-btn"
                    data-testid="reset-demo-btn"
                    onClick={() => void handleResetDemo()}
                  >
                    <RotateCcw size={13} aria-hidden="true" />
                    {t.resetDemo}
                  </button>
                )}
              </div>
            </details>
          </div>
        </section>

        <section className="results-panel" aria-label="Clash analysis results">
          <div className="view-tabs-bar">
            <div
              className="view-tabs"
              role="tablist"
              aria-label="Results view"
              onKeyDown={handleTabListKeyDown}
            >
              <button
                id="tab-checker"
                type="button"
                role="tab"
                aria-selected={activeTab === 'checker'}
                aria-controls="panel-checker"
                className={`view-tab-btn ${activeTab === 'checker' ? 'is-active' : ''}`}
                onClick={() => setActiveTab('checker')}
              >
                <ShieldAlert size={15} aria-hidden="true" />
                {t.tabClashPaths}
                <span className="view-tab-count">{checkResult.clashes.length}</span>
              </button>
              <button
                id="tab-schedule"
                type="button"
                role="tab"
                aria-selected={activeTab === 'schedule'}
                aria-controls="panel-schedule"
                className={`view-tab-btn ${activeTab === 'schedule' ? 'is-active' : ''}`}
                onClick={() => setActiveTab('schedule')}
              >
                <CalendarClock size={15} aria-hidden="true" />
                {t.tabDailySchedule}
              </button>
              <button
                id="tab-explorer"
                type="button"
                role="tab"
                aria-selected={activeTab === 'explorer'}
                aria-controls="panel-explorer"
                className={`view-tab-btn ${activeTab === 'explorer' ? 'is-active' : ''}`}
                onClick={() => setActiveTab('explorer')}
              >
                <Network size={15} aria-hidden="true" />
                {t.tabGraphExplorer}
              </button>
            </div>

            <div className="view-tabs-actions">
              <DoctorVisitSheet
                personName={activePerson === 'Custom' ? t.customTab : activePerson}
                brands={selectedBrandsList}
                foods={selectedFoodsList}
                clashes={checkResult.clashes}
                swaps={checkResult.swaps}
                timetable={timetable}
                lang={lang}
              />
            </div>
          </div>

          {activeTab === 'schedule' ? (
            <div id="panel-schedule" role="tabpanel" aria-labelledby="tab-schedule">
              <Suspense
                fallback={
                  <div className="empty-state-card" role="status">
                    <div className="spinner" aria-hidden="true" />
                    <p>Loading Daily Schedule…</p>
                  </div>
                }
              >
                <TimetableView timetable={timetable} lang={lang} />
              </Suspense>
            </div>
          ) : activeTab === 'explorer' ? (
            <div id="panel-explorer" role="tabpanel" aria-labelledby="tab-explorer">
              {db ? (
                <Suspense
                  fallback={
                    <div className="empty-state-card" role="status">
                      <div className="spinner" aria-hidden="true" />
                      <p>Loading interactive Graph Explorer…</p>
                    </div>
                  }
                >
                  <GraphExplorer
                    db={db}
                    brandKeys={selectedBrandKeys}
                    foodKeys={selectedFoodKeys}
                  />
                </Suspense>
              ) : (
                <div className="empty-state-card" role="status">
                  <div className="spinner" aria-hidden="true" />
                  <p>Loading Relate WASM graph…</p>
                </div>
              )}
            </div>
          ) : (
            <div id="panel-checker" role="tabpanel" aria-labelledby="tab-checker">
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
                <div className="summary-right-controls">
                  {selectedBrandKeys.length > 0 && (
                    <details
                      className="why-graph-details"
                      open={showWhyGraph}
                      onToggle={(e) => setShowWhyGraph(e.currentTarget.open)}
                    >
                      <summary
                        className={`why-graph-toggle-btn ${showWhyGraph ? 'is-active' : ''}`}
                        data-testid="why-graph-toggle"
                      >
                        <Sparkles size={13} aria-hidden="true" />
                        <span>{t.whyAGraph}</span>
                      </summary>
                    </details>
                  )}
                  <span className="query-timing">
                    <Activity size={13} aria-hidden="true" />
                    {t.checkedIn(checkResult.elapsedMs)}
                  </span>
                </div>
              </div>

              {showWhyGraph && selectedBrandKeys.length > 0 && (
                <Suspense fallback={null}>
                  <WhyGraphCompare
                    clashes={checkResult.clashes}
                    swaps={checkResult.swaps}
                    elapsedMs={checkResult.elapsedMs}
                    lang={lang}
                  />
                </Suspense>
              )}

              {lastSwapDiff && (
                <div className="swap-diff-banner" data-testid="swap-diff-banner" role="status">
                  <div className="swap-diff-main">
                    <Sparkles size={16} className="swap-diff-icon" aria-hidden="true" />
                    <div>
                      <strong>
                        Applied swap: {lastSwapDiff.fromBrand}{' '}
                        <ArrowRight size={13} className="inline-arrow" aria-hidden="true" />{' '}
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
                  <button
                    type="button"
                    className="swap-undo-btn"
                    data-testid="swap-undo-btn"
                    onClick={handleUndoSwap}
                  >
                    <RotateCcw size={13} aria-hidden="true" />
                    Undo
                  </button>
                </div>
              )}

              {!db ? (
                <div className="empty-state-card" role="status">
                  <div className="spinner" aria-hidden="true" />
                  <h2>Booting Relate WASM…</h2>
                  <p>Loading the medicine knowledge graph into browser memory (100% local, zero API keys).</p>
                </div>
              ) : selectedBrandKeys.length === 0 ? (
                <div className="empty-state-card">
                  <Pill size={30} className="empty-icon" aria-hidden="true" />
                  <h2>{t.emptyStateTitle}</h2>
                  <p>{t.emptyStateDesc}</p>
                  <div className="quick-demos">
                    <button
                      type="button"
                      className="demo-pill"
                      data-testid="demo-pill-1"
                      onClick={() => handleSelectPerson(country === 'us' ? 'Mom' : 'Grandpa')}
                    >
                      {country === 'us' ? t.demoUsMom : t.demoGrandpa}
                    </button>
                    <button
                      type="button"
                      className="demo-pill"
                      data-testid="demo-pill-2"
                      onClick={() => handleSelectPerson(country === 'us' ? 'Grandpa' : 'Mom')}
                    >
                      {country === 'us' ? t.demoUsGrandpa : t.demoMom}
                    </button>
                    <button
                      type="button"
                      className="demo-pill"
                      onClick={() => {
                        setActivePerson('Custom');
                        setSelectedBrandKeys([country === 'us' ? 'lipitor20' : 'atorva10']);
                        setSelectedFoodKeys(['grapefruitjuice']);
                      }}
                    >
                      {country === 'us' ? t.demoUsLipitor : t.demoAtorva}
                    </button>
                  </div>
                </div>
              ) : checkResult.clashes.length === 0 ? (
                <div className="empty-state-card no-clash-card">
                  <CheckCircle2 size={32} className="no-clash-icon" aria-hidden="true" />
                  <h2>{t.noClashTitle}</h2>
                  <p>{t.noClashBody(selectedBrandKeys.length, selectedFoodKeys.length)}</p>
                  <p className="no-clash-note">{t.noClashNote}</p>
                </div>
              ) : (
                <>
                  <div className="clashes-list">
                    {checkResult.clashes.map((clash, idx) => (
                      <ClashCard
                        key={clash.id}
                        id={idx === 0 ? 'first-clash-card' : undefined}
                        clash={clash}
                        lang={lang}
                        showPlayButton={idx === 0}
                      />
                    ))}
                  </div>

                  {checkResult.swapRefusal && (
                    <SwapRefusalCard refusal={checkResult.swapRefusal} heading={t.swapRefusalHeading} />
                  )}

                  {checkResult.swaps.length > 0 && (
                    <div className="swaps-section">
                      <h2 className="swaps-heading">{t.swapsHeading}</h2>
                      <div className="swaps-grid">
                        <SaferSwapCard
                          key={`${checkResult.swaps[0]!.forBrandKey}-${checkResult.swaps[0]!.swapBrandKey}`}
                          swap={checkResult.swaps[0]!}
                          onApplySwap={handleApplySwap}
                          lang={lang}
                        />
                      </div>
                      {checkResult.swaps.length > 1 && (
                        <details className="more-swaps-details" data-testid="more-swaps-details">
                          <summary className="more-swaps-summary">
                            <span>{t.moreSwapsToggle(checkResult.swaps.length - 1)}</span>
                            <ChevronDown size={14} className="disclosure-chevron" aria-hidden="true" />
                          </summary>
                          <div className="swaps-grid more-swaps-grid">
                            {checkResult.swaps.slice(1).map((swap) => (
                              <SaferSwapCard
                                key={`${swap.forBrandKey}-${swap.swapBrandKey}`}
                                swap={swap}
                                onApplySwap={handleApplySwap}
                                lang={lang}
                              />
                            ))}
                          </div>
                        </details>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </section>
      </main>

      {activeTab === 'checker' && checkResult.clashes.length > 0 && (
        <nav aria-label="Jump to first clash">
          <a
            href="#first-clash-card"
            className="mobile-clash-jump-pill"
            data-testid="mobile-clash-jump-pill"
          >
            <ShieldAlert size={14} aria-hidden="true" />
            <span>{t.mobileClashesJump(checkResult.clashes.length)}</span>
          </a>
        </nav>
      )}

      <footer className="app-footer">
        <ScopeNotes />
        <p>{t.footerText}</p>
      </footer>
    </div>
  );
}
