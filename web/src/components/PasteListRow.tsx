// One parsed line from "Paste a list": Matched, Please confirm (choices), or Not found (kept visible).
import { ingredientsText } from '../strength';
import { Check, CheckCircle, MagnifyingGlass, Plus, Question, Warning } from '@phosphor-icons/react';
import { useState } from 'react';
import type { PasteListStrings } from '../i18n/pasteList';
import { extSourceLabel } from '../i18n/brandsExt';
import { FORMULARY_STRINGS } from '../i18n/formulary';
import { SCAN_STRINGS } from '../i18n/scan';
import type { Lang } from '../i18n';
import { brandAnswerSource, lookupLiveMedicine } from '../liveFormulary';
import type { PasteLineResult } from '../pasteList';
import type { BrandSummary } from '../types';
import type { MedClashWorkerClient } from '../workerClient';
import { ScanBrandPicker } from './ScanBrandPicker';

interface PasteListRowProps {
  line: PasteLineResult;
  picked: BrandSummary | null;
  selectedKeys: string[];
  db: MedClashWorkerClient;
  lang: Lang;
  s: PasteListStrings;
  onPick: (brand: BrandSummary | null) => void;
}

function ingredientLine(brand: BrandSummary): string {
  return ingredientsText(brand.ingredients);
}

function RowBadge({ state, s }: { state: PasteLineResult['state']; s: PasteListStrings }) {
  if (state === 'matched') {
    return (
      <span className="paste-badge is-matched">
        <CheckCircle size={14} weight="duotone" aria-hidden="true" />
        {s.badgeMatched}
      </span>
    );
  }
  if (state === 'confirm') {
    return (
      <span className="paste-badge is-confirm">
        <Warning size={14} weight="duotone" aria-hidden="true" />
        {s.badgeConfirm}
      </span>
    );
  }
  return (
    <span className="paste-badge is-not-found">
      <Question size={14} weight="duotone" aria-hidden="true" />
      {s.badgeNotFound}
    </span>
  );
}

function MatchedChoice({
  brand,
  picked,
  selectedKeys,
  lang,
  s,
  onPick,
}: {
  brand: BrandSummary;
  picked: BrandSummary | null;
  selectedKeys: string[];
  lang: Lang;
  s: PasteListStrings;
  onPick: (brand: BrandSummary | null) => void;
}) {
  const already = selectedKeys.includes(brand.key);
  const isPicked = picked?.key === brand.key;
  return (
    <button
      type="button"
      disabled={already}
      aria-pressed={isPicked}
      className={`paste-choice-btn${isPicked ? ' is-picked' : ''}`}
      data-testid={`paste-match-${brand.key}`}
      onClick={() => onPick(isPicked ? null : brand)}
    >
      <span className="paste-choice-main">
        {already || isPicked ? (
          <Check size={14} weight="duotone" aria-hidden="true" />
        ) : (
          <Plus size={14} weight="duotone" aria-hidden="true" />
        )}
        <strong>{brand.name}</strong>
      </span>
      <span className="paste-choice-sub">
        {already ? s.alreadyInCabinet : ingredientLine(brand)}
      </span>
      {brand.extSource && (
        <span className="paste-ext-source" data-testid="paste-ext-source">
          {extSourceLabel(brand.extSource, lang)}
        </span>
      )}
    </button>
  );
}

