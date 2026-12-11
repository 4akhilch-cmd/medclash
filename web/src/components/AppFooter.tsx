// Page footer: clinical-scope notes and the information-only line.
import type { UiStrings } from '../i18n';
import { ScopeNotes } from './ScopeNotes';

export function AppFooter({ t }: { t: UiStrings }) {
  return (
    <footer className="app-footer">
      <ScopeNotes />
      <p>{t.footerText}</p>
    </footer>
  );
}
