// Page footer: sample-data note, medical disclaimer, clinical scope, and quiet developer options.
import type { ReactNode } from 'react';
import type { Lang, UiStrings } from '../i18n';
import { LOOK_STRINGS } from '../i18n/look';
import { ScopeNotes } from './ScopeNotes';

interface AppFooterProps {
  t: UiStrings;
  lang?: Lang;
  tools?: ReactNode;
}

export function AppFooter({ t, lang = 'en', tools }: AppFooterProps) {
  const s = LOOK_STRINGS[lang];
  return (
    <footer className="mc-footer">
      <div className="mc-footer-top">
        <p className="mc-footer-note" data-testid="sample-data-note">
          {s.sampleLine} <strong>{t.disclaimerStrong}</strong> {t.disclaimerRest}
        </p>
        {tools && <div className="mc-footer-tools">{tools}</div>}
      </div>
      <div className="mc-footer-bottom">
        <ScopeNotes lang={lang} />
        <p className="mc-footer-credit">{t.footerText}</p>
      </div>
    </footer>
  );
}
