// Localized UI copy for the read-twice strip scanner (English, Hindi, Telugu).
import type { Lang } from '../i18n';
import type { ConfirmReason } from '../ocrVerdict';

export interface ScanStrings {
  privacyBadge: string;
  modalTitle: string;
  modalSubtitle: string;
  uploadPhoto: string;
  useWebcam: string;
  capturePhoto: string;
  stopWebcam: string;
  captureTip: string;
  samplesHeading: string;
  sampleTag: string;
  sampleHardTag: string;
  stageEngine: string;
  stageReading1: string;
  stageReading2: string;
  badgeVerified: string;
  badgeConfirm: string;
  badgeCantRead: string;
  verifiedNote: string;
  confirmPrompt: string;
  unverifiedRule: string;
  reasons: Record<ConfirmReason, string>;
  croppedInkLabel: string;
  photoBoxesLegend: string;
  legendVerified: string;
  legendConfirm: string;
  legendWords: string;
  alreadyInCabinet: string;
  selectedTag: string;
  changeMatchBtn: string;
  hideChangeBtn: string;
  otherBrandBtn: string;
  searchPlaceholder: string;
  searchAriaLabel: string;
  addToCabinet: (count: number) => string;
  cantReadBody: string;
  typeInsteadBtn: string;
  rawTextToggle: string;
  readingLabel: (n: 1 | 2) => string;
  webcamError: string;
  closeLabel: string;
  doneBtn: string;
  scanAnotherBtn: string;
  checkingClashes: string;
  addedClashLine: (names: string, total: number, major: number) => string;
  addedNoClashLine: (names: string) => string;
  medicalNote: string;
}

