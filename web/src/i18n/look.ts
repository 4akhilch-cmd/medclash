// Localized strings for the MedClash v2 look (frame, peacock shelf, Warnings hero, add bar, US/IN food words).
import type { Lang } from '../i18n';
import type { ClashType, CountryCode } from '../types';

export interface LookStrings {
  tabWarnings: string;
  tabDayPlan: string;
  tabWhy: string;
  tabDoctor: string;
  tabDoctorShort: string;
  askAiCheck: string;
  seeWhy: string;
  addMedPlaceholder: string;
  addPhoto: string;
  addSpeak: string;
  addPaste: string;
  addEmptyArchTitle: string;
  addEmptyArchHint: string;
  scrollHint: (count: number) => string;
  scrollLeft: string;
  scrollRight: string;
  dosePerDayShort: (n: number) => string;
  sheetColDose: string;
  sheetDoseMissing: string;
  doseNotSetShort: string;
  editMedicine: (name: string) => string;
  removeMedicine: (name: string) => string;
  swapIdeaShort: (swapBrand: string) => string;
  sameIngredientTag: string;
  foodClashTag: (food: string) => string;
  tripleRiskTag: string;
  brainLoadTag: string;
  clashTag: Record<ClashType, string>;
  heroDuplicateNamed: (person: string) => string;
  heroDuplicateCustom: string;
  heroTripleNamed: (person: string) => string;
  heroTripleCustom: string;
  heroBrainNamed: (person: string) => string;
  heroBrainCustom: string;
  heroFoodClash: (food: string, brand: string) => string;
  heroSpacing: (a: string, b: string, hours: number) => string;
  heroPairClash: (a: string, b: string) => string;
  heroSingleClash: (brand: string) => string;
  heroDayUnitOf: (ingredient: string, brands: string) => string;
  heroCombinedUnitOf: (ingredient: string, brands: string) => string;
  alsoSpacingRow: (a: string, b: string, hours: number) => string;
  alsoFoodRow: (food: string, brand: string) => string;
  alsoTripleRow: string;
  alsoBrainRow: string;
  alsoGenericRow: (title: string) => string;
  allFindingsNote: (shown: number, total: number) => string;
  disclaimerLine: string;
  sampleLine: string;
  foodsLabel: string;
  doctorPlaceholderTitle: string;
  doctorPlaceholderBody: string;
  settingsLabel: string;
  langName: Record<Lang, string>;
  aiEarlierLang: (langName: string) => string;
  proofShort: string;
  proofScoreLabel: (score: string) => string;
  usFoodLabels: Record<string, string>;
}

