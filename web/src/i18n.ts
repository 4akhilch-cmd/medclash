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
  householdHint: string;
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
  metricMajor: string;
  metricModerate: string;
  metricSwaps: string;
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
  addFoodToggle: (count: number) => string;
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

export const STRINGS: Record<Lang, UiStrings> = {
  en: {
    disclaimerStrong: 'Information only, not medical advice.',
    disclaimerRest:
      'Check with your doctor or pharmacist before starting, stopping, or changing any medicine.',
    subtitle: 'See the hidden clashes in your family’s medicine cabinet',
    localEnginePill: 'Relate WASM · 100% local',
    householdTitle: 'Household cabinet',
    householdHint: 'Loads Person ─TAKES→ Brand from Relate',
    customTab: 'Custom',
    searchLabel: 'Add Indian brand medicine',
    searchPlaceholder: 'Type e.g. Dolo 650, Sinarest, Crocin, Ecosprin, Atorva…',
    inCabinet: (n) => `In this cabinet (${n})`,
    clearAll: 'Clear all',
    emptyCabinetHint:
      'Search for a brand name above, scan a medicine strip, or pick Grandpa, Mom, or Dad.',
    alsoHas: 'Also has (food & lifestyle CYP modifiers)',
    tabClashPaths: 'Clash Paths',
    tabGraphExplorer: 'Graph Explorer',
    metricMajor: 'Major',
    metricModerate: 'Moderate',
    metricSwaps: 'Swaps',
    checkedIn: (ms) => `Checked in ${ms} ms`,
    emptyStateTitle: 'Build a cabinet to inspect multi-hop graph paths',
    emptyStateDesc:
      'Type Indian brand names like Dolo 650 + Sinarest, scan a strip, or click a demo scenario below:',
    demoGrandpa: "Load Grandpa's cabinet (3+ clashes)",
    demoMom: "Load Mom's fever + cold (duplicate Paracetamol)",
    demoAtorva: 'Atorva 10 + Grapefruit juice (CYP3A4)',
    noClashTitle: 'No clash found in our data',
    noClashBody: (meds, foods) =>
      `Relate ran all 5 multi-hop clash queries across ${meds} ${meds === 1 ? 'medicine' : 'medicines'}${foods > 0 ? ` and ${foods} food item(s)` : ''} and found no documented clash path in this dataset.`,
    noClashNote:
      'Information only, not medical advice. Absence of a clash in our data does not guarantee there is no risk — always confirm with your doctor or pharmacist.',
    swapsHeading: 'Alternative swap candidates (verified via Relate NOT EXISTS)',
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
    trySwapBtn: 'Apply swap',
    inCabinetTag: 'In cabinet',
    didYouMean: (name) => `Did you mean ${name}?`,
    clashTypes: {
      duplicate_ingredient: 'Duplicate Ingredient',
      direct_interaction: 'Direct Interaction',
      enzyme_clash: 'CYP Enzyme Clash',
      same_class: 'Same Drug Class',
      blocked_escape: 'Blocked Escape Route',
      food_interaction: 'Indian Diet / Food Interaction',
      spacing: 'Dose Spacing Rule',
    },
    scanner: {
      scanBtn: 'Scan strip / box',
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
    heroHeadline: 'One graph for any family\'s medicine cabinet. Built on Relate.',
    heroTagline: 'Runs 100% in your browser on Relate (WebAssembly). No account, no server.',
    demoUsLipitor: 'Lipitor 20 + Grapefruit juice (CYP3A4)',
    demoUsGrandpa: 'Load Grandpa\'s cabinet (Plavix + Prilosec)',
    demoUsMom: 'Load Mom\'s cold + pain relief (duplicate acetaminophen)',
    countryUs: 'United States',
    countryIn: 'India',
    countryLabel: 'Country',
    searchPlaceholderUs: 'Type e.g. Tylenol, NyQuil, Advil, Lipitor, Plavix…',
    searchLabelUs: 'Add a US brand medicine',
    tryDemoBtn: 'Try 3-step demo',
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
    tabDailySchedule: 'Daily Schedule',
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
    askCaregiverBtn: 'Ask Caregiver Assistant',
    storageOpfs: 'Saved on this device',
    storageInMemory: 'In-memory',
    devExportMenu: 'Developer / Export',
    shareDoctorSheetBtn: 'Share / Doctor Sheet',
    sheetTabDoctor: 'Doctor Visit Sheet',
    sheetTabPng: 'Share PNG Card',
    addFoodToggle: (n) => `+ Add food / drink (${n})`,
    mobileClashesJump: (n) => `${n} ${n === 1 ? 'clash' : 'clashes'} ↓`,
    moreSwapsToggle: (n) => `Show ${n} more verified swap ${n === 1 ? 'option' : 'options'}`,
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
    disclaimerStrong: 'केवल जानकारी के लिए, चिकित्सकीय सलाह नहीं।',
    disclaimerRest:
      'कोई भी दवा शुरू करने, बंद करने या बदलने से पहले अपने डॉक्टर या फार्मासिस्ट से सलाह लें।',
    subtitle: 'अपने घर की भारतीय दवाइयों में छिपे टकराव को ग्राफ़ पथ से देखें',
    localEnginePill: 'Relate WASM · 100% लोकल',
    householdTitle: 'परिवार की दवाइयों की अलमारी',
    householdHint: 'Relate से Person ─TAKES→ Brand लोड होता है',
    customTab: 'कस्टम',
    searchLabel: 'भारतीय ब्रांड दवा जोड़ें',
    searchPlaceholder: 'जैसे Dolo 650, Sinarest, Crocin, Ecosprin, Atorva लिखें…',
    inCabinet: (n) => `इस अलमारी में (${n})`,
    clearAll: 'सब हटाएँ',
    emptyCabinetHint:
      'ऊपर भारतीय दवा का नाम खोजें, दवा का पत्ता स्कैन करें, या Grandpa, Mom, या Dad चुनें।',
    alsoHas: 'साथ में लिया (भोजन व CYP प्रभावक)',
    tabClashPaths: 'टकराव के पथ',
    tabGraphExplorer: 'ग्राफ़ एक्सप्लोरर',
    metricMajor: 'गंभीर',
    metricModerate: 'मध्यम',
    metricSwaps: 'विकल्प',
    checkedIn: (ms) => `${ms} ms में जाँचा गया`,
    emptyStateTitle: 'मल्टी-हॉप ग्राफ़ पथ देखने के लिए दवाइयाँ जोड़ें',
    emptyStateDesc:
      'Dolo 650 + Sinarest जैसे ब्रांड लिखें, पत्ता स्कैन करें, या नीचे दिया डेमो चुनें:',
    demoGrandpa: 'Grandpa की दवाइयाँ देखें (3+ टकराव)',
    demoMom: 'Mom की बुखार + सर्दी की दवा (दोहरा Paracetamol)',
    demoAtorva: 'Atorva 10 + Grapefruit juice (CYP3A4)',
    noClashTitle: 'हमारे डेटा में कोई टकराव नहीं मिला',
    noClashBody: (meds, foods) =>
      `Relate ने ${meds} दवाइयों${foods > 0 ? ` और ${foods} खाद्य पदार्थ(ों)` : ''} पर सभी 5 मल्टी-हॉप क्वेरी चलाईं और इस डेटासेट में कोई दर्ज टकराव पथ नहीं मिला।`,
    noClashNote:
      'केवल जानकारी के लिए, चिकित्सकीय सलाह नहीं। हमारे डेटा में टकराव न मिलने का अर्थ जोखिम न होना नहीं है — हमेशा डॉक्टर या फार्मासिस्ट से पुष्टि करें।',
    swapsHeading: 'वैकल्पिक सुझाव (Relate NOT EXISTS से सत्यापित)',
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
    swapBadge: 'हमारे डेटा में बिना टकराव विकल्प',
    trySwapBtn: 'विकल्प लागू करें',
    inCabinetTag: 'अलमारी में है',
    didYouMean: (name) => `क्या आपका मतलब ${name} है?`,
    clashTypes: {
      duplicate_ingredient: 'एक ही घटक दो बार',
      direct_interaction: 'सीधा दवा टकराव',
      enzyme_clash: 'CYP एंजाइम टकराव',
      same_class: 'एक ही दवा वर्ग',
      blocked_escape: 'सभी एंजाइम मार्ग अवरुद्ध',
      food_interaction: 'भारतीय आहार / भोजन टकराव',
      spacing: 'खुराक के बीच अंतराल',
    },
    scanner: {
      scanBtn: 'दवा का पत्ता स्कैन करें',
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
    sheetQuestionsHeading: 'डॉक्टर / फार्मासिस्ट से पूछने योग्य प्रश्न',
    sheetNoClashes: 'इस सूची के लिए हमारे डेटा में कोई टकराव नहीं मिला।',
    sheetPathLabel: 'ग्राफ़ पथ',
    sheetDefaultQuestions: [
      'क्या इनमें से कोई दवा एक ही सक्रिय घटक या दवा वर्ग को दोहरा रही है?',
      'क्या किसी चिह्नित दवा का समय, खुराक या ब्रांड बदलना चाहिए?',
      'इस सूची के साथ किन खाद्य पदार्थों या बुखार/सर्दी की ओवर-द-काउंटर दवाओं से बचना चाहिए?',
    ],
    heroHeadline: 'हर परिवार की दवा अलमारी के लिए एक ग्राफ़। Relate पर बना।',
    heroTagline: 'आपके ब्राउज़र में Relate (WebAssembly) पर 100% लोकल चलता है। कोई अकाउंट नहीं, कोई सर्वर नहीं।',
    demoUsLipitor: 'Lipitor 20 + Grapefruit juice (CYP3A4)',
    demoUsGrandpa: 'Grandpa की दवाइयाँ (Plavix + Prilosec)',
    demoUsMom: 'Mom की सर्दी + दर्द की दवा (दोहरा acetaminophen)',
    countryUs: 'संयुक्त राज्य',
    countryIn: 'भारत',
    countryLabel: 'देश',
    searchPlaceholderUs: 'जैसे Tylenol, NyQuil, Advil, Lipitor, Plavix लिखें…',
    searchLabelUs: 'US ब्रांड दवा जोड़ें',
    tryDemoBtn: 'डेमो आज़माएँ',
    tourAriaLabel: '3-चरणीय डेमो गाइड',
    tourBadge: 'डेमो आज़माएँ · 10 सेकंड गाइड',
    tourSkip: 'छोड़ें',
    tourLoadingEngine: 'Relate WASM लोड हो रहा है…',
    tourStep1Short: 'US उदाहरण',
    tourStep2Short: 'छिपा दोहराव',
    tourStep3Short: 'भारत: सबसे कठिन',
    tourStep1Title: 'चरण 1: Mom की US अलमारी, Tylenol Extra Strength + NyQuil',
    tourStep1Desc: 'दो आम US ब्रांड, लोकल Relate ग्राफ़ (Person ─TAKES→ Brand) से लोड। शेल्फ़ पर कुछ गलत नहीं दिखता।',
    tourStep1Cta: 'Mom की US अलमारी लोड करें',
    tourStep2Title: (n) => `चरण 2: छिपा दोहरा acetaminophen देखें (${n} टकराव पथ)`,
    tourStep2Desc: 'दोनों ब्रांड में acetaminophen है। सटीक मल्टी-हॉप Relate पथ, स्रोत और लाइव Cypher क्वेरी कार्ड पर दिखती है।',
    tourStep2Cta: 'पहले टकराव पथ पर जाएँ',
    tourStep3Title: 'अब सबसे कठिन मामला: एक सामग्री, सैकड़ों ब्रांड',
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
    tabDailySchedule: 'दैनिक समय-सारणी',
    scheduleDisclaimer:
      'अपने डॉक्टर या फार्मासिस्ट के साथ चर्चा के लिए एक संभावित दैनिक समय-सारणी — केवल जानकारी के लिए, चिकित्सकीय सलाह नहीं।',
    scheduleWhyBtn: 'यह समय क्यों?',
    scheduleHideWhyBtn: 'ग्राफ़ पथ छुपाएँ',
    scheduleEmpty: 'दैनिक समय-सारणी देखने के लिए दवाइयाँ जोड़ें या Grandpa, Mom, या Dad चुनें।',
    scheduleConflictTitle: 'कोई भी समय-सारणी सभी अंतराल नियमों को एक साथ पूरा नहीं करती',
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
    sheetScheduleHeading: 'संभावित दैनिक समय-सारणी (डॉक्टर से चर्चा हेतु)',
    sheetTimingNotesHeading: 'समय अंतराल व भारतीय आहार नोट्स',
    shareCabinetLink: 'अलमारी लिंक साझा करें',
    linkCopied: 'लिंक कॉपी हुआ!',
    downloadCypher: 'Cypher डाउनलोड करें',
    cypherPlayground: 'Cypher प्लेग्राउंड',
    resetDemo: 'डेमो रीसेट करें',
    whyAGraph: 'ग्राफ़ क्यों?',
    askCaregiverBtn: 'केयरगिवर असिस्टेंट से पूछें',
    storageOpfs: 'इस डिवाइस पर सहेजा गया',
    storageInMemory: 'इन-मेमोरी',
    devExportMenu: 'डेवलपर / एक्सपोर्ट',
    shareDoctorSheetBtn: 'साझा करें / डॉक्टर शीट',
    sheetTabDoctor: 'डॉक्टर विज़िट शीट',
    sheetTabPng: 'PNG कार्ड साझा करें',
    addFoodToggle: (n) => `+ भोजन / चाय / दूध जोड़ें (${n})`,
    mobileClashesJump: (n) => `${n} टकराव देखें ↓`,
    moreSwapsToggle: (n) => `${n} और सत्यापित विकल्प देखें`,
    voiceUnsupported: (loc) =>
      `इस ब्राउज़र में वॉइस इनपुट (${loc}) समर्थित नहीं है — कृपया दवा का नाम टाइप करें या पत्ता स्कैन करें।`,
    voiceListening: (loc) => `${loc} में सुन रहे हैं… "Dolo 650" जैसा नाम बोलें`,
    voiceHeard: (loc, text) => `सुना (${loc}): "${text}"`,
    voiceError: 'आवाज़ नहीं सुनी जा सकी — कृपया दवा का नाम टाइप करें या फिर प्रयास करें।',
    largeTextLabel: 'बड़ा अक्षर',
    playPathBtn: 'पथ चलाएँ',
    stopPlaybackBtn: 'रोकें',
  },

  te: {
    disclaimerStrong: 'ఇది కేవలం సమాచారం మాత్రమే, వైద్య సలహా కాదు.',
    disclaimerRest:
      'ఏదైనా మందు ప్రారంభించే, ఆపే లేదా మార్చే ముందు మీ డాక్టర్ లేదా ఫార్మసిస్ట్‌ను సంప్రదించండి.',
    subtitle: 'మీ ఇంటి భారతీయ మందుల్లోని దాగి ఉన్న ఘర్షణలను గ్రాఫ్ మార్గాలుగా చూడండి',
    localEnginePill: 'Relate WASM · 100% లోకల్',
    householdTitle: 'కుటుంబ మందుల పెట్టె',
    householdHint: 'Relate నుండి Person ─TAKES→ Brand లోడ్ అవుతుంది',
    customTab: 'కస్టమ్',
    searchLabel: 'భారతీయ బ్రాండ్ మందు జోడించండి',
    searchPlaceholder: 'ఉదా: Dolo 650, Sinarest, Crocin, Ecosprin, Atorva…',
    inCabinet: (n) => `ఈ పెట్టెలో (${n})`,
    clearAll: 'అన్నీ తొలగించు',
    emptyCabinetHint:
      'పైన భారతీయ బ్రాండ్ పేరు వెతకండి, మందు స్ట్రిప్ స్కాన్ చేయండి, లేదా Grandpa, Mom, Dad ఎంచుకోండి.',
    alsoHas: 'అదనంగా తీసుకునేవి (ఆహారం & CYP ప్రభావకాలు)',
    tabClashPaths: 'ఘర్షణ మార్గాలు',
    tabGraphExplorer: 'గ్రాఫ్ ఎక్స్‌ప్లోరర్',
    metricMajor: 'ప్రధాన',
    metricModerate: 'మధ్యస్థ',
    metricSwaps: 'ప్రత్యామ్నాయాలు',
    checkedIn: (ms) => `${ms} ms లో తనిఖీ చేయబడింది`,
    emptyStateTitle: 'మల్టీ-హాప్ గ్రాఫ్ మార్గాలను చూడటానికి మందులను జోడించండి',
    emptyStateDesc:
      'Dolo 650 + Sinarest వంటి బ్రాండ్లు టైప్ చేయండి, స్ట్రిప్ స్కాన్ చేయండి, లేదా క్రింది డెమో ఎంచుకోండి:',
    demoGrandpa: 'Grandpa మందులు చూడండి (3+ ఘర్షణలు)',
    demoMom: 'Mom జ్వరం + జలుబు మందులు (రెండుసార్లు Paracetamol)',
    demoAtorva: 'Atorva 10 + Grapefruit juice (CYP3A4)',
    noClashTitle: 'మా డేటాలో ఎటువంటి ఔషధ ఘర్షణ కనబడలేదు',
    noClashBody: (meds, foods) =>
      `Relate ${meds} మందులపై${foods > 0 ? ` మరియు ${foods} ఆహార అంశాలపై` : ''} మొత్తం 5 మల్టీ-హాప్ క్వెరీలను అమలు చేసి ఈ డేటాసెట్‌లో నమోదైన ఘర్షణ మార్గం కనుగొనలేదు.`,
    noClashNote:
      'ఇది కేవలం సమాచారం మాత్రమే, వైద్య సలహా కాదు. మా డేటాలో ఘర్షణ లేకపోవడం ప్రమాదం లేదని హామీ కాదు — ఎల్లప్పుడూ డాక్టర్ లేదా ఫార్మసిస్ట్‌ను నిర్ధారించుకోండి.',
    swapsHeading: 'ప్రత్యామ్నాయ సూచనలు (Relate NOT EXISTS ద్వారా ధృవీకరించబడింది)',
    swapRefusalHeading: 'ఈ మందుల జాబితాకు మార్పు సూచనలు లేవు',
    footerText:
      'MedClash · Relate by Neo4j (WASM) ఆధారితం · Google Antigravity తో నిర్మించబడింది · కేవలం సమాచారం మాత్రమే, వైద్య సలహా కాదు.',
    majorClashBadge: 'ప్రధాన ఘర్షణ',
    moderateClashBadge: 'మధ్యస్థ ఘర్షణ',
    hopPath: (h) => `${h}-హాప్ Relate మార్గం`,
    sourceLabel: 'ఆధారం:',
    showCypher: 'Cypher చూపించు',
    hideCypher: 'Cypher దాచు',
    copyLabel: 'కాపీ',
    copiedLabel: 'కాపీ అయింది',
    swapBadge: 'మా డేటాలో ఘర్షణ లేని ప్రత్యామ్నాయం',
    trySwapBtn: 'ప్రత్యామ్నాయం అమలు చేయండి',
    inCabinetTag: 'పెట్టెలో ఉంది',
    didYouMean: (name) => `మీరు ${name} అని అనుకున్నారా?`,
    clashTypes: {
      duplicate_ingredient: 'ఒకే మూలపదార్థం పునరావృతం',
      direct_interaction: 'నేరుగా ఔషధ ఘర్షణ',
      enzyme_clash: 'CYP ఎంజైమ్ ఘర్షణ',
      same_class: 'ఒకే ఔషధ వర్గం',
      blocked_escape: 'అన్ని ఎంజైమ్ మార్గాలు నిరోధించబడ్డాయి',
      food_interaction: 'భారతీయ ఆహార ఘర్షణ',
      spacing: 'మందుల మధ్య వ్యవధి నియమం',
    },
    scanner: {
      scanBtn: 'మందు స్ట్రిప్ స్కాన్ చేయండి',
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
    closeBtn: 'మూసివేయి',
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
    heroHeadline: 'ప్రతి కుటుంబ మందుల పెట్టెకు ఒకే గ్రాఫ్. Relate పై నిర్మించబడింది.',
    heroTagline: 'మీ బ్రౌజర్‌లో Relate (WebAssembly) పై 100% లోకల్‌గా నడుస్తుంది. ఖాతా లేదు, సర్వర్ లేదు.',
    demoUsLipitor: 'Lipitor 20 + Grapefruit juice (CYP3A4)',
    demoUsGrandpa: 'Grandpa మందులు (Plavix + Prilosec)',
    demoUsMom: 'Mom జలుబు + నొప్పి మందులు (రెండుసార్లు acetaminophen)',
    countryUs: 'అమెరికా',
    countryIn: 'భారత్',
    countryLabel: 'దేశం',
    searchPlaceholderUs: 'ఉదా: Tylenol, NyQuil, Advil, Lipitor, Plavix…',
    searchLabelUs: 'US బ్రాండ్ మందు జోడించండి',
    tryDemoBtn: 'డెమో ప్రయత్నించండి',
    tourAriaLabel: '3-దశల డెమో గైడ్',
    tourBadge: 'డెమో ప్రయత్నించండి · 10 సెకన్ల గైడ్',
    tourSkip: 'వదిలేయండి',
    tourLoadingEngine: 'Relate WASM లోడ్ అవుతోంది…',
    tourStep1Short: 'US ఉదాహరణ',
    tourStep2Short: 'దాగిన డూప్లికేట్',
    tourStep3Short: 'భారత్: కష్టమైన కేసు',
    tourStep1Title: 'దశ 1: Mom US మందుల పెట్టె, Tylenol Extra Strength + NyQuil',
    tourStep1Desc: 'లోకల్ Relate గ్రాఫ్ (Person ─TAKES→ Brand) నుండి లోడ్ అయ్యే రెండు సాధారణ US బ్రాండ్లు. షెల్ఫ్‌లో ఏమీ తప్పుగా కనిపించదు.',
    tourStep1Cta: 'Mom US మందుల పెట్టె లోడ్ చేయండి',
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
    scheduleHideWhyBtn: 'గ్రాఫ్ మార్గం దాచు',
    scheduleEmpty: 'రోజువారీ షెడ్యూల్ చూడటానికి మందులు జోడించండి లేదా Grandpa, Mom, Dad ఎంచుకోండి.',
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
    askCaregiverBtn: 'కేర్‌గివర్ అసిస్టెంట్‌ను అడగండి',
    storageOpfs: 'ఈ పరికరంలో సేవ్ చేయబడింది',
    storageInMemory: 'ఇన్-మెమరీ',
    devExportMenu: 'డెవలపర్ / ఎక్స్‌పోర్ట్',
    shareDoctorSheetBtn: 'షేర్ / డాక్టర్ షీట్',
    sheetTabDoctor: 'డాక్టర్ విజిట్ షీట్',
    sheetTabPng: 'PNG కార్డ్ షేర్ చేయండి',
    addFoodToggle: (n) => `+ ఆహారం / చాయ్ / పాలు జోడించండి (${n})`,
    mobileClashesJump: (n) => `${n} ఘర్షణలు చూడండి ↓`,
    moreSwapsToggle: (n) => `మరో ${n} ధృవీకరించబడిన ప్రత్యామ్నాయాలు చూపించు`,
    voiceUnsupported: (loc) =>
      `ఈ బ్రౌజర్‌లో వాయిస్ ఇన్‌పుట్ (${loc}) అందుబాటులో లేదు — దయచేసి బ్రాండ్ పేరు టైప్ చేయండి లేదా స్ట్రిప్ స్కాన్ చేయండి.`,
    voiceListening: (loc) => `${loc} లో వింటోంది… "Dolo 650" వంటి పేరు చెప్పండి`,
    voiceHeard: (loc, text) => `విన్నది (${loc}): "${text}"`,
    voiceError: 'వాయిస్ రికార్డ్ కాలేదు — దయచేసి మందు పేరు టైప్ చేయండి లేదా మళ్లీ ప్రయత్నించండి.',
    largeTextLabel: 'పెద్ద అక్షరాలు',
    playPathBtn: 'మార్గం ప్లే చేయి',
    stopPlaybackBtn: 'ఆపు',
  },
};

function isNodeStep(step: ClashItem['path'][number]): step is PathNodeStep {
  return 'label' in step && 'name' in step;
}

/**
 * Localize clash title, summary, and detail while preserving brand, ingredient,
 * enzyme, and drug class names verbatim.
 */
export function localizeClash(
  clash: ClashItem,
  lang: Lang
): { title: string; summary: string; detail: string } {
  if (lang === 'en') {
    return { title: clash.title, summary: clash.summary, detail: clash.detail };
  }

  const nodes = clash.path.filter(isNodeStep);
  const b1 = clash.brands[0] ?? nodes[0]?.name ?? '';
  const b2 = clash.brands[1] ?? nodes[nodes.length - 1]?.name ?? '';
  const ingredients = nodes.filter((n) => n.label === 'Ingredient').map((n) => n.name);
  const enzyme = nodes.find((n) => n.label === 'Enzyme')?.name;
  const drugClass = nodes.find((n) => n.label === 'DrugClass')?.name;
  const food = nodes.find((n) => n.label === 'Food')?.name;

  if (lang === 'hi') {
    if (clash.type === 'duplicate_ingredient') {
      const ing = ingredients[0] ?? 'active ingredient';
      return {
        title: `${b1} और ${b2} दोनों में ${ing} है`,
        summary: `दो अलग ब्रांडों से एक ही सक्रिय घटक (${ing}) दो बार लिया जा रहा है।`,
        detail: `${b1} और ${b2} दोनों में ${ing} मौजूद है। कुल दैनिक खुराक की पुष्टि अपने डॉक्टर या फार्मासिस्ट से करें।`,
      };
    }
    if (clash.type === 'same_class') {
      const cls = drugClass ?? 'DrugClass';
      return {
        title: `${b1} और ${b2} दोनों ${cls} वर्ग की दवाएँ हैं`,
        summary: `${ingredients[0] ?? b1} और ${ingredients[1] ?? b2} एक ही ${cls} वर्ग में आते हैं, जिससे दुष्प्रभाव का जोखिम बढ़ सकता है।`,
        detail: `एक ही ${cls} वर्ग की दो दवाएँ (${ingredients[0] ?? b1} और ${ingredients[1] ?? b2}) साथ लेने से अवांछित प्रभाव बढ़ सकते हैं।`,
      };
    }
    if (clash.type === 'enzyme_clash') {
      const perp = food ?? b2;
      return {
        title: `${b1} और ${perp} के बीच ${enzyme ?? 'CYP'} एंजाइम टकराव`,
        summary: `${b1} (${ingredients[0] ?? ''}) ${enzyme ?? 'CYP'} एंजाइम से पचती है, जिसे ${perp} प्रभावित करता है।`,
        detail: `${perp} शरीर में ${enzyme ?? 'CYP'} एंजाइम को बदल सकता है, जिससे ${b1} का स्तर बढ़ या घट सकता है।`,
      };
    }
    if (clash.type === 'blocked_escape') {
      const sub = ingredients[0] ?? b1;
      return {
        title: `${b1} (${sub}) के सभी CYP निकासी मार्ग अवरुद्ध हैं`,
        summary: `${sub} को शरीर से निकालने वाले सभी CYP एंजाइम मार्ग (${enzyme ?? 'CYP'}) इस अलमारी की अन्य दवाइयों या भोजन से अवरुद्ध हैं।`,
        detail: `${sub} के लिए कोई वैकल्पिक CYP एंजाइम मार्ग खाली नहीं है — चिकित्सकीय समीक्षा आवश्यक है।`,
      };
    }
    if (clash.type === 'food_interaction') {
      const fd = food ?? b2;
      return {
        title: `${fd} और ${b1} के बीच भोजन-दवा टकराव`,
        summary: `${fd}, ${b1} (${ingredients[0] ?? ''}) के अवशोषण या प्रभाव को प्रभावित कर सकता है।`,
        detail: `${fd} और ${b1} को साथ लेने से पहले अपने डॉक्टर या फार्मासिस्ट से समय व खुराक की पुष्टि करें।`,
      };
    }
    if (clash.type === 'spacing') {
      const hrs = clash.spacingHours ?? 2;
      return {
        title: `${b1} और ${food ?? b2} के बीच ≥ ${hrs} घंटे का अंतर रखें`,
        summary: `${b1} (${ingredients[0] ?? ''}) और ${food ?? b2} को कम से कम ${hrs} घंटे के अंतर से लेना बेहतर अवशोषण के लिए आवश्यक है।`,
        detail: `एक साथ लेने पर ${b1} का अवशोषण कम हो सकता है — कम से कम ${hrs} घंटे का अंतर रखें।`,
      };
    }
    return {
      title: `${b1} और ${b2} के बीच सीधा दवा टकराव`,
      summary: `${ingredients[0] ?? b1} और ${ingredients[1] ?? b2} के बीच दर्ज चिकित्सकीय टकराव है।`,
      detail: `${b1} (${ingredients[0] ?? ''}) और ${b2} (${ingredients[1] ?? ''}) को साथ लेने पर दर्ज दवा-दवा टकराव का जोखिम है।`,
    };
  }

  // Telugu ('te')
  if (clash.type === 'duplicate_ingredient') {
    const ing = ingredients[0] ?? 'active ingredient';
    return {
      title: `${b1} మరియు ${b2} రెండింటిలోనూ ${ing} ఉంది`,
      summary: `రెండు వేర్వేరు బ్రాండ్ల ద్వారా ఒకే మూలపదార్థం (${ing}) రెండుసార్లు తీసుకుంటున్నారు.`,
      detail: `${b1} మరియు ${b2} రెండింటిలోనూ ${ing} ఉంది. రోజువారీ మొత్తం మోతాదును మీ డాక్టర్ లేదా ఫార్మసిస్ట్‌తో నిర్ధారించుకోండి.`,
    };
  }
  if (clash.type === 'same_class') {
    const cls = drugClass ?? 'DrugClass';
    return {
      title: `${b1} మరియు ${b2} రెండూ ${cls} వర్గానికి చెందినవి`,
      summary: `${ingredients[0] ?? b1} మరియు ${ingredients[1] ?? b2} ఒకే ${cls} వర్గంలో ఉన్నాయి; దుష్ప్రభావాల ప్రమాదం పెరగవచ్చు.`,
      detail: `ఒకే ${cls} వర్గంలోని రెండు మందులు (${ingredients[0] ?? b1} మరియు ${ingredients[1] ?? b2}) కలిపి తీసుకోవడం వల్ల దుష్ప్రభావాలు పెరగవచ్చు.`,
    };
  }
  if (clash.type === 'enzyme_clash') {
    const perp = food ?? b2;
    return {
      title: `${b1} మరియు ${perp} మధ్య ${enzyme ?? 'CYP'} ఎంజైమ్ ఘర్షణ`,
      summary: `${b1} (${ingredients[0] ?? ''}) ${enzyme ?? 'CYP'} ఎంజైమ్ ద్వారా జీర్ణమవుతుంది, దీనిని ${perp} ప్రభావితం చేస్తుంది.`,
      detail: `${perp} శరీరంలో ${enzyme ?? 'CYP'} ఎంజైమ్‌ను ప్రభావితం చేస్తుంది, దీనివల్ల ${b1} స్థాయిలు మారవచ్చు.`,
    };
  }
  if (clash.type === 'blocked_escape') {
    const sub = ingredients[0] ?? b1;
    return {
      title: `${b1} (${sub}) యొక్క అన్ని CYP ఎంజైమ్ మార్గాలు నిరోధించబడ్డాయి`,
      summary: `${sub} ను విచ్ఛిన్నం చేసే అన్ని CYP ఎంజైమ్ మార్గాలు (${enzyme ?? 'CYP'}) ఈ పెట్టెలోని ఇతర మందులు లేదా ఆహారంతో అడ్డుకోబడ్డాయి.`,
      detail: `${sub} కు ప్రత్యామ్నాయ CYP ఎంజైమ్ మార్గం అందుబాటులో లేదు — డాక్టర్ లేదా ఫార్మసిస్ట్ సమీక్ష అవసరం.`,
    };
  }
  if (clash.type === 'food_interaction') {
    const fd = food ?? b2;
    return {
      title: `${fd} మరియు ${b1} మధ్య ఆహార-ఔషధ ఘర్షణ`,
      summary: `${fd}, ${b1} (${ingredients[0] ?? ''}) శోషణ లేదా ప్రభావాన్ని మార్చవచ్చు.`,
      detail: `${fd} మరియు ${b1} కలిపి తీసుకునే ముందు సమయం మరియు మోతాదు గురించి మీ డాక్టర్ లేదా ఫార్మసిస్ట్‌ను అడగండి.`,
    };
  }
  if (clash.type === 'spacing') {
    const hrs = clash.spacingHours ?? 2;
    return {
      title: `${b1} మరియు ${food ?? b2} మధ్య ≥ ${hrs} గంటల వ్యవధి ఉంచండి`,
      summary: `${b1} (${ingredients[0] ?? ''}) మరియు ${food ?? b2} మధ్య కనీసం ${hrs} గంటల వ్యవధి అవసరం.`,
      detail: `ఒకేసారి తీసుకుంటే ${b1} శోషణ తగ్గవచ్చు — కనీసం ${hrs} గంటల వ్యవధి పాటించండి.`,
    };
  }
  return {
    title: `${b1} మరియు ${b2} మధ్య నేరుగా ఔషధ ఘర్షణ`,
    summary: `${ingredients[0] ?? b1} మరియు ${ingredients[1] ?? b2} మధ్య నమోదైన ఔషధ ఘర్షణ ఉంది.`,
    detail: `${b1} (${ingredients[0] ?? ''}) మరియు ${b2} (${ingredients[1] ?? ''}) కలిపి తీసుకోవడం వల్ల నమోదైన ఔషధ ఘర్షణ ప్రమాదం ఉంది.`,
  };
}

export function localizeSwapReason(swap: SaferSwapItem, lang: Lang): string {
  if (lang === 'en') return swap.reason;
  if (lang === 'hi') {
    return `${swap.swapBrand} (${swap.ingredient}) ${swap.condition} के लिए उपयोग होता है और Relate NOT EXISTS जाँच में शेष अलमारी से कोई टकराव नहीं मिला।`;
  }
  return `${swap.swapBrand} (${swap.ingredient}) ${swap.condition} కోసం ఉపయోగించబడుతుంది మరియు Relate NOT EXISTS తనిఖీలో మిగిలిన మందులతో ఎటువంటి ఘర్షణ కనబడలేదు.`;
}
