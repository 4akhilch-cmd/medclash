// Ask-a-question caregiver drawer restyled in the new MedClash look with Phosphor duotone icons.
import {
  ChatCircleDots,
  CheckCircle,
  PaperPlaneRight,
  Question,
  ShieldWarning,
  Sparkle,
  WarningOctagon,
  X,
} from '@phosphor-icons/react';
import { useEffect, useState } from 'react';
import type { CaregiverAnswer } from '../caregiverAsk';
import { STRINGS, type Lang } from '../i18n';
import { CLASH_CARD_STRINGS } from '../i18n/clashCard';
import type { CountryCode } from '../types';
import { BrainLoadCard } from './CabinetLoadCard';
import { SourceItem } from './ClashSources';
import { TripleRiskCard } from './TripleRiskCard';

interface CaregiverAskDrawerProps {
  onAsk: (question: string) => Promise<CaregiverAnswer>;
  onHouseholdMutated: (personName?: string) => void;
  lang?: Lang;
  country?: CountryCode;
}

const EXAMPLE_PROMPTS: Record<CountryCode, readonly string[]> = {
  in: [
    'Can Grandpa take Brufen for knee pain?',
    'Can Dad have grapefruit juice with Atorva 10?',
    'Mom started Crocin Cold & Flu',
    'Can Mom take Vitamin C?',
  ],
  us: [
    'Can Grandpa take Advil for knee pain?',
    'Can Dad have grapefruit juice with Lipitor 10?',
    'Mom started DayQuil Severe',
    'Can Mom take Vitamin C?',
  ],
};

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
    alreadyThere: string;
    notChecked: string;
    pairGaps: string;
    outsideScope: string;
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
    alreadyThere: 'Already in this cabinet:',
    notChecked: 'Not in our data, so not checked. Ask a pharmacist about:',
    pairGaps: 'Not enough data on these pairs, so ask a pharmacist:',
    outsideScope:
      'This only checks medicines against each other. It does not check pregnancy, age, allergies, illness or dose size. Ask a doctor or pharmacist before taking anything.',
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
    alreadyThere: 'इस सूची में पहले से मौजूद:',
    notChecked: 'हमारे डेटा में नहीं है, इसलिए जाँच नहीं हुई। फार्मासिस्ट से पूछें:',
    pairGaps: 'इन जोड़ियों के लिए डेटा कम है, फार्मासिस्ट से पूछें:',
    outsideScope:
      'यह सिर्फ़ दवाइयों की आपस में जाँच करता है। गर्भावस्था, उम्र, एलर्जी, बीमारी या खुराक की मात्रा की जाँच नहीं करता। कुछ भी लेने से पहले डॉक्टर या फार्मासिस्ट से पूछें।',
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
    alreadyThere: 'ఈ జాబితాలో ముందే ఉన్నవి:',
    notChecked: 'మా డేటాలో లేదు, కాబట్టి తనిఖీ కాలేదు. ఫార్మసిస్ట్‌ను అడగండి:',
    pairGaps: 'ఈ జంటలకు తగినంత డేటా లేదు, ఫార్మసిస్ట్‌ను అడగండి:',
    outsideScope:
      'ఇది మందులను ఒకదానితో ఒకటి మాత్రమే తనిఖీ చేస్తుంది. గర్భం, వయస్సు, అలెర్జీలు, అనారోగ్యం లేదా మోతాదును తనిఖీ చేయదు. ఏదైనా తీసుకునే ముందు డాక్టర్ లేదా ఫార్మసిస్ట్‌ను అడగండి.',
  },
};

function isIncomplete(a: CaregiverAnswer): boolean {
  const missing = (a.notChecked?.length ?? 0) + (a.pairGaps?.length ?? 0);
  return a.verdict === 'NOT_FOUND' || Boolean(a.outsideScope) || missing > 0;
}

