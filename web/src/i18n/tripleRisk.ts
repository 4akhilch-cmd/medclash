// Copy for the three-medicine kidney warning in en / hi / te.
import type { Lang } from '../i18n';
import type { TripleRole } from '../tripleRisk';

export interface TripleRiskStrings {
  readonly badge: string;
  readonly kind: string;
  readonly roles: Record<TripleRole, string>;
  readonly body: string;
  readonly pairNote: string;
  readonly todoLabel: string;
  readonly todo: string;
  readonly sheetHeading: string;
}

export const TRIPLE_RISK_STRINGS: Record<Lang, TripleRiskStrings> = {
  en: {
    badge: 'Kidney warning',
    kind: 'Three medicine types together',
    roles: { painkiller: 'Painkiller', pressure: 'Blood pressure medicine', diuretic: 'Water pill' },
    body: 'Together, these three types can harm the kidneys, sometimes suddenly. The risk is higher in older people and when someone is dehydrated.',
    pairNote: 'Checking two medicines at a time does not show this. It appears only when the whole cabinet is checked.',
    todoLabel: 'What to do:',
    todo: 'Ask a doctor or pharmacist soon about the painkiller. Do not stop blood pressure medicine or water pills on your own.',
    sheetHeading: 'Three medicine types together: kidney warning',
  },
  hi: {
    badge: 'किडनी चेतावनी',
    kind: 'तीन तरह की दवाइयाँ एक साथ',
    roles: { painkiller: 'दर्द की दवा', pressure: 'ब्लड प्रेशर की दवा', diuretic: 'पेशाब बढ़ाने वाली दवा' },
    body: 'ये तीनों तरह की दवाइयाँ साथ लेने से किडनी को नुकसान हो सकता है, कभी-कभी अचानक। बुज़ुर्गों में और शरीर में पानी की कमी होने पर ख़तरा ज़्यादा होता है।',
    pairNote: 'दो-दो दवाइयों की जाँच में यह नहीं दिखता। यह पूरी सूची एक साथ जाँचने पर ही दिखता है।',
    todoLabel: 'क्या करें:',
    todo: 'दर्द की दवा के बारे में जल्द डॉक्टर या फार्मासिस्ट से पूछें। ब्लड प्रेशर या पेशाब बढ़ाने वाली दवा अपने आप बंद न करें।',
    sheetHeading: 'तीन तरह की दवाइयाँ एक साथ: किडनी चेतावनी',
  },
  te: {
    badge: 'కిడ్నీ హెచ్చరిక',
    kind: 'మూడు రకాల మందులు కలిసి',
    roles: { painkiller: 'నొప్పి మందు', pressure: 'రక్తపోటు మందు', diuretic: 'మూత్రం పెంచే మందు' },
    body: 'ఈ మూడు రకాల మందులు కలిసి కిడ్నీలకు హాని చేయవచ్చు, కొన్నిసార్లు అకస్మాత్తుగా. వృద్ధుల్లో, శరీరంలో నీరు తగ్గినప్పుడు ప్రమాదం ఎక్కువ.',
    pairNote: 'రెండేసి మందులను తనిఖీ చేస్తే ఇది కనిపించదు. మొత్తం జాబితాను కలిపి తనిఖీ చేసినప్పుడే కనిపిస్తుంది.',
    todoLabel: 'ఏం చేయాలి:',
    todo: 'నొప్పి మందు గురించి త్వరగా డాక్టర్ లేదా ఫార్మసిస్ట్‌ను అడగండి. రక్తపోటు మందు లేదా మూత్రం పెంచే మందును మీ అంతట మీరే ఆపకండి.',
    sheetHeading: 'మూడు రకాల మందులు కలిసి: కిడ్నీ హెచ్చరిక',
  },
};
