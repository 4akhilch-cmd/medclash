import type { StripScannerStrings } from './components/StripScanner';
import type { ClashItem, ClashType, PathNodeStep, SaferSwapItem, TimetableSlotKey } from './types';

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
  sheetDefaultQuestions: string[];
  heroHeadline: string;
  heroTagline: string;
  heroProofScore: string;
  heroProofDetail: string;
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
    worksOffline: 'Works offline',
    settingsBtn: 'Settings',
    underTheHood: 'Under the hood',
    forDevelopers: 'For developers',
    loadingTitle: 'Opening the medicine data…',
    loadingBody: 'It loads once and then works on your device, even offline.',
    disclaimerStrong: 'Information only, not medical advice.',
    disclaimerRest:
      'Check with your doctor or pharmacist before starting, stopping, or changing any medicine.',
    subtitle: 'Check your family’s medicines together',
    localEnginePill: 'Relate WASM · 100% local',
    householdTitle: 'Whose medicines?',
    sampleHouseholdNote: 'Sample households — Grandpa, Mom, and Dad are example data, not real people.',
    editCabinetToggle: (n) => `Medicines (${n}) — add, scan, or ask`,
    engineReadyPill: (n) => `Works offline · ${n.toLocaleString('en-IN')}-node graph`,
    smartSearchLabel: 'Typos and Hindi or Telugu names are fine',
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
      'MedClash · Powered by Relate by Neo4j (WASM) · Built with Google Antigravity · Information only, not medical advice.',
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
    scanner: {
      scanBtn: 'Scan a strip',
      modalTitle: 'Scan a medicine strip or box',
      modalSubtitle:
        '100% local in-browser OCR (Tesseract.js) + Relate 64-dim trigram vector search. No photo leaves your device.',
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
    sheetPathLabel: 'Graph path',
    sheetDefaultQuestions: [
      'Are any of these medicines duplicating the same active ingredient or drug class?',
      'Should the timing, dose, or brand of any flagged medicine be adjusted?',
      'Are there specific foods or over-the-counter pain/cold strips to avoid with this list?',
    ],
    heroHeadline: 'Catch the double dose hiding in your family\'s medicine cabinet.',
    heroTagline: 'Get an AI second opinion, then see what the medicine graph can prove.',
    heroProofScore: '37/40',
    heroProofDetail: 'on our blind test with AI and graph together · AI alone 36 · graph alone 26',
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
      stjohnswort: "St John's wort",
      smoking: 'Smoking / Tobacco',
    },
    sheetScheduleHeading: 'Suggested Daily Schedule (to discuss with doctor)',
    sheetTimingNotesHeading: 'Timing & Indian Diet Notes',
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
    mobileClashesJump: (n) => `See ${n} clash ${n === 1 ? 'warning' : 'warnings'}`,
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
    worksOffline: 'ऑफ़लाइन चलता है',
    settingsBtn: 'सेटिंग',
    underTheHood: 'तकनीकी विवरण',
    forDevelopers: 'डेवलपर के लिए',
    loadingTitle: 'दवाओं का डेटा खुल रहा है…',
    loadingBody: 'यह एक बार लोड होता है, फिर आपके डिवाइस पर ऑफ़लाइन भी चलता है।',
    disclaimerStrong: 'केवल जानकारी के लिए, डॉक्टरी सलाह नहीं।',
    disclaimerRest:
      'कोई भी दवा शुरू करने, बंद करने या बदलने से पहले अपने डॉक्टर या फार्मासिस्ट से सलाह लें।',
    subtitle: 'परिवार की दवाइयाँ एक साथ जाँचें',
    localEnginePill: 'Relate WASM · 100% लोकल',
    householdTitle: 'किसकी दवाइयाँ?',
    sampleHouseholdNote: 'नमूना परिवार — Grandpa, Mom और Dad उदाहरण डेटा हैं, वास्तविक लोग नहीं।',
    editCabinetToggle: (n) => `दवाइयाँ (${n}) — जोड़ें, स्कैन करें या पूछें`,
    engineReadyPill: (n) => `ऑफ़लाइन चलता है · ${n.toLocaleString('en-IN')} नोड ग्राफ़`,
    smartSearchLabel: 'गलत वर्तनी या हिंदी/तेलुगु नाम भी चलेंगे',
    customTab: 'कस्टम',
    searchLabel: 'ब्रांड नाम से दवा जोड़ें',
    searchPlaceholder: 'जैसे Dolo 650 या Sinarest',
    inCabinet: (n) => `इस अलमारी में (${n})`,
    clearAll: 'सब हटाएँ',
    emptyCabinetHint:
      'ऊपर भारतीय दवा का नाम खोजें, दवा का पत्ता स्कैन करें, या Grandpa, Mom, या Dad चुनें।',
    alsoHas: 'साथ में',
    tabClashPaths: 'टकराव',
    tabGraphExplorer: 'दवा नक्शा',
    metricMajor: () => 'गंभीर चेतावनी',
    metricModerate: () => 'मध्यम चेतावनी',
    metricSwaps: () => 'बदलाव सुझाव',
    checkedIn: (ms) => `आपके डिवाइस पर ${seconds(ms)} सेकंड में जाँचा गया`,
    emptyStateTitle: 'साथ में जाँचने के लिए दवाइयाँ जोड़ें',
    emptyStateDesc: 'ब्रांड नाम लिखें, पत्ता स्कैन करें, या एक उदाहरण से शुरू करें:',
    demoGrandpa: 'Grandpa की रोज़ की दवाइयाँ',
    demoMom: 'Mom की बुखार और सर्दी की दवाइयाँ',
    demoAtorva: 'Atorva 10 + Grapefruit juice',
    noClashTitle: 'हमारे डेटा में कोई टकराव नहीं मिला',
    noClashBody: (meds, foods) =>
      `${meds} दवाइयों${foods > 0 ? ` और ${foods} खाने-पीने की चीज़ों` : ''} को सभी 5 टकराव नियमों से जाँचा गया। कोई नियम लागू नहीं हुआ।`,
    noClashNote:
      'केवल जानकारी के लिए, चिकित्सकीय सलाह नहीं। हमारे डेटा में टकराव न मिलने का अर्थ जोखिम न होना नहीं है — हमेशा डॉक्टर या फार्मासिस्ट से पुष्टि करें।',
    swapsHeading: 'पूछने लायक विकल्प',
    swapRefusalHeading: 'इस दवा-सूची के लिए कोई बदलाव सुझाव नहीं',
    footerText:
      'MedClash · Relate by Neo4j (WASM) द्वारा संचालित · Google Antigravity से निर्मित · केवल जानकारी के लिए, चिकित्सकीय सलाह नहीं।',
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
      direct_interaction: 'दवाओं का आपसी असर',
      enzyme_clash: 'दवा टूटने पर असर',
      same_class: 'एक ही प्रकार की दवा',
      blocked_escape: 'शरीर में जमा हो सकती है',
      food_interaction: 'खाना या पेय',
      spacing: 'समय का अंतर ज़रूरी',
    },
    scanner: {
      scanBtn: 'पत्ता स्कैन करें',
      modalTitle: 'दवा का पत्ता या डिब्बा स्कैन करें',
      modalSubtitle:
        '100% लोकल ब्राउज़र OCR (Tesseract.js) + Relate ट्राइग्राम वेक्टर सर्च। कोई फ़ोटो बाहर नहीं जाती।',
      uploadPhoto: 'फ़ोटो लें / इमेज अपलोड करें',
      useWebcam: 'लैपटॉप वेबकैम उपयोग करें',
      capturePhoto: 'कैप्चर व स्कैन करें',
      stopWebcam: 'कैमरा बंद करें',
      trySample: 'या सैंपल पत्ता आज़माएँ',
      scanningStatus: 'दवा का पत्ता लोकल पढ़ा जा रहा है…',
      foundHeading: 'मिले ब्रांड — पुष्टि के लिए टैप करें',
      noBrandsFound:
        'हमारे डेटा में कोई मिलता भारतीय ब्रांड नहीं मिला। साफ़ फ़ोटो लें या नाम से खोजें।',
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
    printSheetBtn: 'प्रिंट / PDF सहेजें',
    copyWhatsAppBtn: 'टेक्स्ट कॉपी करें (WhatsApp)',
    copiedWhatsAppBtn: 'WhatsApp के लिए कॉपी हुआ!',
    closeBtn: 'बंद करें',
    sheetDateLabel: 'दिनांक',
    sheetPatientLabel: 'परिवार के सदस्य',
    sheetMedsHeading: 'अलमारी में मौजूदा दवाइयाँ',
    sheetFoodsHeading: 'दर्ज भोजन / जीवनशैली',
    sheetClashesHeading: 'पाए गए ग्राफ़ टकराव व स्रोत',
    sheetQuestionsHeading: 'डॉक्टर / फार्मासिस्ट से पूछने के सवाल',
    sheetNoClashes: 'इस सूची के लिए हमारे डेटा में कोई टकराव नहीं मिला।',
    sheetPathLabel: 'ग्राफ़ पथ',
    sheetDefaultQuestions: [
      'क्या इनमें से कोई दवा एक ही सक्रिय घटक या दवा वर्ग को दोहरा रही है?',
      'क्या किसी चिह्नित दवा का समय, खुराक या ब्रांड बदलना चाहिए?',
      'इस सूची के साथ किन खाद्य पदार्थों या बुखार/सर्दी की ओवर-द-काउंटर दवाओं से बचना चाहिए?',
    ],
    heroHeadline: 'अपने परिवार की दवा अलमारी में छिपी दोहरी खुराक पकड़ें।',
    heroTagline: 'AI की दूसरी राय लें, फिर देखें कि दवा-ग्राफ़ क्या साबित कर सकता है।',
    heroProofScore: '37/40',
    heroProofDetail: 'हमारे ब्लाइंड टेस्ट में AI और ग्राफ़ साथ में · सिर्फ़ AI 36 · सिर्फ़ ग्राफ़ 26',
    demoUsLipitor: 'Lipitor 20 + Grapefruit juice',
    demoUsGrandpa: 'दादाजी की दवाइयाँ (Plavix + Prilosec)',
    demoUsMom: 'माँ की सर्दी + दर्द की दवा (दोहरा acetaminophen)',
    countryUs: 'अमेरिका',
    countryIn: 'भारत',
    countryLabel: 'देश',
    searchPlaceholderUs: 'जैसे Tylenol या NyQuil',
    searchLabelUs: 'ब्रांड नाम से US दवा जोड़ें',
    tryDemoBtn: 'असली उदाहरण देखें (30 सेकंड)',
    tourAriaLabel: '3-चरणीय डेमो गाइड',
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
    tourStep2Desc: 'दोनों ब्रांड में acetaminophen है। सटीक मल्टी-हॉप Relate पथ, स्रोत और लाइव Cypher क्वेरी कार्ड पर दिखती है।',
    tourStep2Cta: 'पहले टकराव पथ पर जाएँ',
    tourStep3Title: 'अब सबसे कठिन मामला: एक ही घटक, सैकड़ों ब्रांड',
    tourStep3Desc: 'भारत पर जाएँ, जहाँ paracetamol सैकड़ों ब्रांड नामों में छिपा है। Dolo 650 + Sinarest: वही ग्राफ़, वही क्वेरी।',
    tourStep3Cta: 'भारत पर जाएँ: Dolo 650 + Sinarest',
    tourDoneTitle: 'डेमो पूरा हुआ — टकराव संख्या लाइव अपडेट हुई!',
    tourDoneDesc:
      'अब दवा का पत्ता स्कैन करें, केयरगिवर असिस्टेंट से पूछें, या WhatsApp PNG कार्ड साझा करें।',
    tourDoneCta: 'आगे देखें',
    shareResultBtn: 'परिणाम साझा करें',
    shareCardTitle: 'परिणाम कार्ड साझा करें (WhatsApp PNG)',
    shareCardSubtitle:
      'आपके ब्राउज़र में 100% लोकल निर्मित — दवाइयाँ, टकराव पथ और चिकित्सकीय अस्वीकरण शामिल।',
    shareCardDownloadBtn: 'PNG डाउनलोड करें',
    shareCardCopyBtn: 'PNG कॉपी करें',
    shareCardCopiedBtn: 'PNG कॉपी हुआ!',
    shareCardWhatsAppBtn: 'WhatsApp पर साझा करें',
    shareCardDownloaded: 'PNG कार्ड सहेजा गया — WhatsApp पर भेजने के लिए तैयार।',
    shareCardCopied: 'PNG क्लिपबोर्ड में कॉपी हुआ — सीधे WhatsApp में पेस्ट करें।',
    tabDailySchedule: 'दैनिक समय',
    scheduleDisclaimer:
      'अपने डॉक्टर या फार्मासिस्ट के साथ चर्चा के लिए एक संभावित दैनिक समय-सारणी — केवल जानकारी के लिए, चिकित्सकीय सलाह नहीं।',
    scheduleWhyBtn: 'यह समय क्यों?',
    scheduleHideWhyBtn: 'ग्राफ़ पथ छुपाएँ',
    scheduleEmpty: 'रोज़ का शेड्यूल देखने के लिए दवाइयाँ जोड़ें या दादाजी, माँ या पापा चुनें।',
    scheduleConflictTitle: 'कोई भी शेड्यूल दवाओं के बीच के सभी अंतर के नियम एक साथ पूरे नहीं करता',
    scheduleSlotLabels: {
      empty_stomach: 'सुबह (खाली पेट, 06:30)',
      breakfast: 'नाश्ता / चाय (08:30)',
      lunch: 'दोपहर का भोजन (13:00)',
      evening: 'शाम (18:00)',
      bedtime: 'सोने से पहले (22:00)',
    },
    spacingBadge: (h) => `खुराक में ≥ ${h} घंटे का अंतर रखें`,
    foodLabels: {
      dairy: 'दूध / दही / पनीर',
      leafygreens: 'पालक / हरी सब्ज़ी',
      caffeine: 'चाय / कॉफ़ी',
      alcohol: 'शराब (Alcohol)',
      grapefruitjuice: 'चकोतरा जूस (Grapefruit)',
      stjohnswort: "St John's wort",
      smoking: 'धूम्रपान (Smoking)',
    },
    sheetScheduleHeading: 'सुझाया गया रोज़ का शेड्यूल (डॉक्टर से बात करने के लिए)',
    sheetTimingNotesHeading: 'समय अंतराल व भारतीय आहार नोट्स',
    shareCabinetLink: 'अलमारी लिंक साझा करें',
    linkCopied: 'लिंक कॉपी हुआ!',
    downloadCypher: 'Cypher डाउनलोड करें',
    cypherPlayground: 'Cypher प्लेग्राउंड',
    resetDemo: 'डेमो रीसेट करें',
    whyAGraph: 'ग्राफ़ क्यों?',
    askCaregiverBtn: 'सवाल पूछें',
    storageOpfs: 'इस डिवाइस पर सहेजा गया',
    storageInMemory: 'इन-मेमोरी',
    devExportMenu: 'और विकल्प',
    shareDoctorSheetBtn: 'डॉक्टर को दिखाएँ',
    sheetTabDoctor: 'डॉक्टर विज़िट शीट',
    sheetTabPng: 'PNG कार्ड साझा करें',
    addFoodToggle: () => 'खाना या पेय जोड़ें',
    mobileClashesJump: (n) => `${n} टकराव चेतावनी देखें`,
    moreSwapsToggle: (n) => `${n} और विकल्प देखें`,
    voiceUnsupported: (loc) =>
      `इस ब्राउज़र में वॉइस इनपुट (${loc}) समर्थित नहीं है — कृपया दवा का नाम टाइप करें या पत्ता स्कैन करें।`,
    voiceListening: (loc) => `${loc} में सुन रहे हैं… "Dolo 650" जैसा नाम बोलें`,
    voiceHeard: (loc, text) => `सुना (${loc}): "${text}"`,
    voiceError: 'आवाज़ नहीं सुनी जा सकी — कृपया दवा का नाम टाइप करें या फिर प्रयास करें।',
    largeTextLabel: 'बड़े अक्षर',
    playPathBtn: 'पथ चलाएँ',
    stopPlaybackBtn: 'रोकें',
  },

  te: {
    worksOffline: 'ఆఫ్‌లైన్‌లో పనిచేస్తుంది',
    settingsBtn: 'సెట్టింగ్‌లు',
    underTheHood: 'సాంకేతిక వివరాలు',
    forDevelopers: 'డెవలపర్ల కోసం',
    loadingTitle: 'మందుల డేటా తెరుచుకుంటోంది…',
    loadingBody: 'ఒకసారి లోడ్ అయ్యాక మీ పరికరంలో ఆఫ్‌లైన్‌లో కూడా పనిచేస్తుంది.',
    disclaimerStrong: 'ఇది కేవలం సమాచారం మాత్రమే, వైద్య సలహా కాదు.',
    disclaimerRest:
      'ఏదైనా మందు ప్రారంభించే, ఆపే లేదా మార్చే ముందు మీ డాక్టర్ లేదా ఫార్మసిస్ట్‌ను సంప్రదించండి.',
    subtitle: 'కుటుంబ మందులను కలిపి తనిఖీ చేయండి',
    localEnginePill: 'Relate WASM · 100% లోకల్',
    householdTitle: 'ఎవరి మందులు?',
    sampleHouseholdNote: 'నమూనా కుటుంబాలు — Grandpa, Mom, Dad ఉదాహరణ డేటా మాత్రమే, నిజమైన వ్యక్తులు కారు.',
    editCabinetToggle: (n) => `మందులు (${n}) — మార్చండి / స్కాన్`,
    engineReadyPill: (n) => `ఆఫ్‌లైన్‌లో పనిచేస్తుంది · ${n.toLocaleString('en-IN')} నోడ్ గ్రాఫ్`,
    smartSearchLabel: 'అక్షర దోషాలు, హిందీ/తెలుగు పేర్లు కూడా పనిచేస్తాయి',
    customTab: 'కస్టమ్',
    searchLabel: 'బ్రాండ్ పేరుతో మందు జోడించండి',
    searchPlaceholder: 'ఉదా: Dolo 650 లేదా Sinarest',
    inCabinet: (n) => `ఈ పెట్టెలో (${n})`,
    clearAll: 'అన్నీ తొలగించండి',
    emptyCabinetHint:
      'పైన భారతీయ బ్రాండ్ పేరు వెతకండి, మందు స్ట్రిప్ స్కాన్ చేయండి, లేదా Grandpa, Mom, Dad ఎంచుకోండి.',
    alsoHas: 'అదనంగా',
    tabClashPaths: 'ఘర్షణలు',
    tabGraphExplorer: 'మందుల మ్యాప్',
    metricMajor: () => 'ప్రధాన హెచ్చరికలు',
    metricModerate: () => 'మధ్యస్థ హెచ్చరికలు',
    metricSwaps: () => 'ప్రత్యామ్నాయాలు',
    checkedIn: (ms) => `మీ పరికరంలో ${seconds(ms)} సెకన్లలో తనిఖీ చేయబడింది`,
    emptyStateTitle: 'కలిపి తనిఖీ చేయడానికి మందులు జోడించండి',
    emptyStateDesc: 'బ్రాండ్ పేరు టైప్ చేయండి, స్ట్రిప్ స్కాన్ చేయండి, లేదా ఒక ఉదాహరణతో ప్రారంభించండి:',
    demoGrandpa: 'Grandpa రోజువారీ మందులు',
    demoMom: 'Mom జ్వరం, జలుబు మందులు',
    demoAtorva: 'Atorva 10 + Grapefruit juice',
    noClashTitle: 'మా డేటాలో ఎటువంటి ఔషధ ఘర్షణ కనబడలేదు',
    noClashBody: (meds, foods) =>
      `${meds} మందులను${foods > 0 ? `, ${foods} ఆహార అంశాలను` : ''} మొత్తం 5 ఘర్షణ నియమాలతో తనిఖీ చేశాం. ఏ నియమం వర్తించలేదు.`,
    noClashNote:
      'ఇది కేవలం సమాచారం మాత్రమే, వైద్య సలహా కాదు. మా డేటాలో ఘర్షణ లేకపోవడం ప్రమాదం లేదని హామీ కాదు — ఎల్లప్పుడూ డాక్టర్ లేదా ఫార్మసిస్ట్‌ను నిర్ధారించుకోండి.',
    swapsHeading: 'అడగదగిన ప్రత్యామ్నాయాలు',
    swapRefusalHeading: 'ఈ మందుల జాబితాకు మార్పు సూచనలు లేవు',
    footerText:
      'MedClash · Relate by Neo4j (WASM) ఆధారితం · Google Antigravity తో నిర్మించబడింది · కేవలం సమాచారం మాత్రమే, వైద్య సలహా కాదు.',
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
      enzyme_clash: 'మందు విచ్ఛిన్నంపై ప్రభావం',
      same_class: 'ఒకే రకం మందు',
      blocked_escape: 'శరీరంలో పేరుకుపోవచ్చు',
      food_interaction: 'ఆహారం లేదా పానీయం',
      spacing: 'సమయ వ్యవధి అవసరం',
    },
    scanner: {
      scanBtn: 'స్ట్రిప్ స్కాన్',
      modalTitle: 'మందు స్ట్రిప్ లేదా బాక్స్ స్కాన్ చేయండి',
      modalSubtitle:
        '100% లోకల్ బ్రౌజర్ OCR (Tesseract.js) + Relate ట్రైగ్రామ్ వెక్టర్ సెర్చ్. ఏ ఫోటో బయటకు వెళ్లదు.',
      uploadPhoto: 'ఫోటో తీయండి / అప్‌లోడ్ చేయండి',
      useWebcam: 'ల్యాప్‌టాప్ వెబ్‌క్యామ్ వాడండి',
      capturePhoto: 'క్యాప్చర్ & స్కాన్',
      stopWebcam: 'కెమెరా ఆపండి',
      trySample: 'లేదా నమూనా స్ట్రిప్ ప్రయత్నించండి',
      scanningStatus: 'మందు స్ట్రిప్ లోకల్‌గా చదువుతోంది…',
      foundHeading: 'గుర్తించిన బ్రాండ్లు — నిర్ధారించడానికి ట్యాప్ చేయండి',
      noBrandsFound:
        'మా డేటాలో సరిపోలే భారతీయ బ్రాండ్ కనబడలేదు. స్పష్టమైన ఫోటో తీయండి లేదా పేరుతో వెతకండి.',
      addSelected: 'పెట్టెలో జోడించండి',
      alreadyInCabinet: 'పెట్టెలో ఉంది',
      rawTextToggle: 'గుర్తించిన OCR టెక్స్ట్ చూపించు',
      webcamError:
        'వెబ్‌క్యామ్ అందుబాటులో లేదు. "ఫోటో తీయండి / అప్‌లోడ్ చేయండి" లేదా క్రింది నమూనాను ఎంచుకోండి.',
      closeLabel: 'స్కానర్ మూసివేయి',
    },
    doctorSheetBtn: 'డాక్టర్ విజిట్ షీట్',
    doctorSheetTitle: 'డాక్టర్ సందర్శన మందుల జాబితా',
    doctorSheetSubtitle: 'మీ డాక్టర్ లేదా ఫార్మసిస్ట్‌కు చూపించడానికి ప్రింట్ లేదా WhatsApp సారాంశం',
    printSheetBtn: 'ప్రింట్ / PDF సేవ్ చేయండి',
    copyWhatsAppBtn: 'టెక్స్ట్ కాపీ (WhatsApp)',
    copiedWhatsAppBtn: 'WhatsApp కోసం కాపీ అయింది!',
    closeBtn: 'మూసివేయండి',
    sheetDateLabel: 'తేదీ',
    sheetPatientLabel: 'కుటుంబ సభ్యుడు',
    sheetMedsHeading: 'ప్రస్తుతం తీసుకుంటున్న మందులు',
    sheetFoodsHeading: 'నమోదు చేసిన ఆహారం / జీవనశైలి',
    sheetClashesHeading: 'గుర్తించిన గ్రాఫ్ ఘర్షణలు & ఆధారాలు',
    sheetQuestionsHeading: 'డాక్టర్ / ఫార్మసిస్ట్‌ను అడగవలసిన ప్రశ్నలు',
    sheetNoClashes: 'ఈ జాబితాకు మా డేటాలో ఎటువంటి ఘర్షణ కనబడలేదు.',
    sheetPathLabel: 'గ్రాఫ్ మార్గం',
    sheetDefaultQuestions: [
      'ఈ మందుల్లో ఏవైనా ఒకే క్రియాశీల పదార్థం లేదా ఒకే ఔషధ వర్గాన్ని పునరావృతం చేస్తున్నాయా?',
      'గుర్తించిన ఏదైనా మందు సమయం, మోతాదు లేదా బ్రాండ్ మార్చాలా?',
      'ఈ జాబితాతో పాటు ఏ ఆహారాలు లేదా జ్వరం/జలుబు మందులను నివారించాలి?',
    ],
    heroHeadline: 'మీ కుటుంబ మందుల పెట్టెలో దాగిన డబుల్ డోస్‌ను పట్టుకోండి.',
    heroTagline: 'AI రెండో అభిప్రాయం తీసుకోండి, తర్వాత మందుల గ్రాఫ్ ఏది నిరూపించగలదో చూడండి.',
    heroProofScore: '37/40',
    heroProofDetail: 'మా బ్లైండ్ టెస్ట్‌లో AI, గ్రాఫ్ కలిపి · AI మాత్రమే 36 · గ్రాఫ్ మాత్రమే 26',
    demoUsLipitor: 'Lipitor 20 + Grapefruit juice',
    demoUsGrandpa: 'తాతయ్య మందులు (Plavix + Prilosec)',
    demoUsMom: 'అమ్మ జలుబు + నొప్పి మందులు (రెండుసార్లు acetaminophen)',
    countryUs: 'అమెరికా',
    countryIn: 'భారత్',
    countryLabel: 'దేశం',
    searchPlaceholderUs: 'ఉదా: Tylenol లేదా NyQuil',
    searchLabelUs: 'బ్రాండ్ పేరుతో US మందు జోడించండి',
    tryDemoBtn: 'నిజమైన ఉదాహరణ చూడండి (30 సెకన్లు)',
    tourAriaLabel: '3-దశల డెమో గైడ్',
    tourBadge: 'డెమో ప్రయత్నించండి · 10 సెకన్ల గైడ్',
    tourSkip: 'వదిలేయండి',
    tourLoadingEngine: 'Relate WASM లోడ్ అవుతోంది…',
    tourStep1Short: 'US ఉదాహరణ',
    tourStep2Short: 'దాగిన డూప్లికేట్',
    tourStep3Short: 'భారత్: కష్టమైన కేసు',
    tourStep1Title: 'దశ 1: అమ్మ US మందుల పెట్టె, Tylenol Extra Strength + NyQuil',
    tourStep1Desc: 'లోకల్ Relate గ్రాఫ్ (Person ─TAKES→ Brand) నుండి లోడ్ అయ్యే రెండు సాధారణ US బ్రాండ్లు. షెల్ఫ్‌లో ఏమీ తప్పుగా కనిపించదు.',
    tourStep1Cta: 'అమ్మ US మందుల పెట్టె లోడ్ చేయండి',
    tourStep2Title: (n) => `దశ 2: దాగిన రెట్టింపు acetaminophen చూడండి (${n} ఘర్షణ మార్గాలు)`,
    tourStep2Desc: 'రెండు బ్రాండ్లలో acetaminophen ఉంది. ఖచ్చితమైన మల్టీ-హాప్ Relate మార్గం, ఆధారం, లైవ్ Cypher క్వెరీ కార్డ్‌లో ఉన్నాయి.',
    tourStep2Cta: 'మొదటి ఘర్షణ మార్గానికి వెళ్ళండి',
    tourStep3Title: 'ఇప్పుడు కష్టమైన కేసు: ఒకే పదార్థం, వందల బ్రాండ్లు',
    tourStep3Desc: 'భారత్‌కు మారండి, ఇక్కడ paracetamol వందల బ్రాండ్ పేర్లలో దాగి ఉంటుంది. Dolo 650 + Sinarest: అదే గ్రాఫ్, అదే క్వెరీలు.',
    tourStep3Cta: 'భారత్‌కు మారండి: Dolo 650 + Sinarest',
    tourDoneTitle: 'డెమో పూర్తయింది — ఘర్షణల సంఖ్య లైవ్‌లో అప్‌డేట్ అయింది!',
    tourDoneDesc:
      'మందు స్ట్రిప్ స్కాన్ చేయండి, కేర్‌గివర్ అసిస్టెంట్‌ను అడగండి, లేదా WhatsApp PNG కార్డ్ షేర్ చేయండి.',
    tourDoneCta: 'స్వేచ్ఛగా చూడండి',
    shareResultBtn: 'ఫలితం షేర్ చేయండి',
    shareCardTitle: 'ఫలితం కార్డ్ షేర్ చేయండి (WhatsApp PNG)',
    shareCardSubtitle:
      'మీ బ్రౌజర్‌లో 100% లోకల్‌గా రూపొందించబడింది — మందులు, ఘర్షణ మార్గాలు మరియు వైద్య నిరాకరణతో.',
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
    spacingBadge: (h) => `మందుల మధ్య ≥ ${h} గంటల వ్యవధి ఉంచండి`,
    foodLabels: {
      dairy: 'పాలు / పెరుగు / పనీర్',
      leafygreens: 'పాలకూర / ఆకుకూరలు',
      caffeine: 'టీ / కాఫీ',
      alcohol: 'మద్యం (Alcohol)',
      grapefruitjuice: 'గ్రేప్‌ఫ్రూట్ జ్యూస్',
      stjohnswort: "St John's wort",
      smoking: 'ధూమపానం (Smoking)',
    },
    sheetScheduleHeading: 'సూచించిన రోజువారీ షెడ్యూల్ (డాక్టర్‌తో చర్చించడానికి)',
    sheetTimingNotesHeading: 'సమయ వ్యవధి & భారతీయ ఆహార గమనికలు',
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
    mobileClashesJump: (n) => `${n} ఘర్షణ హెచ్చరికలు చూడండి`,
    moreSwapsToggle: (n) => `మరో ${n} ప్రత్యామ్నాయాలు చూపించు`,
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
}

