// Shown instead of "No clash found" while a cabinet is being checked, or when its check failed.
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
      <div className="empty-state-card" role="status" data-testid="check-pending">
        <div className="spinner" aria-hidden="true" />
        <h2>{s.checking}</h2>
      </div>
    );
  }
  return (
    <div className="empty-state-card" role="alert" data-testid="check-failed">
      <h2>{s.failedTitle}</h2>
      <p>{s.failedBody}</p>
    </div>
  );
}
