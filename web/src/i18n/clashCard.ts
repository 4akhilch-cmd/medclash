// Plain-language strings for the clash cards, the dose bar and the "why" diagram (English, Hindi, Telugu).
import type { Lang } from '../i18n';

export interface ClashCardStrings {
  firstShownAbove: string;
  listHeading: (warnings: number, combinations: number) => string;
  whatToDo: string;
  actDuplicate: string;
  actTogether: string;
  actFood: (food: string) => string;
  actSpacing: (hours: number) => string;
  leadDuplicate: (ingredient: string) => string;
  leadSameClass: (drugClass: string) => string;
  leadEnzyme: (modifier: string, substrate: string) => string;
  leadBlocked: (substrate: string) => string;
  leadBlockedActivation: (substrate: string) => string;
  also: string;
  perDay: (mg: string) => string;
  perCombinedDose: (mg: string) => string;
  fromBoth: (ingredient: string) => string;
  oneOfEach: (ingredient: string) => string;
  doseBreakdown: (math: string) => string;
  adultLimit: (mg: string) => string;
  overLimit: (mg: string) => string;
  atLimit: string;
  withinLimit: string;
  dailyUnknown: string;
  why: string;
  playSteps: string;
  stopSteps: string;
  stepCaption: (step: number, total: number, sentence: string) => string;
  linkSentence: (from: string, verb: string, to: string) => string;
  nodeKinds: Record<string, string>;
  verbs: Record<string, string>;
  sourceTitles: { fda: string; dailymed: string };
}

const en: ClashCardStrings = {
  firstShownAbove: 'The first one is the warning above, so it is not repeated here.',
  listHeading: (w, c) =>
    `${c} ${c === 1 ? 'combination' : 'combinations'} to ask about${w > c ? ` (${w} warnings in total)` : ''}`,
  whatToDo: 'What to do',
  actDuplicate: "Don't take both until you've asked a pharmacist or doctor.",
  actTogether:
    "Ask a pharmacist or doctor about taking these together. Don't stop a prescribed medicine on your own.",
  actFood: (food) =>
    `Ask a pharmacist or doctor about ${food} with this medicine. Don't stop a prescribed medicine on your own.`,
  actSpacing: (h) =>
    `Keep them at least ${h} ${h === 1 ? 'hour' : 'hours'} apart, and confirm the timing with a pharmacist or doctor.`,
  leadDuplicate: (ing) => `Both contain ${ing}, so it is easy to take a double dose without noticing.`,
  leadSameClass: (cls) => `Both are ${cls} medicines, so their side effects can add up.`,
  leadEnzyme: (mod, sub) => `${mod} can change how much ${sub} is in the body.`,
  leadBlocked: (sub) =>
    `${sub} may build up in the body: every way of clearing it in our data is blocked by something in this cabinet.`,
  leadBlockedActivation: (sub) =>
    `${sub} may not be turned into its active form, so it may not work: every enzyme that activates it in our data is blocked by something in this cabinet.`,
  also: 'Also',
  perDay: (mg) => `${mg} mg a day`,
  perCombinedDose: (mg) => `${mg} mg in one go`,
  fromBoth: (ing) => `of ${ing}, adding both medicines at the listed doses`,
  oneOfEach: (ing) => `of ${ing}, if one of each is taken together`,
  doseBreakdown: (math) => `How it adds up: ${math}`,
  adultLimit: (mg) => `Adult limit: ${mg} mg a day`,
  overLimit: (mg) => `${mg} mg over the limit`,
  atLimit: 'At the limit, and it is the same ingredient twice',
  withinLimit: 'Under the limit, but it is the same ingredient twice',
  dailyUnknown: 'Daily total unknown: no doses entered',
  why: 'Why this clash?',
  playSteps: 'Show step by step',
  stopSteps: 'Stop',
  stepCaption: (i, n, s) => `Step ${i} of ${n}: ${s}`,
  linkSentence: (from, verb, to) => `${from} ${verb} ${to}`,
  nodeKinds: {
    Brand: 'Medicine',
    Ingredient: 'Ingredient',
    Enzyme: 'Body enzyme',
    DrugClass: 'Medicine type',
    Meal: 'Meal',
    Food: 'Food or drink',
  },
  verbs: {
    HAS: 'has',
    CONTAINS: 'contains',
    INTERACTS_WITH: 'interacts with',
    METABOLIZED_BY: 'is processed by',
    INHIBITS: 'blocks',
    INDUCES: 'speeds up',
    IN_CLASS: 'is a type of',
    SPACE_APART: 'keep apart from',
  },
  sourceTitles: { fda: 'FDA (US drug regulator)', dailymed: 'DailyMed drug label (US NIH)' },
};