type LocalizedClash = { title: string; summary: string; detail: string };
type ClashFormatter = (p: ClashParts) => LocalizedClash;

function extractClashParts(clash: ClashItem): ClashParts {
  const nodes = clash.path.filter(isNodeStep);
  const ingredients = nodes.filter((n) => n.label === 'Ingredient').map((n) => n.name);
  const b1 = clash.brands[0] ?? nodes[0]?.name ?? '';
  const b2 = clash.brands[1] ?? nodes[nodes.length - 1]?.name ?? '';
  return {
    b1,
    b2,
    ing1: ingredients[0] ?? '',
    ing2: ingredients[1] ?? '',
    enzyme: nodes.find((n) => n.label === 'Enzyme')?.name ?? 'CYP',
    drugClass: nodes.find((n) => n.label === 'DrugClass')?.name ?? 'DrugClass',
    food: nodes.find((n) => n.label === 'Food')?.name,
    hrs: clash.spacingHours ?? 2,
  };
}

const HI_CLASH_FORMATTERS: Record<ClashType, ClashFormatter> = {
  duplicate_ingredient: ({ b1, b2, ing1 }) => {
    const ing = ing1 || 'active ingredient';
    return {
      title: `${b1} और ${b2} दोनों में ${ing} है`,
      summary: `दो अलग ब्रांडों से एक ही सक्रिय घटक (${ing}) दो बार लिया जा रहा है।`,
      detail: `${b1} और ${b2} दोनों में ${ing} मौजूद है। कुल दैनिक खुराक की पुष्टि अपने डॉक्टर या फार्मासिस्ट से करें।`,
    };
  },
  same_class: ({ b1, b2, ing1, ing2, drugClass }) => ({
    title: `${b1} और ${b2} दोनों ${drugClass} वर्ग की दवाएँ हैं`,
    summary: `${ing1 || b1} और ${ing2 || b2} एक ही ${drugClass} वर्ग में आते हैं, जिससे दुष्प्रभाव का जोखिम बढ़ सकता है।`,
    detail: `एक ही ${drugClass} वर्ग की दो दवाएँ (${ing1 || b1} और ${ing2 || b2}) साथ लेने से अवांछित प्रभाव बढ़ सकते हैं।`,
  }),
  enzyme_clash: ({ b1, b2, ing1, enzyme, food }) => {
    const perp = food ?? b2;
    return {
      title: `${b1} और ${perp} के बीच ${enzyme} एंजाइम टकराव`,
      summary: `${b1} (${ing1}) ${enzyme} एंजाइम से पचती है, जिसे ${perp} प्रभावित करता है।`,
      detail: `${perp} शरीर में ${enzyme} एंजाइम को बदल सकता है, जिससे ${b1} का स्तर बढ़ या घट सकता है।`,
    };
  },
  blocked_escape: ({ b1, ing1, enzyme }) => {
    const sub = ing1 || b1;
    return {
      title: `${b1} (${sub}) के सभी CYP निकासी मार्ग अवरुद्ध हैं`,
      summary: `${sub} को शरीर से निकालने वाले सभी CYP एंजाइम मार्ग (${enzyme}) इस अलमारी की अन्य दवाइयों या भोजन से अवरुद्ध हैं।`,
      detail: `${sub} के लिए कोई वैकल्पिक CYP एंजाइम मार्ग खाली नहीं है — चिकित्सकीय समीक्षा आवश्यक है।`,
    };
  },
  food_interaction: ({ b1, b2, ing1, food }) => {
    const fd = food ?? b2;
    return {
      title: `${fd} और ${b1} के बीच भोजन-दवा टकराव`,
      summary: `${fd}, ${b1} (${ing1}) के अवशोषण या प्रभाव को प्रभावित कर सकता है।`,
      detail: `${fd} और ${b1} को साथ लेने से पहले अपने डॉक्टर या फार्मासिस्ट से समय व खुराक की पुष्टि करें।`,
    };
  },
  spacing: ({ b1, b2, ing1, food, hrs }) => {
    const target = food ?? b2;
    return {
      title: `${b1} और ${target} के बीच ≥ ${hrs} घंटे का अंतर रखें`,
      summary: `${b1} (${ing1}) और ${target} को कम से कम ${hrs} घंटे के अंतर से लेना बेहतर अवशोषण के लिए आवश्यक है।`,
      detail: `एक साथ लेने पर ${b1} का अवशोषण कम हो सकता है — कम से कम ${hrs} घंटे का अंतर रखें।`,
    };
  },
  direct_interaction: ({ b1, b2, ing1, ing2 }) => ({
    title: `${b1} और ${b2} के बीच सीधा दवा टकराव`,
    summary: `${ing1 || b1} और ${ing2 || b2} के बीच दर्ज चिकित्सकीय टकराव है।`,
    detail: `${b1} (${ing1}) और ${b2} (${ing2}) को साथ लेने पर दर्ज दवा-दवा टकराव का जोखिम है।`,
  }),
};

