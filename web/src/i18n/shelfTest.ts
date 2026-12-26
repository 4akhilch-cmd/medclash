// Strings for the full-shelf test: the app's own AI, its graph, and both together (eval/cabinet_check.py).
import type { Lang } from '../i18n';

export interface ShelfTestStrings {
  chip: string;
  promoTitle: string;
  promoSub: string;
  title: string;
  lead: string;
  ai: string;
  graph: string;
  both: string;
  range: (low: number, high: number, total: number) => string;
  example: string;
  tryShelf: string;
  tryHint: string;
  fine: string;
  earlier: string;
}

const en: ShelfTestStrings = {
  chip: 'Why not just ask an AI?',
  promoTitle: 'Watch the AI miss Zocor 40 + Norvasc 5',
  promoSub: 'AI alone 27–30 of 39 · AI + graph 36–37 of 39',
  title: 'Why not just ask an AI?',
  lead: 'Our AI got 59 of 60 right when we asked about one small case at a time. Then we gave it 10 full shelves holding 39 known clashes, three times over. It found every clash on 2 to 5 shelves out of 10. The graph, on its own, is no better. They fail on different medicines, which is why the app runs both.',
  ai: 'AI alone',
  graph: 'Graph alone',
  both: 'AI + graph together',
  range: (low, high, total) => (low === high ? `${low} of ${total}` : `${low} to ${high} of ${total}`),
  example: 'One the AI left out in all three runs: Zocor 40 with Norvasc 5. The FDA label caps simvastatin at 20 mg for anyone taking amlodipine, because together they can damage muscle. This shelf has 40. The graph found it.',
  tryShelf: 'Open that shelf',
  tryHint: 'Then press "Ask AI to check" and compare.',
  fine: 'Clashes come from official labels. The shelves were written by an AI assistant that had not seen our data. Each medicine was sent exactly as the app writes it, so you can repeat this by pressing "Ask AI to check". The graph missed 9, each one a medicine it does not hold, and it says which. The live app uses fast Flash-Lite Gemini models; we also tested a stronger model (gemini-3.6-flash), which caught 38–39 of 39 across 2 runs (39 of 39 with the graph) but took a median 22.9 s per shelf, dropped 1 clash on run 2, and gives no proof path, source, or daily mg total.',
  earlier: 'Earlier tests',
};

const hi: ShelfTestStrings = {
  chip: 'सीधे AI से ही क्यों न पूछें?',
  promoTitle: 'देखें AI कैसे Zocor 40 + Norvasc 5 चूकता है',
  promoSub: 'सिर्फ़ AI 39 में से 27–30 · AI + ग्राफ़ 39 में से 36–37',
  title: 'सीधे AI से ही क्यों न पूछें?',
  lead: 'एक बार में एक छोटा मामला पूछने पर हमारे AI ने 60 में से 59 सही बताए। फिर हमने उसे 10 पूरी अलमारियाँ दीं, जिनमें 39 ज्ञात टकराव थे, तीन बार। दस में से सिर्फ़ 2 से 5 अलमारियों में उसने हर टकराव पकड़ा। अकेला ग्राफ़ भी इससे बेहतर नहीं है। दोनों अलग-अलग दवाओं पर चूकते हैं, इसीलिए ऐप दोनों चलाता है।',
  ai: 'सिर्फ़ AI',
  graph: 'सिर्फ़ ग्राफ़',
  both: 'AI + ग्राफ़ साथ में',
  range: (low, high, total) => (low === high ? `${total} में से ${low}` : `${total} में से ${low} से ${high}`),
  example: 'तीनों बार AI से जो छूटा: Zocor 40 और Norvasc 5। FDA लेबल कहता है कि amlodipine लेने वालों के लिए simvastatin 20 mg से ज़्यादा नहीं, क्योंकि साथ में माँसपेशियों को नुकसान हो सकता है। इस अलमारी में 40 है। ग्राफ़ ने इसे पकड़ा।',
  tryShelf: 'वह अलमारी खोलें',
  tryHint: 'फिर "AI से पूछें" दबाएँ और तुलना करें।',
  fine: 'टकराव आधिकारिक लेबल से हैं। अलमारियाँ एक AI सहायक ने हमारा डेटा देखे बिना लिखीं। हर दवा वैसे ही भेजी गई जैसे ऐप उसे लिखता है, इसलिए आप "AI से पूछें" दबाकर यही दोहरा सकते हैं। ग्राफ़ से 9 छूटे, हर एक वह दवा जो उसके पास नहीं है, और वह बताता है कि कौन सी। लाइव ऐप तेज़ Flash-Lite Gemini मॉडल चलाता है; हमने एक बड़े मॉडल (gemini-3.6-flash) को भी परखा, जिसने 2 रन में 39 में से 38–39 पकड़े (ग्राफ़ के साथ 39/39), पर प्रति अलमारी औसतन 22.9 सेकंड लिए, दूसरे रन में 1 टकराव छोड़ा, और कोई प्रमाण-पाथ, स्रोत या दैनिक mg जोड़ नहीं देता।',
  earlier: 'पहले के टेस्ट',
};