const hi: ClashCardStrings = {
  firstShownAbove: 'पहला वही चेतावनी है जो ऊपर है, इसलिए उसे यहाँ दोहराया नहीं गया।',
  listHeading: (w, c) =>
    `${c} ${c === 1 ? 'मामला जिसके' : 'मामले जिनके'} बारे में पूछना चाहिए${w > c ? ` (कुल ${w} चेतावनियाँ)` : ''}`,
  whatToDo: 'क्या करें',
  actDuplicate: 'फार्मासिस्ट या डॉक्टर से पूछे बिना दोनों साथ न लें।',
  actTogether:
    'इन्हें साथ लेने के बारे में फार्मासिस्ट या डॉक्टर से पूछें। डॉक्टर की लिखी दवा अपने आप बंद न करें।',
  actFood: (food) =>
    `इस दवा के साथ ${food} के बारे में फार्मासिस्ट या डॉक्टर से पूछें। डॉक्टर की लिखी दवा अपने आप बंद न करें।`,
  actSpacing: (h) => `दोनों के बीच कम से कम ${h} घंटे का अंतर रखें और समय फार्मासिस्ट या डॉक्टर से पक्का करें।`,
  leadDuplicate: (ing) => `दोनों में ${ing} है, इसलिए अनजाने में दोहरी खुराक हो सकती है।`,
  leadSameClass: (cls) => `दोनों ${cls} तरह की दवाएँ हैं, इसलिए इनके साइड इफ़ेक्ट बढ़ सकते हैं।`,
  leadEnzyme: (mod, sub) => `${mod} से शरीर में ${sub} की मात्रा बदल सकती है।`,
  leadBlocked: (sub) =>
    `${sub} शरीर में जमा हो सकती है: हमारे डेटा में इसे निकालने के सभी रास्ते इस अलमारी की किसी चीज़ से बंद हैं।`,
  leadBlockedActivation: (sub) =>
    `${sub} अपने सक्रिय रूप में नहीं बदल पाएगी, इसलिए यह काम नहीं कर सकती: हमारे डेटा में इसे सक्रिय करने वाले सभी एंजाइम इस अलमारी की किसी चीज़ से बंद हैं।`,
  also: 'साथ ही',
  perDay: (mg) => `${mg} mg रोज़`,
  perCombinedDose: (mg) => `एक बार में ${mg} mg`,
  fromBoth: (ing) => `${ing}, दर्ज खुराक पर दोनों दवाओं को जोड़कर`,
  oneOfEach: (ing) => `${ing}, अगर दोनों की एक-एक खुराक साथ ली जाए`,
  doseBreakdown: (math) => `कुल हिसाब: ${math}`,
  adultLimit: (mg) => `बड़ों की सीमा: ${mg} mg रोज़`,
  overLimit: (mg) => `सीमा से ${mg} mg ज़्यादा`,
  atLimit: 'सीमा पर है, और एक ही घटक दो बार है',
  withinLimit: 'सीमा से कम, पर एक ही घटक दो बार',
  dailyUnknown: 'पूरे दिन की कुल मात्रा पता नहीं: खुराक दर्ज नहीं है',
  why: 'यह टकराव क्यों?',
  playSteps: 'एक-एक कदम देखें',
  stopSteps: 'रोकें',
  stepCaption: (i, n, s) => `कदम ${i}/${n}: ${s}`,
  linkSentence: (from, verb, to) => `${from} → ${verb} → ${to}`,
  nodeKinds: {
    Brand: 'दवा',
    Ingredient: 'घटक',
    Enzyme: 'शरीर का एंजाइम',
    DrugClass: 'दवा का वर्ग',
    Meal: 'खाना',
    Food: 'खाना या पीना',
  },
  verbs: {
    HAS: 'इसमें है',
    CONTAINS: 'इसमें है',
    INTERACTS_WITH: 'आपसी टकराव',
    METABOLIZED_BY: 'इससे प्रोसेस होती है',
    INHIBITS: 'रोकता है',
    INDUCES: 'तेज़ करता है',
    IN_CLASS: 'इस वर्ग की दवा है',
    SPACE_APART: 'अंतर रखें',
  },
  sourceTitles: { fda: 'FDA (अमेरिकी दवा एजेंसी)', dailymed: 'DailyMed दवा लेबल (US NIH)' },
};