function ConfirmChoices({
  choices,
  picked,
  selectedKeys,
  lang,
  s,
  onPick,
}: {
  choices: BrandSummary[];
  picked: BrandSummary | null;
  selectedKeys: string[];
  lang: Lang;
  s: PasteListStrings;
  onPick: (brand: BrandSummary | null) => void;
}) {
  return (
    <div className="paste-confirm-block">
      <p className="paste-hint">{s.confirmHint}</p>
      <div className="paste-choices">
        {choices.map((opt) => {
          const already = selectedKeys.includes(opt.key);
          const isPicked = picked?.key === opt.key;
          return (
            <button
              key={opt.key}
              type="button"
              disabled={already}
              aria-pressed={isPicked}
              className={`paste-choice-btn${isPicked ? ' is-picked' : ''}`}
              data-testid={`paste-choice-${opt.key}`}
              onClick={() => onPick(isPicked ? null : opt)}
            >
              <span className="paste-choice-main">
                {isPicked && <Check size={14} weight="duotone" aria-hidden="true" />}
                <strong>{opt.name}</strong>
              </span>
              <span className="paste-choice-sub">
                {already ? s.alreadyInCabinet : ingredientLine(opt)}
              </span>
              {opt.extSource && (
                <span className="paste-ext-source" data-testid="paste-ext-source">
                  {extSourceLabel(opt.extSource, lang)}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function PasteLiveLookup({
  query, db, lang, selectedKeys, onPick,
}: {
  query: string;
  db: MedClashWorkerClient;
  lang: Lang;
  selectedKeys: string[];
  onPick: (brand: BrandSummary | null) => void;
}) {
  const fs = FORMULARY_STRINGS[lang];
  const [status, setStatus] = useState<'idle' | 'looking' | 'none' | 'failed'>('idle');
  const lookUp = async () => {
    setStatus('looking');
    const res = await lookupLiveMedicine(query, (n, l) => db.previewLiveFdaLabel(n, l));
    if (res.state !== 'found') return setStatus(res.state);
    const created = await db.addLiveFdaBrand(query, res.label);
    onPick(selectedKeys.includes(created.key) ? null : created);
    setStatus('idle');
  };
  return (
    <div className="paste-live-lookup">
      <button type="button" className="paste-search-toggle" data-testid="paste-fda-lookup" disabled={status === 'looking'} onClick={() => void lookUp()}>
        <MagnifyingGlass size={13} weight="duotone" aria-hidden="true" />
        {status === 'looking' ? '…' : fs.pasteLookupBtn}
      </button>
      {status === 'none' && <span className="paste-not-found-note">{fs.pasteLookupNone}</span>}
      {status === 'failed' && <span className="paste-not-found-note">{fs.pasteLookupFailed}</span>}
    </div>
  );
}

export function PasteListRow({ line, picked, selectedKeys, db, lang, s, onPick }: PasteListRowProps) {
  const [searching, setSearching] = useState(false);
  const scanCopy = SCAN_STRINGS[lang];
  const fs = FORMULARY_STRINGS[lang];
  const showManualPick =
    Boolean(picked) && line.state !== 'matched' && !line.choices.some((c) => c.key === picked?.key);

  return (
    <div className={`paste-row is-${line.state}`} data-testid={`paste-row-${line.state}`}>
      <div className="paste-row-head">
        <RowBadge state={line.state} s={s} />
        <span className="paste-raw-line">{line.raw}</span>
        <button
          type="button"
          className="paste-search-toggle"
          onClick={() => setSearching((v) => !v)}
        >
          <MagnifyingGlass size={13} weight="duotone" aria-hidden="true" />
          {searching ? s.hideSearchBtn : s.pickOtherBtn}
        </button>
      </div>

      {line.state === 'matched' && line.matched && (
        <MatchedChoice brand={line.matched} picked={picked} selectedKeys={selectedKeys} lang={lang} s={s} onPick={onPick} />
      )}
      {line.state === 'confirm' && (
        <ConfirmChoices choices={line.choices} picked={picked} selectedKeys={selectedKeys} lang={lang} s={s} onPick={onPick} />
      )}
      {line.state === 'not_found' && (
        <>
          <p className="paste-not-found-note" data-testid="paste-not-found-note">{s.notFoundHint}</p>
          {!picked && <PasteLiveLookup query={line.cleaned} db={db} lang={lang} selectedKeys={selectedKeys} onPick={onPick} />}
        </>
      )}
      {showManualPick && picked && (
        <p className="paste-manual-picked">
          <Check size={14} weight="duotone" aria-hidden="true" /> <strong>{picked.name}</strong>
          {brandAnswerSource(picked) !== 'graph' && (
            <span className="paste-ext-source"> · {fs.sourcePhrase[brandAnswerSource(picked)]}</span>
          )}
        </p>
      )}
      {searching && (
        <ScanBrandPicker
          db={db}
          fallbackOptions={line.choices}
          copy={scanCopy}
          onPick={(brand) => {
            onPick(selectedKeys.includes(brand.key) ? null : brand);
            setSearching(false);
          }}
        />
      )}
    </div>
  );
}
