// Page footer: clinical-scope notes and the information-only line.
import type { Lang, UiStrings } from '../i18n';
import { ScopeNotes } from './ScopeNotes';

export function AppFooter({ t, lang = 'en' }: { t: UiStrings; lang?: Lang }) {
  return (
    <footer className="app-footer">
      <ScopeNotes lang={lang} />
      <p>{t.footerText}</p>
    </footer>
  );
}
