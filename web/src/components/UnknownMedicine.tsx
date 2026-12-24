// Shown when a typed medicine is not in our data: says so, and offers a lookup on the FDA's public labels.
import { ArrowSquareOut, MagnifyingGlass } from '@phosphor-icons/react';
import { useState } from 'react';
import type { Lang } from '../i18n';
import { UNKNOWN_MEDICINE_STRINGS } from '../i18n/unknownMedicine';
import { lookupLabel, sameIngredient, type LabelFound, type LabelResult } from '../labelLookup';
import type { MedClashWorkerClient } from '../workerClient';

interface UnknownMedicineProps {
  readonly name: string;
  readonly db: MedClashWorkerClient;
  readonly selectedKeys: string[];
  readonly lang: Lang;
  readonly canLookUp: boolean;
}

type Shared = ReturnType<typeof sameIngredient>;
type LookupState =
  | { state: 'idle' | 'looking' }
  | Exclude<LabelResult, { state: 'found' }>
  | { state: 'found'; label: LabelFound; shared: Shared };

export function UnknownMedicine({ name, db, selectedKeys, lang, canLookUp }: UnknownMedicineProps) {
  const s = UNKNOWN_MEDICINE_STRINGS[lang];
  const [lookup, setLookup] = useState<LookupState>({ state: 'idle' });

  const lookUp = async () => {
    setLookup({ state: 'looking' });
    const result = await lookupLabel(name);
    if (result.state !== 'found') return setLookup(result);
    const cabinet = selectedKeys.length > 0 ? await db.getBrandsByKeys(selectedKeys) : [];
    setLookup({ ...result, shared: sameIngredient(result.label, cabinet) });
  };

  return (
    <div className="unknown-medicine" data-testid="unknown-medicine">
      <p className="unknown-medicine-title">{s.title(name)}</p>
      <p>{s.body}</p>
      {canLookUp && lookup.state !== 'found' && (
        <>
          <button
            type="button"
            className="mc-btn mc-btn-secondary"
            onClick={() => void lookUp()}
            disabled={lookup.state === 'looking'}
          >
            <MagnifyingGlass size={16} weight="duotone" aria-hidden="true" /> {s.lookUp}
          </button>
          <p className="unknown-medicine-note">{s.privacy}</p>
        </>
      )}
      <div role="status">
        {lookup.state === 'looking' && <p>{s.looking}</p>}
        {lookup.state === 'none' && <p>{s.none}</p>}
        {lookup.state === 'failed' && <p>{s.failed}</p>}
        {lookup.state === 'found' && <FoundLabel label={lookup.label} shared={lookup.shared} lang={lang} />}
      </div>
    </div>
  );
}

function FoundLabel({ label, shared, lang }: { readonly label: LabelFound; readonly shared: Shared; readonly lang: Lang }) {
  const s = UNKNOWN_MEDICINE_STRINGS[lang];
  return (
    <>
      <p>{s.contains(label.name, label.ingredients.join(', '))}</p>
      {shared.map((h) => (
        <p key={h.brand} className="unknown-medicine-shared">{s.shared(h.ingredient, h.brand)}</p>
      ))}
      {shared.length === 0 && <p>{s.noShared}</p>}
      <a href={label.url} target="_blank" rel="noopener noreferrer" className="source-link">
        {s.readLabel} <ArrowSquareOut size={14} weight="duotone" aria-hidden="true" />
      </a>
    </>
  );
}
