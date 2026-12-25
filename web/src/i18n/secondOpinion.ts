// Strings for the AI second opinion panel.
import type { OpinionErrorCode } from '../../api/_lib/schema';
import type { Lang } from '../i18n';
import type { FindingState } from '../secondOpinionReconcile';

export interface SecondOpinionStrings {
  heading: string;
  askBtn: string;
  askAgainBtn: string;
  sendNote: string;
  tooMany: (brands: number, foods: number) => string;
  loading: string;
  live: (model: string) => string;
  recorded: (model: string, date: string) => string;
  unavailable: Record<OpinionErrorCode, string>;
  states: Record<FindingState, { chip: string; note: string }>;
  otherReason: string;
  aiNamedOtherReason: string;
  aiSays: string;
  graphSays: string;
  showProof: string;
  nothing: string;
  unrecognised: (names: string) => string;
  footnote: string;
}

const en: SecondOpinionStrings = {
  heading: 'AI proposes, the graph proves',
  askBtn: 'Get an AI second opinion',
  askAgainBtn: 'Ask again',
  sendNote: 'This check sends only the medicine and food names to Google Gemini. No names, ages or doses.',
  tooMany: (b, f) => `The AI check takes up to ${b} medicines and ${f} foods. The graph result covers your whole list.`,
  loading: 'Asking Gemini. This usually takes 5 to 20 seconds. The graph result below is already complete.',
  live: (model) => `Live answer from ${model}`,
  recorded: (model, date) => `Recorded answer from ${model}, ${date}. The live AI was not available.`,
  unavailable: {
    busy: 'AI is busy; the graph result does not depend on it.',
    not_configured: 'The live AI is not switched on here; the graph result does not depend on it.',
    rate_limited: 'Too many AI requests. Try again in a minute; the graph result does not depend on it.',
    bad_request: 'The AI check could not read this list; the graph result does not depend on it.',
  },
  states: {
    confirmed: { chip: 'Confirmed: AI and graph agree', note: '' },
    ai_only: { chip: 'AI only: unverified', note: 'AI flagged this, not verified in our data. Ask your pharmacist.' },
    graph_only: { chip: 'Graph only', note: 'The graph found this; the AI did not mention it.' },
  },
  otherReason: 'The graph also flags these items, but for a different reason.',
  aiNamedOtherReason: 'The AI named this pair too, but for a different reason, so it is not a match.',
  aiSays: 'AI:',
  graphSays: 'Graph:',
  showProof: 'See the graph proof',
  nothing: 'Nothing found by either. This is not proof of safety.',
  unrecognised: (names) => `The AI did not recognise: ${names}`,
  footnote: 'AI answers can be wrong. Information only: check with your doctor or pharmacist.',
};

const hi: SecondOpinionStrings = {
  heading: 'AI सुझाता है, ग्राफ़ साबित करता है',
  askBtn: 'AI की दूसरी राय लें',
  askAgainBtn: 'फिर पूछें',
  sendNote: 'इस जाँच में Google Gemini को सिर्फ़ दवाओं और खाने की चीज़ों के नाम भेजे जाते हैं। व्यक्ति का नाम, उम्र या खुराक नहीं।',
  tooMany: (b, f) => `AI जाँच में ज़्यादा से ज़्यादा ${b} दवाएँ और ${f} खाने की चीज़ें हो सकती हैं। ग्राफ़ का नतीजा पूरी सूची के लिए है।`,
  loading: 'Gemini से पूछा जा रहा है। आम तौर पर 5 से 20 सेकंड लगते हैं। नीचे ग्राफ़ का नतीजा पहले से तैयार है।',
  live: (model) => `${model} का लाइव जवाब`,
  recorded: (model, date) => `${model} का रिकॉर्ड किया हुआ जवाब, ${date}। लाइव AI उपलब्ध नहीं था।`,
  unavailable: {
    busy: 'AI अभी व्यस्त है; ग्राफ़ का नतीजा उस पर निर्भर नहीं है।',
    not_configured: 'यहाँ लाइव AI चालू नहीं है; ग्राफ़ का नतीजा उस पर निर्भर नहीं है।',
    rate_limited: 'AI से बहुत ज़्यादा सवाल हो गए। एक मिनट बाद कोशिश करें; ग्राफ़ का नतीजा उस पर निर्भर नहीं है।',
    bad_request: 'AI जाँच यह सूची नहीं पढ़ सकी; ग्राफ़ का नतीजा उस पर निर्भर नहीं है।',
  },
  states: {
    confirmed: { chip: 'पुष्टि: AI और ग्राफ़ सहमत', note: '' },
    ai_only: { chip: 'सिर्फ़ AI: पुष्टि नहीं', note: 'AI ने यह बताया, पर हमारे डेटा में इसकी पुष्टि नहीं है। अपने फार्मासिस्ट से पूछें।' },
    graph_only: { chip: 'सिर्फ़ ग्राफ़', note: 'यह ग्राफ़ ने पाया; AI ने इसका ज़िक्र नहीं किया।' },
  },
  otherReason: 'ग्राफ़ भी इन चीज़ों पर चेतावनी देता है, पर किसी और वजह से।',
  aiNamedOtherReason: 'AI ने भी यही जोड़ी बताई, पर किसी और वजह से, इसलिए यह मेल नहीं है।',
  aiSays: 'AI:',
  graphSays: 'ग्राफ़:',
  showProof: 'ग्राफ़ का सबूत देखें',
  nothing: 'दोनों को कुछ नहीं मिला। यह सुरक्षित होने का सबूत नहीं है।',
  unrecognised: (names) => `AI इन्हें नहीं पहचान पाया: ${names}`,
  footnote: 'AI के जवाब ग़लत हो सकते हैं। सिर्फ़ जानकारी के लिए: अपने डॉक्टर या फार्मासिस्ट से पूछें।',
};

