// Copy for the "three medicines that act on the brain" warning in en / hi / te.
import type { Lang } from '../i18n';

export interface BrainLoadStrings {
  readonly badge: string;
  readonly kind: string;
  readonly body: string;
  readonly pairNote: string;
  readonly todoLabel: string;
  readonly todo: string;
  readonly sheetHeading: string;
}

export const BRAIN_LOAD_STRINGS: Record<Lang, BrainLoadStrings> = {
  en: {
    badge: 'Fall warning',
    kind: 'Three or more medicines that act on the brain',
    body: 'Together these can cause sleepiness, dizziness and confusion. In people over 65, three or more raise the chance of falls and broken bones.',
    pairNote: 'Checking two medicines at a time does not show this. It appears only when the whole cabinet is counted.',
    todoLabel: 'What to do:',
    todo: 'Ask a doctor or pharmacist if all of them are still needed. Do not stop any of them suddenly on your own.',
    sheetHeading: 'Three or more medicines that act on the brain: fall warning',
  },
  hi: {
    badge: 'गिरने की चेतावनी',
    kind: 'दिमाग पर असर करने वाली तीन या ज़्यादा दवाइयाँ',
    body: 'साथ लेने पर इनसे नींद, चक्कर और उलझन हो सकती है। 65 साल से ऊपर के लोगों में तीन या ज़्यादा ऐसी दवाइयाँ गिरने और हड्डी टूटने का ख़तरा बढ़ाती हैं।',
    pairNote: 'दो-दो दवाइयों की जाँच में यह नहीं दिखता। यह पूरी सूची गिनने पर ही दिखता है।',
    todoLabel: 'क्या करें:',
    todo: 'डॉक्टर या फार्मासिस्ट से पूछें कि क्या ये सभी अब भी ज़रूरी हैं। कोई भी दवा अचानक अपने आप बंद न करें।',
    sheetHeading: 'दिमाग पर असर करने वाली तीन या ज़्यादा दवाइयाँ: गिरने की चेतावनी',
  },
  te: {
    badge: 'పడిపోయే ప్రమాదం',
    kind: 'మెదడుపై పనిచేసే మూడు లేదా ఎక్కువ మందులు',
    body: 'ఇవి కలిసి నిద్రమత్తు, తల తిరగడం, గందరగోళం కలిగించవచ్చు. 65 ఏళ్లు దాటినవారిలో ఇలాంటి మూడు లేదా ఎక్కువ మందులు పడిపోయే, ఎముకలు విరిగే ప్రమాదాన్ని పెంచుతాయి.',
    pairNote: 'రెండేసి మందులను తనిఖీ చేస్తే ఇది కనిపించదు. మొత్తం జాబితాను లెక్కించినప్పుడే కనిపిస్తుంది.',
    todoLabel: 'ఏం చేయాలి:',
    todo: 'ఇవన్నీ ఇంకా అవసరమా అని డాక్టర్ లేదా ఫార్మసిస్ట్‌ను అడగండి. ఏ మందునూ మీ అంతట మీరే అకస్మాత్తుగా ఆపకండి.',
    sheetHeading: 'మెదడుపై పనిచేసే మూడు లేదా ఎక్కువ మందులు: పడిపోయే ప్రమాదం',
  },
};
