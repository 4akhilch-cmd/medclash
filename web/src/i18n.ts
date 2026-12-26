import type { StripScannerStrings } from './components/StripScanner';
import { parseDoseFact } from './doseFacts';
import type { BlockedEscapeDirection, ClashItem, ClashType, CountryCode, PathNodeStep, SaferSwapItem, TimetableSlotKey } from './types';

export type Lang = 'en' | 'hi' | 'te';

export const LANG_OPTIONS: { code: Lang; label: string; nativeLabel: string }[] = [
  { code: 'en', label: 'English', nativeLabel: 'English' },
  { code: 'hi', label: 'Hindi', nativeLabel: 'हिन्दी' },
  { code: 'te', label: 'Telugu', nativeLabel: 'తెలుగు' },
];

export interface UiStrings {
  disclaimerStrong: string;
  disclaimerRest: string;
  subtitle: string;
  localEnginePill: string;
  householdTitle: string;
  sampleHouseholdNote: string;
  editCabinetToggle: (count: number) => string;
  customTab: string;
  searchLabel: string;
  searchPlaceholder: string;
  searchLabelUs: string;
  searchPlaceholderUs: string;
  countryLabel: string;
  countryIn: string;
  countryUs: string;
  demoUsMom: string;
  demoUsGrandpa: string;
  demoUsLipitor: string;
  inCabinet: (count: number) => string;
  clearAll: string;
  emptyCabinetHint: string;
  alsoHas: string;
  tabClashPaths: string;
  tabGraphExplorer: string;
  metricMajor: (count: number) => string;
  metricModerate: (count: number) => string;
  metricSwaps: (count: number) => string;
  engineReadyPill: (nodes: number) => string;
  smartSearchLabel: string;
  smartSearchLabelUs: string;
  skipToMain: string;
  checkedIn: (ms: number) => string;
  emptyStateTitle: string;
  emptyStateDesc: string;
  demoGrandpa: string;
  demoMom: string;
  demoAtorva: string;
  noClashTitle: string;
  noClashBody: (medCount: number, foodCount: number) => string;
  noClashNote: string;
  swapsHeading: string;
  swapRefusalHeading: string;
  footerText: string;
  majorClashBadge: string;
  moderateClashBadge: string;
  hopPath: (hops: number) => string;
  sourceLabel: string;
  showCypher: string;
  hideCypher: string;
  copyLabel: string;
  copiedLabel: string;
  swapBadge: string;
  trySwapBtn: string;
  inCabinetTag: string;
  didYouMean: (name: string) => string;
  clashTypes: Record<ClashType, string>;
  blockedActivationChip: string;
  scanner: StripScannerStrings;
  doctorSheetBtn: string;
  doctorSheetTitle: string;
  doctorSheetSubtitle: string;
  printSheetBtn: string;
  copyWhatsAppBtn: string;
  copiedWhatsAppBtn: string;
  closeBtn: string;
  sheetDateLabel: string;
  sheetPatientLabel: string;
  sheetMedsHeading: string;
  sheetFoodsHeading: string;
  sheetClashesHeading: string;
  sheetQuestionsHeading: string;
  sheetNoClashes: string;
  sheetPathLabel: string;
  sheetColBrand: string;
  sheetColIngredients: string;
  sheetColForm: string;
  sheetColTime: string;
  sheetColMedicines: string;
  sheetColTimingNote: string;
  sheetDefaultQuestions: string[];
  heroHeadline: string;
  heroTagline: string;
  tryDemoBtn: string;
  tourAriaLabel: string;
  tourBadge: string;
  tourSkip: string;
  tourLoadingEngine: string;
  tourStep1Short: string;
  tourStep2Short: string;
  tourStep3Short: string;
  tourStep1Title: string;
  tourStep1Desc: string;
  tourStep1Cta: string;
  tourStep2Title: (clashCount: number) => string;
  tourStep2Desc: string;
  tourStep2Cta: string;
  tourStep3Title: string;
  tourStep3Desc: string;
  tourStep3Cta: string;
  tourDoneTitle: string;
  tourDoneDesc: string;
  tourDoneCta: string;
  shareResultBtn: string;
  shareCardTitle: string;
  shareCardSubtitle: string;
  shareCardDownloadBtn: string;
  shareCardCopyBtn: string;
  shareCardCopiedBtn: string;
  shareCardWhatsAppBtn: string;
  shareCardDownloaded: string;
  shareCardCopied: string;
  tabDailySchedule: string;
  scheduleDisclaimer: string;
  scheduleWhyBtn: string;
  scheduleHideWhyBtn: string;
  scheduleEmpty: string;
  scheduleConflictTitle: string;
  scheduleSlotLabels: Record<TimetableSlotKey, string>;
  spacingBadge: (hours: number) => string;
  foodLabels: Record<string, string>;
  sheetScheduleHeading: string;
  sheetTimingNotesHeading: string;
  shareCabinetLink: string;
  linkCopied: string;
  downloadCypher: string;
  cypherPlayground: string;
  resetDemo: string;
  whyAGraph: string;
  askCaregiverBtn: string;
  storageOpfs: string;
  storageInMemory: string;
  devExportMenu: string;
  shareDoctorSheetBtn: string;
  sheetTabDoctor: string;
  sheetTabPng: string;
  addFoodToggle: () => string;
  worksOffline: string;
  settingsBtn: string;
  underTheHood: string;
  forDevelopers: string;
  loadingTitle: string;
  loadingBody: string;
  mobileClashesJump: (count: number) => string;
  moreSwapsToggle: (count: number) => string;
  voiceUnsupported: (locale: string) => string;
  voiceListening: (locale: string) => string;
  voiceHeard: (locale: string, text: string) => string;
  voiceError: string;
  largeTextLabel: string;
  playPathBtn: string;
  stopPlaybackBtn: string;
}

/** Whole tenths of a second, never shown as zero. */
function seconds(ms: number): string {
  return Math.max(0.1, ms / 1000).toFixed(1);
}

