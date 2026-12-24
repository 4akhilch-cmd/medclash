// Shown instead of "No clash found" while a cabinet is being checked, or when its check failed.
import { WarningCircle } from '@phosphor-icons/react';
import { CHECK_STATUS_STRINGS } from '../i18n/checkStatus';
import type { Lang } from '../i18n';

interface CheckStatusCardProps {
  readonly lang: Lang;
  readonly failed: boolean;
}

export function CheckStatusCard({ lang, failed }: CheckStatusCardProps) {
  const s = CHECK_STATUS_STRINGS[lang];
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