const en: LookStrings = {
  tabWarnings: 'Warnings',
  tabDayPlan: 'Day plan',
  tabWhy: 'Why',
  tabDoctor: 'For the doctor',
  tabDoctorShort: 'Doctor',
  askAiCheck: 'Ask AI to check',
  seeWhy: 'See why',
  addMedPlaceholder: 'Add a medicine, vitamin or meal',
  addPhoto: 'Photo',
  addSpeak: 'Speak',
  addPaste: 'Paste a list',
  addEmptyArchTitle: 'Add a medicine',
  addEmptyArchHint: 'Search below or pick Mom, Dad or Grandpa',
  scrollHint: (n) => `${n} medicines · Scroll sideways to see all`,
  scrollLeft: 'Scroll medicines left',
  scrollRight: 'Scroll medicines right',
  dosePerDayShort: (n) => `${n} a day`,
  sheetColDose: 'How many',
  sheetDoseMissing: 'dose not entered',
  doseNotSetShort: 'Set dose',
  editMedicine: (name) => `Dose and options for ${name}`,
  removeMedicine: (name) => `Remove ${name}`,
  swapIdeaShort: (swapBrand) => `See swap: ${swapBrand}`,
  sameIngredientTag: 'Same ingredient',
  foodClashTag: (food) => `With ${food}`,
  tripleRiskTag: 'Kidney risk (3 medicines)',
  brainLoadTag: 'Fall warning (3+ medicines)',
  clashTag: {
    duplicate_ingredient: 'Same ingredient',
    direct_interaction: 'Medicines clash',
    enzyme_clash: 'Body processing clash',
    same_class: 'Same medicine type',
    blocked_escape: 'May build up',
    food_interaction: 'Food clash',
    spacing: 'Keep apart',
  },
  heroDuplicateNamed: (person) => `${person} is taking the same medicine twice`,
  heroDuplicateCustom: 'Taking the same medicine twice',
  heroTripleNamed: (person) => `${person}'s three medicines can strain the kidneys`,
  heroTripleCustom: 'These three medicines can strain the kidneys',
  heroBrainNamed: (person) => `${person}'s medicines together can cause falls`,
  heroBrainCustom: 'These medicines together can cause falls',
  heroFoodClash: (food, brand) => `${food} clashes with ${brand}`,
  heroSpacing: (a, b, h) => `Keep ${a} and ${b} ${h} ${h === 1 ? 'hour' : 'hours'} apart`,
  heroPairClash: (a, b) => `${a} and ${b} clash`,
  heroSingleClash: (brand) => `Watch ${brand} with this cabinet`,
  heroDayUnitOf: (ing, brands) => `a day of ${ing}, from ${brands}`,
  heroCombinedUnitOf: (ing, brands) => `in one go of ${ing}, from ${brands}`,
  alsoSpacingRow: (a, b, h) => `Also keep ${a} and ${b} ${h} ${h === 1 ? 'hour' : 'hours'} apart.`,
  alsoFoodRow: (food, brand) => `Also ask about ${food} with ${brand}.`,
  alsoTripleRow: 'Also ask about the three-medicine kidney risk.',
  alsoBrainRow: 'Also ask about three or more medicines that act on the brain.',
  alsoGenericRow: (title) => `Also ask about ${title}.`,
  allFindingsNote: (shown, total) => `Showing finding ${shown} of ${total}`,
  disclaimerLine: 'Information only, not medical advice.',
  sampleLine: 'Sample family, not real people.',
  foodsLabel: 'Foods & drinks',
  doctorPlaceholderTitle: 'One page for the doctor or pharmacist',
  doctorPlaceholderBody: 'Open the printable summary, WhatsApp note, and shareable image.',
  settingsLabel: 'Settings',
  langName: { en: 'English', hi: 'Hindi', te: 'Telugu' },
  aiEarlierLang: (name) => `This AI answer is in ${name}. Tap Ask again for this language.`,
  proofShort: 'AI + graph',
  proofScoreLabel: (score) => {
    const m = /^(\d+)\s*\/\s*(\d+)$/.exec(score.trim());
    return m ? `Blind test: AI + graph ${m[1]} of ${m[2]} right` : `AI + graph: ${score}`;
  },
  usFoodLabels: {
    dairy: 'Dairy (milk, yogurt, cheese)',
    leafygreens: 'Leafy greens (spinach, kale)',
    caffeine: 'Coffee / Tea',
    alcohol: 'Alcohol',
    grapefruitjuice: 'Grapefruit juice',
    soyfoods: 'Soy foods (tofu, edamame)',
    highfibre: 'High-fiber food (oats, bran)',
    potassiumsalt: 'Salt substitute (potassium)',
    highpotassium: 'Potassium-rich food (banana, avocado)',
    fruitjuice: 'Fruit juice',
    stjohnswort: "St John's wort",
    smoking: 'Smoking / Tobacco',
  },
};

