// Localized labels for the wider brand index (US FDA product list & Indian public medicine list).
import type { Lang } from '../i18n';
import type { CountryCode } from '../types';

export interface BrandsExtStrings {
  sourceLabel: Record<CountryCode, string>;
  loadFailedTitle: string;
  loadFailedBody: (names: string) => string;
  refusedBrand: (name: string) => string;
  sourcesNote: string;
}

export const BRANDS_EXT_STRINGS: Record<Lang, BrandsExtStrings> = {
  en: {
    sourceLabel: {
      us: 'From the FDA product list',
      in: 'From a public Indian medicine list',
    },
    loadFailedTitle: 'Could not load all medicines',
    loadFailedBody: (names) =>
      `Could not load: ${names}. These medicines have not been checked. Reload and try again, or ask a pharmacist.`,
    refusedBrand: (name) =>
      `${name} could not be added because one of its ingredients is not in our interaction data. Ask a pharmacist.`,
    sourcesNote:
      'Extra brand names come from the FDA product list (US) and a public Indian medicine list (India), only when every active ingredient is already in our interaction data.',
  },
  hi: {
    sourceLabel: {
      us: 'FDA उत्पाद सूची से',
      in: 'सार्वजनिक भारतीय दवा सूची से',
    },
    loadFailedTitle: 'सभी दवाइयाँ लोड नहीं हो सकीं',
    loadFailedBody: (names) =>
      `लोड नहीं हो सका: ${names}। इन दवाइयों की जाँच नहीं हुई है। पेज दोबारा खोलकर कोशिश करें, या फार्मासिस्ट से पूछें।`,
    refusedBrand: (name) =>
      `${name} को जोड़ा नहीं जा सका क्योंकि इसका एक घटक हमारे डेटा में नहीं है। फार्मासिस्ट से पूछें।`,
    sourcesNote:
      'अतिरिक्त ब्रांड नाम FDA उत्पाद सूची (US) और सार्वजनिक भारतीय दवा सूची (भारत) से लिए जाते हैं, केवल तभी जब उनके सभी सक्रिय घटक हमारे टकराव डेटा में पहले से हों।',
  },
  te: {
    sourceLabel: {
      us: 'FDA ఉత్పత్తుల జాబితా నుండి',
      in: 'పబ్లిక్ భారతీయ మందుల జాబితా నుండి',
    },
    loadFailedTitle: 'అన్ని మందులను లోడ్ చేయలేకపోయాం',
    loadFailedBody: (names) =>
      `లోడ్ కాలేదు: ${names}. ఈ మందులను తనిఖీ చేయలేదు. పేజీని మళ్లీ తెరిచి ప్రయత్నించండి, లేదా ఫార్మసిస్ట్‌ను అడగండి.`,
    refusedBrand: (name) =>
      `${name} ను చేర్చలేకపోయాం ఎందుకంటే దీనిలోని ఒక పదార్థం మా డేటాలో లేదు. ఫార్మసిస్ట్‌ను అడగండి.`,
    sourcesNote:
      'అదనపు బ్రాండ్ పేర్లు FDA ఉత్పత్తుల జాబితా (US) మరియు పబ్లిక్ భారతీయ మందుల జాబితా (భారత్) నుండి తీసుకుంటాము — వాటిలోని ప్రతి క్రియాశీల పదార్థం మా ఘర్షణ డేటాలో ఉన్నప్పుడు మాత్రమే.',
  },
};

export function extSourceLabel(country: CountryCode, lang: Lang): string {
  return BRANDS_EXT_STRINGS[lang].sourceLabel[country];
}