const te: ClashCardStrings = {
  firstShownAbove: 'మొదటిది పైన ఉన్న హెచ్చరికే, అందుకే దాన్ని ఇక్కడ మళ్లీ చూపలేదు.',
  listHeading: (w, c) =>
    `అడగాల్సిన ${c} ${c === 1 ? 'కలయిక' : 'కలయికలు'}${w > c ? ` (మొత్తం ${w} హెచ్చరికలు)` : ''}`,
  whatToDo: 'ఏం చేయాలి',
  actDuplicate: 'ఫార్మసిస్ట్ లేదా డాక్టర్‌ను అడగకుండా రెండూ కలిపి తీసుకోకండి.',
  actTogether:
    'వీటిని కలిపి తీసుకోవడం గురించి ఫార్మసిస్ట్ లేదా డాక్టర్‌ను అడగండి. డాక్టర్ రాసిన మందును మీ అంతట మీరు ఆపకండి.',
  actFood: (food) =>
    `ఈ మందుతో ${food} గురించి ఫార్మసిస్ట్ లేదా డాక్టర్‌ను అడగండి. డాక్టర్ రాసిన మందును మీ అంతట మీరు ఆపకండి.`,
  actSpacing: (h) =>
    `రెండింటి మధ్య కనీసం ${h} ${h === 1 ? 'గంట' : 'గంటల'} వ్యవధి ఉంచండి, సమయాన్ని ఫార్మసిస్ట్ లేదా డాక్టర్‌తో నిర్ధారించుకోండి.`,
  leadDuplicate: (ing) => `రెండింటిలోనూ ${ing} ఉంది, కాబట్టి తెలియకుండానే రెట్టింపు మోతాదు కావచ్చు.`,
  leadSameClass: (cls) => `రెండూ ${cls} రకం మందులు, కాబట్టి వాటి సైడ్ ఎఫెక్ట్స్ కలిసి పెరగవచ్చు.`,
  leadEnzyme: (mod, sub) => `${mod} వల్ల శరీరంలో ${sub} పరిమాణం మారవచ్చు.`,
  leadBlocked: (sub) =>
    `${sub} శరీరంలో పేరుకుపోవచ్చు: మా డేటాలో దాన్ని బయటకు పంపే మార్గాలన్నీ ఈ పెట్టెలోని వాటి వల్ల మూసుకుపోయాయి.`,
  leadBlockedActivation: (sub) =>
    `${sub} దాని చురుకైన రూపంలోకి మారకపోవచ్చు, కాబట్టి ఇది పనిచేయకపోవచ్చు: మా డేటాలో దాన్ని యాక్టివేట్ చేసే ఎంజైమ్‌లన్నీ ఈ పెట్టెలోని వాటి వల్ల మూసుకుపోయాయి.`,
  also: 'అలాగే',
  perDay: (mg) => `రోజుకు ${mg} mg`,
  perCombinedDose: (mg) => `ఒకేసారి ${mg} mg`,
  fromBoth: (ing) => `${ing}, నమోదైన మోతాదుల్లో రెండు మందులు కలిపి`,
  oneOfEach: (ing) => `${ing}, రెండూ ఒక్కొక్కటి కలిపి తీసుకుంటే`,
  doseBreakdown: (math) => `మొత్తం లెక్క: ${math}`,
  adultLimit: (mg) => `పెద్దల పరిమితి: రోజుకు ${mg} mg`,
  overLimit: (mg) => `పరిమితి కంటే ${mg} mg ఎక్కువ`,
  atLimit: 'పరిమితి వద్ద ఉంది, మరియు ఒకే పదార్థం రెండుసార్లు',
  withinLimit: 'పరిమితి లోపే, కానీ ఒకే పదార్థం రెండుసార్లు',
  dailyUnknown: 'రోజు మొత్తం తెలియదు: మోతాదులు నమోదు కాలేదు',
  why: 'ఈ ఘర్షణ ఎందుకు?',
  playSteps: 'ఒక్కో అడుగు చూపించండి',
  stopSteps: 'ఆపండి',
  stepCaption: (i, n, s) => `అడుగు ${i}/${n}: ${s}`,
  linkSentence: (from, verb, to) => `${from} → ${verb} → ${to}`,
  nodeKinds: {
    Brand: 'మందు',
    Ingredient: 'పదార్థం',
    Enzyme: 'శరీర ఎంజైమ్',
    DrugClass: 'మందు రకం',
    Meal: 'భోజనం',
    Food: 'ఆహారం లేదా పానీయం',
  },
  verbs: {
    HAS: 'ఇందులో ఉంది',
    CONTAINS: 'ఇందులో ఉన్న పదార్థం',
    INTERACTS_WITH: 'మధ్య ఘర్షణ',
    METABOLIZED_BY: 'దీని ద్వారా ప్రాసెస్ అవుతుంది',
    INHIBITS: 'అడ్డుకుంటుంది',
    INDUCES: 'వేగవంతం చేస్తుంది',
    IN_CLASS: 'ఈ రకం మందు',
    SPACE_APART: 'వ్యవధి ఉంచండి',
  },
  sourceTitles: { fda: 'FDA (అమెరికా మందుల నియంత్రణ సంస్థ)', dailymed: 'DailyMed మందు లేబుల్ (US NIH)' },
};

export const CLASH_CARD_STRINGS: Record<Lang, ClashCardStrings> = { en, hi, te };
