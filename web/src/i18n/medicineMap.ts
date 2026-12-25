// Plain-language strings for the Medicine map tab (en / hi / te). Raw graph names stay in "Under the hood".
import type { Lang } from '../i18n';

type Pair = (a: string, b: string) => string;

export interface MapStrings {
  title: string;
  hint: string;
  reset: string;
  legendLabel: string;
  canvasLabel: string;
  empty: string;
  loading: string;
  types: Record<string, string>;
  relLabel: Record<string, string>;
  sentence: Record<string, Pair>;
  fallbackSentence: Pair;
  sharedBanner: (ingredient: string, medicines: string[]) => string;
  sharedTag: (count: number) => string;
  listTitle: (count: number) => string;
  expanded: (type: string, name: string, added: number) => string;
  noLabelsNote: string;
  underHood: string;
  rawCounts: (nodes: number, edges: number) => string;
  // Added at end for MC-LOOK-B clean merge
  twoMedOneIng: (count: number) => string;
  whyClashHead: string;
  whyIntro: string;
  aiAndGraphAgree: string;
  graphProved: string;
  aiOnlyFlag: string;
  needsPharmacistTitle: string;
  needsPharmacistBody: (gapCount: number) => string;
  seeSourceBtn: (label: string) => string;
  noClashRight: string;
  noClashRightBody: string;
}

function joinList(items: string[], and: string): string {
  if (items.length < 2) return items.join('');
  return `${items.slice(0, -1).join(', ')} ${and} ${items[items.length - 1]}`;
}

const EN: MapStrings = {
  title: 'How your medicines connect',
  hint: 'Tap any item to see what else it connects to.',
  reset: 'Start over',
  legendLabel: 'What the colours mean',
  canvasLabel: 'Map of how the medicines in this cabinet connect. Tap an item to open its connections.',
  empty: 'Add medicines, or pick Grandpa, Mom or Dad, to see how they connect.',
  loading: 'Loading the medicine map…',
  types: {
    Brand: 'Medicine',
    Ingredient: 'Ingredient',
    Enzyme: 'Body enzyme',
    Food: 'Food',
    Meal: 'Meal',
    DrugClass: 'Medicine type',
    Condition: 'Health condition',
    Person: 'Person',
  },
  relLabel: {
    HAS: 'has',
    SPACE_APART: 'keep apart',
    CONTAINS: 'contains',
    IN_CLASS: 'is a type of',
    METABOLIZED_BY: 'processed by',
    INHIBITS: 'slows',
    INDUCES: 'speeds up',
    INTERACTS_WITH: 'clashes with',
    TAKES: 'takes',
    USED_FOR: 'used for',
  },
  sentence: {
    HAS: (a, b) => `${a} has ${b}.`,
    SPACE_APART: (a, b) => `Keep ${a} and ${b} apart.`,
    CONTAINS: (a, b) => `${a} contains ${b}.`,
    IN_CLASS: (a, b) => `${a} is a type of ${b}.`,
    METABOLIZED_BY: (a, b) => `${a} is processed by ${b}.`,
    INHIBITS: (a, b) => `${a} slows down ${b}.`,
    INDUCES: (a, b) => `${a} speeds up ${b}.`,
    INTERACTS_WITH: (a, b) => `${a} clashes with ${b}.`,
    TAKES: (a, b) => `${a} takes ${b}.`,
    USED_FOR: (a, b) => `${a} is used for ${b}.`,
  },
  fallbackSentence: (a, b) => `${a} is linked to ${b}.`,
  sharedBanner: (ing, meds) =>
    `${joinList(meds, 'and')} ${meds.length > 2 ? 'all' : 'both'} contain ${ing}: the same ingredient more than once.`,
  sharedTag: (n) => `in ${n} medicines`,
  listTitle: (n) => `Read the ${n} connections as sentences`,
  expanded: (type, name, added) =>
    added > 0
      ? `Opened ${name} (${type}): added ${added} connected ${added === 1 ? 'item' : 'items'}.`
      : `Opened ${name} (${type}): everything it connects to is already shown.`,
  noLabelsNote: 'On a small screen the lines carry no words. Read the sentences below.',
  underHood: 'Under the hood',
  rawCounts: (n, e) => `${n} graph nodes, ${e} edges. Raw relationship names: CONTAINS, IN_CLASS, METABOLIZED_BY, INHIBITS, INDUCES, INTERACTS_WITH.`,
  twoMedOneIng: (n) => (n === 2 ? 'Two medicines, one ingredient' : `${n} medicines, one ingredient`),
  whyClashHead: 'How the clash happens',
  whyIntro: 'We ask AI, then check its answer against a medicine graph you can follow yourself.',
  aiAndGraphAgree: 'A recorded AI answer agrees with the graph',
  graphProved: 'Shown in the medicine graph',
  aiOnlyFlag: 'Flagged by AI — ask a pharmacist',
  needsPharmacistTitle: 'Some pairs need a pharmacist',
  needsPharmacistBody: (n) =>
    n > 0
      ? `${n} ${n === 1 ? 'pair does' : 'pairs do'} not have enough data in our graph — ask a pharmacist.`
      : "We list every pair we don't have enough data for.",
  seeSourceBtn: (label) => (label ? `See the ${label}` : 'See the FDA source'),
  noClashRight: 'No clash found in our graph',
  noClashRightBody: 'Our graph does not cover every pair — always confirm with a pharmacist or doctor.',
};

