// Shown when a typed medicine is not in our local graph: shows local status first, then fills in live openFDA lookup.
import { ArrowSquareOut, MagnifyingGlass, Plus } from '@phosphor-icons/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Lang } from '../i18n';
import { FORMULARY_STRINGS } from '../i18n/formulary';
import { UNKNOWN_MEDICINE_STRINGS } from '../i18n/unknownMedicine';
import { sameIngredient, type LabelFound } from '../labelLookup';
import { lookupLiveMedicine, type LiveFdaBrandPlan } from '../liveFormulary';
import type { BrandSummary } from '../types';
import type { MedClashWorkerClient } from '../workerClient';

interface UnknownMedicineProps {
  readonly name: string;
  readonly db: MedClashWorkerClient;
  readonly selectedKeys: string[];
  readonly lang: Lang;
  readonly canLookUp: boolean;
  readonly submitNonce?: number;
  readonly onAddBrand?: (brand: BrandSummary) => void;
}

type Shared = ReturnType<typeof sameIngredient>;
type LookupState =
  | { state: 'idle' | 'looking' }
  | { state: 'none' | 'failed' }
  | { state: 'found'; label: LabelFound; plan: LiveFdaBrandPlan; shared: Shared };

const AUTO_LOOKUP_DELAY_MS = 320;

function useLiveAdd(name: string, db: MedClashWorkerClient, onAddBrand?: (brand: BrandSummary) => void) {
  const [adding, setAdding] = useState(false);
  const addCbRef = useRef(onAddBrand);
  const addingRef = useRef(false);
  useEffect(() => {
    addCbRef.current = onAddBrand;
  }, [onAddBrand]);

  const addLive = useCallback(async (label: LabelFound) => {
    if (!addCbRef.current || addingRef.current) return;
    addingRef.current = true;
    setAdding(true);
    try {
      const created = await db.addLiveFdaBrand(name, label);
      addCbRef.current?.(created);
    } finally {
      addingRef.current = false;
      setAdding(false);
    }
  }, [db, name]);

  return { adding, addLive };
}

function useUnknownLookup(
  name: string,
  db: MedClashWorkerClient,
  selectedKeys: string[],
  canLookUp: boolean,
  submitNonce: number,
  addLive: (label: LabelFound) => Promise<void>
) {
  const [lookup, setLookup] = useState<LookupState>({ state: 'idle' });
  const ctrlRef = useRef<AbortController | null>(null);
  const autoAddRef = useRef(false);
  const seenNonceRef = useRef(submitNonce);
  const keysRef = useRef(selectedKeys);
  useEffect(() => {
    keysRef.current = selectedKeys;
  }, [selectedKeys]);

  const runLookup = useCallback(async (addWhenFound = false) => {
    ctrlRef.current?.abort();
    const ctrl = new AbortController();
    ctrlRef.current = ctrl;
    autoAddRef.current = addWhenFound;
    setLookup({ state: 'looking' });
    const res = await lookupLiveMedicine(name, (n, l) => db.previewLiveFdaLabel(n, l), { signal: ctrl.signal });
    if (ctrl.signal.aborted) return;
    if (res.state !== 'found') return setLookup({ state: res.state });
    const cabinet = keysRef.current.length > 0 ? await db.getBrandsByKeys(keysRef.current) : [];
    if (ctrl.signal.aborted) return;
    setLookup({ state: 'found', label: res.label, plan: res.plan, shared: sameIngredient(res.label, cabinet) });
    if (autoAddRef.current) {
      autoAddRef.current = false;
      void addLive(res.label);
    }
  }, [addLive, db, name]);

  useEffect(() => {
    if (!canLookUp) return;
    const timer = window.setTimeout(() => void runLookup(false), AUTO_LOOKUP_DELAY_MS);
    return () => { window.clearTimeout(timer); ctrlRef.current?.abort(); };
  }, [canLookUp, runLookup]);

  useEffect(() => {
    if (submitNonce === seenNonceRef.current || !canLookUp) return;
    seenNonceRef.current = submitNonce;
    if (lookup.state === 'found') void addLive(lookup.label);
    else if (lookup.state === 'looking') autoAddRef.current = true;
    else void runLookup(true);
  }, [addLive, canLookUp, lookup, runLookup, submitNonce]);

  return { lookup, runLookup };
}

