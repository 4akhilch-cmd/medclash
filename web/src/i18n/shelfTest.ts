// Strings for the full-shelf test: the app's own AI, its graph, and both together (eval/cabinet_check.py).
import type { Lang } from '../i18n';

export interface ShelfTestStrings {
  chip: string;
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
  title: 'Why not just ask an AI?',
  lead: 'Our AI got 59 of 60 right when we asked about one small case at a time. Then we gave it 10 full shelves holding 39 known clashes, three times over. On nine of the ten shelves it left something out.',
  ai: 'AI alone',
  graph: 'Graph alone',
  both: 'AI + graph together',
  range: (low, high, total) => (low === high ? `${low} of ${total}` : `${low} to ${high} of ${total}`),
  example: 'One it left out in all three runs: Xanax with Percocet. The FDA puts a boxed warning on that pair, because together they can stop you breathing. The graph found it.',
  tryShelf: 'Open that shelf',
  tryHint: 'Then press "Ask AI to check" and compare.',
  fine: 'Clashes come from official labels. The shelves were written by an AI assistant that had not seen our data. Each medicine was sent exactly as the app writes it, so you can repeat this by pressing "Ask AI to check". The graph missed 9, each one a medicine it does not hold, and it says which. The AI is a small Gemini model; a larger one may do better.',
  earlier: 'Earlier tests',
};

const hi: ShelfTestStrings = {
  chip: 'सीधे AI से ही क्यों न पूछें?',
  title: 'सीधे AI से ही क्यों न पूछें?',
  lead: 'एक बार में एक छोटा मामला पूछने पर हमारे AI ने 60 में से 59 सही बताए। फिर हमने उसे 10 पूरी अलमारियाँ दीं, जिनमें 39 ज्ञात टकराव थे, तीन बार। दस में से नौ अलमारियों में उससे कुछ न कुछ छूटा।',
  ai: 'सिर्फ़ AI',
  graph: 'सिर्फ़ ग्राफ़',
  both: 'AI + ग्राफ़ साथ में',
  range: (low, high, total) => (low === high ? `${total} में से ${low}` : `${total} में से ${low} से ${high}`),
  example: 'तीनों बार जो छूटा: Xanax और Percocet। FDA इस जोड़ी पर बॉक्स्ड चेतावनी देता है, क्योंकि साथ लेने पर साँस रुक सकती है। ग्राफ़ ने इसे पकड़ा।',
  tryShelf: 'वह अलमारी खोलें',
  tryHint: 'फिर "AI से पूछें" दबाएँ और तुलना करें।',
  fine: 'टकराव आधिकारिक लेबल से हैं। अलमारियाँ एक AI सहायक ने हमारा डेटा देखे बिना लिखीं। हर दवा वैसे ही भेजी गई जैसे ऐप उसे लिखता है, इसलिए आप "AI से पूछें" दबाकर यही दोहरा सकते हैं। ग्राफ़ से 9 छूटे, हर एक वह दवा जो उसके पास नहीं है, और वह बताता है कि कौन सी। AI एक छोटा Gemini मॉडल है; बड़ा मॉडल बेहतर कर सकता है।',
  earlier: 'पहले के टेस्ट',
};

const te: ShelfTestStrings = {
  chip: 'నేరుగా AIనే ఎందుకు అడగకూడదు?',
  title: 'నేరుగా AIనే ఎందుకు అడగకూడదు?',
  lead: 'ఒక్కో చిన్న కేసు అడిగినప్పుడు మా AI 60లో 59 సరిగ్గా చెప్పింది. తర్వాత 39 తెలిసిన క్లాష్‌లు ఉన్న 10 పూర్తి అల్మారాలను మూడుసార్లు ఇచ్చాం. పది అల్మారాల్లో తొమ్మిదింటిలో ఏదో ఒకటి వదిలేసింది.',
  ai: 'AI మాత్రమే',
  graph: 'గ్రాఫ్ మాత్రమే',
  both: 'AI + గ్రాఫ్ కలిపి',
  range: (low, high, total) => (low === high ? `${total}లో ${low}` : `${total}లో ${low} నుంచి ${high}`),
  example: 'మూడుసార్లూ వదిలేసినది: Xanax, Percocet. కలిపి తీసుకుంటే శ్వాస ఆగిపోవచ్చని FDA ఈ జతపై బాక్స్‌డ్ హెచ్చరిక ఇస్తుంది. గ్రాఫ్ దాన్ని కనుగొంది.',
  tryShelf: 'ఆ అల్మారా తెరవండి',
  tryHint: 'తర్వాత "AI ని అడగండి" నొక్కి పోల్చండి.',
  fine: 'క్లాష్‌లు అధికారిక లేబుల్స్ నుంచి వచ్చాయి. మా డేటా చూడని ఒక AI సహాయకం అల్మారాలను రాసింది. ప్రతి మందును యాప్ రాసినట్టే పంపాం, కాబట్టి "AIని అడగండి" నొక్కి మీరే మళ్లీ చూడవచ్చు. గ్రాఫ్ 9 వదిలేసింది, ప్రతిదీ దాని దగ్గర లేని మందు, ఏదో అది చెబుతుంది. ఈ AI చిన్న Gemini మోడల్; పెద్దది మెరుగ్గా చేయవచ్చు.',
  earlier: 'మునుపటి పరీక్షలు',
};

export const SHELF_TEST_STRINGS: Record<Lang, ShelfTestStrings> = { en, hi, te };
