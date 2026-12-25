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
  lead: 'Our AI got 59 of 60 right when we asked about one small case at a time. Then we gave it 10 full shelves with 39 known clashes, three times. It left out at least one clash on the same 4 shelves every time.',
  ai: 'AI alone',
  graph: 'Graph alone',
  both: 'AI + graph together',
  range: (low, high, total) => (low === high ? `${low} of ${total}` : `${low} to ${high} of ${total}`),
  example: 'One it left out every time: Zanaflex with Cipro, a pair the FDA label says never to combine. The graph found it.',
  tryShelf: 'Open that shelf',
  tryHint: 'Then press "Ask AI to check" and compare.',
  fine: 'Clashes come from official labels. The cases were written by an AI assistant that had not seen our data. The graph missed 9 because it did not know a brand, and it says which one. The AI is a small Gemini model; a larger one may do better.',
  earlier: 'Earlier tests',
};

const hi: ShelfTestStrings = {
  chip: 'सीधे AI से ही क्यों न पूछें?',
  title: 'सीधे AI से ही क्यों न पूछें?',
  lead: 'एक बार में एक छोटा मामला पूछने पर हमारे AI ने 60 में से 59 सही बताए। फिर हमने उसे 10 पूरी अलमारियाँ दीं, जिनमें 39 ज्ञात टकराव थे, तीन बार। हर बार उन्हीं 4 अलमारियों में उससे कम से कम एक टकराव छूटा।',
  ai: 'सिर्फ़ AI',
  graph: 'सिर्फ़ ग्राफ़',
  both: 'AI + ग्राफ़ साथ में',
  range: (low, high, total) => (low === high ? `${total} में से ${low}` : `${total} में से ${low} से ${high}`),
  example: 'एक जो हर बार छूटा: Zanaflex और Cipro। FDA लेबल कहता है कि इन्हें कभी साथ न लें। ग्राफ़ ने इसे पकड़ा।',
  tryShelf: 'वह अलमारी खोलें',
  tryHint: 'फिर "AI से पूछें" दबाएँ और तुलना करें।',
  fine: 'टकराव आधिकारिक लेबल से हैं। मामले एक AI सहायक ने हमारा डेटा देखे बिना लिखे। ग्राफ़ से 9 छूटे क्योंकि वह एक ब्रांड नहीं जानता था, और वह बताता है कि कौन सा। AI एक छोटा Gemini मॉडल है; बड़ा मॉडल बेहतर कर सकता है।',
  earlier: 'पहले के टेस्ट',
};

const te: ShelfTestStrings = {
  chip: 'నేరుగా AIనే ఎందుకు అడగకూడదు?',
  title: 'నేరుగా AIనే ఎందుకు అడగకూడదు?',
  lead: 'ఒక్కో చిన్న కేసు అడిగినప్పుడు మా AI 60లో 59 సరిగ్గా చెప్పింది. తర్వాత 39 తెలిసిన క్లాష్‌లు ఉన్న 10 పూర్తి అల్మారాలను మూడుసార్లు ఇచ్చాం. ప్రతిసారీ అవే 4 అల్మారాల్లో కనీసం ఒక క్లాష్‌ను వదిలేసింది.',
  ai: 'AI మాత్రమే',
  graph: 'గ్రాఫ్ మాత్రమే',
  both: 'AI + గ్రాఫ్ కలిపి',
  range: (low, high, total) => (low === high ? `${total}లో ${low}` : `${total}లో ${low} నుంచి ${high}`),
  example: 'ప్రతిసారీ వదిలేసినది ఒకటి: Zanaflex, Cipro. వీటిని ఎప్పుడూ కలిపి తీసుకోవద్దని FDA లేబుల్ చెబుతుంది. గ్రాఫ్ దాన్ని కనుగొంది.',
  tryShelf: 'ఆ అల్మారా తెరవండి',
  tryHint: 'తర్వాత "AI ని అడగండి" నొక్కి పోల్చండి.',
  fine: 'క్లాష్‌లు అధికారిక లేబుల్స్ నుంచి వచ్చాయి. మా డేటా చూడని ఒక AI సహాయకం కేసులను రాసింది. ఒక బ్రాండ్ తెలియక గ్రాఫ్ 9 వదిలేసింది, అది ఏ బ్రాండో చెబుతుంది. ఈ AI చిన్న Gemini మోడల్; పెద్దది మెరుగ్గా చేయవచ్చు.',
  earlier: 'మునుపటి పరీక్షలు',
};

export const SHELF_TEST_STRINGS: Record<Lang, ShelfTestStrings> = { en, hi, te };
