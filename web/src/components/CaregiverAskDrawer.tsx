import { useEffect, useState } from 'react';
import {
  AlertOctagon,
  CheckCircle2,
  MessageSquare,
  Send,
  ShieldAlert,
  Sparkles,
  X,
} from 'lucide-react';
import type { CaregiverAnswer } from '../caregiverAsk';
import { STRINGS, type Lang } from '../i18n';
import { CLASH_CARD_STRINGS } from '../i18n/clashCard';
import { SourceItem } from './ClashSources';

interface CaregiverAskDrawerProps {
  onAsk: (question: string) => Promise<CaregiverAnswer>;
  onHouseholdMutated: (personName?: string) => void;
  lang?: Lang;
}

const EXAMPLE_PROMPTS = [
  'Can Grandpa take Brufen for knee pain?',
  'Can Dad have grapefruit juice with Atorva 10?',
  'Mom started Crocin Cold & Flu',
  'Can Mom take Vitamin C?',
];

const ASK_COPY: Record<
  Lang,
  {
    title: string;
    subtitle: string;
    closeLabel: string;
    inputLabel: string;
    placeholder: string;
    askBtn: string;
    emptyHintPrefix: string;
    emptyHintExample: string;
    emptyHintSuffix: string;
    alternatives: string;
  }
> = {
  en: {
    title: 'Ask the Caregiver Assistant',
    subtitle:
      "Checks your family's medicines on this device and remembers updates you tell it. Never guesses.",
    closeLabel: 'Close assistant',
    inputLabel: 'Ask the caregiver assistant',
    placeholder: 'Ask e.g. "Can Grandpa take Brufen?" or "Mom started Crocin Cold & Flu"',
    askBtn: 'Ask',
    emptyHintPrefix: 'Try one of the caregiver questions above. Say ',
    emptyHintExample: '“Mom started Crocin Cold & Flu”',
    emptyHintSuffix: " to add it to Mom's list and check for clashes right away.",
    alternatives: 'Alternatives to ask about:',
  },
  hi: {
    title: 'केयरगिवर सहायक से पूछें',
    subtitle:
      'यह आपके डिवाइस पर परिवार की दवाइयों की जाँच करता है और आपके बताए बदलाव याद रखता है। कभी अंदाज़ा नहीं लगाता।',
    closeLabel: 'सहायक बंद करें',
    inputLabel: 'केयरगिवर सहायक से पूछें',
    placeholder: 'पूछें जैसे "Can Grandpa take Brufen?" या "Mom started Crocin Cold & Flu"',
    askBtn: 'पूछें',
    emptyHintPrefix: 'ऊपर दिए गए किसी सवाल को आज़माएँ। ',
    emptyHintExample: '“Mom started Crocin Cold & Flu”',
    emptyHintSuffix: ' लिखकर माँ की सूची में दवा जोड़ें और तुरंत टकराव जाँचें।',
    alternatives: 'पूछने लायक विकल्प:',
  },
  te: {
    title: 'కేర్‌గివర్ సహాయకుడిని అడగండి',
    subtitle:
      'ఈ పరికరంలోనే మీ కుటుంబ మందులను తనిఖీ చేస్తుంది మరియు మీరు చెప్పే మార్పులను గుర్తుంచుకుంటుంది. ఎప్పుడూ ఊహించదు.',
    closeLabel: 'సహాయకుడిని మూసివేయి',
    inputLabel: 'కేర్‌గివర్ సహాయకుడిని అడగండి',
    placeholder: 'ఉదా: "Can Grandpa take Brufen?" లేదా "Mom started Crocin Cold & Flu"',
    askBtn: 'అడగండి',
    emptyHintPrefix: 'పైన ఉన్న ప్రశ్నలలో ఒకదాన్ని ప్రయత్నించండి. ',
    emptyHintExample: '“Mom started Crocin Cold & Flu”',
    emptyHintSuffix: ' అని రాసి అమ్మ జాబితాలో చేర్చి వెంటనే ఘర్షణలు తనిఖీ చేయండి.',
    alternatives: 'అడగాల్సిన ప్రత్యామ్నాయాలు:',
  },
};

