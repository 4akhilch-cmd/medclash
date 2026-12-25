// Shown instead of "No clash found" while a cabinet is being checked, or when its check failed.
import { WarningCircle } from '@phosphor-icons/react';
import type { FailedExtBrand } from '../brandsExt';
import { BRANDS_EXT_STRINGS } from '../i18n/brandsExt';
import { CHECK_STATUS_STRINGS } from '../i18n/checkStatus';
import type { Lang } from '../i18n';

interface CheckStatusCardProps {
  readonly lang: Lang;
  readonly failed: boolean;
  readonly failedBrands?: readonly FailedExtBrand[];
}

export function FailedBrandsBanner({
  lang,
  failedBrands,
}: {
  readonly lang: Lang;
  readonly failedBrands: readonly FailedExtBrand[];
}) {
  if (failedBrands.length === 0) return null;
  const ext = BRANDS_EXT_STRINGS[lang];
  const names = failedBrands.map((b) => b.label).join(', ');
  const singleRefused = failedBrands.length === 1 && failedBrands[0]!.reason === 'missing_ingredient';
  return (
    <div className="mc-state-card is-error" role="alert" data-testid="ext-load-failed">
      <WarningCircle size={28} weight="duotone" className="mc-err-icon" aria-hidden="true" />
      <h2 className="mc-state-heading">{ext.loadFailedTitle}</h2>
      <p className="mc-state-desc">
        {singleRefused ? ext.refusedBrand(failedBrands[0]!.label) : ext.loadFailedBody(names)}
      </p>
    </div>
  );
}

export function CheckStatusCard({ lang, failed, failedBrands = [] }: CheckStatusCardProps) {
  const s = CHECK_STATUS_STRINGS[lang];
  if (failedBrands.length > 0) {
    return <FailedBrandsBanner lang={lang} failedBrands={failedBrands} />;
  }
  if (!failed) {
    return (
      <div className="mc-state-card" role="status" data-testid="check-pending">
        <div className="mc-spinner" aria-hidden="true" />
        <h2 className="mc-state-heading">{s.checking}</h2>
      </div>
    );
  }
  return (
    <div className="mc-state-card is-error" role="alert" data-testid="check-failed">
      <WarningCircle size={32} weight="duotone" className="mc-err-icon" aria-hidden="true" />
      <h2 className="mc-state-heading">{s.failedTitle}</h2>
      <p className="mc-state-desc">{s.failedBody}</p>
    </div>
  );
}
