// "Paste a note" button and dialog: AI reads any text that names medicines, or a plain list is checked on this device.
import { ClipboardText, Plus, ShieldCheck, Sparkle, X } from '@phosphor-icons/react';
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import type { DoseMap } from '../doseOverrides';
import type { Lang } from '../i18n';
import { LOOK_STRINGS } from '../i18n/look';
import { NOTE_AI_STRINGS } from '../i18n/noteAi';
import { PASTE_LIST_STRINGS } from '../i18n/pasteList';
import { matchNote, readNoteOrSample } from '../noteAi';
import { SAMPLE_NOTES } from '../noteSamples';
import {
  collectPasteAdditions,
  initialPastePicks,
  matchPastedList,
  type PasteLineResult,
} from '../pasteList';
import type { BrandSummary, CountryCode } from '../types';
import type { MedClashWorkerClient } from '../workerClient';
import { NoteResults, type NoteResult } from './NoteResults';
import { PasteListRow } from './PasteListRow';
import '../styles/paste-list.css';

interface PasteListDrawerProps {
  db: MedClashWorkerClient;
  selectedKeys: string[];
  lang: Lang;
  country: CountryCode;
  onAddBrands: (brands: BrandSummary[]) => void;
  /** Goes up by one each time the example note is asked for from outside the dialog. */
  sampleNonce?: number;
  /** True while a sample family member is shown: a note then starts a new cabinet. */
  replacesSample: boolean;
  onAddNote: (brands: BrandSummary[], doses: DoseMap) => void;
}

