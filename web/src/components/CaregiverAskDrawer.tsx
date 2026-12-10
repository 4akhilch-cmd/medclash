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

export function CaregiverAskDrawer({
  onAsk,
  onHouseholdMutated,
  lang = 'en',
}: CaregiverAskDrawerProps) {
  const t = STRINGS[lang];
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
                  Ask the Caregiver Assistant (Relate WASM)
                </h2>
                <p className="scanner-subtitle">
                  Runs only the named Cypher queries locally in your browser — quotes exact graph paths,
                  persists <code>(:Person)-[:TAKES]-&gt;(:Brand)</code> memory, and never guesses.
                </p>
              </div>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setOpen(false)}
                aria-label="Close assistant"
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
                aria-label="Ask the caregiver assistant"
                data-testid="ask-assistant-input"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder='Ask e.g. "Can Grandpa take Brufen?" or "Mom started Crocin Cold & Flu"'
              />
              <button
                type="submit"
                className="scanner-primary-btn ask-submit-btn"
                data-testid="ask-assistant-submit"
                disabled={!input.trim()}
              >
                <Send size={15} />
                Ask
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
                  Try one of the caregiver questions above. Say <strong>&ldquo;Mom started Crocin Cold &amp; Flu&rdquo;</strong> to write a live <code>TAKES</code> edge into Relate WASM and immediately re-check her cabinet.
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
                            <div className="ask-path-line">
                              <code>{c.pathText}</code>
                            </div>
                            <div className="ask-source-line">Source: {c.source}</div>
                          </div>
                        ))}
                      </div>
                    )}

                    {item.answer.swapRefusal && (
                      <div className="ask-swaps" data-testid="ask-swap-refusal">
                        <strong>Alternatives:</strong> {item.answer.swapRefusal}
                      </div>
                    )}

                    {item.answer.swaps.length > 0 && (
                      <div className="ask-swaps">
                        <strong>Zero-clash alternatives (NOT EXISTS):</strong>{' '}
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
