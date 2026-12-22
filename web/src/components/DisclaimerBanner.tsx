// Top-of-page medical disclaimer banner.
import { ShieldAlert } from 'lucide-react';
import type { UiStrings } from '../i18n';

export function DisclaimerBanner({ t }: { t: UiStrings }) {
  return (
    <aside className="disclaimer-banner" aria-label="Medical disclaimer">
      <ShieldAlert size={16} aria-hidden="true" />
      <span>
        <strong>{t.disclaimerStrong}</strong> <span className="disclaimer-rest">{t.disclaimerRest}</span>
      </span>
    </aside>
  );
}