const hi: LookStrings = {
  tabWarnings: 'चेतावनी',
  tabDayPlan: 'दिन',
  tabWhy: 'कारण',
  tabDoctor: 'डॉक्टर',
  tabDoctorShort: 'डॉक्टर',
  askAiCheck: 'AI से पूछें',
  seeWhy: 'कारण देखें',
  addMedPlaceholder: 'दवा, विटामिन या खाना लिखें',
  addPhoto: 'फ़ोटो',
  addSpeak: 'बोलें',
  addPaste: 'सूची',
  addEmptyArchTitle: 'दवा जोड़ें',
  addEmptyArchHint: 'नीचे नाम लिखें या माँ, पापा, दादाजी चुनें',
  scrollHint: (n) => `${n} दवाएँ · बाकी देखने के लिए बगल में सरकाएँ`,
  scrollLeft: 'दवाएँ बाईं ओर सरकाएँ',
  scrollRight: 'दवाएँ दाईं ओर सरकाएँ',
  dosePerDayShort: (n) => `दिन में ${n}`,
  sheetColDose: 'कितनी',
  sheetDoseMissing: 'खुराक दर्ज नहीं',
  doseNotSetShort: 'खुराक लिखें',
  editMedicine: (name) => `${name} की खुराक और विकल्प`,
  removeMedicine: (name) => `${name} हटाएँ`,
  swapIdeaShort: (swapBrand) => `विकल्प देखें: ${swapBrand}`,
  sameIngredientTag: 'एक ही घटक',
  foodClashTag: (food) => `${food} के साथ`,
  tripleRiskTag: 'किडनी जोखिम (3 दवाएँ)',
  brainLoadTag: 'गिरने की चेतावनी (3+ दवाएँ)',
  clashTag: {
    duplicate_ingredient: 'एक ही घटक',
    direct_interaction: 'दवाओं का टकराव',
    enzyme_clash: 'प्रोसेसिंग टकराव',
    same_class: 'एक ही वर्ग की दवा',
    blocked_escape: 'जमा हो सकती है',
    food_interaction: 'खान-पान टकराव',
    spacing: 'अंतर रखें',
  },
  heroDuplicateNamed: (person) => `${person} एक ही दवा दो बार ले रही हैं`,
  heroDuplicateCustom: 'एक ही दवा दो बार ली जा रही है',
  heroTripleNamed: (person) => `${person} की तीन दवाएँ किडनी पर दबाव डाल सकती हैं`,
  heroTripleCustom: 'ये तीन दवाएँ किडनी पर दबाव डाल सकती हैं',
  heroBrainNamed: (person) => `${person} की ये दवाएँ साथ लेने से गिरने का ख़तरा बढ़ता है`,
  heroBrainCustom: 'ये दवाएँ साथ लेने से गिरने का ख़तरा बढ़ता है',
  heroFoodClash: (food, brand) => `${brand} के साथ ${food} का टकराव`,
  heroSpacing: (a, b, h) => `${a} और ${b} में ${h} घंटे का अंतर रखें`,
  heroPairClash: (a, b) => `${a} और ${b} में टकराव`,
  heroSingleClash: (brand) => `${brand} के बारे में पूछें`,
  heroDayUnitOf: (ing, brands) => `रोज़ ${ing}, ${brands} से`,
  heroCombinedUnitOf: (ing, brands) => `एक साथ ${ing}, ${brands} से`,
  alsoSpacingRow: (a, b, h) => `${a} और ${b} के बीच ${h} घंटे का अंतर भी रखें।`,
  alsoFoodRow: (food, brand) => `${brand} के साथ ${food} के बारे में भी पूछें।`,
  alsoTripleRow: 'तीन दवाओं से किडनी के जोखिम के बारे में भी पूछें।',
  alsoBrainRow: 'दिमाग पर असर करने वाली तीन या ज़्यादा दवाइयों के बारे में भी पूछें।',
  alsoGenericRow: (title) => `${title} के बारे में भी पूछें।`,
  allFindingsNote: (shown, total) => `कुल ${total} में से चेतावनी ${shown}`,
  disclaimerLine: 'सिर्फ़ जानकारी, डॉक्टरी सलाह नहीं।',
  sampleLine: 'नमूना परिवार, असली लोग नहीं।',
  foodsLabel: 'खाना और पीना',
  doctorPlaceholderTitle: 'डॉक्टर या फार्मासिस्ट के लिए एक पन्ना',
  doctorPlaceholderBody: 'प्रिंट करने योग्य सार, व्हाट्सएप संदेश और तस्वीर खोलें।',
  settingsLabel: 'सेटिंग्स',
  langName: { en: 'अंग्रेज़ी', hi: 'हिन्दी', te: 'तेलुगु' },
  aiEarlierLang: (name) => `यह AI जवाब ${name} में है। इस भाषा के लिए 'फिर पूछें' दबाएँ।`,
  proofShort: 'AI + ग्राफ़',
  proofScoreLabel: (score) => {
    const m = /^(\d+)\s*\/\s*(\d+)$/.exec(score.trim());
    return m ? `ब्लाइंड टेस्ट: AI + ग्राफ़ ${m[2]} में से ${m[1]} सही` : `AI + ग्राफ़: ${score}`;
  },
  usFoodLabels: {
    dairy: 'डेयरी (दूध, दही, चीज़)',
    leafygreens: 'हरी पत्तेदार सब्ज़ियाँ (पालक, केल)',
    caffeine: 'कॉफ़ी / चाय',
    alcohol: 'शराब (Alcohol)',
    grapefruitjuice: 'चकोतरा जूस (Grapefruit)',
    soyfoods: 'सोया (टोफू, एडामेमे)',
    highfibre: 'ज़्यादा फ़ाइबर वाला खाना (ओट्स, चोकर)',
    potassiumsalt: 'नमक का विकल्प (पोटैशियम)',
    highpotassium: 'पोटैशियम वाला खाना (केला, एवोकाडो)',
    fruitjuice: 'फलों का रस',
    stjohnswort: "St John's wort",
    smoking: 'सिगरेट / तंबाकू',
  },
};