const te: ShelfTestStrings = {
  chip: 'నేరుగా AIనే ఎందుకు అడగకూడదు?',
  promoTitle: 'AI Zocor 40 + Norvasc 5 ఎలా వదిలేస్తుందో చూడండి',
  promoSub: 'AI మాత్రమే 39లో 27–30 · AI + గ్రాఫ్ 39లో 36–37',
  title: 'నేరుగా AIనే ఎందుకు అడగకూడదు?',
  lead: 'ఒక్కో చిన్న కేసు అడిగినప్పుడు మా AI 60లో 59 సరిగ్గా చెప్పింది. తర్వాత 39 తెలిసిన క్లాష్‌లు ఉన్న 10 పూర్తి అల్మారాలను మూడుసార్లు ఇచ్చాం. పదింటిలో 2 నుంచి 5 అల్మారాల్లో మాత్రమే అన్ని క్లాష్‌లు కనుగొంది. గ్రాఫ్ ఒక్కటే కూడా మెరుగు కాదు. రెండూ వేర్వేరు మందుల దగ్గర తప్పుతాయి, అందుకే యాప్ రెండింటినీ నడుపుతుంది.',
  ai: 'AI మాత్రమే',
  graph: 'గ్రాఫ్ మాత్రమే',
  both: 'AI + గ్రాఫ్ కలిపి',
  range: (low, high, total) => (low === high ? `${total}లో ${low}` : `${total}లో ${low} నుంచి ${high}`),
  example: 'AI మూడుసార్లూ వదిలేసినది: Zocor 40, Norvasc 5. amlodipine వాడేవారికి simvastatin 20 mg మించకూడదని FDA లేబుల్ చెబుతుంది, కలిపితే కండరాలు దెబ్బతినవచ్చు. ఈ అల్మారాలో 40 ఉంది. గ్రాఫ్ దాన్ని కనుగొంది.',
  tryShelf: 'ఆ అల్మారా తెరవండి',
  tryHint: 'తర్వాత "AI ని అడగండి" నొక్కి పోల్చండి.',
  fine: 'క్లాష్‌లు అధికారిక లేబుల్స్ నుంచి వచ్చాయి. మా డేటా చూడని ఒక AI సహాయకం అల్మారాలను రాసింది. ప్రతి మందును యాప్ రాసినట్టే పంపాం, కాబట్టి "AIని అడగండి" నొక్కి మీరే మళ్లీ చూడవచ్చు. గ్రాఫ్ 9 వదిలేసింది, ప్రతిదీ దాని దగ్గర లేని మందు, ఏదో అది చెబుతుంది. లైవ్ యాప్ వేగవంతమైన Flash-Lite Gemini మోడల్‌ను వాడుతుంది; మేము బలమైన మోడల్ (gemini-3.6-flash) ను కూడా పరీక్షించాం — అది 2 రన్‌లలో 39లో 38–39 పట్టింది (గ్రాఫ్‌తో 39/39), కానీ ప్రతి షెల్ఫ్‌కు మధ్యస్థంగా 22.9 సెకన్లు తీసుకుంది, 2వ రన్‌లో 1 క్లాష్ వదిలేసింది, మరియు రుజువు మార్గం, ఆధారం లేదా రోజువారీ mg మొత్తం ఇవ్వదు.',
  earlier: 'మునుపటి పరీక్షలు',
};

export const SHELF_TEST_STRINGS: Record<Lang, ShelfTestStrings> = { en, hi, te };