const HI: MapStrings = {
  title: 'आपकी दवाइयाँ आपस में कैसे जुड़ी हैं',
  hint: 'किसी भी चीज़ को छुएँ और देखें कि वह और किससे जुड़ी है।',
  reset: 'फिर से शुरू करें',
  legendLabel: 'रंगों का मतलब',
  canvasLabel: 'इस अलमारी की दवाइयाँ आपस में कैसे जुड़ी हैं, इसका नक्शा। जुड़ाव खोलने के लिए किसी चीज़ को छुएँ।',
  empty: 'दवाइयाँ जोड़ें, या दादा, माँ या पापा को चुनें, ताकि जुड़ाव दिखे।',
  loading: 'दवा नक्शा खुल रहा है…',
  types: {
    Brand: 'दवा',
    Ingredient: 'सक्रिय तत्व',
    Enzyme: 'शरीर का एंज़ाइम',
    Food: 'खाना',
    Meal: 'खाना',
    DrugClass: 'दवा का प्रकार',
    Condition: 'बीमारी',
    Person: 'व्यक्ति',
  },
  relLabel: {
    HAS: 'इसमें है',
    SPACE_APART: 'अंतर रखें',
    CONTAINS: 'इसमें है',
    IN_CLASS: 'इस प्रकार की है',
    METABOLIZED_BY: 'इससे प्रोसेस होती है',
    INHIBITS: 'धीमा करता है',
    INDUCES: 'तेज़ करता है',
    INTERACTS_WITH: 'से टकराती है',
    TAKES: 'लेते हैं',
    USED_FOR: 'के काम आती है',
  },
  sentence: {
    HAS: (a, b) => `${a} में ${b} है।`,
    SPACE_APART: (a, b) => `${a} और ${b} के बीच अंतर रखें।`,
    CONTAINS: (a, b) => `${a} में ${b} है।`,
    IN_CLASS: (a, b) => `${a}, ${b} प्रकार की है।`,
    METABOLIZED_BY: (a, b) => `${a} शरीर में ${b} से प्रोसेस होती है।`,
    INHIBITS: (a, b) => `${a} ${b} को धीमा करता है।`,
    INDUCES: (a, b) => `${a} ${b} को तेज़ करता है।`,
    INTERACTS_WITH: (a, b) => `${a} और ${b} आपस में टकराते हैं।`,
    TAKES: (a, b) => `${a} ${b} लेते हैं।`,
    USED_FOR: (a, b) => `${a} ${b} के काम आती है।`,
  },
  fallbackSentence: (a, b) => `${a} का ${b} से संबंध है।`,
  sharedBanner: (ing, meds) =>
    `${joinList(meds, 'और')} ${meds.length > 2 ? 'सभी' : 'दोनों'} में ${ing} है: एक ही तत्व एक से ज़्यादा बार।`,
  sharedTag: (n) => `${n} दवाओं में`,
  listTitle: (n) => `${n} जुड़ाव वाक्यों में पढ़ें`,
  expanded: (type, name, added) =>
    added > 0
      ? `${name} (${type}) खोला: ${added} और जुड़ी चीज़ें जोड़ीं।`
      : `${name} (${type}) खोला: इससे जुड़ी हर चीज़ पहले से दिख रही है।`,
  noLabelsNote: 'छोटी स्क्रीन पर रेखाओं पर शब्द नहीं हैं। नीचे के वाक्य पढ़ें।',
  underHood: 'तकनीकी जानकारी',
  rawCounts: (n, e) => `${n} ग्राफ़ नोड, ${e} कड़ियाँ। मूल संबंध नाम: CONTAINS, IN_CLASS, METABOLIZED_BY, INHIBITS, INDUCES, INTERACTS_WITH।`,
  twoMedOneIng: (n) => (n === 2 ? 'दो दवाइयाँ, एक ही घटक' : `${n} दवाइयाँ, एक ही घटक`),
  whyClashHead: 'ये दवाइयाँ क्यों टकराती हैं',
  whyIntro: 'हम AI से पूछते हैं, फिर उसके जवाब की जाँच एक ऐसे दवा-ग्राफ़ से करते हैं जिसे आप खुद देख सकते हैं।',
  aiAndGraphAgree: 'एक रिकॉर्ड किया गया AI उत्तर ग्राफ़ से सहमत है',
  graphProved: 'दवा-ग्राफ़ में मिला',
  aiOnlyFlag: 'AI ने बताया — फार्मासिस्ट से पूछें',
  needsPharmacistTitle: 'कुछ जोड़ियों के लिए फार्मासिस्ट से पूछें',
  needsPharmacistBody: (n) =>
    n > 0
      ? `${n} जोड़ियों के लिए हमारे ग्राफ़ में पूरा डेटा नहीं है — फार्मासिस्ट से पूछें।`
      : 'जिन जोड़ियों का पूरा डेटा हमारे पास नहीं है, हम उनकी सूची दिखाते हैं।',
  seeSourceBtn: (label) => (label ? `${label} स्रोत देखें` : 'लेबल स्रोत देखें'),
  noClashRight: 'हमारे ग्राफ़ में कोई टकराव नहीं मिला',
  noClashRightBody: 'हमारा डेटा हर जोड़ी को नहीं कवर करता — हमेशा फार्मासिस्ट या डॉक्टर से पक्का करें।',
};

