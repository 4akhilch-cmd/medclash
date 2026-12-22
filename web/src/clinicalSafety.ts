// Swap refusal for high-risk cabinets. Mirrors data/medclash/safety.py so the CLI, the agent and the
// web app say the same thing: queries/high_risk_cabinet.cypher flags the cabinet, and the swap list is
// replaced by a pharmacist referral.

export const SWAP_REFUSAL_MESSAGE = 'Ask a pharmacist before changing anything in this cabinet';

const HIGH_RISK_RULES: ReadonlyArray<[flag: string, label: string]> = [
  ['anticoagulant', 'an anticoagulant (blood thinner)'],
  ['raas_diuretic', 'an ACE inhibitor or ARB together with a diuretic'],
  ['lithium', 'lithium'],
  ['methotrexate', 'methotrexate'],
  ['digoxin', 'digoxin'],
];

export interface SwapRefusal {
  message: string;
  reasons: string[];
  triggers: string[];
}

/** Turn the single high_risk_cabinet row into a refusal, or null when the cabinet is not high risk. */
export function buildSwapRefusal(row: Record<string, unknown> | undefined): SwapRefusal | null {
  if (!row?.high_risk) return null;
  const triggers = Array.isArray(row.triggers) ? row.triggers.map(String).filter(Boolean).sort() : [];
  return {
    message: SWAP_REFUSAL_MESSAGE,
    reasons: HIGH_RISK_RULES.filter(([flag]) => row[flag]).map(([, label]) => label),
    triggers,
  };
}

type SafetyLang = 'en' | 'hi' | 'te';

const REASON_I18N: Record<string, Record<SafetyLang, string>> = {
  'an anticoagulant (blood thinner)': {
    en: 'an anticoagulant (blood thinner)',
    hi: 'खून पतला करने की दवा (एंटीकोएगुलेंट)',
    te: 'రక్తం పల్చబరిచే మందు (యాంటీకోయాగ్యులెంట్)',
  },
  'an ACE inhibitor or ARB together with a diuretic': {
    en: 'an ACE inhibitor or ARB together with a diuretic',
    hi: 'ACE इनहिबिटर या ARB के साथ डाययूरेटिक',
    te: 'ACE ఇన్హిబిటర్ లేదా ARB తో పాటు డైయూరిటిక్',
  },
  lithium: { en: 'lithium', hi: 'लिथियम', te: 'లిథియం' },
  methotrexate: { en: 'methotrexate', hi: 'मेथोट्रेक्सेट', te: 'మెథోట్రెక్సేట్' },
  digoxin: { en: 'digoxin', hi: 'डिगॉक्सिन', te: 'డిగాక్సిన్' },
};

/** One line for display: "Ask a pharmacist ... (this cabinet contains Apixaban: an anticoagulant ...)." */
export function swapRefusalText(refusal: SwapRefusal, lang: SafetyLang = 'en'): string {
  const reasons = refusal.reasons.map((r) => REASON_I18N[r]?.[lang] ?? r);
  const found = refusal.triggers.length ? `${refusal.triggers.join(', ')}: ` : '';
  if (lang === 'hi') {
    const base = 'इस दवा-सूची में कुछ भी बदलने से पहले फार्मासिस्ट से पूछें';
    return reasons.length === 0 ? `${base}।` : `${base} (इस सूची में ${found}${reasons.join('; ')})।`;
  }
  if (lang === 'te') {
    const base = 'ఈ మందుల జాబితాలో ఏదైనా మార్చే ముందు ఫార్మసిస్ట్‌ను అడగండి';
    return reasons.length === 0 ? `${base}.` : `${base} (ఈ జాబితాలో ${found}${reasons.join('; ')}).`;
  }
  if (refusal.reasons.length === 0) return `${refusal.message}.`;
  return `${refusal.message} (this cabinet contains ${found}${reasons.join('; ')}).`;
}
