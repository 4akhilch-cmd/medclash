// Modal body for pasting a hospital discharge note or simple medicine list.
import { ClipboardText, Plus, ShieldCheck, Sparkle, X } from '@phosphor-icons/react';
import type { RefObject } from 'react';
import type { DoseMap } from '../doseOverrides';
import type { Lang } from '../i18n';
import type { NoteAiStrings } from '../i18n/noteAi';
import type { PasteListStrings } from '../i18n/pasteList';
import type { PasteLineResult } from '../pasteList';
import type { BrandSummary, CountryCode } from '../types';
import type { MedClashWorkerClient } from '../workerClient';
import { NoteResults, type NoteResult } from './NoteResults';
import { PasteListRow } from './PasteListRow';

export interface PasteListModalProps {
  db: MedClashWorkerClient;
  selectedKeys: string[];
  lang: Lang;
  country: CountryCode;
  s: PasteListStrings;
  ai: NoteAiStrings;
  titleId: string;
  textareaId: string;
  textareaRef: RefObject<HTMLTextAreaElement | null>;
  rawText: string;
  reading: boolean;
  checking: boolean;
  aiFailed: boolean;
  note: (NoteResult & { seq: number }) | null;
  lines: PasteLineResult[];
  pickedById: Record<string, BrandSummary | null>;
  readyToAddCount: number;
  addedCount: number | null;
  uncheckedNames: string[];
  replacesSample: boolean;
  onClose: () => void;
  onTextChange: (next: string) => void;
  onReadWithAi: () => void;
  onCheckDevice: () => void;
  onUseSample: () => void;
  onClear: () => void;
  onPickLine: (id: string, brand: BrandSummary | null) => void;
  onAddDevice: () => void;
  onAddNote: (brands: BrandSummary[], doses: DoseMap) => void;
}

function PasteModalHeader({ titleId, title, onClose }: { titleId: string; title: string; onClose: () => void }) {
  return (
    <div className="scanner-modal-header">
      <div>
        <h2 id={titleId} className="mc-modal-title">
          <ClipboardText size={22} weight="duotone" aria-hidden="true" />
          {title}
        </h2>
      </div>
      <button type="button" className="modal-close-btn" onClick={onClose} aria-label="Close">
        <X size={20} weight="duotone" aria-hidden="true" />
      </button>
    </div>
  );
}

function PasteActionButtons(p: PasteListModalProps) {
  const { rawText, reading, checking, lines, addedCount, ai, s } = p;
  return (
    <div className="paste-actions">
      <button type="button" className="paste-check-btn" data-testid="note-read-btn" disabled={reading || rawText.trim().length < 3} onClick={p.onReadWithAi}>
        <Sparkle size={16} weight="duotone" aria-hidden="true" />
        {reading ? ai.reading : ai.read}
      </button>
      <button type="button" className="paste-clear-btn" data-testid="paste-check-btn" disabled={checking || !rawText.trim()} onClick={p.onCheckDevice}>
        <ShieldCheck size={16} weight="duotone" aria-hidden="true" />
        {checking ? s.checking : ai.deviceOnly}
      </button>
      {!rawText.trim() && (
        <button type="button" className="paste-clear-btn" data-testid="note-sample-btn" onClick={p.onUseSample}>
          {ai.useSample}
        </button>
      )}
      {(rawText.trim() || lines.length > 0 || addedCount !== null) && (
        <button type="button" className="paste-clear-btn" data-testid="paste-clear-btn" onClick={p.onClear}>
          {s.clearBtn}
        </button>
      )}
    </div>
  );
}

function DeviceLinesBlock(p: PasteListModalProps) {
  if (p.lines.length === 0) return null;
  return (
    <div className="paste-results" data-testid="paste-results">
      {p.lines.map((line) => (
        <PasteListRow
          key={line.id}
          line={line}
          picked={p.pickedById[line.id] ?? null}
          selectedKeys={p.selectedKeys}
          db={p.db}
          lang={p.lang}
          s={p.s}
          onPick={(brand) => p.onPickLine(line.id, brand)}
        />
      ))}
      <p className="paste-rule-note">{p.s.confirmRule}</p>
      <button type="button" className="paste-add-btn" data-testid="paste-add-btn" disabled={p.readyToAddCount === 0} onClick={p.onAddDevice}>
        <Plus size={16} weight="duotone" aria-hidden="true" />
        {p.s.addBtn(p.readyToAddCount)}
      </button>
    </div>
  );
}

function AddedBanner({ addedCount, uncheckedNames, s }: { addedCount: number | null; uncheckedNames: string[]; s: PasteListStrings }) {
  if (addedCount === null) return null;
  return (
    <div className="paste-added-banner" role="status" data-testid="paste-added-banner">
      <p>{s.addedBanner(addedCount)}</p>
      {uncheckedNames.length > 0 && (
        <p className="paste-unchecked-reminder" data-testid="paste-unchecked-reminder">
          {s.uncheckedReminder(uncheckedNames.join(', '))}
        </p>
      )}
    </div>
  );
}

export function PasteListModal(p: PasteListModalProps) {
  const { ai, s, country, titleId, textareaId, textareaRef } = p;
  return (
    <div
      className="modal-backdrop mc-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onClick={(e) => { if (e.target === e.currentTarget) p.onClose(); }}
    >
      <div className="mc-modal paste-list-modal" data-testid="paste-list-panel">
        <PasteModalHeader titleId={titleId} title={ai.title} onClose={p.onClose} />
        <label htmlFor={textareaId} className="paste-label">{ai.label}</label>
        <textarea
          ref={textareaRef}
          id={textareaId}
          className="paste-textarea"
          data-testid="paste-list-input"
          rows={5}
          value={p.rawText}
          onChange={(e) => p.onTextChange(e.target.value)}
          placeholder={country === 'us' ? s.placeholderUs : s.placeholderIn}
        />
        <PasteActionButtons {...p} />
        <p className="paste-rule-note">{ai.consent}</p>
        <div role="status">{p.aiFailed && <p className="paste-not-found-note">{ai.failed}</p>}</div>
        {p.note && (
          <NoteResults key={p.note.seq} result={p.note} selectedKeys={p.selectedKeys} replacesSample={p.replacesSample} db={p.db} lang={p.lang} onAdd={p.onAddNote} />
        )}
        <AddedBanner addedCount={p.addedCount} uncheckedNames={p.uncheckedNames} s={s} />
        <DeviceLinesBlock {...p} />
      </div>
    </div>
  );
}
