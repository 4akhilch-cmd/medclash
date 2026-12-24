// Names the AI copied from a photo, each matched on this device. Nothing is added until the person presses Add.
import { useState } from 'react';
import type { PhotoReading } from '../../api/_lib/photo';
import type { Lang } from '../i18n';
import { PASTE_LIST_STRINGS } from '../i18n/pasteList';
import { PHOTO_AI_STRINGS } from '../i18n/photoAi';
import { collectPasteAdditions, initialPastePicks, type PasteLineResult } from '../pasteList';
import type { BrandSummary } from '../types';
import type { MedClashWorkerClient } from '../workerClient';
import { PasteListRow } from './PasteListRow';
import '../styles/paste-list.css';

export interface PhotoAiResult {
  photoUrl: string;
  reading: PhotoReading;
  lines: PasteLineResult[];
}

interface PhotoAiResultsProps {
  result: PhotoAiResult;
  selectedKeys: string[];
  db: MedClashWorkerClient;
  lang: Lang;
  onAdd: (brands: BrandSummary[]) => void;
}

export function PhotoAiResults({ result, selectedKeys, db, lang, onAdd }: PhotoAiResultsProps) {
  const { photoUrl, reading, lines } = result;
  const s = PHOTO_AI_STRINGS[lang];
  const list = PASTE_LIST_STRINGS[lang];
  const [picked, setPicked] = useState(() => initialPastePicks(lines, selectedKeys));
  const ready = collectPasteAdditions(picked, selectedKeys);

  return (
    <section className="photo-ai-results" data-testid="photo-ai-results" aria-live="polite">
      <img className="photo-ai-photo" src={photoUrl} alt="" />
      <div>
        <h3>{lines.length > 0 ? s.found(lines.length) : s.nothing}</h3>
        {lines.length > 0 && <p>{s.compare}</p>}
        {lines.map((line) => (
          <PasteListRow
            key={line.id}
            line={line}
            picked={picked[line.id] ?? null}
            selectedKeys={selectedKeys}
            db={db}
            lang={lang}
            s={list}
            onPick={(brand) => setPicked((prev) => ({ ...prev, [line.id]: brand }))}
          />
        ))}
        {reading.unreadable > 0 && <p className="photo-ai-unread">{s.unreadable(reading.unreadable)}</p>}
        {lines.length > 0 && (
          <button
            type="button"
            className="paste-add-btn"
            data-testid="photo-ai-add"
            disabled={ready.length === 0}
            onClick={() => onAdd(ready)}
          >
            {list.addBtn(ready.length)}
          </button>
        )}
        <p className="photo-ai-source">{s.source(reading.model)}</p>
      </div>
    </section>
  );
}