export const STRINGS: Record<Lang, UiStrings> = {
  en: {
    worksOffline: 'Graph works offline',
    settingsBtn: 'Settings',
    underTheHood: 'Under the hood',
    forDevelopers: 'For developers',
    loadingTitle: 'Opening the medicine data…',
    loadingBody: 'It loads once and then works on your device, even offline.',
    disclaimerStrong: 'Information only, not medical advice.',
    disclaimerRest:
      'Check with your doctor or pharmacist before starting, stopping, or changing any medicine.',
    subtitle: 'Check your family’s medicines together for health risks',
    localEnginePill: 'Relate WASM · 100% local',
    householdTitle: 'Whose medicines?',
    sampleHouseholdNote: 'Sample households — Grandpa, Mom, and Dad are example data, not real people.',
    editCabinetToggle: (n) => `Medicines (${n}) — add, scan, or ask`,
    engineReadyPill: (n) => `Graph works offline · ${n.toLocaleString('en-IN')}-node graph`,
    smartSearchLabel: 'Typos and Hindi or Telugu names are fine',
    smartSearchLabelUs: 'Typos and spoken names are fine',
    skipToMain: 'Skip to main content',
    customTab: 'Custom',
    searchLabel: 'Add a medicine by brand name',
    searchPlaceholder: 'Try Dolo 650 or Sinarest',
    inCabinet: (n) => `In this cabinet (${n})`,
    clearAll: 'Clear all',
    emptyCabinetHint:
      'Search for a brand name above, scan a medicine strip, or pick Grandpa, Mom, or Dad.',
    alsoHas: 'Also has',
    tabClashPaths: 'Clashes',
    tabGraphExplorer: 'Medicine map',
    metricMajor: (n) => (n === 1 ? 'major warning' : 'major warnings'),
    metricModerate: (n) => (n === 1 ? 'moderate warning' : 'moderate warnings'),
    metricSwaps: (n) => (n === 1 ? 'swap idea' : 'swap ideas'),
    checkedIn: (ms) => `Checked on your device in ${seconds(ms)} s`,
    emptyStateTitle: 'Add medicines to check them together',
    emptyStateDesc: 'Type a brand name, scan a strip, or start with an example:',
    demoGrandpa: "Grandpa's daily medicines",
    demoMom: "Mom's fever and cold medicines",
    demoAtorva: 'Atorva 10 + Grapefruit juice',
    noClashTitle: 'No clash found in our data',
    noClashBody: (meds, foods) =>
      `Checked ${meds} ${meds === 1 ? 'medicine' : 'medicines'}${foods > 0 ? ` and ${foods} food or drink ${foods === 1 ? 'item' : 'items'}` : ''} against all 5 clash rules. None of them matched.`,
    noClashNote:
      'Information only, not medical advice. Absence of a clash in our data does not guarantee there is no risk — always confirm with your doctor or pharmacist.',
    swapsHeading: 'Alternatives to ask about',
    swapRefusalHeading: 'No swap suggestions for this cabinet',
    footerText:
      'MedClash · Powered by Relate by Neo4j (WASM) · Information only, not medical advice.',
    majorClashBadge: 'Major clash',
    moderateClashBadge: 'Moderate clash',
    hopPath: (h) => `${h}-hop Relate path`,
    sourceLabel: 'Source:',
    showCypher: 'Show Cypher',
    hideCypher: 'Hide Cypher',
    copyLabel: 'Copy',
    copiedLabel: 'Copied',
    swapBadge: 'No clash found in our data',
    trySwapBtn: 'See this swap',
    inCabinetTag: 'In cabinet',
    didYouMean: (name) => `Did you mean ${name}?`,
    clashTypes: {
      duplicate_ingredient: 'Same ingredient twice',
      direct_interaction: 'Medicines that interact',
      enzyme_clash: 'Changes how it is processed',
      same_class: 'Same type of medicine',
      blocked_escape: 'May build up in the body',
      food_interaction: 'Food or drink',
      spacing: 'Needs a time gap',
    },
    blockedActivationChip: 'May not work',
    scanner: {
      scanBtn: 'Scan a strip',
      modalTitle: 'Scan a medicine strip or box',
      modalSubtitle:
        'Checking runs on your device. Photos stay on your device with the private reader; if you choose AI reading, that photo goes to Google Gemini and MedClash does not store it.',
      uploadPhoto: 'Take photo / upload image',
      useWebcam: 'Use laptop webcam',
      capturePhoto: 'Capture & scan',
      stopWebcam: 'Cancel camera',
      trySample: 'Or try a sample strip',
      scanningStatus: 'Reading medicine strip locally…',
      foundHeading: 'Matched brands — tap to confirm',
      noBrandsFound:
        'No matching Indian brand found in our data. Try a clearer photo or search by name.',
      addSelected: 'Add to cabinet',
      alreadyInCabinet: 'In cabinet',
      rawTextToggle: 'Show recognized OCR text',
      webcamError:
        'Could not access webcam. Use "Take photo / upload image" or try a sample strip below.',
      closeLabel: 'Close scanner',
    },
    doctorSheetBtn: 'Doctor visit sheet',
    doctorSheetTitle: 'Doctor Visit Medicine Sheet',
    doctorSheetSubtitle: 'One-page summary to print or share with your doctor or pharmacist',
    printSheetBtn: 'Print / Save PDF',
    copyWhatsAppBtn: 'Copy as text (WhatsApp)',
    copiedWhatsAppBtn: 'Copied for WhatsApp!',
    closeBtn: 'Close',
    sheetDateLabel: 'Date',
    sheetPatientLabel: 'Household member',
    sheetMedsHeading: 'Current Medicines in Cabinet',
    sheetFoodsHeading: 'Food / Lifestyle Items Noted',
    sheetClashesHeading: 'Flagged Graph Clashes & Sources',
    sheetQuestionsHeading: 'Questions to Ask the Doctor / Pharmacist',
    sheetNoClashes: 'No clash found in our data for the listed medicines.',
    sheetPathLabel: 'How we know',
    sheetColBrand: 'Medicine',
    sheetColIngredients: 'Active ingredients',
    sheetColForm: 'Form',
    sheetColTime: 'Time of day',
    sheetColMedicines: 'Medicines',
    sheetColTimingNote: 'Why this time',
    sheetDefaultQuestions: [
      'Are any of these medicines duplicating the same active ingredient or drug class?',
      'Should the timing, dose, or brand of any flagged medicine be adjusted?',
      'Are there specific foods or over-the-counter pain/cold strips to avoid with this list?',
    ],
    heroHeadline: 'Catch the double dose hiding in your family\'s medicine cabinet.',
    heroTagline: 'Get an AI second opinion, then see what the medicine graph can prove.',
    demoUsLipitor: 'Lipitor 20 + Grapefruit juice',
    demoUsGrandpa: 'Load Grandpa\'s cabinet (Plavix + Prilosec)',
    demoUsMom: 'Load Mom\'s cold + pain relief (duplicate acetaminophen)',
    countryUs: 'United States',
    countryIn: 'India',
    countryLabel: 'Country',
    searchPlaceholderUs: 'Try Tylenol or NyQuil',
    searchLabelUs: 'Add a US medicine by brand name',
    tryDemoBtn: 'See a sample case (30 s)',
    tourAriaLabel: 'Try the demo 3-step guided tour',
    tourBadge: 'Try the demo · 10-second tour',
    tourSkip: 'Skip tour',
    tourLoadingEngine: 'Loading Relate WASM…',
    tourStep1Short: 'US example',
    tourStep2Short: 'Hidden duplicate',
    tourStep3Short: 'India: hardest case',
    tourStep1Title: 'Step 1: Mom\'s US cabinet, Tylenol Extra Strength + NyQuil',
    tourStep1Desc: 'Two everyday US brands, loaded from the local Relate graph (Person ─TAKES→ Brand). Nothing looks wrong on the shelf.',
    tourStep1Cta: 'Load Mom\'s US cabinet',
    tourStep2Title: (n) => `Step 2: Spot the hidden duplicate acetaminophen (${n} clash paths)`,
    tourStep2Desc: 'Both brands contain acetaminophen. The exact multi-hop Relate path, source, and live Cypher query are on the card.',
    tourStep2Cta: 'Jump to first clash path',
    tourStep3Title: 'Now the hardest case: one ingredient, hundreds of brands',
    tourStep3Desc: 'Switch to India, where paracetamol hides inside hundreds of brand names. Dolo 650 + Sinarest: same graph, same queries.',
    tourStep3Cta: 'Switch to India: Dolo 650 + Sinarest',
    tourDoneTitle: 'Tour complete — clash count updated live!',
    tourDoneDesc:
      'Try scanning a medicine strip, asking the Caregiver Assistant, toggling Hindi/Telugu, or sharing a WhatsApp PNG card.',
    tourDoneCta: 'Explore freely',
    shareResultBtn: 'Share result',
    shareCardTitle: 'Share Result Card (WhatsApp PNG)',
    shareCardSubtitle:
      'Generated 100% in your browser — includes household medicines, clash paths, and the medical disclaimer.',
    shareCardDownloadBtn: 'Download PNG',
    shareCardCopyBtn: 'Copy PNG',
    shareCardCopiedBtn: 'PNG copied!',
    shareCardWhatsAppBtn: 'Share to WhatsApp',
    shareCardDownloaded: 'Saved PNG summary card — ready to share on WhatsApp.',
    shareCardCopied: 'Copied PNG image to clipboard — paste directly into WhatsApp.',
    tabDailySchedule: 'Daily schedule',
    scheduleDisclaimer:
      'A suggested daily schedule to discuss with your doctor or pharmacist — Information only, not medical advice.',
    scheduleWhyBtn: 'Why this time?',
    scheduleHideWhyBtn: 'Hide graph path',
    scheduleEmpty: 'Add medicines or pick Grandpa, Mom, or Dad to generate a graph-backed daily schedule.',
    scheduleConflictTitle: 'No schedule satisfies every spacing rule simultaneously',
    scheduleSlotLabels: {
      empty_stomach: 'Morning (empty stomach, 06:30)',
      breakfast: 'Breakfast / Chai (08:30)',
      lunch: 'Lunch (13:00)',
      evening: 'Evening (18:00)',
      bedtime: 'Bedtime (22:00)',
    },
    spacingBadge: (h) => `Space doses ≥ ${h} h apart`,
    foodLabels: {
      dairy: 'Milk / Curd / Paneer',
      leafygreens: 'Palak / Leafy Greens',
      caffeine: 'Chai / Coffee',
      alcohol: 'Alcohol',
      grapefruitjuice: 'Grapefruit juice',
      soyfoods: 'Soya / Tofu',
      highfibre: 'Oats / High-fibre food',
      potassiumsalt: 'Low-sodium salt',
      highpotassium: 'Banana / Coconut water',
      fruitjuice: 'Fruit juice',
      stjohnswort: "St John's wort",
      smoking: 'Smoking / Tobacco',
    },
    sheetScheduleHeading: 'Suggested Daily Schedule (to discuss with doctor)',
    sheetTimingNotesHeading: 'Timing and food notes',
    shareCabinetLink: 'Share cabinet link',
    linkCopied: 'Link copied!',
    downloadCypher: 'Download Cypher',
    cypherPlayground: 'Cypher Playground',
    resetDemo: 'Reset demo',
    whyAGraph: 'Why a graph?',
    askCaregiverBtn: 'Ask a question',
    storageOpfs: 'Saved on this device',
    storageInMemory: 'In-memory',
    devExportMenu: 'More options',
    shareDoctorSheetBtn: 'Share with doctor',
    sheetTabDoctor: 'Doctor Visit Sheet',
    sheetTabPng: 'Share PNG Card',
    addFoodToggle: () => 'Add food or drink',
    mobileClashesJump: (n) => (n === 1 ? '1 clash: what to do & why' : `${n} clashes: what to do & why`),
    moreSwapsToggle: (n) => `Show ${n} more ${n === 1 ? 'alternative' : 'alternatives'}`,
    voiceUnsupported: (loc) =>
      `Voice input (${loc}) is not supported in this browser — type a brand name or scan a strip instead.`,
    voiceListening: (loc) => `Listening in ${loc}… say a brand like "Dolo 650"`,
    voiceHeard: (loc, text) => `Heard (${loc}): "${text}"`,
    voiceError: 'Could not capture voice audio — please type the medicine name or try again.',
    largeTextLabel: 'Large text',
    playPathBtn: 'Play path',
    stopPlaybackBtn: 'Stop playback',
  },

  hi: {
    worksOffline: 'ग्राफ़ ऑफ़लाइन चलता है',
    settingsBtn: 'सेटिंग',
    underTheHood: 'तकनीकी जानकारी',
    forDevelopers: 'डेवलपर के लिए',
    loadingTitle: 'दवाओं का डेटा खुल रहा है…',
    loadingBody: 'यह एक बार लोड होता है, फिर आपके डिवाइस पर ऑफ़लाइन भी चलता है।',
    disclaimerStrong: 'केवल जानकारी के लिए, डॉक्टरी सलाह नहीं।',
    disclaimerRest:
      'कोई भी दवा शुरू करने, बंद करने या बदलने से पहले अपने डॉक्टर या फार्मासिस्ट से सलाह लें।',
    subtitle: 'परिवार की सेहत के लिए सभी दवाइयाँ एक साथ जाँचें',
    localEnginePill: 'Relate WASM · 100% लोकल',
    householdTitle: 'किसकी दवाइयाँ?',
    sampleHouseholdNote: 'नमूना परिवार — दादाजी, माँ और पापा उदाहरण डेटा हैं, असली लोग नहीं।',
    editCabinetToggle: (n) => `दवाइयाँ (${n}) — जोड़ें, स्कैन करें या पूछें`,
    engineReadyPill: (n) => `ग्राफ़ ऑफ़लाइन चलता है · ${n.toLocaleString('en-IN')} नोड ग्राफ़`,
    smartSearchLabel: 'स्पेलिंग की गलती या हिंदी/तेलुगु नाम भी चलेंगे',
    smartSearchLabelUs: 'स्पेलिंग की गलती या बोलकर नाम खोजना भी चलेगा',
    skipToMain: 'मुख्य सामग्री पर जाएँ',
    customTab: 'कस्टम',
    searchLabel: 'ब्रांड नाम से दवा जोड़ें',
    searchPlaceholder: 'जैसे Dolo 650 या Sinarest',
    inCabinet: (n) => `इस अलमारी में (${n})`,
    clearAll: 'सब हटाएँ',
    emptyCabinetHint:
      'ऊपर दवा का ब्रांड नाम खोजें, दवा का पत्ता स्कैन करें, या दादाजी, माँ या पापा चुनें।',
    alsoHas: 'साथ में',
    tabClashPaths: 'टकराव',
    tabGraphExplorer: 'दवा नक्शा',
    metricMajor: (n) => (n === 1 ? 'गंभीर चेतावनी' : 'गंभीर चेतावनियाँ'),
    metricModerate: (n) => (n === 1 ? 'मध्यम चेतावनी' : 'मध्यम चेतावनियाँ'),
    metricSwaps: () => 'बदलाव सुझाव',
    checkedIn: (ms) => `आपके डिवाइस पर ${seconds(ms)} सेकंड में जाँचा गया`,
    emptyStateTitle: 'साथ में जाँचने के लिए दवाइयाँ जोड़ें',
    emptyStateDesc: 'ब्रांड नाम लिखें, पत्ता स्कैन करें, या एक उदाहरण से शुरू करें:',
    demoGrandpa: 'दादाजी की रोज़ की दवाइयाँ',
    demoMom: 'माँ की बुखार और सर्दी की दवाइयाँ',
    demoAtorva: 'Atorva 10 + चकोतरा जूस (Grapefruit)',
    noClashTitle: 'हमारे डेटा में कोई टकराव नहीं मिला',
    noClashBody: (meds, foods) =>
      `${meds} ${meds === 1 ? 'दवा' : 'दवाइयों'}${foods > 0 ? ` और ${foods} खाने-पीने की ${foods === 1 ? 'चीज़' : 'चीज़ों'}` : ''} को सभी 5 टकराव नियमों से जाँचा गया। इनमें से किसी नियम से टकराव नहीं मिला।`,
    noClashNote:
      'केवल जानकारी के लिए, डॉक्टरी सलाह नहीं। हमारे डेटा में टकराव न मिलने का यह मतलब नहीं कि कोई ख़तरा नहीं है — हमेशा अपने डॉक्टर या फार्मासिस्ट से पक्का करें।',
    swapsHeading: 'पूछने लायक विकल्प',
    swapRefusalHeading: 'इस दवा-सूची के लिए कोई बदलाव सुझाव नहीं',
    footerText:
      'MedClash · Relate by Neo4j (WASM) पर आधारित · केवल जानकारी के लिए, डॉक्टरी सलाह नहीं।',
    majorClashBadge: 'गंभीर टकराव',
    moderateClashBadge: 'मध्यम टकराव',
    hopPath: (h) => `${h}-हॉप Relate पथ`,
    sourceLabel: 'स्रोत:',
    showCypher: 'Cypher देखें',
    hideCypher: 'Cypher छुपाएँ',
    copyLabel: 'कॉपी',
    copiedLabel: 'कॉपी हुआ',
    swapBadge: 'हमारे डेटा में कोई टकराव नहीं मिला',
    trySwapBtn: 'यह बदलाव देखें',
    inCabinetTag: 'अलमारी में है',
    didYouMean: (name) => `क्या आपका मतलब ${name} है?`,
    clashTypes: {
      duplicate_ingredient: 'एक ही घटक दो बार',
      direct_interaction: 'दवाओं का आपसी टकराव',
      enzyme_clash: 'दवा प्रोसेस होने पर असर',
      same_class: 'एक ही तरह की दवा',
      blocked_escape: 'शरीर में जमा हो सकती है',
      food_interaction: 'खान-पान',
      spacing: 'समय का अंतर ज़रूरी',
    },
    blockedActivationChip: 'काम नहीं कर सकती',
    scanner: {
      scanBtn: 'पत्ता स्कैन करें',
      modalTitle: 'दवा का पत्ता या डिब्बा स्कैन करें',
      modalSubtitle:
        'जाँच आपके डिवाइस पर चलती है। निजी तरीके से फ़ोटो आपके डिवाइस पर ही रहती है; AI से पढ़वाने पर फ़ोटो Google Gemini को जाती है और MedClash इसे नहीं रखता।',
      uploadPhoto: 'फ़ोटो लें / इमेज अपलोड करें',
      useWebcam: 'लैपटॉप वेबकैम इस्तेमाल करें',
      capturePhoto: 'कैप्चर व स्कैन करें',
      stopWebcam: 'कैमरा बंद करें',
      trySample: 'या सैंपल पत्ता आज़माएँ',
      scanningStatus: 'दवा का पत्ता लोकल पढ़ा जा रहा है…',
      foundHeading: 'मिले ब्रांड — पुष्टि के लिए टैप करें',
      noBrandsFound:
        'हमारे डेटा में इससे मिलता-जुलता कोई भारतीय ब्रांड नहीं मिला। साफ़ फ़ोटो लें या नाम से खोजें।',
      addSelected: 'अलमारी में जोड़ें',
      alreadyInCabinet: 'अलमारी में है',
      rawTextToggle: 'पढ़ा गया OCR टेक्स्ट देखें',
      webcamError:
        'वेबकैम उपलब्ध नहीं है। "फ़ोटो लें / इमेज अपलोड करें" या नीचे सैंपल पत्ता चुनें।',
      closeLabel: 'स्कैनर बंद करें',
    },
    doctorSheetBtn: 'डॉक्टर विज़िट शीट',
    doctorSheetTitle: 'डॉक्टर विज़िट दवा सूची',
    doctorSheetSubtitle: 'डॉक्टर या फार्मासिस्ट को दिखाने के लिए एक पेज का प्रिंट या व्हाट्सऐप सारांश',
    printSheetBtn: 'प्रिंट / PDF सेव करें',
    copyWhatsAppBtn: 'टेक्स्ट कॉपी करें (WhatsApp)',
    copiedWhatsAppBtn: 'WhatsApp के लिए कॉपी हुआ!',
    closeBtn: 'बंद करें',
    sheetDateLabel: 'तारीख़',
    sheetPatientLabel: 'परिवार के सदस्य',
    sheetMedsHeading: 'अलमारी में मौजूदा दवाइयाँ',
    sheetFoodsHeading: 'दर्ज खान-पान / आदतें',
    sheetClashesHeading: 'पाए गए ग्राफ़ टकराव व स्रोत',
    sheetQuestionsHeading: 'डॉक्टर / फार्मासिस्ट से पूछने के सवाल',
    sheetNoClashes: 'इस सूची के लिए हमारे डेटा में कोई टकराव नहीं मिला।',
    sheetPathLabel: 'कैसे पता चला',
    sheetColBrand: 'दवा',
    sheetColIngredients: 'मुख्य घटक',
    sheetColForm: 'रूप',
    sheetColTime: 'समय',
    sheetColMedicines: 'दवाइयाँ',
    sheetColTimingNote: 'यह समय क्यों',
    sheetDefaultQuestions: [
      'क्या इनमें से कोई दो दवाएँ एक ही मुख्य घटक या दवा वर्ग की हैं?',
      'क्या किसी बताई गई दवा का समय, खुराक या ब्रांड बदलना चाहिए?',
      'इस सूची के साथ किन खाने-पीने की चीज़ों या दर्द/सर्दी की ओवर-द-काउंटर दवाओं से बचना चाहिए?',
    ],
    heroHeadline: 'अपने परिवार की दवा अलमारी में छिपी दोहरी खुराक पकड़ें।',
    heroTagline: 'AI की दूसरी राय लें, फिर देखें कि दवा-ग्राफ़ क्या साबित कर सकता है।',
    demoUsLipitor: 'Lipitor 20 + चकोतरा जूस (Grapefruit)',
    demoUsGrandpa: 'दादाजी की दवाइयाँ (Plavix + Prilosec)',
    demoUsMom: 'माँ की सर्दी + दर्द की दवा (दोहरा acetaminophen)',
    countryUs: 'अमेरिका',
    countryIn: 'भारत',
    countryLabel: 'देश',
    searchPlaceholderUs: 'जैसे Tylenol या NyQuil',
    searchLabelUs: 'ब्रांड नाम से US दवा जोड़ें',
    tryDemoBtn: 'नमूना केस देखें (30 सेकंड)',
    tourAriaLabel: '3-कदम डेमो गाइड',
    tourBadge: 'डेमो आज़माएँ · 10 सेकंड गाइड',
    tourSkip: 'छोड़ें',
    tourLoadingEngine: 'Relate WASM लोड हो रहा है…',
    tourStep1Short: 'US उदाहरण',
    tourStep2Short: 'छिपा दोहराव',
    tourStep3Short: 'भारत: सबसे कठिन',
    tourStep1Title: 'चरण 1: माँ की US अलमारी, Tylenol Extra Strength + NyQuil',
    tourStep1Desc: 'दो आम US ब्रांड, लोकल Relate ग्राफ़ (Person ─TAKES→ Brand) से लोड। शेल्फ़ पर कुछ गलत नहीं दिखता।',
    tourStep1Cta: 'माँ की US अलमारी लोड करें',
    tourStep2Title: (n) => `चरण 2: छिपा दोहरा acetaminophen देखें (${n} टकराव पथ)`,
    tourStep2Desc: 'दोनों ब्रांड में acetaminophen है। सटीक मल्टी-हॉप Relate पथ, स्रोत और लाइव Cypher क्वेरी कार्ड पर दिए गए हैं।',
    tourStep2Cta: 'पहले टकराव पथ पर जाएँ',
    tourStep3Title: 'अब सबसे कठिन मामला: एक ही घटक, सैकड़ों ब्रांड',
    tourStep3Desc: 'भारत पर जाएँ, जहाँ paracetamol सैकड़ों ब्रांड नामों में छिपा है। Dolo 650 + Sinarest: वही ग्राफ़, वही क्वेरी।',
    tourStep3Cta: 'भारत पर जाएँ: Dolo 650 + Sinarest',
    tourDoneTitle: 'डेमो पूरा हुआ — टकराव संख्या लाइव अपडेट हुई!',
    tourDoneDesc:
      'अब दवा का पत्ता स्कैन करें, केयरगिवर असिस्टेंट से पूछें, हिंदी/तेलुगु बदलकर देखें, या WhatsApp PNG कार्ड शेयर करें।',
    tourDoneCta: 'आगे देखें',
    shareResultBtn: 'नतीजा शेयर करें',
    shareCardTitle: 'नतीजा कार्ड शेयर करें (WhatsApp PNG)',
    shareCardSubtitle:
      'आपके ब्राउज़र में 100% लोकल बनता है — दवाइयाँ, टकराव पथ और डॉक्टरी सलाह न होने की चेतावनी शामिल।',
    shareCardDownloadBtn: 'PNG डाउनलोड करें',
    shareCardCopyBtn: 'PNG कॉपी करें',
    shareCardCopiedBtn: 'PNG कॉपी हुआ!',
    shareCardWhatsAppBtn: 'WhatsApp पर शेयर करें',
    shareCardDownloaded: 'PNG कार्ड सेव हो गया — WhatsApp पर भेजने के लिए तैयार।',
    shareCardCopied: 'PNG क्लिपबोर्ड में कॉपी हुआ — सीधे WhatsApp में पेस्ट करें।',
    tabDailySchedule: 'रोज़ का शेड्यूल',
    scheduleDisclaimer:
      'अपने डॉक्टर या फार्मासिस्ट से बात करने के लिए सुझाया गया रोज़ का शेड्यूल — केवल जानकारी के लिए, डॉक्टरी सलाह नहीं।',
    scheduleWhyBtn: 'यह समय क्यों?',
    scheduleHideWhyBtn: 'ग्राफ़ पथ छुपाएँ',
    scheduleEmpty: 'रोज़ का शेड्यूल देखने के लिए दवाइयाँ जोड़ें या दादाजी, माँ या पापा चुनें।',
    scheduleConflictTitle: 'कोई भी शेड्यूल दवाओं के बीच के सभी अंतर के नियम एक साथ पूरे नहीं करता',
    scheduleSlotLabels: {
      empty_stomach: 'सुबह (खाली पेट, 06:30)',
      breakfast: 'नाश्ता / चाय (08:30)',
      lunch: 'दोपहर का खाना (13:00)',
      evening: 'शाम (18:00)',
      bedtime: 'सोने से पहले (22:00)',
    },
    spacingBadge: (h) => `खुराक में ≥ ${h} घंटे का अंतर रखें`,
    foodLabels: {
      dairy: 'दूध / दही / पनीर',
      leafygreens: 'पालक / हरी पत्तेदार सब्ज़ियाँ',
      caffeine: 'चाय / कॉफ़ी',
      alcohol: 'शराब (Alcohol)',
      grapefruitjuice: 'चकोतरा जूस (Grapefruit)',
      soyfoods: 'सोया / टोफू',
      highfibre: 'ओट्स / ज़्यादा फ़ाइबर वाला खाना',
      potassiumsalt: 'कम सोडियम वाला नमक',
      highpotassium: 'केला / नारियल पानी',
      fruitjuice: 'फलों का रस',
      stjohnswort: "St John's wort",
      smoking: 'सिगरेट / तंबाकू',
    },
    sheetScheduleHeading: 'सुझाया गया रोज़ का शेड्यूल (डॉक्टर से बात करने के लिए)',
    sheetTimingNotesHeading: 'समय का अंतर और खान-पान नोट्स',
    shareCabinetLink: 'अलमारी लिंक शेयर करें',
    linkCopied: 'लिंक कॉपी हुआ!',
    downloadCypher: 'Cypher डाउनलोड करें',
    cypherPlayground: 'Cypher प्लेग्राउंड',
    resetDemo: 'डेमो रीसेट करें',
    whyAGraph: 'ग्राफ़ क्यों?',
    askCaregiverBtn: 'सवाल पूछें',
    storageOpfs: 'इस डिवाइस पर सेव है',
    storageInMemory: 'इन-मेमोरी',
    devExportMenu: 'और विकल्प',
    shareDoctorSheetBtn: 'डॉक्टर को दिखाएँ',
    sheetTabDoctor: 'डॉक्टर विज़िट शीट',
    sheetTabPng: 'PNG कार्ड शेयर करें',
    addFoodToggle: () => 'खान-पान जोड़ें',
    mobileClashesJump: (n) => `${n} टकराव: क्या करें और क्यों`,
    moreSwapsToggle: (n) => `${n} और विकल्प देखें`,
    voiceUnsupported: (loc) =>
      `इस ब्राउज़र में बोलकर खोजने की सुविधा (${loc}) नहीं है — कृपया दवा का नाम टाइप करें या पत्ता स्कैन करें।`,
    voiceListening: (loc) => `${loc} में सुन रहे हैं… "Dolo 650" जैसा नाम बोलें`,
    voiceHeard: (loc, text) => `सुना (${loc}): "${text}"`,
    voiceError: 'आवाज़ नहीं सुनी जा सकी — कृपया दवा का नाम टाइप करें या फिर कोशिश करें।',
    largeTextLabel: 'बड़े अक्षर',
    playPathBtn: 'पथ प्ले करें',
    stopPlaybackBtn: 'रोकें',
  },

  te: {
    worksOffline: 'గ్రాఫ్ ఆఫ్‌లైన్‌లో పనిచేస్తుంది',
    settingsBtn: 'సెట్టింగ్‌లు',
    underTheHood: 'సాంకేతిక వివరాలు',
    forDevelopers: 'డెవలపర్ల కోసం',
    loadingTitle: 'మందుల డేటా తెరుచుకుంటోంది…',
    loadingBody: 'ఒకసారి లోడ్ అయ్యాక మీ డివైస్‌లో ఆఫ్‌లైన్‌లో కూడా పనిచేస్తుంది.',
    disclaimerStrong: 'ఇది కేవలం సమాచారం మాత్రమే, వైద్య సలహా కాదు.',
    disclaimerRest:
      'ఏదైనా మందు ప్రారంభించే, ఆపే లేదా మార్చే ముందు మీ డాక్టర్ లేదా ఫార్మసిస్ట్‌ను సంప్రదించండి.',
    subtitle: 'కుటుంబ ఆరోగ్యం కోసం అన్ని మందులను కలిపి తనిఖీ చేయండి',
    localEnginePill: 'Relate WASM · 100% లోకల్',
    householdTitle: 'ఎవరి మందులు?',
    sampleHouseholdNote: 'నమూనా కుటుంబాలు — తాతయ్య, అమ్మ, నాన్న ఉదాహరణ డేటా మాత్రమే, నిజమైన వ్యక్తులు కారు.',
    editCabinetToggle: (n) => `మందులు (${n}) — జోడించండి, స్కాన్, అడగండి`,
    engineReadyPill: (n) => `గ్రాఫ్ ఆఫ్‌లైన్‌లో పనిచేస్తుంది · ${n.toLocaleString('en-IN')} నోడ్ గ్రాఫ్`,
    smartSearchLabel: 'స్పెల్లింగ్ తప్పులు, హిందీ/తెలుగు పేర్లు కూడా పనిచేస్తాయి',
    smartSearchLabelUs: 'స్పెల్లింగ్ తప్పులు లేదా మాట్లాడి చెప్పిన పేర్లు కూడా పనిచేస్తాయి',
    skipToMain: 'ప్రధాన అంశానికి వెళ్లండి',
    customTab: 'కస్టమ్',
    searchLabel: 'బ్రాండ్ పేరుతో మందు జోడించండి',
    searchPlaceholder: 'ఉదా: Dolo 650 లేదా Sinarest',
    inCabinet: (n) => `ఈ పెట్టెలో (${n})`,
    clearAll: 'అన్నీ తొలగించండి',
    emptyCabinetHint:
      'పైన బ్రాండ్ పేరు వెతకండి, మందు స్ట్రిప్ స్కాన్ చేయండి, లేదా తాతయ్య, అమ్మ లేదా నాన్న ఎంచుకోండి.',
    alsoHas: 'అదనంగా',
    tabClashPaths: 'ఘర్షణలు',
    tabGraphExplorer: 'మందుల మ్యాప్',
    metricMajor: (n) => (n === 1 ? 'తీవ్రమైన హెచ్చరిక' : 'తీవ్రమైన హెచ్చరికలు'),
    metricModerate: (n) => (n === 1 ? 'మధ్యస్థ హెచ్చరిక' : 'మధ్యస్థ హెచ్చరికలు'),
    metricSwaps: (n) => (n === 1 ? 'ప్రత్యామ్నాయం' : 'ప్రత్యామ్నాయాలు'),
    checkedIn: (ms) => `మీ డివైస్‌లో ${seconds(ms)} సెకన్లలో తనిఖీ చేశాం`,
    emptyStateTitle: 'కలిపి తనిఖీ చేయడానికి మందులు జోడించండి',
    emptyStateDesc: 'బ్రాండ్ పేరు టైప్ చేయండి, స్ట్రిప్ స్కాన్ చేయండి, లేదా ఒక ఉదాహరణతో మొదలుపెట్టండి:',
    demoGrandpa: 'తాతయ్య రోజువారీ మందులు',
    demoMom: 'అమ్మ జ్వరం, జలుబు మందులు',
    demoAtorva: 'Atorva 10 + గ్రేప్‌ఫ్రూట్ జ్యూస్',
    noClashTitle: 'మా డేటాలో ఎటువంటి ఘర్షణ కనబడలేదు',
    noClashBody: (meds, foods) =>
      `${meds} ${meds === 1 ? 'మందును' : 'మందులను'}${foods > 0 ? `, ${foods} ${foods === 1 ? 'ఆహారం లేదా పానీయాన్ని' : 'ఆహారాలు లేదా పానీయాలను'}` : ''} మొత్తం 5 ఘర్షణ నియమాలతో తనిఖీ చేశాం. వాటిలో ఏ నియమమూ సరిపోలలేదు.`,
    noClashNote:
      'ఇది కేవలం సమాచారం మాత్రమే, వైద్య సలహా కాదు. మా డేటాలో ఘర్షణ లేకపోయినా ప్రమాదం లేదని హామీ కాదు — ఎప్పుడూ మీ డాక్టర్ లేదా ఫార్మసిస్ట్‌తో అడిగి నిర్ధారించుకోండి.',
    swapsHeading: 'అడగాల్సిన ప్రత్యామ్నాయాలు',
    swapRefusalHeading: 'ఈ మందుల జాబితాకు మార్పు సూచనలు లేవు',
    footerText:
      'MedClash · Relate by Neo4j (WASM) ఆధారితం · కేవలం సమాచారం మాత్రమే, వైద్య సలహా కాదు.',
    majorClashBadge: 'తీవ్రమైన ఘర్షణ',
    moderateClashBadge: 'మధ్యస్థ ఘర్షణ',
    hopPath: (h) => `${h}-హాప్ Relate మార్గం`,
    sourceLabel: 'ఆధారం:',
    showCypher: 'Cypher చూపించండి',
    hideCypher: 'Cypher దాచండి',
    copyLabel: 'కాపీ',
    copiedLabel: 'కాపీ అయింది',
    swapBadge: 'మా డేటాలో ఘర్షణ కనబడలేదు',
    trySwapBtn: 'ఈ మార్పు చూడండి',
    inCabinetTag: 'పెట్టెలో ఉంది',
    didYouMean: (name) => `మీ ఉద్దేశం ${name} నా?`,
    clashTypes: {
      duplicate_ingredient: 'ఒకే పదార్థం రెండుసార్లు',
      direct_interaction: 'ఒకదానిపై ఒకటి ప్రభావం',
      enzyme_clash: 'మందు ప్రాసెస్‌పై ప్రభావం',
      same_class: 'ఒకే రకం మందు',
      blocked_escape: 'శరీరంలో పేరుకుపోవచ్చు',
      food_interaction: 'ఆహారం లేదా పానీయం',
      spacing: 'సమయ వ్యవధి అవసరం',
    },
    blockedActivationChip: 'పనిచేయకపోవచ్చు',
    scanner: {
      scanBtn: 'స్ట్రిప్ స్కాన్',
      modalTitle: 'మందు స్ట్రిప్ లేదా బాక్స్ స్కాన్ చేయండి',
      modalSubtitle:
        'తనిఖీ మీ పరికరంలోనే నడుస్తుంది. ప్రైవేట్ పద్ధతిలో ఫోటోలు మీ పరికరంలోనే ఉంటాయి; AI చదవడం ఎంచుకుంటే ఆ ఫోటో Google Geminiకి వెళ్తుంది, MedClash దాన్ని నిల్వ చేయదు.',
      uploadPhoto: 'ఫోటో తీయండి / అప్‌లోడ్ చేయండి',
      useWebcam: 'ల్యాప్‌టాప్ వెబ్‌క్యామ్ వాడండి',
      capturePhoto: 'క్యాప్చర్ & స్కాన్',
      stopWebcam: 'కెమెరా ఆపండి',
      trySample: 'లేదా నమూనా స్ట్రిప్ ప్రయత్నించండి',
      scanningStatus: 'మందు స్ట్రిప్‌ను లోకల్‌గా చదువుతోంది…',
      foundHeading: 'గుర్తించిన బ్రాండ్లు — నిర్ధారించడానికి ట్యాప్ చేయండి',
      noBrandsFound:
        'మా డేటాలో సరిపోలే భారతీయ బ్రాండ్ కనబడలేదు. స్పష్టమైన ఫోటో తీయండి లేదా పేరుతో వెతకండి.',
      addSelected: 'పెట్టెలో జోడించండి',
      alreadyInCabinet: 'పెట్టెలో ఉంది',
      rawTextToggle: 'గుర్తించిన OCR టెక్స్ట్ చూపించండి',
      webcamError:
        'వెబ్‌క్యామ్ అందుబాటులో లేదు. "ఫోటో తీయండి / అప్‌లోడ్ చేయండి" లేదా క్రింది నమూనాను ఎంచుకోండి.',
      closeLabel: 'స్కానర్ మూసివేయండి',
    },
    doctorSheetBtn: 'డాక్టర్ విజిట్ షీట్',
    doctorSheetTitle: 'డాక్టర్ విజిట్ మందుల జాబితా',
    doctorSheetSubtitle: 'మీ డాక్టర్ లేదా ఫార్మసిస్ట్‌కు చూపించడానికి ప్రింట్ లేదా WhatsApp సారాంశం',
    printSheetBtn: 'ప్రింట్ / PDF సేవ్ చేయండి',
    copyWhatsAppBtn: 'టెక్స్ట్ కాపీ (WhatsApp)',
    copiedWhatsAppBtn: 'WhatsApp కోసం కాపీ అయింది!',
    closeBtn: 'మూసివేయండి',
    sheetDateLabel: 'తేదీ',
    sheetPatientLabel: 'కుటుంబ సభ్యులు',
    sheetMedsHeading: 'ప్రస్తుతం తీసుకుంటున్న మందులు',
    sheetFoodsHeading: 'నమోదు చేసిన ఆహారం / అలవాట్లు',
    sheetClashesHeading: 'గుర్తించిన గ్రాఫ్ ఘర్షణలు & ఆధారాలు',
    sheetQuestionsHeading: 'డాక్టర్ / ఫార్మసిస్ట్‌ను అడగాల్సిన ప్రశ్నలు',
    sheetNoClashes: 'ఈ జాబితాకు మా డేటాలో ఎటువంటి ఘర్షణ కనబడలేదు.',
    sheetPathLabel: 'ఎలా తెలిసింది',
    sheetColBrand: 'మందు',
    sheetColIngredients: 'ప్రధాన పదార్థాలు',
    sheetColForm: 'రూపం',
    sheetColTime: 'సమయం',
    sheetColMedicines: 'మందులు',
    sheetColTimingNote: 'ఈ సమయం ఎందుకు',
    sheetDefaultQuestions: [
      'ఈ మందుల్లో ఏవైనా ఒకే ప్రధాన పదార్థం లేదా ఒకే రకం మందులు రెండుసార్లు ఉన్నాయా?',
      'గుర్తించిన ఏదైనా మందు సమయం, మోతాదు లేదా బ్రాండ్ మార్చాలా?',
      'ఈ జాబితాతో పాటు ఏ ఆహారాలు లేదా ప్రిస్క్రిప్షన్ లేకుండా కొనే నొప్పి/జలుబు మందులను మానుకోవాలి?',
    ],
    heroHeadline: 'మీ కుటుంబ మందుల పెట్టెలో దాగిన డబుల్ డోస్‌ను పట్టుకోండి.',
    heroTagline: 'AI రెండో అభిప్రాయం తీసుకోండి, తర్వాత మందుల గ్రాఫ్ ఏది నిరూపించగలదో చూడండి.',
    demoUsLipitor: 'Lipitor 20 + గ్రేప్‌ఫ్రూట్ జ్యూస్',
    demoUsGrandpa: 'తాతయ్య మందులు (Plavix + Prilosec)',
    demoUsMom: 'అమ్మ జలుబు + నొప్పి మందులు (రెండుసార్లు acetaminophen)',
    countryUs: 'అమెరికా',
    countryIn: 'భారత్',
    countryLabel: 'దేశం',
    searchPlaceholderUs: 'ఉదా: Tylenol లేదా NyQuil',
    searchLabelUs: 'బ్రాండ్ పేరుతో US మందు జోడించండి',
    tryDemoBtn: 'నమూనా కేసు చూడండి (30 సెకన్లు)',
    tourAriaLabel: '3-దశల డెమో గైడ్',
    tourBadge: 'డెమో ప్రయత్నించండి · 10 సెకన్ల గైడ్',
    tourSkip: 'వదిలేయండి',
    tourLoadingEngine: 'Relate WASM లోడ్ అవుతోంది…',
    tourStep1Short: 'US ఉదాహరణ',
    tourStep2Short: 'దాగిన రెట్టింపు',
    tourStep3Short: 'భారత్: కష్టమైన కేసు',
    tourStep1Title: 'దశ 1: అమ్మ US మందుల పెట్టె, Tylenol Extra Strength + NyQuil',
    tourStep1Desc: 'లోకల్ Relate గ్రాఫ్ (Person ─TAKES→ Brand) నుండి లోడ్ అయ్యే రెండు సాధారణ US బ్రాండ్లు. షెల్ఫ్‌లో ఏమీ తప్పుగా కనిపించదు.',
    tourStep1Cta: 'అమ్మ US మందుల పెట్టె లోడ్ చేయండి',
    tourStep2Title: (n) => `దశ 2: దాగిన రెట్టింపు acetaminophen చూడండి (${n} ఘర్షణ మార్గాలు)`,
    tourStep2Desc: 'రెండు బ్రాండ్లలో acetaminophen ఉంది. ఖచ్చితమైన మల్టీ-హాప్ Relate మార్గం, ఆధారం, లైవ్ Cypher క్వెరీ కార్డ్‌లో ఉన్నాయి.',
    tourStep2Cta: 'మొదటి ఘర్షణ మార్గానికి వెళ్లండి',
    tourStep3Title: 'ఇప్పుడు కష్టమైన కేసు: ఒకే పదార్థం, వందల బ్రాండ్లు',
    tourStep3Desc: 'భారత్‌కు మారండి, ఇక్కడ paracetamol వందల బ్రాండ్ పేర్లలో దాగి ఉంటుంది. Dolo 650 + Sinarest: అదే గ్రాఫ్, అదే క్వెరీలు.',
    tourStep3Cta: 'భారత్‌కు మారండి: Dolo 650 + Sinarest',
    tourDoneTitle: 'డెమో పూర్తయింది — ఘర్షణల సంఖ్య లైవ్‌లో అప్‌డేట్ అయింది!',
    tourDoneDesc:
      'మందు స్ట్రిప్ స్కాన్ చేయండి, కేర్‌గివర్ అసిస్టెంట్‌ను అడగండి, హిందీ/తెలుగు మార్చి చూడండి, లేదా WhatsApp PNG కార్డ్ షేర్ చేయండి.',
    tourDoneCta: 'స్వేచ్ఛగా చూడండి',
    shareResultBtn: 'ఫలితం షేర్ చేయండి',
    shareCardTitle: 'ఫలితం కార్డ్ షేర్ చేయండి (WhatsApp PNG)',
    shareCardSubtitle:
      'మీ బ్రౌజర్‌లో 100% లోకల్‌గా తయారవుతుంది — మందులు, ఘర్షణ మార్గాలు, వైద్య సలహా కాదు అనే గమనిక ఉంటాయి.',
    shareCardDownloadBtn: 'PNG డౌన్‌లోడ్ చేయండి',
    shareCardCopyBtn: 'PNG కాపీ చేయండి',
    shareCardCopiedBtn: 'PNG కాపీ అయింది!',
    shareCardWhatsAppBtn: 'WhatsApp లో షేర్ చేయండి',
    shareCardDownloaded: 'PNG కార్డ్ సేవ్ అయింది — WhatsApp లో షేర్ చేయడానికి సిద్ధం.',
    shareCardCopied: 'PNG క్లిప్‌బోర్డ్‌లో కాపీ అయింది — నేరుగా WhatsApp లో పేస్ట్ చేయండి.',
    tabDailySchedule: 'రోజువారీ షెడ్యూల్',
    scheduleDisclaimer:
      'మీ డాక్టర్ లేదా ఫార్మసిస్ట్‌తో చర్చించడానికి సూచించిన రోజువారీ షెడ్యూల్ — ఇది కేవలం సమాచారం మాత్రమే, వైద్య సలహా కాదు.',
    scheduleWhyBtn: 'ఈ సమయం ఎందుకు?',
    scheduleHideWhyBtn: 'గ్రాఫ్ మార్గం దాచండి',
    scheduleEmpty: 'రోజువారీ షెడ్యూల్ చూడటానికి మందులు జోడించండి లేదా తాతయ్య, అమ్మ లేదా నాన్న ఎంచుకోండి.',
    scheduleConflictTitle: 'అన్ని వ్యవధి నియమాలను ఒకేసారి తీర్చే షెడ్యూల్ సాధ్యం కాదు',
    scheduleSlotLabels: {
      empty_stomach: 'ఉదయం (ఖాళీ కడుపుతో, 06:30)',
      breakfast: 'అల్పాహారం / టీ (08:30)',
      lunch: 'మధ్యాహ్న భోజనం (13:00)',
      evening: 'సాయంత్రం (18:00)',
      bedtime: 'పడుకునే ముందు (22:00)',
    },
    spacingBadge: (h) => `మందుల మధ్య ≥ ${h} ${h === 1 ? 'గంట' : 'గంటల'} వ్యవధి ఉంచండి`,
    foodLabels: {
      dairy: 'పాలు / పెరుగు / పనీర్',
      leafygreens: 'పాలకూర / ఆకుకూరలు',
      caffeine: 'టీ / కాఫీ',
      alcohol: 'మద్యం (Alcohol)',
      grapefruitjuice: 'గ్రేప్‌ఫ్రూట్ జ్యూస్',
      soyfoods: 'సోయా / టోఫు',
      highfibre: 'ఓట్స్ / పీచు ఎక్కువ ఉన్న ఆహారం',
      potassiumsalt: 'తక్కువ సోడియం ఉప్పు',
      highpotassium: 'అరటిపండు / కొబ్బరి నీళ్లు',
      fruitjuice: 'పండ్ల రసం',
      stjohnswort: "St John's wort",
      smoking: 'సిగరెట్ / పొగాకు',
    },
    sheetScheduleHeading: 'సూచించిన రోజువారీ షెడ్యూల్ (డాక్టర్‌తో చర్చించడానికి)',
    sheetTimingNotesHeading: 'సమయ వ్యవధి, ఆహార గమనికలు',
    shareCabinetLink: 'పెట్టె లింక్ షేర్ చేయండి',
    linkCopied: 'లింక్ కాపీ అయింది!',
    downloadCypher: 'Cypher డౌన్‌లోడ్ చేయండి',
    cypherPlayground: 'Cypher ప్లేగ్రౌండ్',
    resetDemo: 'డెమో రీసెట్ చేయండి',
    whyAGraph: 'గ్రాఫ్ ఎందుకు?',
    askCaregiverBtn: 'ప్రశ్న అడగండి',
    storageOpfs: 'ఈ డివైస్‌లో సేవ్ అయింది',
    storageInMemory: 'ఇన్-మెమరీ',
    devExportMenu: 'మరిన్ని ఎంపికలు',
    shareDoctorSheetBtn: 'డాక్టర్‌తో షేర్ చేయండి',
    sheetTabDoctor: 'డాక్టర్ విజిట్ షీట్',
    sheetTabPng: 'PNG కార్డ్ షేర్ చేయండి',
    addFoodToggle: () => 'ఆహారం, పానీయం జోడించండి',
    mobileClashesJump: (n) => `${n} ఘర్షణ: ఏం చేయాలి & ఎందుకు`,
    moreSwapsToggle: (n) => `మరో ${n} ${n === 1 ? 'ప్రత్యామ్నాయం' : 'ప్రత్యామ్నాయాలు'} చూపించండి`,
    voiceUnsupported: (loc) =>
      `ఈ బ్రౌజర్‌లో వాయిస్ ఇన్‌పుట్ (${loc}) అందుబాటులో లేదు — దయచేసి బ్రాండ్ పేరు టైప్ చేయండి లేదా స్ట్రిప్ స్కాన్ చేయండి.`,
    voiceListening: (loc) => `${loc} లో వింటోంది… "Dolo 650" వంటి పేరు చెప్పండి`,
    voiceHeard: (loc, text) => `విన్నది (${loc}): "${text}"`,
    voiceError: 'వాయిస్ రికార్డ్ కాలేదు — దయచేసి మందు పేరు టైప్ చేయండి లేదా మళ్లీ ప్రయత్నించండి.',
    largeTextLabel: 'పెద్ద అక్షరాలు',
    playPathBtn: 'మార్గం ప్లే చేయండి',
    stopPlaybackBtn: 'ఆపండి',
  },
};