export function PasteListDrawer(props: PasteListDrawerProps) {
  const { db, selectedKeys, lang, country, onAddBrands, sampleNonce = 0, replacesSample, onAddNote } = props;
  const s = PASTE_LIST_STRINGS[lang];
  const ai = NOTE_AI_STRINGS[lang];
  const label = LOOK_STRINGS[lang].addPaste;
  const textareaId = useId();
  const titleId = useId();
  const [open, setOpen] = useState(false);
  const [rawText, setRawText] = useState('');
  const [checking, setChecking] = useState(false);
  const [lines, setLines] = useState<PasteLineResult[]>([]);
  const [pickedById, setPickedById] = useState<Record<string, BrandSummary | null>>({});
  const [addedCount, setAddedCount] = useState<number | null>(null);
  const [uncheckedNames, setUncheckedNames] = useState<string[]>([]);
  const [reading, setReading] = useState(false);
  const [note, setNote] = useState<(NoteResult & { seq: number }) | null>(null);
  const [aiFailed, setAiFailed] = useState(false);
  const seqRef = useRef(0);
  const shownNonce = useRef(0);

  const resetResults = useCallback(() => {
    seqRef.current += 1;
    setReading(false);
    setNote(null);
    setAiFailed(false);
    setLines([]);
    setPickedById({});
    setAddedCount(null);
    setUncheckedNames([]);
  }, []);

  const readWithAi = useCallback(
    async (text: string) => {
      resetResults();
      const seq = seqRef.current;
      setReading(true);
      const outcome = await readNoteOrSample({ country, text });
      const allBrands = outcome.ok ? await db.getAllBrands() : [];
      const rows = outcome.ok
        ? await matchNote(
            outcome.reading,
            async (q, limit) => (await db.searchBrands(q, limit)).results,
            allBrands,
            (q, limit) => db.searchExtBrands(q, limit)
          )
        : null;
      if (seq !== seqRef.current) return;
      setReading(false);
      if (outcome.ok && rows) setNote({ reading: outcome.reading, recorded: outcome.recorded === true, rows, seq });
      else setAiFailed(true);
    },
    [country, db, resetResults]
  );

  const openSample = useCallback(() => {
    const text = SAMPLE_NOTES[country];
    setRawText(text);
    setOpen(true);
    void readWithAi(text);
  }, [country, readWithAi]);

  useEffect(() => {
    if (sampleNonce === shownNonce.current) return;
    shownNonce.current = sampleNonce;
    openSample();
  }, [sampleNonce, openSample]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const readyToAdd = collectPasteAdditions(pickedById, selectedKeys);

  const handleCheck = async () => {
    if (!rawText.trim()) return;
    resetResults();
    setChecking(true);
    try {
      const allBrands = await db.getAllBrands();
      const matched = await matchPastedList(
        rawText,
        async (q, limit) => (await db.searchBrands(q, limit)).results,
        allBrands,
        (q, limit) => db.searchExtBrands(q, limit)
      );
      setLines(matched);
      setPickedById(initialPastePicks(matched, selectedKeys));
    } finally {
      setChecking(false);
    }
  };

  const handleAdd = () => {
    if (readyToAdd.length === 0) return;
    const stillUnchecked = lines
      .filter((l) => !pickedById[l.id] && l.state === 'not_found')
      .map((l) => l.raw);
    onAddBrands(readyToAdd);
    setAddedCount(readyToAdd.length);
    setUncheckedNames(stillUnchecked);
    setLines([]);
    setPickedById({});
    setRawText('');
  };

  const handleClear = () => {
    setRawText('');
    resetResults();
  };

  return (
    <>
      <button
        type="button"
        className="mc-add-btn"
        aria-label={label}
        data-testid="paste-list-toggle"
        onClick={() => setOpen(true)}
      >
        <ClipboardText size={20} weight="duotone" aria-hidden="true" />
        <span className="mc-add-btn-text">{label}</span>
      </button>

      {open && (
        <div
          className="modal-backdrop mc-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpen(false);
          }}
        >
          <div className="mc-modal paste-list-modal" data-testid="paste-list-panel">
            <div className="scanner-modal-header">
              <div>
                <h2 id={titleId} className="mc-modal-title">
                  <ClipboardText size={22} weight="duotone" aria-hidden="true" />
                  {ai.title}
                </h2>
              </div>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setOpen(false)}
                aria-label="Close"
              >
                <X size={20} weight="duotone" aria-hidden="true" />
              </button>
            </div>

            <label htmlFor={textareaId} className="paste-label">
              {ai.label}
            </label>
            <textarea
              id={textareaId}
              className="paste-textarea"
              data-testid="paste-list-input"
              rows={5}
              value={rawText}
              onChange={(e) => {
                setRawText(e.target.value);
                if (note || aiFailed) resetResults();
              }}
              placeholder={country === 'us' ? s.placeholderUs : s.placeholderIn}
            />

            <div className="paste-actions">
              <button
                type="button"
                className="paste-check-btn"
                data-testid="note-read-btn"
                disabled={reading || rawText.trim().length < 3}
                onClick={() => void readWithAi(rawText)}
              >
                <Sparkle size={16} weight="duotone" aria-hidden="true" />
                {reading ? ai.reading : ai.read}
              </button>
              <button
                type="button"
                className="paste-clear-btn"
                data-testid="paste-check-btn"
                disabled={checking || !rawText.trim()}
                onClick={() => void handleCheck()}
              >
                <ShieldCheck size={16} weight="duotone" aria-hidden="true" />
                {checking ? s.checking : ai.deviceOnly}
              </button>
              {!rawText.trim() && (
                <button type="button" className="paste-clear-btn" data-testid="note-sample-btn" onClick={openSample}>
                  {ai.useSample}
                </button>
              )}
              {(rawText.trim() || lines.length > 0 || addedCount !== null) && (
                <button
                  type="button"
                  className="paste-clear-btn"
                  data-testid="paste-clear-btn"
                  onClick={handleClear}
                >
                  {s.clearBtn}
                </button>
              )}
            </div>

            <p className="paste-rule-note">{ai.consent}</p>
            <div role="status">{aiFailed && <p className="paste-not-found-note">{ai.failed}</p>}</div>
            {note && (
              <NoteResults
                key={note.seq}
                result={note}
                selectedKeys={selectedKeys}
                replacesSample={replacesSample}
                db={db}
                lang={lang}
                onAdd={(brands, doses) => {
                  onAddNote(brands, doses);
                  setOpen(false);
                  setRawText('');
                  resetResults();
                  window.scrollTo({ top: 0 });
                }}
              />
            )}

            {addedCount !== null && (
              <div className="paste-added-banner" role="status" data-testid="paste-added-banner">
                <p>{s.addedBanner(addedCount)}</p>
                {uncheckedNames.length > 0 && (
                  <p className="paste-unchecked-reminder" data-testid="paste-unchecked-reminder">
                    {s.uncheckedReminder(uncheckedNames.join(', '))}
                  </p>
                )}
              </div>
            )}

            {lines.length > 0 && (
              <div className="paste-results" data-testid="paste-results">
                {lines.map((line) => (
                  <PasteListRow
                    key={line.id}
                    line={line}
                    picked={pickedById[line.id] ?? null}
                    selectedKeys={selectedKeys}
                    db={db}
                    lang={lang}
                    s={s}
                    onPick={(brand) => setPickedById((prev) => ({ ...prev, [line.id]: brand }))}
                  />
                ))}

                <p className="paste-rule-note">{s.confirmRule}</p>

                <button
                  type="button"
                  className="paste-add-btn"
                  data-testid="paste-add-btn"
                  disabled={readyToAdd.length === 0}
                  onClick={handleAdd}
                >
                  <Plus size={16} weight="duotone" aria-hidden="true" />
                  {s.addBtn(readyToAdd.length)}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
