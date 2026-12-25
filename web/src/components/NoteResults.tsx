// Medicines AI copied from a note: the ones to take are matched on this device, the stopped ones are shown and left out.
import { Prohibit } from '@phosphor-icons/react';
import { useEffect, useRef, useState } from 'react';
import type { NoteMedicine, NoteReading } from '../../api/_lib/note';
import type { DoseMap } from '../doseOverrides';
import type { Lang } from '../i18n';
import { NOTE_AI_STRINGS, type NoteAiStrings } from '../i18n/noteAi';
import { PASTE_LIST_STRINGS } from '../i18n/pasteList';
import { SAMPLE_RECORDED_ON } from '../noteSamples';
import { dosesFromNote, type NoteRow, type NoteRows } from '../noteAi';
import { collectPasteAdditions } from '../pasteList';
import type { BrandSummary } from '../types';
import type { MedClashWorkerClient } from '../workerClient';
import { PasteListRow } from './PasteListRow';

export interface NoteResult {
  reading: NoteReading;
  recorded: boolean;
  rows: NoteRows;
}

interface NoteResultsProps {
  result: NoteResult;
  selectedKeys: string[];
  replacesSample: boolean;
  db: MedClashWorkerClient;
  lang: Lang;
  onAdd: (brands: BrandSummary[], doses: DoseMap) => void;
}

/** The same ingredient is ticked even when the strength needs a look; anything less certain waits for the person. */
function firstPick(row: NoteRow): BrandSummary | null {
  if (row.state === 'matched') return row.matched ?? null;
  if (row.choices.some((c) => Boolean(c.extSource))) return null;
  const oneIngredient = new Set(row.choices.map((c) => c.ingredients.map((i) => i.name).join('+'))).size === 1;
  const byName = row.choices[0]?.ingredients[0]?.name.toLowerCase().includes(row.medicine.name.toLowerCase());
  return row.medicine.status === 'take' && oneIngredient && byName ? (row.choices[0] ?? null) : null;
}

function NotTaking({ medicines, s }: { medicines: NoteMedicine[]; s: NoteAiStrings }) {
  if (medicines.length === 0) return null;
  return (
    <div className="note-stopped" data-testid="note-stopped">
      <strong>{s.notAdded}</strong>
      <ul>
        {medicines.map((m) => (
          <li key={`${m.name}-${m.status}`}>
            <Prohibit size={16} weight="duotone" aria-hidden="true" />
            <span>
              <strong>{m.name}</strong> ({s.reason[m.status as keyof NoteAiStrings['reason']]}): “{m.quote}”
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function NoteResults({ result, selectedKeys, replacesSample, db, lang, onAdd }: NoteResultsProps) {
  const { reading, recorded, rows } = result;
  const s = NOTE_AI_STRINGS[lang];
  const list = PASTE_LIST_STRINGS[lang];
  const taken = replacesSample ? [] : selectedKeys;
  const [picked, setPicked] = useState<Record<string, BrandSummary | null>>(() =>
    Object.fromEntries(rows.take.map((row) => [row.id, firstPick(row)]))
  );
  const headRef = useRef<HTMLElement>(null);
  useEffect(() => {
    // Braces matter: newer browsers return a promise here, and React would call it on closing.
    headRef.current?.scrollIntoView({ block: 'start' });
  }, []);
  const unpicked = rows.take.filter((row) => !picked[row.id]).map((row) => row.medicine.name);
  const ready = collectPasteAdditions(picked, taken);
  const quote = ({ medicine }: NoteRow) => `“${medicine.quote}”${medicine.perDay ? ` (${s.perDay(medicine.perDay)})` : ''}`;

  return (
    <section ref={headRef} className="paste-results" data-testid="note-results" aria-live="polite">
      <h3 className="note-found">{rows.take.length > 0 ? s.found(rows.take.length) : s.nothing}</h3>
      {rows.take.length > 0 && <p className="paste-rule-note">{s.compare}</p>}
      <NotTaking medicines={rows.notTaking} s={s} />
      {rows.take.map((row) => (
        <PasteListRow
          key={row.id}
          line={{ ...row, raw: quote(row) }}
          picked={picked[row.id] ?? null}
          selectedKeys={taken}
          db={db}
          lang={lang}
          s={list}
          onPick={(brand) => setPicked((prev) => ({ ...prev, [row.id]: brand }))}
        />
      ))}
      {reading.rejected > 0 && <p className="paste-rule-note">{s.rejected(reading.rejected)}</p>}
      {rows.take.length > 0 && (
        <div className="note-add-bar">
          <button
            type="button"
            className="paste-add-btn"
            data-testid="note-add"
            disabled={ready.length === 0}
            onClick={() => onAdd(ready, dosesFromNote(rows.take, picked))}
          >
            {list.addBtn(ready.length)}
          </button>
          {unpicked.length > 0 && <strong className="paste-not-found-note">{s.unpicked(unpicked.join(', '))}</strong>}
          {replacesSample && <span className="paste-rule-note">{s.freshStart}</span>}
        </div>
      )}
      <p className="paste-rule-note">{recorded ? s.recorded(reading.model, SAMPLE_RECORDED_ON) : s.source(reading.model)}</p>
    </section>
  );
}
