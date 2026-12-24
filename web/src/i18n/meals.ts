// Copy for meals and drinks in en / hi / te.
import type { Lang } from '../i18n';

export interface MealStrings {
  readonly tag: string;
  readonly from: string;
  readonly noWarning: (meals: string) => string;
  readonly remove: (meal: string) => string;
  readonly askDish: (dish: string) => string;
  readonly dishPrivacy: string;
  readonly reading: string;
  readonly dishHas: (dish: string, foods: string) => string;
  readonly dishNone: (dish: string) => string;
  readonly dishUnknown: (dish: string) => string;
  readonly dishFailed: string;
  readonly addDish: (dish: string) => string;
}

export const MEAL_STRINGS: Record<Lang, MealStrings> = {
  en: {
    tag: 'Meal or drink',
    from: 'From',
    noWarning: (m) => `${m}: no food warning in our data. That is not proof it is safe.`,
    remove: (m) => `Remove ${m}`,
    askDish: (d) => `Is "${d}" a meal? Ask AI what is in it`,
    dishPrivacy: 'Sends only this name to Google Gemini. The check itself runs in the medicine graph.',
    reading: 'Reading the dish…',
    dishHas: (d, f) => `AI says ${d} usually has: ${f}. Recipes differ, so check before you add it.`,
    dishNone: (d) => `AI found none of the foods we have warnings for in ${d}. That is not proof it is safe.`,
    dishUnknown: (d) => `AI does not know "${d}" as a meal. If it is a medicine, ask a pharmacist.`,
    dishFailed: 'AI is busy. Tick the foods it has under "Also has", or try again in a minute.',
    addDish: (d) => `Add ${d}`,
  },
  hi: {
    tag: 'खाना या पीना',
    from: 'किससे',
    noWarning: (m) => `${m}: हमारे डेटा में खाने की कोई चेतावनी नहीं है। यह सुरक्षित होने का सबूत नहीं है।`,
    remove: (m) => `${m} हटाएँ`,
    askDish: (d) => `क्या "${d}" खाना है? AI से पूछें इसमें क्या है`,
    dishPrivacy: 'सिर्फ़ यह नाम Google Gemini को भेजा जाता है। जाँच दवा ग्राफ़ में होती है।',
    reading: 'पढ़ रहे हैं…',
    dishHas: (d, f) => `AI के अनुसार ${d} में आम तौर पर होता है: ${f}। रेसिपी अलग हो सकती है, जोड़ने से पहले देख लें।`,
    dishNone: (d) => `AI को ${d} में ऐसा कुछ नहीं मिला जिसकी हमारे पास चेतावनी है। यह सुरक्षित होने का सबूत नहीं है।`,
    dishUnknown: (d) => `AI "${d}" को खाने के रूप में नहीं जानता। अगर यह दवा है तो फार्मासिस्ट से पूछें।`,
    dishFailed: 'AI व्यस्त है। नीचे सूची में खाने की चीज़ें चुनें, या एक मिनट बाद फिर कोशिश करें।',
    addDish: (d) => `${d} जोड़ें`,
  },
  te: {
    tag: 'ఆహారం లేదా పానీయం',
    from: 'దేని నుంచి',
    noWarning: (m) => `${m}: మా డేటాలో ఆహార హెచ్చరిక లేదు. ఇది సురక్షితమని రుజువు కాదు.`,
    remove: (m) => `${m} తీసివేయండి`,
    askDish: (d) => `"${d}" ఆహారమా? ఇందులో ఏముందో AI ని అడగండి`,
    dishPrivacy: 'ఈ పేరు మాత్రమే Google Gemini కి వెళ్తుంది. తనిఖీ మందుల గ్రాఫ్‌లో జరుగుతుంది.',
    reading: 'చదువుతోంది…',
    dishHas: (d, f) => `AI ప్రకారం ${d} లో సాధారణంగా ఉండేవి: ${f}. వంటకం మారవచ్చు, జోడించే ముందు చూసుకోండి.`,
    dishNone: (d) => `మా దగ్గర హెచ్చరిక ఉన్న ఆహారం ఏదీ ${d} లో AI కి కనిపించలేదు. ఇది సురక్షితమని రుజువు కాదు.`,
    dishUnknown: (d) => `"${d}" ఆహారంగా AI కి తెలియదు. ఇది మందు అయితే ఫార్మసిస్ట్‌ను అడగండి.`,
    dishFailed: 'AI బిజీగా ఉంది. కింద ఆహారాలను ఎంచుకోండి, లేదా ఒక నిమిషం తర్వాత మళ్లీ ప్రయత్నించండి.',
    addDish: (d) => `${d} జోడించండి`,
  },
};
