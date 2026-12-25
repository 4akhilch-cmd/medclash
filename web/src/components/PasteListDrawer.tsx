// "Paste a note" button and dialog: opens ready to paste and waits before calling Gemini or checking locally.
import { ClipboardText } from '@phosphor-icons/react';
import { useCallback, useEffect, useId, useRef, useState, type RefObject } from 'react';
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
import type { NoteResult } from './NoteResults';
import { PasteListModal } from './PasteListModal';
import '../styles/paste-list.css';

interface PasteListDrawerProps {
  db: MedClashWorkerClient;
  selectedKeys: string[];
  lang: Lang;
  country: CountryCode;
  onAddBrands: (brands: BrandSummary[]) => void;
  /** Goes up by one each time "Paste a hospital discharge note" opens the dialog from outside. */
  sampleNonce?: number;
  /** True while a sample family member is shown: a note then starts a new cabinet. */
  replacesSample: boolean;
  onAddNote: (brands: BrandSummary[], doses: DoseMap) => void;
}

async function runAiNoteRead(db: MedClashWorkerClient, country: CountryCode, text: string) {
  const outcome = await readNoteOrSample({ country, text });
  if (!outcome.ok) return null;
  const allBrands = await db.getAllBrands();
  const rows = await matchNote(
    outcome.reading,
    async (q, limit) => (await db.searchBrands(q, limit)).results,
    allBrands,
    (q, limit) => db.searchExtBrands(q, limit)
  );
  return { reading: outcome.reading, recorded: outcome.recorded === true, rows };
}

function usePasteNoteState(db: MedClashWorkerClient, country: CountryCode, selectedKeys: string[]) {
  const [rawText, setRawText] = useState('');
  const [checking, setChecking] = useState(false);
  const [lines, setLines] = useState<PasteLineResult[]>([]);
  const [pickedById, setPickedById] = useState<Record<string, BrandSummary | null>>({});
  const [added, setAdded] = useState<{ count: number | null; unchecked: string[] }>({ count: null, unchecked: [] });
  const [reading, setReading] = useState(false);
  const [note, setNote] = useState<(NoteResult & { seq: number }) | null>(null);
  const [aiFailed, setAiFailed] = useState(false);
  const seqRef = useRef(0);

  const resetResults = useCallback(() => {
    seqRef.current += 1;
    setReading(false);
    setNote(null);
    setAiFailed(false);
    setLines([]);
    setPickedById({});
    setAdded({ count: null, unchecked: [] });
  }, []);

  const readWithAi = useCallback(async (text: string) => {
    resetResults();
    const seq = seqRef.current;
    setReading(true);
    const res = await runAiNoteRead(db, country, text);
    if (seq !== seqRef.current) return;
    setReading(false);
    if (res) setNote({ ...res, seq });
    else setAiFailed(true);
  }, [country, db, resetResults]);

  const checkOnDevice = useCallback(async () => {
    if (!rawText.trim()) return;
    resetResults();
    setChecking(true);
    try {
      const allBrands = await db.getAllBrands();
      const search = async (q: string, limit?: number) => (await db.searchBrands(q, limit)).results;
      const matched = await matchPastedList(rawText, search, allBrands, (q, l) => db.searchExtBrands(q, l));
      setLines(matched);
      setPickedById(initialPastePicks(matched, selectedKeys));
    } finally {
      setChecking(false);
    }
  }, [db, rawText, resetResults, selectedKeys]);

  return { rawText, setRawText, checking, lines, pickedById, setPickedById, added, setAdded, reading, note, aiFailed, resetResults, readWithAi, checkOnDevice };
}

function useModalOpenEffects(
  open: boolean,
  sampleNonce: number,
  setOpen: (v: boolean) => void,
  textareaRef: RefObject<HTMLTextAreaElement | null>
) {
  const shownNonce = useRef(0);
  useEffect(() => {
    if (sampleNonce === shownNonce.current) return;
    shownNonce.current = sampleNonce;
    setOpen(true);
  }, [sampleNonce, setOpen]);

  useEffect(() => {
    if (!open) return;
    const raf = requestAnimationFrame(() => textareaRef.current?.focus());
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('keydown', onKey); };
  }, [open, setOpen, textareaRef]);
}

export function PasteListDrawer(props: PasteListDrawerProps) {
  const { db, selectedKeys, lang, country, onAddBrands, sampleNonce = 0, replacesSample, onAddNote } = props;
  const textareaId = useId();
  const titleId = useId();
  const [open, setOpen] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const st = usePasteNoteState(db, country, selectedKeys);
  useModalOpenEffects(open, sampleNonce, setOpen, textareaRef);

  const readyToAdd = collectPasteAdditions(st.pickedById, selectedKeys);
  const handleAddDevice = () => {
    if (readyToAdd.length === 0) return;
    const unchecked = st.lines.filter((l) => !st.pickedById[l.id] && l.state === 'not_found').map((l) => l.raw);
    onAddBrands(readyToAdd);
    st.resetResults();
    st.setAdded({ count: readyToAdd.length, unchecked });
    st.setRawText('');
  };

  return (
    <>
      <button type="button" className="mc-add-btn" aria-label={LOOK_STRINGS[lang].addPaste} data-testid="paste-list-toggle" onClick={() => setOpen(true)}>
        <ClipboardText size={20} weight="duotone" aria-hidden="true" />
        <span className="mc-add-btn-text">{LOOK_STRINGS[lang].addPaste}</span>
      </button>
      {open && (
        <PasteListModal
          db={db} selectedKeys={selectedKeys} lang={lang} country={country}
          s={PASTE_LIST_STRINGS[lang]} ai={NOTE_AI_STRINGS[lang]}
          titleId={titleId} textareaId={textareaId} textareaRef={textareaRef}
          rawText={st.rawText} reading={st.reading} checking={st.checking} aiFailed={st.aiFailed}
          note={st.note} lines={st.lines} pickedById={st.pickedById}
          readyToAddCount={readyToAdd.length} addedCount={st.added.count} uncheckedNames={st.added.unchecked}
          replacesSample={replacesSample} onClose={() => setOpen(false)}
          onTextChange={(next) => { st.setRawText(next); if (st.note || st.aiFailed) st.resetResults(); }}
          onReadWithAi={() => void st.readWithAi(st.rawText)}
          onCheckDevice={() => void st.checkOnDevice()}
          onUseSample={() => { st.resetResults(); st.setRawText(SAMPLE_NOTES[country]); }}
          onClear={() => { st.setRawText(''); st.resetResults(); }}
          onPickLine={(id, brand) => st.setPickedById((prev) => ({ ...prev, [id]: brand }))}
          onAddDevice={handleAddDevice}
          onAddNote={(brands, doses) => {
            onAddNote(brands, doses);
            setOpen(false);
            st.setRawText('');
            st.resetResults();
            window.scrollTo({ top: 0 });
          }}
        />
      )}
    </>
  );
}
