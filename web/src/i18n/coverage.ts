// Strings for the pair-coverage grid and the "not checked" section of the doctor sheet.
import type { Lang } from '../i18n';
import type { PairCounts, PairState } from '../pairMatrix';
import type { ClashType } from '../types';

export interface CoverageStrings {
  summary: (c: PairCounts) => string;
  state: Record<PairState, string>;
  refusedState: string;
  clashType: Record<ClashType, string>;
  caption: string;
  tableLabel: string;
  noDataFor: (names: string) => string;
  refusedFor: (names: string) => string;
  uncheckedNotice: (limited: number, total: number) => string;
  sheetHeading: string;
  sheetIntro: string;
}

const en: CoverageStrings = {
  summary: (c) =>
    `${c.total} ${c.total === 1 ? 'pair' : 'pairs'}: ${c.clash} clash, ${c.none} no clash in our data, ${c.limited} could not be checked`,
  state: {
    major: 'Major clash',
    moderate: 'Moderate clash',
    none: 'No clash in our data',
    limited: 'Not enough data: ask a pharmacist',
  },
  refusedState: 'High-risk medicine: ask a pharmacist',
  clashType: {
    duplicate_ingredient: 'same ingredient twice',
    same_class: 'same drug class',
    enzyme_clash: 'liver enzyme',
    direct_interaction: 'direct interaction',
    blocked_escape: 'blocked clearance route',
    food_interaction: 'food interaction',
    spacing: 'space the doses apart',
  },
  caption:
    'Medicine pairs only. “No clash in our data” is not proof of safety. Pairs with missing interaction data or high-risk medicines (where swaps are refused) are marked so you ask a pharmacist.',
  tableLabel: 'Medicine pair results',
  noDataFor: (names) => `No data for: ${names}`,
  refusedFor: (names) => `High-risk medicine: ${names}`,
  uncheckedNotice: (limited, total) =>
    `${limited} of ${total} ${total === 1 ? 'pair' : 'pairs'} could not be checked (not enough data or high-risk medicine) — ask a pharmacist.`,
  sheetHeading: 'Pairs we could not check',
  sheetIntro: 'MedClash could not fully check these pairs (missing data or high-risk medicine). Please check them.',
};

const hi: CoverageStrings = {
  summary: (c) =>
    `${c.total} ${c.total === 1 ? 'जोड़ा' : 'जोड़े'}: ${c.clash} में टकराव, ${c.none} के लिए हमारे डेटा में कोई टकराव नहीं, ${c.limited} की पूरी जाँच नहीं हो सकी`,
  state: {
    major: 'गंभीर टकराव',
    moderate: 'मध्यम टकराव',
    none: 'हमारे डेटा में कोई टकराव नहीं',
    limited: 'पर्याप्त डेटा नहीं: फार्मासिस्ट से पूछें',
  },
  refusedState: 'उच्च-जोखिम दवा: फार्मासिस्ट से पूछें',
  clashType: {
    duplicate_ingredient: 'एक ही घटक दो बार',
    same_class: 'एक ही दवा वर्ग',
    enzyme_clash: 'लिवर एंजाइम',
    direct_interaction: 'सीधा दवा टकराव',
    blocked_escape: 'निकासी का रास्ता बंद',
    food_interaction: 'खाने-पीने से टकराव',
    spacing: 'खुराक के बीच अंतर रखें',
  },
  caption:
    'केवल दवा के जोड़े। “हमारे डेटा में कोई टकराव नहीं” जोखिम न होने का सबूत नहीं है। जिन जोड़ों का डेटा कम है या जिनमें उच्च-जोखिम दवाएँ हैं (बदलाव अस्वीकृत), उन्हें अलग दिखाया गया है ताकि आप फार्मासिस्ट से पूछें।',
  tableLabel: 'दवा जोड़ों के नतीजे',
  noDataFor: (names) => `इनका डेटा नहीं: ${names}`,
  refusedFor: (names) => `उच्च-जोखिम दवा: ${names}`,
  uncheckedNotice: (limited, total) =>
    `${total} में से ${limited} ${limited === 1 ? 'जोड़े' : 'जोड़ों'} की पूरी जाँच नहीं हो सकी (डेटा कम है या उच्च-जोखिम दवा है) — फार्मासिस्ट से पूछें।`,
  sheetHeading: 'जिन जोड़ों की हम जाँच नहीं कर सके',
  sheetIntro: 'MedClash इन जोड़ों की पूरी जाँच नहीं कर सका (डेटा की कमी या उच्च-जोखिम दवा)। कृपया इन्हें जाँचें।',
};

const te: CoverageStrings = {
  summary: (c) =>
    `${c.total} ${c.total === 1 ? 'జత' : 'జతలు'}: ${c.clash} ఘర్షణ, ${c.none} — మా డేటాలో ఘర్షణ లేదు, ${c.limited} — పూర్తిగా తనిఖీ చేయలేకపోయాం`,
  state: {
    major: 'తీవ్రమైన ఘర్షణ',
    moderate: 'మధ్యస్థ ఘర్షణ',
    none: 'మా డేటాలో ఘర్షణ లేదు',
    limited: 'తగినంత డేటా లేదు: ఫార్మసిస్ట్‌ను అడగండి',
  },
  refusedState: 'అధిక ప్రమాద మందు: ఫార్మసిస్ట్‌ను అడగండి',
  clashType: {
    duplicate_ingredient: 'ఒకే పదార్థం రెండుసార్లు',
    same_class: 'ఒకే రకం మందులు',
    enzyme_clash: 'కాలేయ ఎంజైమ్',
    direct_interaction: 'నేరుగా మందుల ఘర్షణ',
    blocked_escape: 'బయటకు పోయే మార్గం మూసుకుపోయింది',
    food_interaction: 'ఆహారంతో ఘర్షణ',
    spacing: 'మోతాదుల మధ్య వ్యవధి ఉంచండి',
  },
  caption:
    'మందుల జతలు మాత్రమే. “మా డేటాలో ఘర్షణ లేదు” అంటే ప్రమాదం లేదని రుజువు కాదు. డేటా లేని లేదా అధిక ప్రమాద మందులు (మార్పు నిరాకరించినవి) ఉన్న జతలను ప్రత్యేకంగా చూపాం — ఫార్మసిస్ట్‌ను అడగండి.',
  tableLabel: 'మందుల జతల ఫలితాలు',
  noDataFor: (names) => `వీటికి డేటా లేదు: ${names}`,
  refusedFor: (names) => `అధిక ప్రమాద మందు: ${names}`,
  uncheckedNotice: (limited, total) =>
    `${total} జతలలో ${limited} ${limited === 1 ? 'జతను' : 'జతలను'} పూర్తిగా తనిఖీ చేయలేకపోయాం (డేటా తక్కువగా ఉంది లేదా అధిక ప్రమాద మందు ఉంది) — ఫార్మసిస్ట్‌ను అడగండి.`,
  sheetHeading: 'మేము తనిఖీ చేయలేకపోయిన జతలు',
  sheetIntro: 'ఈ జతలను MedClash పూర్తిగా తనిఖీ చేయలేకపోయింది (డేటా లోపం లేదా అధిక ప్రమాద మందు). దయచేసి వీటిని తనిఖీ చేయండి.',
};

export const COVERAGE_STRINGS: Record<Lang, CoverageStrings> = { en, hi, te };