export function CaregiverAskDrawer({
  onAsk,
  onHouseholdMutated,
  lang = 'en',
}: CaregiverAskDrawerProps) {
  const t = STRINGS[lang];
  const cardStrings = CLASH_CARD_STRINGS[lang];
  const copy = ASK_COPY[lang];
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [history, setHistory] = useState<{ question: string; answer: CaregiverAnswer }[]>([]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const runQuestion = async (q: string) => {
    const trimmed = q.trim();
    if (!trimmed) return;
    const answer = await onAsk(trimmed);
    setHistory((prev) => [{ question: trimmed, answer }, ...prev]);
    setInput('');
    if (answer.intent === 'remember' && answer.recorded) {
      onHouseholdMutated(answer.recorded.person);
    }
  };

  return (
    <>
      <button
        type="button"
        className="ask-assistant-trigger"
        data-testid="ask-assistant-btn"
        onClick={() => setOpen(true)}
      >
        <MessageSquare size={15} aria-hidden="true" />
        <span>{t.askCaregiverBtn}</span>
      </button>

      {open && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="caregiver-ask-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpen(false);
          }}
        >
          <div className="ask-drawer-modal">
            <div className="scanner-modal-header">
              <div>
                <h2 id="caregiver-ask-title" className="scanner-title">
                  <Sparkles size={18} />
                  {copy.title}
                </h2>
                <p className="scanner-subtitle">{copy.subtitle}</p>
              </div>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setOpen(false)}
                aria-label={copy.closeLabel}
              >
                <X size={18} />
              </button>
            </div>

            <form
              className="ask-form"
              onSubmit={(e) => {
                e.preventDefault();
                runQuestion(input);
              }}
            >
              <input
                type="text"
                className="ask-input"
                aria-label={copy.inputLabel}
                data-testid="ask-assistant-input"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={copy.placeholder}
              />
              <button
                type="submit"
                className="scanner-primary-btn ask-submit-btn"
                data-testid="ask-assistant-submit"
                disabled={!input.trim()}
              >
                <Send size={15} />
                {copy.askBtn}
              </button>
            </form>

            <div className="ask-examples">
              {EXAMPLE_PROMPTS.map((ex, idx) => (
                <button
                  key={ex}
                  type="button"
                  className="demo-pill"
                  data-testid={`ask-example-${idx}`}
                  onClick={() => runQuestion(ex)}
                >
                  {ex}
                </button>
              ))}
            </div>

            <div className="ask-results-list">
              {history.length === 0 ? (
                <p className="ask-empty-hint">
                  {copy.emptyHintPrefix}
                  <strong>{copy.emptyHintExample}</strong>
                  {copy.emptyHintSuffix}
                </p>
              ) : (
                history.map((item, idx) => (
                  <article
                    key={idx}
                    className={`ask-answer-card verdict-${item.answer.verdict.toLowerCase()}`}
                    data-testid="ask-answer-card"
                  >
                    <div className="ask-q-label">Q: {item.question}</div>
                    <div className="ask-verdict-row">
                      {item.answer.verdict === 'CLASH_FOUND' ? (
                        <AlertOctagon size={16} className="verdict-icon-clash" />
                      ) : (
                        <CheckCircle2 size={16} className="verdict-icon-ok" />
                      )}
                      <strong>{item.answer.headline}</strong>
                    </div>

                    {item.answer.clashes.length > 0 && (
                      <div className="ask-clashes">
                        {item.answer.clashes.map((c, ci) => (
                          <div key={ci} className="ask-clash-item">
                            <div>
                              <strong>{c.title}</strong> — {c.detail}
                            </div>
                            <div className="ask-path-line hood-only">
                              <code>{c.pathText}</code>
                            </div>
                            <div className="ask-source-line">
                              {t.sourceLabel} <SourceItem source={c.source} s={cardStrings} />
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {item.answer.swapRefusal && (
                      <div className="ask-swaps" data-testid="ask-swap-refusal">
                        <strong>{copy.alternatives}</strong> {item.answer.swapRefusal}
                      </div>
                    )}

                    {item.answer.swaps.length > 0 && (
                      <div className="ask-swaps">
                        <strong>{copy.alternatives}</strong>{' '}
                        {item.answer.swaps
                          .map((s) => `${s.swapBrand} (${s.ingredient}, for ${s.condition}) instead of ${s.forBrand}`)
                          .join(' · ')}
                      </div>
                    )}

                    <div className="ask-disclaimer">
                      <ShieldAlert size={13} />
                      <span>{item.answer.disclaimer}</span>
                    </div>
                  </article>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