const TE: MapStrings = {
  title: 'మీ మందులు ఒకదానితో ఒకటి ఎలా కలుస్తాయి',
  hint: 'ఏదైనా ఒకదాన్ని తాకితే అది ఇంకా దేనితో కలిసి ఉందో కనిపిస్తుంది.',
  reset: 'మళ్లీ మొదలుపెట్టు',
  legendLabel: 'రంగుల అర్థం',
  canvasLabel: 'ఈ అల్మారాలోని మందులు ఎలా కలుస్తాయో చూపే మ్యాప్. కనెక్షన్లు చూడటానికి ఒకదాన్ని తాకండి.',
  empty: 'మందులు జోడించండి, లేదా తాత, అమ్మ లేదా నాన్నను ఎంచుకోండి.',
  loading: 'మందుల మ్యాప్ తెరుస్తున్నాం…',
  types: {
    Brand: 'మందు',
    Ingredient: 'క్రియాశీల పదార్థం',
    Enzyme: 'శరీరంలోని ఎంజైమ్',
    Food: 'ఆహారం',
    Meal: 'భోజనం',
    DrugClass: 'మందు రకం',
    Condition: 'ఆరోగ్య సమస్య',
    Person: 'వ్యక్తి',
  },
  relLabel: {
    HAS: 'ఇందులో ఉంది',
    SPACE_APART: 'వ్యవధి ఉంచండి',
    CONTAINS: 'ఇందులో ఉంది',
    IN_CLASS: 'ఈ రకం',
    METABOLIZED_BY: 'దీనితో ప్రాసెస్',
    INHIBITS: 'నెమ్మదింపు',
    INDUCES: 'వేగవంతం',
    INTERACTS_WITH: 'తో ఘర్షణ',
    TAKES: 'తీసుకుంటారు',
    USED_FOR: 'కోసం వాడతారు',
  },
  sentence: {
    HAS: (a, b) => `${a} లో ${b} ఉంది.`,
    SPACE_APART: (a, b) => `${a}, ${b} మధ్య వ్యవధి ఉంచండి.`,
    CONTAINS: (a, b) => `${a} లో ${b} ఉంది.`,
    IN_CLASS: (a, b) => `${a} ఒక ${b} రకం.`,
    METABOLIZED_BY: (a, b) => `${a} శరీరంలో ${b} ద్వారా ప్రాసెస్ అవుతుంది.`,
    INHIBITS: (a, b) => `${a} ${b} ను నెమ్మదింపజేస్తుంది.`,
    INDUCES: (a, b) => `${a} ${b} ను వేగవంతం చేస్తుంది.`,
    INTERACTS_WITH: (a, b) => `${a} మరియు ${b} ఒకదానితో ఒకటి ఘర్షణ పడతాయి.`,
    TAKES: (a, b) => `${a} ${b} తీసుకుంటారు.`,
    USED_FOR: (a, b) => `${a} ${b} కోసం వాడతారు.`,
  },
  fallbackSentence: (a, b) => `${a} కు ${b} తో సంబంధం ఉంది.`,
  sharedBanner: (ing, meds) =>
    `${joinList(meds, 'మరియు')} ${meds.length > 2 ? 'అన్నింటిలోనూ' : 'రెండింటిలోనూ'} ${ing} ఉంది: ఒకే పదార్థం ఒకటి కంటే ఎక్కువసార్లు.`,
  sharedTag: (n) => `${n} మందుల్లో`,
  listTitle: (n) => `${n} కనెక్షన్లను వాక్యాల్లో చదవండి`,
  expanded: (type, name, added) =>
    added > 0
      ? `${name} (${type}) తెరిచాం: ${added} కొత్త అనుబంధాలు జోడించాం.`
      : `${name} (${type}) తెరిచాం: దీనితో కలిసినవన్నీ ఇప్పటికే కనిపిస్తున్నాయి.`,
  noLabelsNote: 'చిన్న స్క్రీన్‌లో గీతలపై పదాలు ఉండవు. కింది వాక్యాలు చదవండి.',
  underHood: 'సాంకేతిక వివరాలు',
  rawCounts: (n, e) => `${n} గ్రాఫ్ నోడ్‌లు, ${e} ఎడ్జ్‌లు. అసలు సంబంధాల పేర్లు: CONTAINS, IN_CLASS, METABOLIZED_BY, INHIBITS, INDUCES, INTERACTS_WITH.`,
  twoMedOneIng: (n) => (n === 2 ? 'రెండు మందులు, ఒకే పదార్థం' : `${n} మందులు, ఒకే పదార్థం`),
  whyClashHead: 'ఈ మందులు ఎందుకు ఘర్షణ పడతాయి',
  whyIntro: 'మేము AI ని అడిగి, దాని సమాధానాన్ని మీరే అనుసరించగలిగే మందుల గ్రాఫ్‌తో తనిఖీ చేస్తాం.',
  aiAndGraphAgree: 'రికార్డ్ చేసిన AI సమాధానం గ్రాఫ్‌తో ఏకీభవిస్తుంది',
  graphProved: 'మందుల గ్రాఫ్‌లో కనిపించింది',
  aiOnlyFlag: 'AI సూచించింది — ఫార్మసిస్ట్‌ను అడగండి',
  needsPharmacistTitle: 'కొన్ని జతలకు ఫార్మసిస్ట్ అవసరం',
  needsPharmacistBody: (n) =>
    n > 0
      ? `${n} జతలకు మా గ్రాఫ్‌లో తగినంత డేటా లేదు — ఫార్మసిస్ట్‌ను అడగండి.`
      : 'మా వద్ద తగినంత డేటా లేని ప్రతి జతను మేము స్పష్టంగా చూపుతాం.',
  seeSourceBtn: (label) => (label ? `${label} ఆధారం చూడండి` : 'లేబుల్ ఆధారం చూడండి'),
  noClashRight: 'మా గ్రాఫ్‌లో ఘర్షణ కనబడలేదు',
  noClashRightBody: 'మా డేటా ప్రతి జతను కవర్ చేయదు — ఎప్పుడూ ఫార్మసిస్ట్ లేదా డాక్టర్‌తో నిర్ధారించుకోండి.',
};

export const MAP_STRINGS: Record<Lang, MapStrings> = { en: EN, hi: HI, te: TE };

/** One plain sentence for an edge, e.g. "Dolo 650 contains Paracetamol." */
export function edgeSentence(s: MapStrings, rel: string, a: string, b: string): string {
  return (s.sentence[rel] ?? s.fallbackSentence)(a, b);
}