function isNodeStep(step: ClashItem['path'][number]): step is PathNodeStep {
  return 'label' in step && 'name' in step;
}

interface ClashParts {
  b1: string;
  b2: string;
  ing1: string;
  ing2: string;
  enzyme: string;
  drugClass: string;
  food: string | undefined;
  hrs: number;
  dailyMg: number | null;
  doseBreakdown: string | undefined;
  direction: BlockedEscapeDirection | undefined;
}

type LocalizedClash = { title: string; summary: string; detail: string };
type ClashFormatter = (p: ClashParts) => LocalizedClash;

function extractClashParts(clash: ClashItem): ClashParts {
  const nodes = clash.path.filter(isNodeStep);
  const ingredients = nodes.filter((n) => n.label === 'Ingredient').map((n) => n.name);
  const b1 = clash.brands[0] ?? nodes[0]?.name ?? '';
  const b2 = clash.brands[1] ?? nodes[nodes.length - 1]?.name ?? '';
  const dose = parseDoseFact(clash);
  return {
    b1,
    b2,
    ing1: ingredients[0] ?? '',
    ing2: ingredients[1] ?? '',
    enzyme: nodes.find((n) => n.label === 'Enzyme')?.name ?? 'CYP',
    drugClass: nodes.find((n) => n.label === 'DrugClass')?.name ?? '',
    food: nodes.find((n) => n.label === 'Food')?.name,
    hrs: clash.spacingHours ?? 2,
    dailyMg: dose?.kind === 'daily' ? dose.totalMg : null,
    doseBreakdown: dose?.kind === 'daily' ? dose.breakdown : undefined,
    direction: clash.direction,
  };
}