const te: LookStrings = {
  tabWarnings: 'హెచ్చరికలు',
  tabDayPlan: 'రోజువారీ',
  tabWhy: 'కారణం',
  tabDoctor: 'డాక్టర్‌కు',
  tabDoctorShort: 'డాక్టర్',
  askAiCheck: 'AI ని అడగండి',
  seeWhy: 'కారణం చూడండి',
  addMedPlaceholder: 'మందు, విటమిన్ లేదా ఆహారం రాయండి',
  addPhoto: 'ఫోటో',
  addSpeak: 'మాట్లాడండి',
  addPaste: 'జాబితా',
  addEmptyArchTitle: 'మందు చేర్చండి',
  addEmptyArchHint: 'కింద పేరు వెతకండి లేదా అమ్మ, నాన్న, తాతయ్యను ఎంచుకోండి',
  scrollHint: (n) => `${n} మందులు · అన్నీ చూడటానికి పక్కకు జరపండి`,
  scrollLeft: 'మందులను ఎడమకు జరపండి',
  scrollRight: 'మందులను కుడికి జరపండి',
  dosePerDayShort: (n) => `రోజుకు ${n}`,
  sheetColDose: 'ఎన్ని',
  sheetDoseMissing: 'మోతాదు నమోదు కాలేదు',
  doseNotSetShort: 'మోతాదు పెట్టండి',
  editMedicine: (name) => `${name} మోతాదు మరియు ఎంపికలు`,
  removeMedicine: (name) => `${name} తొలగించండి`,
  swapIdeaShort: (swapBrand) => `ప్రత్యామ్నాయం: ${swapBrand}`,
  sameIngredientTag: 'ఒకే పదార్థం',
  foodClashTag: (food) => `${food} తో`,
  tripleRiskTag: 'కిడ్నీ ప్రమాదం (3 మందులు)',
  brainLoadTag: 'పడిపోయే ప్రమాదం (3+ మందులు)',
  clashTag: {
    duplicate_ingredient: 'ఒకే పదార్థం',
    direct_interaction: 'మందుల ఘర్షణ',
    enzyme_clash: 'ప్రాసెసింగ్ ఘర్షణ',
    same_class: 'ఒకే రకం మందు',
    blocked_escape: 'పేరుకుపోవచ్చు',
    food_interaction: 'ఆహార ఘర్షణ',
    spacing: 'వ్యవధి ఉంచండి',
  },
  heroDuplicateNamed: (person) => `${person} ఒకే మందును రెండుసార్లు తీసుకుంటున్నారు`,
  heroDuplicateCustom: 'ఒకే మందును రెండుసార్లు తీసుకుంటున్నారు',
  heroTripleNamed: (person) => `${person} తీసుకునే మూడు మందులు కిడ్నీపై ఒత్తిడి తెస్తాయి`,
  heroTripleCustom: 'ఈ మూడు మందులు కిడ్నీపై ఒత్తిడి తెస్తాయి',
  heroBrainNamed: (person) => `${person} తీసుకునే ఈ మందులు కలిసి పడిపోయే ప్రమాదాన్ని పెంచుతాయి`,
  heroBrainCustom: 'ఈ మందులు కలిసి పడిపోయే ప్రమాదాన్ని పెంచుతాయి',
  heroFoodClash: (food, brand) => `${brand} తో ${food} ఘర్షణ`,
  heroSpacing: (a, b, h) => `${a} మరియు ${b} మధ్య ${h} గంటల వ్యవధి ఉంచండి`,
  heroPairClash: (a, b) => `${a} మరియు ${b} మధ్య ఘర్షణ`,
  heroSingleClash: (brand) => `${brand} గురించి అడగండి`,
  heroDayUnitOf: (ing, brands) => `రోజుకు ${ing}, ${brands} నుండి`,
  heroCombinedUnitOf: (ing, brands) => `ఒకేసారి ${ing}, ${brands} నుండి`,
  alsoSpacingRow: (a, b, h) => `${a} మరియు ${b} మధ్య ${h} గంటల వ్యవధి కూడా ఉంచండి.`,
  alsoFoodRow: (food, brand) => `${brand} తో ${food} గురించి కూడా అడగండి.`,
  alsoTripleRow: 'మూడు మందుల కిడ్నీ ప్రమాదం గురించి కూడా అడగండి.',
  alsoBrainRow: 'మెదడుపై పనిచేసే మూడు లేదా ఎక్కువ మందుల గురించి కూడా అడగండి.',
  alsoGenericRow: (title) => `${title} గురించి కూడా అడగండి.`,
  allFindingsNote: (shown, total) => `మొత్తం ${total} లో హెచ్చరిక ${shown}`,
  disclaimerLine: 'సమాచారం మాత్రమే, వైద్య సలహా కాదు.',
  sampleLine: 'నమూనా కుటుంబం, నిజమైన వ్యక్తులు కారు.',
  foodsLabel: 'ఆహారం & పానీయాలు',
  doctorPlaceholderTitle: 'డాక్టర్ లేదా ఫార్మసిస్ట్ కోసం ఒక పేజీ',
  doctorPlaceholderBody: 'ప్రింట్ సారాంశం, వాట్సాప్ సందేశం మరియు చిత్రం తెరవండి.',
  settingsLabel: 'సెట్టింగ్స్',
  langName: { en: 'ఇంగ్లీష్', hi: 'హిందీ', te: 'తెలుగు' },
  aiEarlierLang: (name) => `ఈ AI సమాధానం ${name} లో ఉంది. ఈ భాషలో పొందడానికి 'మళ్లీ అడగండి' నొక్కండి.`,
  proofShort: 'AI + గ్రాఫ్',
  proofScoreLabel: (score) => {
    const m = /^(\d+)\s*\/\s*(\d+)$/.exec(score.trim());
    return m ? `బ్లైండ్ టెస్ట్: AI + గ్రాఫ్ ${m[2]}లో ${m[1]} సరి` : `AI + గ్రాఫ్: ${score}`;
  },
  usFoodLabels: {
    dairy: 'పాల ఉత్పత్తులు (పాలు, పెరుగు, చీజ్)',
    leafygreens: 'ఆకుకూరలు (స్పినాచ్, కేల్)',
    caffeine: 'కాఫీ / టీ',
    alcohol: 'మద్యం (Alcohol)',
    grapefruitjuice: 'గ్రేప్‌ఫ్రూట్ జ్యూస్',
    soyfoods: 'సోయా (టోఫు, ఎడమామే)',
    highfibre: 'పీచు ఎక్కువ ఉన్న ఆహారం (ఓట్స్)',
    potassiumsalt: 'ఉప్పు ప్రత్యామ్నాయం (పొటాషియం)',
    highpotassium: 'పొటాషియం ఎక్కువ ఉన్న ఆహారం (అరటిపండు)',
    fruitjuice: 'పండ్ల రసం',
    stjohnswort: "St John's wort",
    smoking: 'సిగరెట్ / పొగాకు',
  },
};

