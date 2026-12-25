// The expandable "Why this clash?" part of a card: read-aloud control, diagram and query per reason.
import { CaretDown } from '@phosphor-icons/react';
import { combinationTitle } from '../clashCopy';
import type { ClashGroup } from '../clashGroups';
import { STRINGS, localizeClash, type Lang } from '../i18n';
import { CLASH_CARD_STRINGS } from '../i18n/clashCard';
import { READ_ALOUD_STRINGS } from '../i18n/readAloud';
import { buildClashSpeechText } from '../readAloud';
import type { ClashItem, CountryCode } from '../types';
import { useDismissable } from '../useDismissable';
import { ClashTelemetry } from './ClashTelemetry';
import { PathDiagram } from './PathDiagram';
import { QueryDetails } from './QueryDetails';
import { ReadAloudButton } from './ReadAloudButton';
import '../look/why.css';

function ClashReason({ clash, lang }: { clash: ClashItem; lang: Lang }) {
  const t = STRINGS[lang];
  const text = localizeClash(clash, lang);
  return (
    <section className="clash-reason">
      <h4 className="clash-reason-title">{text.title}</h4>
      <p className="clash-reason-text">{text.summary}</p>
      <PathDiagram path={clash.path} severity={clash.severity} lang={lang} />
      <div className="clash-reason-tech">
        <span className="hop-count">{t.hopPath(Math.floor(clash.path.length / 2))}</span>
        {clash.telemetry && <ClashTelemetry telemetry={clash.telemetry} />}
        <QueryDetails t={t} cypher={clash.cypher} querySource={clash.querySource} params={clash.params} />
      </div>
    </section>
  );
}

interface ClashWhyProps {
  group: ClashGroup;
  clashes: ClashItem[];
  lang: Lang;
  country: CountryCode;
  defaultOpen: boolean;
}

export function ClashWhy({ group, clashes, lang, country, defaultOpen }: ClashWhyProps) {
  const { isOpen, setContainer, summaryProps } = useDismissable<HTMLDetailsElement, HTMLElement>({ defaultOpen });
  const title = combinationTitle(group.lead);
  return (
    <details ref={setContainer} className="clash-why" open={isOpen}>
      <summary {...summaryProps} className="clash-why-summary">
        {CLASH_CARD_STRINGS[lang].why}
        <CaretDown size={18} weight="duotone" className="disclosure-chevron" aria-hidden="true" />
      </summary>
      {isOpen && (
        <ReadAloudButton
          text={buildClashSpeechText(group, lang)}
          lang={lang}
          country={country}
          ariaLabel={READ_ALOUD_STRINGS[lang].readClashLabel(title)}
          testId="clash-read-aloud-btn"
          className="clash-why-audio"
        />
      )}
      {clashes.map((clash) => (
        <ClashReason key={clash.id} clash={clash} lang={lang} />
      ))}
    </details>
  );
}