const HI_CLASH_FORMATTERS: Record<ClashType, ClashFormatter> = {
  duplicate_ingredient: ({ b1, b2, ing1, dailyMg, doseBreakdown }) => {
    const ing = ing1 || 'मुख्य घटक';
    const math =
      dailyMg !== null && doseBreakdown
        ? ` कुल ${dailyMg.toLocaleString('en-US')} mg/दिन (${doseBreakdown})।`
        : '';
    return {
      title: `${b1} और ${b2} दोनों में ${ing} है`,
      summary: `दो अलग ब्रांडों से एक ही मुख्य घटक (${ing}) दो बार लिया जा रहा है।`,
      detail: `${b1} और ${b2} दोनों में ${ing} है।${math} पूरे दिन की कुल खुराक अपने डॉक्टर या फार्मासिस्ट से पक्का करें।`,
    };
  },
  same_class: ({ b1, b2, ing1, ing2, drugClass }) => {
    const cls = drugClass || 'दवा';
    return {
      title: `${b1} और ${b2} दोनों ${cls} वर्ग की दवाएँ हैं`,
      summary: `${ing1 || b1} और ${ing2 || b2} एक ही ${cls} वर्ग में आते हैं, जिससे साइड इफ़ेक्ट का ख़तरा बढ़ सकता है।`,
      detail: `एक ही ${cls} वर्ग की दो दवाएँ (${ing1 || b1} और ${ing2 || b2}) साथ लेने से साइड इफ़ेक्ट बढ़ सकते हैं।`,
    };
  },
  enzyme_clash: ({ b1, b2, ing1, enzyme, food }) => {
    const perp = food ?? b2;
    return {
      title: `${b1} और ${perp} के बीच ${enzyme} एंजाइम टकराव`,
      summary: `${b1} (${ing1}) को शरीर में ${enzyme} एंजाइम प्रोसेस करता है, जिस पर ${perp} असर डालता है।`,
      detail: `${perp} शरीर में ${enzyme} एंजाइम के काम पर असर डाल सकता है, जिससे ${b1} का स्तर बढ़ या घट सकता है।`,
    };
  },
  blocked_escape: ({ b1, ing1, enzyme, direction }) => {
    const sub = ing1 || b1;
    if (direction === 'activation_blocked') {
      return {
        title: `${b1} (${sub}) को सक्रिय करने वाले सभी CYP रास्ते बंद हैं`,
        summary: `${sub} को सक्रिय रूप में बदलने वाले सभी CYP एंजाइम रास्ते (${enzyme}) इस अलमारी की दूसरी दवाइयों या खान-पान से बंद हैं, इसलिए यह काम नहीं कर सकती।`,
        detail: `${sub} अपने सक्रिय रूप में नहीं बदल पाएगी, इसलिए यह काम नहीं कर सकती — डॉक्टर या फार्मासिस्ट से जाँच ज़रूरी है।`,
      };
    }
    return {
      title: `${b1} (${sub}) के निकासी के सभी CYP रास्ते बंद हैं`,
      summary: `${sub} को शरीर से निकालने वाले सभी CYP एंजाइम रास्ते (${enzyme}) इस अलमारी की दूसरी दवाइयों या खान-पान से बंद हो गए हैं।`,
      detail: `${sub} के लिए कोई दूसरा CYP एंजाइम रास्ता खाली नहीं है — डॉक्टर या फार्मासिस्ट से जाँच ज़रूरी है।`,
    };
  },
  food_interaction: ({ b1, b2, ing1, food }) => {
    const fd = food ?? b2;
    return {
      title: `${fd} और ${b1} के बीच खान-पान का टकराव`,
      summary: `${fd} के कारण शरीर में ${b1} (${ing1}) के सोखने या इसके असर पर फ़र्क़ पड़ सकता है।`,
      detail: `${fd} और ${b1} को साथ लेने से पहले अपने डॉक्टर या फार्मासिस्ट से समय और खुराक के बारे में पूछ लें।`,
    };
  },
  spacing: ({ b1, b2, ing1, food, hrs }) => {
    const target = food ?? b2;
    return {
      title: `${b1} और ${target} के बीच ≥ ${hrs} घंटे का अंतर रखें`,
      summary: `${b1} (${ing1}) और ${target} के बीच कम से कम ${hrs} घंटे का अंतर रखना ज़रूरी है, ताकि शरीर दवा को ठीक से सोख सके।`,
      detail: `एक साथ लेने पर दवा का असर कम हो सकता है। कम से कम ${hrs} घंटे का अंतर रखें।`,
    };
  },
  direct_interaction: ({ b1, b2, ing1, ing2 }) => ({
    title: `${b1} और ${b2} के बीच सीधा दवा टकराव`,
    summary: `${ing1 || b1} और ${ing2 || b2} के बीच दर्ज दवा-दवा टकराव है।`,
    detail: `${b1} (${ing1}) और ${b2} (${ing2}) को साथ लेने पर दर्ज दवा-दवा टकराव का ख़तरा है।`,
  }),
};