export function UnknownMedicine({
  name, db, selectedKeys, lang, canLookUp, submitNonce = 0, onAddBrand,
}: UnknownMedicineProps) {
  const s = UNKNOWN_MEDICINE_STRINGS[lang];
  const fs = FORMULARY_STRINGS[lang];
  const { adding, addLive } = useLiveAdd(name, db, onAddBrand);
  const { lookup, runLookup } = useUnknownLookup(name, db, selectedKeys, canLookUp, submitNonce, addLive);

  return (
    <div className="unknown-medicine" data-testid="unknown-medicine">
      <p className="unknown-medicine-title">{s.title(name)}</p>
      {lookup.state !== 'found' && <p>{s.body}</p>}
      <div role="status" aria-live="polite" className="unknown-medicine-live">
        {lookup.state === 'looking' && (
          <p className="unknown-medicine-looking" data-testid="unknown-medicine-looking">
            <span className="so-spinner" aria-hidden="true" /> {s.looking}
          </p>
        )}
        {lookup.state === 'none' && <p data-testid="unknown-medicine-none">{s.none}</p>}
        {lookup.state === 'failed' && <p data-testid="unknown-medicine-failed">{fs.liveFailedKeepLocal}</p>}
        {lookup.state === 'found' && (
          <FoundLabel
            label={lookup.label} plan={lookup.plan} shared={lookup.shared} lang={lang} adding={adding}
            onAdd={onAddBrand ? () => void addLive(lookup.label) : undefined}
          />
        )}
      </div>
      {canLookUp && (lookup.state === 'idle' || lookup.state === 'failed') && (
        <div className="unknown-medicine-retry">
          <button type="button" className="mc-btn mc-btn-secondary" data-testid="unknown-lookup-btn" onClick={() => void runLookup(false)}>
            <MagnifyingGlass size={16} weight="duotone" aria-hidden="true" />{' '}
            {lookup.state === 'failed' ? fs.retryLookup : s.lookUp}
          </button>
          <p className="unknown-medicine-note">{s.privacy}</p>
        </div>
      )}
    </div>
  );
}

function FoundLabel({
  label, plan, shared, lang, adding, onAdd,
}: {
  readonly label: LabelFound;
  readonly plan: LiveFdaBrandPlan;
  readonly shared: Shared;
  readonly lang: Lang;
  readonly adding: boolean;
  readonly onAdd?: () => void;
}) {
  const s = UNKNOWN_MEDICINE_STRINGS[lang];
  const fs = FORMULARY_STRINGS[lang];
  const mappedNames = plan.matchedIngredients.map((i) => i.name).join(', ');
  const unmappedNames = plan.unmatchedIngredients.join(', ');

  return (
    <div className="unknown-medicine-found" data-testid="unknown-medicine-found">
      <div className="unknown-medicine-found-head">
        <span className={`mc-pill ${plan.answerSource === 'ai' ? 'mc-pill-moderate' : 'mc-pill-info'}`} data-testid="live-lookup-source">
          {fs.sourcePhrase[plan.answerSource]}
        </span>
      </div>
      <p>{s.contains(plan.name, label.ingredients.join(', '))}</p>
      {mappedNames && <p className="unknown-medicine-mapped">{fs.mappedLine(mappedNames)}</p>}
      {unmappedNames && (
        <p className="unknown-medicine-note">
          {mappedNames ? fs.unmappedLine(unmappedNames) : fs.aiFallbackOnlyLine}
        </p>
      )}
      {shared.map((h) => (
        <p key={h.brand} className="unknown-medicine-shared">{s.shared(h.ingredient, h.brand)}</p>
      ))}
      <div className="unknown-medicine-actions">
        {onAdd && (
          <button type="button" className="mc-btn mc-btn-primary" data-testid="add-live-fda-brand" disabled={adding} onClick={onAdd}>
            <Plus size={16} weight="bold" aria-hidden="true" /> {adding ? fs.addingLive : fs.addLiveBtn(plan.name)}
          </button>
        )}
        <a href={label.url} target="_blank" rel="noopener noreferrer" className="source-link">
          {s.readLabel} <ArrowSquareOut size={14} weight="duotone" aria-hidden="true" />
        </a>
      </div>
    </div>
  );
}