export function CaregiverAskDrawer({
  onAsk,
  onHouseholdMutated,
  lang = 'en',
  country = 'in',
}: CaregiverAskDrawerProps) {
  const t = STRINGS[lang];
  const cardStrings = CLASH_CARD_STRINGS[lang];
  const copy = ASK_COPY[lang];
  const examples = EXAMPLE_PROMPTS[country];
  const localBrands = (text: string) =>
    country === 'us' ? text.replace('Brufen', 'Advil').replace('Crocin Cold & Flu', 'DayQuil Severe') : text;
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
        className="mc-ask-pill"
        data-testid="ask-assistant-btn"
        onClick={() => setOpen(true)}
      >
        <ChatCircleDots size={18} weight="duotone" aria-hidden="true" />
        <span>{t.askCaregiverBtn}</span>
      </button>

      {open && (
        <div
          className="modal-backdrop mc-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="caregiver-ask-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpen(false);
          }}
        >
          <div className="ask-drawer-modal mc-modal">
            <div className="scanner-modal-header">
              <div>
                <h2 id="caregiver-ask-title" className="scanner-title mc-modal-title">
                  <Sparkle size={22} weight="duotone" aria-hidden="true" />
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
                <X size={20} weight="duotone" aria-hidden="true" />
              </button>
            </div>

            <form
              className="ask-form"
              onSubmit={(e) => {
                e.preventDefault();
                void runQuestion(input);
              }}
            >
              <input
                type="text"
                className="ask-input"
                aria-label={copy.inputLabel}
                data-testid="ask-assistant-input"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={localBrands(copy.placeholder)}
              />
              <button
                type="submit"
                className="scanner-primary-btn ask-submit-btn"
                data-testid="ask-assistant-submit"
                disabled={!input.trim()}
              >
                <PaperPlaneRight size={16} weight="duotone" aria-hidden="true" />
                {copy.askBtn}
              </button>
            </form>

            <div className="ask-examples">
              {examples.map((ex, idx) => (
                <button
                  key={ex}
                  type="button"
                  className="mc-demo-pill"
                  data-testid={`ask-example-${idx}`}
                  onClick={() => void runQuestion(ex)}
                >
                  {ex}
                </button>
              ))}
            </div>

            <div className="ask-results-list">
              {history.length === 0 ? (
                <p className="ask-empty-hint">
                  {copy.emptyHintPrefix}
                  <strong>{localBrands(copy.emptyHintExample)}</strong>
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
                        <WarningOctagon size={18} weight="duotone" className="verdict-icon-clash" aria-hidden="true" />
                      ) : isIncomplete(item.answer) ? (
                        <Question size={18} weight="duotone" aria-hidden="true" />
                      ) : (
                        <CheckCircle size={18} weight="duotone" className="verdict-icon-ok" aria-hidden="true" />
                      )}
                      <strong>{item.answer.headline}</strong>
                    </div>

                    {(item.answer.notChecked?.length ?? 0) > 0 && (
                      <p className="ask-not-checked" data-testid="ask-not-checked">
                        {copy.notChecked} <strong>{item.answer.notChecked?.join(', ')}</strong>
                      </p>
                    )}

                    {item.answer.triple && (
                      <TripleRiskCard risk={item.answer.triple} sourceLabel={t.sourceLabel} lang={lang} />
                    )}

                    {item.answer.brain && (
                      <BrainLoadCard load={item.answer.brain} sourceLabel={t.sourceLabel} lang={lang} />
                    )}

                    {item.answer.outsideScope && (
                      <p className="ask-not-checked" data-testid="ask-outside-scope">
                        {copy.outsideScope}
                      </p>
                    )}

                    {(item.answer.pairGaps?.length ?? 0) > 0 && (
                      <p className="ask-not-checked" data-testid="ask-pair-gaps">
                        {copy.pairGaps} <strong>{item.answer.pairGaps?.join('; ')}</strong>
                      </p>
                    )}

                    {item.answer.clashes.length > 0 && (
                      <div className="ask-clashes">
                        {item.answer.clashes.map((c, ci) => (
                          <div key={ci} className="ask-clash-item">
                            {c.aboutQuestion === false && (
                              <div className="ask-already" data-testid="ask-already">
                                {copy.alreadyThere}
                              </div>
                            )}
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
                      <ShieldWarning size={15} weight="duotone" aria-hidden="true" />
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