const TE_CLASH_FORMATTERS: Record<ClashType, ClashFormatter> = {
  duplicate_ingredient: ({ b1, b2, ing1, dailyMg, doseBreakdown }) => {
    const ing = ing1 || 'ప్రధాన పదార్థం';
    const math =
      dailyMg !== null && doseBreakdown
        ? ` రోజుకు మొత్తం ${dailyMg.toLocaleString('en-US')} mg (${doseBreakdown}).`
        : '';
    return {
      title: `${b1} మరియు ${b2} రెండింటిలోనూ ${ing} ఉంది`,
      summary: `రెండు వేర్వేరు బ్రాండ్ల ద్వారా ఒకే ప్రధాన పదార్థం (${ing}) రెండుసార్లు తీసుకుంటున్నారు.`,
      detail: `${b1} మరియు ${b2} రెండింటిలోనూ ${ing} ఉంది.${math} రోజువారీ మొత్తం మోతాదును మీ డాక్టర్ లేదా ఫార్మసిస్ట్‌తో నిర్ధారించుకోండి.`,
    };
  },
  same_class: ({ b1, b2, ing1, ing2, drugClass }) => {
    const cls = drugClass || 'మందుల';
    return {
      title: `${b1}, ${b2} రెండూ ${cls} రకం మందులు`,
      summary: `${ing1 || b1}, ${ing2 || b2} ఒకే ${cls} రకం మందులు; సైడ్ ఎఫెక్ట్స్ ప్రమాదం పెరగవచ్చు.`,
      detail: `ఒకే ${cls} రకానికి చెందిన రెండు మందులు (${ing1 || b1}, ${ing2 || b2}) కలిపి తీసుకోవడం వల్ల సైడ్ ఎఫెక్ట్స్ పెరగవచ్చు.`,
    };
  },
  enzyme_clash: ({ b1, b2, ing1, enzyme, food }) => {
    const perp = food ?? b2;
    return {
      title: `${b1} మరియు ${perp} మధ్య ${enzyme} ఎంజైమ్ ఘర్షణ`,
      summary: `${b1} (${ing1}) ను శరీరంలో ${enzyme} ఎంజైమ్ ప్రాసెస్ చేస్తుంది; దీనిపై ${perp} ప్రభావం చూపుతుంది.`,
      detail: `${perp} శరీరంలో ${enzyme} ఎంజైమ్‌ను ప్రభావితం చేస్తుంది, దీనివల్ల ${b1} స్థాయిలు మారవచ్చు.`,
    };
  },
  blocked_escape: ({ b1, ing1, enzyme, direction }) => {
    const sub = ing1 || b1;
    if (direction === 'activation_blocked') {
      return {
        title: `${b1} (${sub}) ను యాక్టివేట్ చేసే అన్ని CYP ఎంజైమ్ మార్గాలు మూసుకుపోయాయి`,
        summary: `${sub} ను చురుకైన రూపంలోకి మార్చే అన్ని CYP ఎంజైమ్ మార్గాలు (${enzyme}) ఈ పెట్టెలోని ఇతర మందులు లేదా ఆహారం వల్ల మూసుకుపోయాయి, కాబట్టి ఇది పనిచేయకపోవచ్చు.`,
        detail: `${sub} దాని చురుకైన రూపంలోకి మారకపోవచ్చు, కాబట్టి ఇది పనిచేయకపోవచ్చు — డాక్టర్ లేదా ఫార్మసిస్ట్‌తో తప్పకుండా తనిఖీ చేయించుకోండి.`,
      };
    }
    return {
      title: `${b1} (${sub}) బయటకు పోయే అన్ని CYP ఎంజైమ్ మార్గాలు మూసుకుపోయాయి`,
      summary: `${sub} ను శరీరం నుంచి బయటకు పంపే అన్ని CYP ఎంజైమ్ మార్గాలు (${enzyme}) ఈ పెట్టెలోని ఇతర మందులు లేదా ఆహారం వల్ల మూసుకుపోయాయి.`,
      detail: `${sub} కు వేరే CYP ఎంజైమ్ మార్గం ఖాళీగా లేదు — డాక్టర్ లేదా ఫార్మసిస్ట్‌తో తప్పకుండా తనిఖీ చేయించుకోండి.`,
    };
  },
  food_interaction: ({ b1, b2, ing1, food }) => {
    const fd = food ?? b2;
    return {
      title: `${fd} మరియు ${b1} మధ్య ఆహారం-మందు ఘర్షణ`,
      summary: `${fd} వల్ల శరీరం ${b1} (${ing1}) ను గ్రహించే తీరు లేదా దాని ప్రభావం మారవచ్చు.`,
      detail: `${fd} మరియు ${b1} కలిపి తీసుకునే ముందు సమయం మరియు మోతాదు గురించి మీ డాక్టర్ లేదా ఫార్మసిస్ట్‌ను అడగండి.`,
    };
  },
  spacing: ({ b1, b2, food, hrs }) => {
    const target = food ?? b2;
    const unit = hrs === 1 ? 'గంట' : 'గంటల';
    return {
      title: `${b1} మరియు ${target} మధ్య ≥ ${hrs} ${unit} వ్యవధి ఉంచండి`,
      summary: `${b1} మరియు ${target} మధ్య కనీసం ${hrs} ${unit} వ్యవధి అవసరం.`,
      detail: `ఒకేసారి తీసుకుంటే మందు ప్రభావం తగ్గవచ్చు. కనీసం ${hrs} ${unit} వ్యవధి పాటించండి.`,
    };
  },
  direct_interaction: ({ b1, b2, ing1, ing2 }) => ({
    title: `${b1} మరియు ${b2} మధ్య నేరుగా మందుల ఘర్షణ`,
    summary: `${ing1 || b1} మరియు ${ing2 || b2} మధ్య నమోదైన మందుల ఘర్షణ ఉంది.`,
    detail: `${b1} (${ing1}) మరియు ${b2} (${ing2}) కలిపి తీసుకోవడం వల్ల నమోదైన మందుల ఘర్షణ ప్రమాదం ఉంది.`,
  }),
};