const te: SecondOpinionStrings = {
  heading: 'AI సూచిస్తుంది, గ్రాఫ్ నిరూపిస్తుంది',
  askBtn: 'AI రెండో అభిప్రాయం తీసుకోండి',
  askAgainBtn: 'మళ్లీ అడగండి',
  sendNote: 'ఈ తనిఖీలో Google Gemini కు మందులు, ఆహారాల పేర్లు మాత్రమే వెళ్తాయి. వ్యక్తుల పేర్లు, వయసు, మోతాదులు వెళ్లవు.',
  tooMany: (b, f) => `AI తనిఖీ ఎక్కువలో ఎక్కువ ${b} మందులు, ${f} ఆహారాల వరకు మాత్రమే చేయగలదు. గ్రాఫ్ ఫలితం మీ పూర్తి జాబితాకు వర్తిస్తుంది.`,
  loading: 'Gemini ని అడుగుతున్నాం. సాధారణంగా 5 నుంచి 20 సెకన్లు పడుతుంది. కింద గ్రాఫ్ ఫలితం ఇప్పటికే సిద్ధంగా ఉంది.',
  live: (model) => `${model} నుంచి లైవ్ సమాధానం`,
  recorded: (model, date) => `${model} నుంచి రికార్డ్ చేసిన సమాధానం, ${date}. లైవ్ AI అందుబాటులో లేదు.`,
  unavailable: {
    busy: 'AI ఇప్పుడు బిజీగా ఉంది; గ్రాఫ్ ఫలితం దానిపై ఆధారపడదు.',
    not_configured: 'ఇక్కడ లైవ్ AI ఆన్‌లో లేదు; గ్రాఫ్ ఫలితం దానిపై ఆధారపడదు.',
    rate_limited: 'AI ని చాలాసార్లు అడిగారు. ఒక నిమిషం తర్వాత ప్రయత్నించండి; గ్రాఫ్ ఫలితం దానిపై ఆధారపడదు.',
    bad_request: 'AI తనిఖీ ఈ జాబితాను చదవలేకపోయింది; గ్రాఫ్ ఫలితం దానిపై ఆధారపడదు.',
  },
  states: {
    confirmed: { chip: 'నిర్ధారణ: AI, గ్రాఫ్ ఏకీభవించాయి', note: '' },
    ai_only: { chip: 'AI మాత్రమే: నిర్ధారణ కాలేదు', note: 'AI దీన్ని చెప్పింది, కానీ మా డేటాలో నిర్ధారణ లేదు. మీ ఫార్మసిస్ట్‌ను అడగండి.' },
    graph_only: { chip: 'గ్రాఫ్ మాత్రమే', note: 'దీన్ని గ్రాఫ్ గుర్తించింది; AI దీని గురించి చెప్పలేదు.' },
  },
  otherReason: 'గ్రాఫ్ కూడా వీటిపై హెచ్చరిస్తుంది, కానీ వేరే కారణంతో.',
  aiNamedOtherReason: 'AI కూడా ఈ జతను చెప్పింది, కానీ వేరే కారణంతో, కాబట్టి ఇది సరిపోలిక కాదు.',
  aiSays: 'AI:',
  graphSays: 'గ్రాఫ్:',
  showProof: 'గ్రాఫ్ ఆధారం చూడండి',
  nothing: 'రెండింటికీ ఏమీ దొరకలేదు. ఇది సురక్షితం అనడానికి రుజువు కాదు.',
  unrecognised: (names) => `AI గుర్తించలేనివి: ${names}`,
  footnote: 'AI సమాధానాలు తప్పు కావచ్చు. సమాచారం మాత్రమే: మీ డాక్టర్ లేదా ఫార్మసిస్ట్‌ను సంప్రదించండి.',
};

export const SECOND_OPINION_STRINGS: Record<Lang, SecondOpinionStrings> = { en, hi, te };