const TE_CLASH_FORMATTERS: Record<ClashType, ClashFormatter> = {
  duplicate_ingredient: ({ b1, b2, ing1 }) => {
    const ing = ing1 || 'active ingredient';
    return {
      title: `${b1} మరియు ${b2} రెండింటిలోనూ ${ing} ఉంది`,
      summary: `రెండు వేర్వేరు బ్రాండ్ల ద్వారా ఒకే మూలపదార్థం (${ing}) రెండుసార్లు తీసుకుంటున్నారు.`,
      detail: `${b1} మరియు ${b2} రెండింటిలోనూ ${ing} ఉంది. రోజువారీ మొత్తం మోతాదును మీ డాక్టర్ లేదా ఫార్మసిస్ట్‌తో నిర్ధారించుకోండి.`,
    };
  },
  same_class: ({ b1, b2, ing1, ing2, drugClass }) => ({
    title: `${b1} మరియు ${b2} రెండూ ${drugClass} వర్గానికి చెందినవి`,
    summary: `${ing1 || b1} మరియు ${ing2 || b2} ఒకే ${drugClass} వర్గంలో ఉన్నాయి; దుష్ప్రభావాల ప్రమాదం పెరగవచ్చు.`,
    detail: `ఒకే ${drugClass} వర్గంలోని రెండు మందులు (${ing1 || b1} మరియు ${ing2 || b2}) కలిపి తీసుకోవడం వల్ల దుష్ప్రభావాలు పెరగవచ్చు.`,
  }),
  enzyme_clash: ({ b1, b2, ing1, enzyme, food }) => {
    const perp = food ?? b2;
    return {
      title: `${b1} మరియు ${perp} మధ్య ${enzyme} ఎంజైమ్ ఘర్షణ`,
      summary: `${b1} (${ing1}) ${enzyme} ఎంజైమ్ ద్వారా జీర్ణమవుతుంది, దీనిని ${perp} ప్రభావితం చేస్తుంది.`,
      detail: `${perp} శరీరంలో ${enzyme} ఎంజైమ్‌ను ప్రభావితం చేస్తుంది, దీనివల్ల ${b1} స్థాయిలు మారవచ్చు.`,
    };
  },
  blocked_escape: ({ b1, ing1, enzyme }) => {
    const sub = ing1 || b1;
    return {
      title: `${b1} (${sub}) యొక్క అన్ని CYP ఎంజైమ్ మార్గాలు నిరోధించబడ్డాయి`,
      summary: `${sub} ను విచ్ఛిన్నం చేసే అన్ని CYP ఎంజైమ్ మార్గాలు (${enzyme}) ఈ పెట్టెలోని ఇతర మందులు లేదా ఆహారంతో అడ్డుకోబడ్డాయి.`,
      detail: `${sub} కు ప్రత్యామ్నాయ CYP ఎంజైమ్ మార్గం అందుబాటులో లేదు — డాక్టర్ లేదా ఫార్మసిస్ట్ సమీక్ష అవసరం.`,
    };
  },
  food_interaction: ({ b1, b2, ing1, food }) => {
    const fd = food ?? b2;
    return {
      title: `${fd} మరియు ${b1} మధ్య ఆహార-ఔషధ ఘర్షణ`,
      summary: `${fd}, ${b1} (${ing1}) శోషణ లేదా ప్రభావాన్ని మార్చవచ్చు.`,
      detail: `${fd} మరియు ${b1} కలిపి తీసుకునే ముందు సమయం మరియు మోతాదు గురించి మీ డాక్టర్ లేదా ఫార్మసిస్ట్‌ను అడగండి.`,
    };
  },
  spacing: ({ b1, b2, food, hrs }) => {
    const target = food ?? b2;
    return {
      title: `${b1} మరియు ${target} మధ్య ≥ ${hrs} గంటల వ్యవధి ఉంచండి`,
      summary: `${b1} మరియు ${target} మధ్య కనీసం ${hrs} గంటల వ్యవధి అవసరం.`,
      detail: `ఒకేసారి తీసుకుంటే ${b1} శోషణ తగ్గవచ్చు — కనీసం ${hrs} గంటల వ్యవధి పాటించండి.`,
    };
  },
  direct_interaction: ({ b1, b2, ing1, ing2 }) => ({
    title: `${b1} మరియు ${b2} మధ్య నేరుగా ఔషధ ఘర్షణ`,
    summary: `${ing1 || b1} మరియు ${ing2 || b2} మధ్య నమోదైన ఔషధ ఘర్షణ ఉంది.`,
    detail: `${b1} (${ing1}) మరియు ${b2} (${ing2}) కలిపి తీసుకోవడం వల్ల నమోదైన ఔషధ ఘర్షణ ప్రమాదం ఉంది.`,
  }),
};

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
    return `${swap.swapBrand} (${swap.ingredient}) ${swap.condition} के लिए उपयोग होता है और Relate NOT EXISTS जाँच में शेष अलमारी से कोई टकराव नहीं मिला।`;
  }
  return `${swap.swapBrand} (${swap.ingredient}) ${swap.condition} కోసం ఉపయోగించబడుతుంది మరియు Relate NOT EXISTS తనిఖీలో మిగిలిన మందులతో ఎటువంటి ఘర్షణ కనబడలేదు.`;
}