/** Chip text for a clash, distinguishing blocked prodrug activation from blocked clearance. */
export function clashTypeLabel(clash: Pick<ClashItem, 'type' | 'direction'>, lang: Lang): string {
  const t = STRINGS[lang];
  if (clash.type === 'blocked_escape' && clash.direction === 'activation_blocked') {
    return t.blockedActivationChip;
  }
  return t.clashTypes[clash.type];
}

/**
 * Localize clash title, summary, and detail while preserving brand, ingredient,
 * enzyme, and drug class names verbatim.
 */
export function localizeClash(clash: ClashItem, lang: Lang): LocalizedClash {
  if (lang === 'en') {
    return { title: clash.title, summary: clash.summary, detail: clash.detail };
  }
  const formatters = lang === 'hi' ? HI_CLASH_FORMATTERS : TE_CLASH_FORMATTERS;
  return formatters[clash.type](extractClashParts(clash));
}

export function localizeSwapReason(swap: SaferSwapItem, lang: Lang): string {
  if (lang === 'en') return swap.reason;
  if (lang === 'hi') {
    return `${swap.swapBrand} (${swap.ingredient}) ${swap.condition} के लिए इस्तेमाल होती है और हमारे डेटा में अलमारी की बाकी दवाइयों से कोई टकराव नहीं मिला।`;
  }
  return `${swap.swapBrand} (${swap.ingredient}) ను ${swap.condition} కోసం వాడతారు; మా డేటాలో మిగిలిన మందులతో ఏ ఘర్షణా కనబడలేదు.`;
}

const PERSON_LABELS: Record<Exclude<Lang, 'en'>, Record<string, string>> = {
  hi: { Grandpa: 'दादाजी', Mom: 'माँ', Dad: 'पापा', Custom: 'कस्टम' },
  te: { Grandpa: 'తాతయ్య', Mom: 'అమ్మ', Dad: 'నాన్న', Custom: 'కస్టమ్' },
};

/** Display-only household name in the active language (internal keys stay Grandpa / Mom / Dad / Custom). */
export function localizePersonName(name: string, lang: Lang): string {
  if (lang === 'en') return name === 'Custom' ? STRINGS.en.customTab : name;
  return PERSON_LABELS[lang][name] ?? name;
}

const US_BREAKFAST_LABEL: Record<Lang, string> = {
  en: 'Breakfast (08:30)',
  hi: 'नाश्ता (08:30)',
  te: 'అల్పాహారం (08:30)',
};

/** Slot label for the daily schedule; drops "Chai" in the US pack. */
export function scheduleSlotLabel(slot: TimetableSlotKey, lang: Lang, country: CountryCode = 'in'): string {
  if (country === 'us' && slot === 'breakfast') return US_BREAKFAST_LABEL[lang];
  return STRINGS[lang].scheduleSlotLabels[slot];
}
