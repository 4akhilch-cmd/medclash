// Expandable "Paste a list" panel next to brand search: parses discharge notes / messages on-device.
import { ChevronDown, ClipboardList, Plus, ShieldCheck } from 'lucide-react';
import { useId, useState } from 'react';
import type { Lang } from '../i18n';
import { PASTE_LIST_STRINGS } from '../i18n/pasteList';
import {
  collectPasteAdditions,
  initialPastePicks,
  matchPastedList,
  type PasteLineResult,
} from '../pasteList';
import '../styles/paste-list.css';
import type { BrandSummary, CountryCode } from '../types';
import type { MedClashWorkerClient } from '../workerClient';
import { PasteListRow } from './PasteListRow';

interface PasteListDrawerProps {
  db: MedClashWorkerClient;
  selectedKeys: string[];
  lang: Lang;
  country: CountryCode;
  onAddBrands: (brands: BrandSummary[]) => void;
}

export function PasteListDrawer({ db, selectedKeys, lang, country, onAddBrands }: PasteListDrawerProps) {
  const s = PASTE_LIST_STRINGS[lang];
  const textareaId = useId();
  const [open, setOpen] = useState(false);
  const [rawText, setRawText] = useState('');
  const [checking, setChecking] = useState(false);
  const [lines, setLines] = useState<PasteLineResult[]>([]);
  const [pickedById, setPickedById] = useState<Record<string, BrandSummary | null>>({});
  const [addedCount, setAddedCount] = useState<number | null>(null);
  const [uncheckedNames, setUncheckedNames] = useState<string[]>([]);

  const readyToAdd = collectPasteAdditions(pickedById, selectedKeys);

  const handleCheck = async () => {
    if (!rawText.trim()) return;
    setChecking(true);
    setAddedCount(null);
    setUncheckedNames([]);
    try {
      const allBrands = await db.getAllBrands();
      const matched = await matchPastedList(
        rawText,
        async (q, limit) => (await db.searchBrands(q, limit)).results,
        allBrands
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
    setLines([]);
    setPickedById({});
    setAddedCount(null);
    setUncheckedNames([]);
  };

  return (
    <details
      className="paste-list-disclosure"
      data-testid="paste-list-disclosure"
      open={open}
      onToggle={(e) => setOpen(e.currentTarget.open)}
    >
      <summary className="paste-list-summary" data-testid="paste-list-toggle">
        <ClipboardList size={14} aria-hidden="true" />
        <span>{s.triggerLabel}</span>
        <ChevronDown size={14} className="paste-chevron" aria-hidden="true" />
      </summary>

      {open && (
        <div className="paste-list-body" data-testid="paste-list-panel">
          <p className="paste-privacy-line">
            <ShieldCheck size={13} aria-hidden="true" />
            <span>{s.privacyNote}</span>
          </p>

          <label htmlFor={textareaId} className="paste-label">
            {s.textareaLabel}
          </label>
          <textarea
            id={textareaId}
            className="paste-textarea"
            data-testid="paste-list-input"
            rows={4}
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            placeholder={country === 'us' ? s.placeholderUs : s.placeholderIn}
          />

          <div className="paste-actions">
            <button
              type="button"
              className="paste-check-btn"
              data-testid="paste-check-btn"
              disabled={checking || !rawText.trim()}
              onClick={() => void handleCheck()}
            >
              {checking ? s.checking : s.checkBtn}
            </button>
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
                <Plus size={15} aria-hidden="true" />
                {s.addBtn(readyToAdd.length)}
              </button>
            </div>
          )}
        </div>
      )}
    </details>
  );
}
