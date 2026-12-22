// Strings for the pair-coverage grid and the "not checked" section of the doctor sheet.
import type { Lang } from '../i18n';
import type { PairCounts, PairState } from '../pairMatrix';
import type { ClashType } from '../types';

export interface CoverageStrings {
  summary: (c: PairCounts) => string;
  state: Record<PairState, string>;
  clashType: Record<ClashType, string>;
  caption: string;
  tableLabel: string;
  noDataFor: (names: string) => string;
  sheetHeading: string;
  sheetIntro: string;
}

const en: CoverageStrings = {
  summary: (c) =>
    `${c.total} ${c.total === 1 ? 'pair' : 'pairs'}: ${c.clash} clash, ${c.none} no clash in our data, ${c.limited} not enough data`,
  state: {
    major: 'Major clash',
    moderate: 'Moderate clash',
    none: 'No clash in our data',
    limited: 'Not enough data: ask a pharmacist',
  },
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
    'Medicine pairs only. “No clash in our data” is not proof of safety. “Not enough data” means our graph has no interaction data for an ingredient, so it could not be checked properly.',
  tableLabel: 'Medicine pair results',
  noDataFor: (names) => `No data for: ${names}`,
  sheetHeading: 'Pairs we could not check',
  sheetIntro: 'MedClash does not have enough data for these pairs. Please check them.',
};

const hi: CoverageStrings = {
  summary: (c) =>
    `${c.total} जोड़े: ${c.clash} में टकराव, ${c.none} में हमारे डेटा में कोई टकराव नहीं, ${c.limited} के लिए पर्याप्त डेटा नहीं`,
  state: {
    major: 'गंभीर टकराव',
    moderate: 'मध्यम टकराव',
    none: 'हमारे डेटा में कोई टकराव नहीं',
    limited: 'पर्याप्त डेटा नहीं: फार्मासिस्ट से पूछें',
  },
  clashType: {
    duplicate_ingredient: 'एक ही घटक दो बार',
    same_class: 'एक ही दवा वर्ग',
    enzyme_clash: 'लिवर एंज़ाइम',
    direct_interaction: 'सीधी परस्पर क्रिया',
    blocked_escape: 'निकासी का रास्ता बंद',
    food_interaction: 'भोजन से परस्पर क्रिया',
    spacing: 'खुराक के बीच अंतर रखें',
  },
  caption:
    'केवल दवा के जोड़े। “हमारे डेटा में कोई टकराव नहीं” सुरक्षा का प्रमाण नहीं है। “पर्याप्त डेटा नहीं” का अर्थ है कि किसी घटक का परस्पर क्रिया डेटा हमारे पास नहीं है, इसलिए ठीक से जाँच नहीं हो सकी।',
  tableLabel: 'दवा जोड़ों के नतीजे',
  noDataFor: (names) => `इनका डेटा नहीं: ${names}`,
  sheetHeading: 'जिन जोड़ों की हम जाँच नहीं कर सके',
  sheetIntro: 'इन जोड़ों के लिए MedClash के पास पर्याप्त डेटा नहीं है। कृपया इन्हें जाँचें।',
};

const te: CoverageStrings = {
  summary: (c) =>
    `${c.total} జతలు: ${c.clash} లో ఘర్షణ, ${c.none} లో మా డేటాలో ఘర్షణ లేదు, ${c.limited} కి తగినంత డేటా లేదు`,
  state: {
    major: 'తీవ్రమైన ఘర్షణ',
    moderate: 'మధ్యస్థ ఘర్షణ',
    none: 'మా డేటాలో ఘర్షణ లేదు',
    limited: 'తగినంత డేటా లేదు: ఫార్మసిస్ట్‌ను అడగండి',
  },
  clashType: {
    duplicate_ingredient: 'ఒకే పదార్థం రెండుసార్లు',
    same_class: 'ఒకే ఔషధ తరగతి',
    enzyme_clash: 'కాలేయ ఎంజైమ్',
    direct_interaction: 'ప్రత్యక్ష పరస్పర చర్య',
    blocked_escape: 'బయటకు పోయే మార్గం మూసుకుపోవడం',
    food_interaction: 'ఆహారంతో పరస్పర చర్య',
    spacing: 'మోతాదుల మధ్య విరామం ఉంచండి',
  },
  caption:
    'మందుల జతలు మాత్రమే. “మా డేటాలో ఘర్షణ లేదు” అనేది భద్రతకు రుజువు కాదు. “తగినంత డేటా లేదు” అంటే ఒక పదార్థానికి పరస్పర చర్య డేటా మా వద్ద లేదు, కాబట్టి సరిగ్గా తనిఖీ చేయలేకపోయాం.',
  tableLabel: 'మందుల జతల ఫలితాలు',
  noDataFor: (names) => `వీటికి డేటా లేదు: ${names}`,
  sheetHeading: 'మేము తనిఖీ చేయలేకపోయిన జతలు',
  sheetIntro: 'ఈ జతలకు MedClash వద్ద తగినంత డేటా లేదు. దయచేసి వీటిని తనిఖీ చేయండి.',
};

export const COVERAGE_STRINGS: Record<Lang, CoverageStrings> = { en, hi, te };