export const LOOK_STRINGS: Record<Lang, LookStrings> = { en, hi, te };

/** Returns country-appropriate food label (US never shows Palak or Milk/Curd/Paneer). */
export function foodLabelForCountry(
  key: string,
  fallbackName: string,
  lang: Lang,
  country: CountryCode,
  indiaLabels: Record<string, string>
): string {
  if (country === 'us') {
    return LOOK_STRINGS[lang].usFoodLabels[key] ?? fallbackName;
  }
  return indiaLabels[key] ?? fallbackName;
}

/** Replaces Indian diet labels with US equivalents whenever the US country pack is active. */
export function localizeFoodTextForCountry(text: string, lang: Lang, country: CountryCode): string {
  if (country !== 'us' || !text) return text;
  const us = LOOK_STRINGS[lang].usFoodLabels;
  return text
    .replace(/Milk curd & dairy \(calcium\)/gi, us.dairy ?? 'Dairy (milk, yogurt, cheese)')
    .replace(/Milk\s*\/\s*Curd\s*\/\s*Paneer/gi, us.dairy ?? 'Dairy (milk, yogurt, cheese)')
    .replace(/milk curd (?:and|or) paneer/gi, 'milk, yogurt, or cheese')
    .replace(/Palak\s*&\s*leafy greens\s*\(Vitamin K\)/gi, us.leafygreens ?? 'Leafy greens (spinach, kale)')
    .replace(/Chai\s*&\s*coffee\s*\(caffeine\)/gi, us.caffeine ?? 'Coffee / Tea')
    .replace(/Chai or coffee/gi, 'Coffee or tea')
    .replace(/\bpalak\b/gi, 'spinach');
}
