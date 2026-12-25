// Plain-language first-load progress copy in en / hi / te.
import type { BootStage } from '../bootPreview';
import type { Lang } from '../i18n';

export interface BootProgressStrings {
  readonly eyebrow: string;
  readonly summaryChecking: string;
  readonly pairQuestion: (a: string, b: string) => string;
  readonly personQuestion: (person: string) => string;
  readonly linkQuestion: string;
  readonly cabinetLabel: string;
  readonly stepsLabel: string;
  readonly steps: Record<BootStage, string>;
  readonly downloading: (loadedMb: string, totalMb: string) => string;
  readonly stepDone: string;
  readonly stepWorking: string;
  readonly stepWaiting: string;
  readonly honestNote: string;
  readonly aiPendingNote: string;
  readonly searchLoading: string;
  readonly slowNote: string;
  readonly reload: string;
}

const EN: BootProgressStrings = {
  eyebrow: 'Checking on your device',
  summaryChecking: 'Checking on your device…',
  pairQuestion: (a, b) => `${a} and ${b}: do they share an ingredient?`,
  personQuestion: (p) => `Checking ${p}’s sample cabinet for shared ingredients and clashes`,
  linkQuestion: 'Checking the medicines in this link for shared ingredients and clashes',
  cabinetLabel: 'Medicines being checked',
  stepsLabel: 'Check progress',
  steps: {
    wasm: 'Starting the local medicine checker',
    data: 'Loading the medicine list on your device',
    check: 'Checking every pair for hidden clashes',
  },
  downloading: (loaded, total) => `Downloading checker (${loaded} / ${total} MB)`,
  stepDone: 'Done',
  stepWorking: 'In progress',
  stepWaiting: 'Next',
  honestNote: 'No result or count is shown until the real check finishes. Information only, not medical advice.',
  aiPendingNote: 'Optional AI second opinion unlocks once the local graph check finishes.',
  searchLoading: 'Preparing medicine search…',
  slowNote: 'This is taking longer than usual. Nothing has been checked yet.',
  reload: 'Reload the page',
};

const HI: BootProgressStrings = {
  eyebrow: 'आपके डिवाइस पर जाँच चल रही है',
  summaryChecking: 'आपके डिवाइस पर जाँच हो रही है…',
  pairQuestion: (a, b) => `${a} और ${b}: क्या दोनों में एक ही सक्रिय तत्व है?`,
  personQuestion: (p) => `${p} के सैंपल कैबिनेट में साझा तत्व और टकराव की जाँच हो रही है`,
  linkQuestion: 'इस लिंक की दवाइयों में साझा तत्व और टकराव की जाँच हो रही है',
  cabinetLabel: 'जाँची जा रही दवाइयाँ',
  stepsLabel: 'जाँच की प्रगति',
  steps: {
    wasm: 'लोकल दवा जाँच इंजन शुरू हो रहा है',
    data: 'आपके डिवाइस पर दवाइयों की सूची लोड हो रही है',
    check: 'हर जोड़ी में छिपे टकराव की जाँच हो रही है',
  },
  downloading: (loaded, total) => `जाँच इंजन डाउनलोड हो रहा है (${loaded} / ${total} MB)`,
  stepDone: 'पूरा हुआ',
  stepWorking: 'चल रहा है',
  stepWaiting: 'अगला',
  honestNote: 'असली जाँच पूरी होने से पहले कोई नतीजा या गिनती नहीं दिखाई जाती। केवल जानकारी के लिए, चिकित्सीय सलाह नहीं।',
  aiPendingNote: 'लोकल ग्राफ़ जाँच पूरी होते ही वैकल्पिक AI दूसरी राय उपलब्ध होगी।',
  searchLoading: 'दवा खोज तैयार हो रही है…',
  slowNote: 'इसमें सामान्य से ज़्यादा समय लग रहा है। अभी तक कोई जाँच नहीं हुई है।',
  reload: 'पेज दोबारा खोलें',
};

const TE: BootProgressStrings = {
  eyebrow: 'మీ పరికరంలో తనిఖీ జరుగుతోంది',
  summaryChecking: 'మీ పరికరంలో తనిఖీ చేస్తున్నాం…',
  pairQuestion: (a, b) => `${a} మరియు ${b}: ఈ రెండింటిలో ఒకే క్రియాశీల పదార్థం ఉందా?`,
  personQuestion: (p) => `${p} నమూనా మందుల్లో ఉమ్మడి పదార్థాలు, ఘర్షణల కోసం తనిఖీ చేస్తున్నాం`,
  linkQuestion: 'ఈ లింక్‌లోని మందుల్లో ఉమ్మడి పదార్థాలు, ఘర్షణల కోసం తనిఖీ చేస్తున్నాం',
  cabinetLabel: 'తనిఖీ చేస్తున్న మందులు',
  stepsLabel: 'తనిఖీ పురోగతి',
  steps: {
    wasm: 'లోకల్ మందుల తనిఖీ ఇంజిన్ ప్రారంభమవుతోంది',
    data: 'మీ పరికరంలో మందుల జాబితా లోడ్ అవుతోంది',
    check: 'ప్రతి జంటలో దాగి ఉన్న ఘర్షణలను తనిఖీ చేస్తున్నాం',
  },
  downloading: (loaded, total) => `తనిఖీ ఇంజిన్ డౌన్‌లోడ్ అవుతోంది (${loaded} / ${total} MB)`,
  stepDone: 'పూర్తయింది',
  stepWorking: 'జరుగుతోంది',
  stepWaiting: 'తరువాత',
  honestNote: 'అసలు తనిఖీ పూర్తయ్యే వరకు ఫలితం లేదా సంఖ్య చూపబడదు. సమాచారం మాత్రమే, వైద్య సలహా కాదు.',
  aiPendingNote: 'లోకల్ గ్రాఫ్ తనిఖీ పూర్తయిన తర్వాత ఐచ్ఛిక AI రెండో అభిప్రాయం సిద్ధమవుతుంది.',
  searchLoading: 'మందుల శోధన సిద్ధమవుతోంది…',
  slowNote: 'మామూలు కంటే ఎక్కువ సమయం పడుతోంది. ఇంకా ఏదీ తనిఖీ కాలేదు.',
  reload: 'పేజీని మళ్లీ తెరవండి',
};

export const BOOT_PROGRESS_STRINGS: Record<Lang, BootProgressStrings> = { en: EN, hi: HI, te: TE };