export const SCAN_STRINGS: Record<Lang, ScanStrings> = {
  en: {
    privacyBadge: 'Private reader · Photos stay on your device',
    modalTitle: 'Scan a medicine strip or box',
    modalSubtitle:
      'Checking runs on your device. Photos stay on your device with the private reader; if you choose AI reading, that photo goes to Google Gemini and MedClash does not store it.',
    uploadPhoto: 'Take photo / upload image',
    useWebcam: 'Use laptop webcam',
    capturePhoto: 'Capture & scan',
    stopWebcam: 'Cancel camera',
    captureTip:
      'Tip: Lay the strip flat and tilt slightly away from overhead light to reduce foil glare.',
    samplesHeading: 'One-tap sample strips (synthetic sample images, not real packs)',
    sampleTag: 'Sample image',
    sampleHardTag: 'Sample · Glare (confirm)',
    stageEngine: 'Starting local OCR engine…',
    stageReading1: 'Reading 1 of 2 (contrast pass)…',
    stageReading2: 'Reading 2 of 2 (glare pass)…',
    badgeVerified: 'Verified',
    badgeConfirm: 'Please confirm',
    badgeCantRead: "Can't read",
    verifiedNote: 'Both local readings agreed on name and strength.',
    confirmPrompt: 'Tap one of the top 3 matches to confirm:',
    unverifiedRule: 'Nothing unverified is added to your cabinet until you tap a choice.',
    reasons: {
      oneReading: 'Only one of the two readings found this name.',
      disagree: 'The two readings disagreed on the name or strength.',
      partial: 'Part of the printed name or strength was obscured.',
      lookAlike: 'A look-alike brand or strength exists in our data.',
      faint: 'Print confidence was too low to verify automatically.',
      ingredientOnly: 'Only the active ingredient was readable — choose the brand.',
    },
    croppedInkLabel: 'Cropped ink',
    photoBoxesLegend: 'Detected word boxes on prepared photo',
    legendVerified: 'Verified match',
    legendConfirm: 'Please confirm',
    legendWords: 'OCR words',
    alreadyInCabinet: 'In cabinet',
    selectedTag: 'Selected',
    changeMatchBtn: 'Wrong match? Change',
    hideChangeBtn: 'Hide options',
    otherBrandBtn: 'Other brand…',
    searchPlaceholder: 'Type brand name to search…',
    searchAriaLabel: 'Search replacement brand',
    addToCabinet: (n) => (n > 0 ? `Add to cabinet (${n})` : 'Select a medicine to add'),
    cantReadBody:
      'Could not read a medicine name clearly from this photo. Try tilting away from glare, or type the brand name instead.',
    typeInsteadBtn: 'Type brand name instead',
    rawTextToggle: 'Show raw OCR text (both readings)',
    readingLabel: (n) => `Reading ${n}`,
    webcamError:
      'Could not access webcam. Use "Take photo / upload image" or tap a sample image below.',
    closeLabel: 'Close scanner',
    doneBtn: 'Done',
    scanAnotherBtn: 'Scan another strip',
    checkingClashes: 'Checking clashes with your cabinet…',
    addedClashLine: (names, total, major) =>
      `Added ${names} — ${total} ${total === 1 ? 'clash' : 'clashes'} found${major > 0 ? ` (${major} major)` : ''} in your cabinet.`,
    addedNoClashLine: (names) =>
      `Added ${names} — no clash found in our data with your cabinet medicines.`,
    medicalNote: 'Information only, not medical advice.',
  },
  hi: {
    privacyBadge: 'निजी तरीका · फ़ोटो आपके डिवाइस पर ही रहती है',
    modalTitle: 'दवा का पत्ता या डिब्बा स्कैन करें',
    modalSubtitle:
      'जाँच आपके डिवाइस पर चलती है। निजी तरीके से फ़ोटो आपके डिवाइस पर ही रहती है; AI से पढ़वाने पर फ़ोटो Google Gemini को जाती है और MedClash इसे नहीं रखता।',
    uploadPhoto: 'फ़ोटो लें / इमेज अपलोड करें',
    useWebcam: 'लैपटॉप वेबकैम उपयोग करें',
    capturePhoto: 'कैप्चर और स्कैन करें',
    stopWebcam: 'कैमरा बंद करें',
    captureTip: 'सुझाव: पत्ते को सीधा रखें और ऊपर की रोशनी से थोड़ा झुकाएँ ताकि फ़ॉइल की चमक कम हो।',
    samplesHeading: 'एक-टैप सैंपल पत्ते (सिंथेटिक सैंपल इमेज, असली पैक नहीं)',
    sampleTag: 'सैंपल इमेज',
    sampleHardTag: 'सैंपल · चमक (पुष्टि करें)',
    stageEngine: 'लोकल OCR इंजन शुरू हो रहा है…',
    stageReading1: 'रीडिंग 1 / 2 (कंट्रास्ट पास)…',
    stageReading2: 'रीडिंग 2 / 2 (चमक पास)…',
    badgeVerified: 'सत्यापित',
    badgeConfirm: 'कृपया पुष्टि करें',
    badgeCantRead: 'पढ़ा नहीं जा सका',
    verifiedNote: 'दोनों लोकल रीडिंग नाम और स्ट्रेंथ पर सहमत रहीं।',
    confirmPrompt: 'पुष्टि के लिए शीर्ष 3 विकल्पों में से एक चुनें:',
    unverifiedRule: 'जब तक आप विकल्प पर टैप न करें, असत्यापित दवा अलमारी में नहीं जुड़ती।',
    reasons: {
      oneReading: 'केवल एक रीडिंग में यह नाम मिला।',
      disagree: 'दोनों रीडिंग नाम या स्ट्रेंथ पर सहमत नहीं थीं।',
      partial: 'छपा हुआ नाम या स्ट्रेंथ आंशिक रूप से ढका था।',
      lookAlike: 'हमारे डेटा में मिलता-जुलता ब्रांड या स्ट्रेंथ मौजूद है।',
      faint: 'स्वतः सत्यापन के लिए छपाई का विश्वास कम था।',
      ingredientOnly: 'केवल सक्रिय घटक पढ़ा जा सका — सही ब्रांड चुनें।',
    },
    croppedInkLabel: 'पत्ते से काटा गया नाम',
    photoBoxesLegend: 'फ़ोटो पर पहचाने गए शब्द बॉक्स',
    legendVerified: 'सत्यापित मिलान',
    legendConfirm: 'पुष्टि आवश्यक',
    legendWords: 'पढ़े गए शब्द',
    alreadyInCabinet: 'अलमारी में है',
    selectedTag: 'चयनित',
    changeMatchBtn: 'गलत मिलान? बदलें',
    hideChangeBtn: 'विकल्प छुपाएँ',
    otherBrandBtn: 'अन्य ब्रांड…',
    searchPlaceholder: 'बदलने के लिए ब्रांड नाम लिखें…',
    searchAriaLabel: 'वैकल्पिक ब्रांड खोजें',
    addToCabinet: (n) => (n > 0 ? `अलमारी में जोड़ें (${n})` : 'जोड़ने के लिए दवा चुनें'),
    cantReadBody:
      'इस फ़ोटो से दवा का नाम साफ़ नहीं पढ़ा जा सका। चमक से बचाकर दोबारा फ़ोटो लें या ब्रांड का नाम टाइप करें।',
    typeInsteadBtn: 'इसके बजाय नाम टाइप करें',
    rawTextToggle: 'पढ़ा गया OCR टेक्स्ट देखें (दोनों रीडिंग)',
    readingLabel: (n) => `रीडिंग ${n}`,
    webcamError:
      'वेबकैम उपलब्ध नहीं है। "फ़ोटो लें / इमेज अपलोड करें" या नीचे सैंपल इमेज चुनें।',
    closeLabel: 'स्कैनर बंद करें',
    doneBtn: 'पूर्ण',
    scanAnotherBtn: 'दूसरा पत्ता स्कैन करें',
    checkingClashes: 'आपकी अलमारी के साथ टकराव जाँचे जा रहे हैं…',
    addedClashLine: (names, total, major) =>
      `${names} जोड़ा गया — अलमारी में ${total} टकराव मिले${major > 0 ? ` (${major} प्रमुख)` : ''}।`,
    addedNoClashLine: (names) =>
      `${names} जोड़ा गया — आपकी अलमारी की दवाओं के साथ हमारे डेटा में कोई टकराव नहीं मिला।`,
    medicalNote: 'केवल जानकारी के लिए, चिकित्सकीय सलाह नहीं।',
  },
  te: {
    privacyBadge: 'ప్రైవేట్ పద్ధతి · ఫోటో మీ పరికరంలోనే ఉంటుంది',
    modalTitle: 'మందు స్ట్రిప్ లేదా బాక్స్ స్కాన్ చేయండి',
    modalSubtitle:
      'తనిఖీ మీ పరికరంలోనే నడుస్తుంది. ప్రైవేట్ పద్ధతిలో ఫోటోలు మీ పరికరంలోనే ఉంటాయి; AI చదవడం ఎంచుకుంటే ఆ ఫోటో Google Geminiకి వెళ్తుంది, MedClash దాన్ని నిల్వ చేయదు.',
    uploadPhoto: 'ఫోటో తీయండి / ఇమేజ్ అప్‌లోడ్ చేయండి',
    useWebcam: 'ల్యాప్‌టాప్ వెబ్‌క్యామ్ వాడండి',
    capturePhoto: 'క్యాప్చర్ & స్కాన్',
    stopWebcam: 'కెమెరా ఆపండి',
    captureTip: 'చిట్కా: ఫాయిల్ మెరుపు తగ్గడానికి స్ట్రిప్‌ను సమతలంగా ఉంచి లైట్ నుండి కొంచెం వంచండి.',
    samplesHeading: 'వన్-ట్యాప్ నమూనా స్ట్రిప్స్ (సింథటిక్ నమూనా చిత్రాలు, అసలు ప్యాక్‌లు కావు)',
    sampleTag: 'నమూనా చిత్రం',
    sampleHardTag: 'నమూనా · మెరుపు (నిర్ధారించండి)',
    stageEngine: 'లోకల్ OCR ఇంజిన్ ప్రారంభమవుతోంది…',
    stageReading1: 'రీడింగ్ 1 / 2 (కాంట్రాస్ట్ పాస్)…',
    stageReading2: 'రీడింగ్ 2 / 2 (గ్లేర్ పాస్)…',
    badgeVerified: 'ధృవీకరించబడింది',
    badgeConfirm: 'దయచేసి నిర్ధారించండి',
    badgeCantRead: 'చదవలేకపోయాము',
    verifiedNote: 'రెండు లోకల్ రీడింగ్‌లు పేరు మరియు మోతాదుపై ఏకీభవించాయి.',
    confirmPrompt: 'నిర్ధారించడానికి మొదటి 3 ఎంపికలలో ఒకదాన్ని ట్యాప్ చేయండి:',
    unverifiedRule: 'మీరు ఎంపికను ట్యాప్ చేసే వరకు ధృవీకరించని మందు పెట్టెలో చేరదు.',
    reasons: {
      oneReading: 'రెండు రీడింగ్‌లలో ఒకటి మాత్రమే ఈ పేరును కనుగొంది.',
      disagree: 'రెండు రీడింగ్‌లు పేరు లేదా మోతాదుపై విభేదించాయి.',
      partial: 'ముద్రించిన పేరు లేదా మోతాదు కొంత భాగం మసకగా ఉంది.',
      lookAlike: 'మా డేటాలో పోలిన పేరు లేదా వేరే మోతాదు మందు ఉంది.',
      faint: 'స్వయంచాలక ధృవీకరణకు ముద్రణ స్పష్టత సరిపోలేదు.',
      ingredientOnly: 'మూలపదార్థం మాత్రమే చదవగలిగాము — సరైన బ్రాండ్ ఎంచుకోండి.',
    },
    croppedInkLabel: 'స్ట్రిప్ నుండి కత్తిరించిన పేరు',
    photoBoxesLegend: 'ఫోటోపై గుర్తించిన పదాల బాక్సులు',
    legendVerified: 'ధృవీకరించిన సరిపోలిక',
    legendConfirm: 'నిర్ధారణ అవసరం',
    legendWords: 'చదివిన పదాలు',
    alreadyInCabinet: 'పెట్టెలో ఉంది',
    selectedTag: 'ఎంచుకున్నారు',
    changeMatchBtn: 'తప్పు సరిపోలిక? మార్చండి',
    hideChangeBtn: 'ఎంపికలు దాచు',
    otherBrandBtn: 'ఇతర బ్రాండ్…',
    searchPlaceholder: 'మార్చడానికి బ్రాండ్ పేరు టైప్ చేయండి…',
    searchAriaLabel: 'ప్రత్యామ్నాయ బ్రాండ్ వెతకండి',
    addToCabinet: (n) => (n > 0 ? `పెట్టెలో జోడించండి (${n})` : 'జోడించడానికి మందు ఎంచుకోండి'),
    cantReadBody:
      'ఈ ఫోటో నుండి మందు పేరు స్పష్టంగా చదవలేకపోయాము. మెరుపు తగ్గించి మళ్లీ ప్రయత్నించండి లేదా పేరు టైప్ చేయండి.',
    typeInsteadBtn: 'బదులుగా పేరు టైప్ చేయండి',
    rawTextToggle: 'గుర్తించిన OCR టెక్స్ట్ చూపించు (రెండు రీడింగ్‌లు)',
    readingLabel: (n) => `రీడింగ్ ${n}`,
    webcamError:
      'వెబ్‌క్యామ్ అందుబాటులో లేదు. "ఫోటో తీయండి / అప్‌లోడ్ చేయండి" లేదా క్రింది నమూనా చిత్రాన్ని ట్యాప్ చేయండి.',
    closeLabel: 'స్కానర్ మూసివేయి',
    doneBtn: 'పూర్తయింది',
    scanAnotherBtn: 'మరో స్ట్రిప్ స్కాన్ చేయండి',
    checkingClashes: 'మీ మందుల పెట్టెతో ఘర్షణలు తనిఖీ చేస్తోంది…',
    addedClashLine: (names, total, major) =>
      `${names} జోడించబడింది — మీ పెట్టెలో ${total} ఘర్షణలు కనబడ్డాయి${major > 0 ? ` (${major} ప్రధాన)` : ''}.`,
    addedNoClashLine: (names) =>
      `${names} జోడించబడింది — మీ పెట్టెలోని మందులతో మా డేటాలో ఘర్షణ కనబడలేదు.`,
    medicalNote: 'ఇది కేవలం సమాచారం మాత్రమే, వైద్య సలహా కాదు.',
  },
};

export function resolveScanLang(raw?: string | null): Lang {
  if (raw === 'hi' || raw === 'te') return raw;
  return 'en';
}
