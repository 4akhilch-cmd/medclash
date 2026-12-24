// Labels drawn on the picture card (English, Hindi, Telugu).
import type { Lang } from '../i18n';

export interface ShareCardStrings {
  readonly heading: string;
  readonly medicines: string;
  readonly noMedicines: string;
  readonly foods: string;
  readonly major: (n: number) => string;
  readonly moderate: (n: number) => string;
  readonly more: (n: number) => string;
  readonly noClashNote: string;
  readonly disclaimer: string;
  // Added at end for MC-LOOK-B clean merge
  readonly docTabHeading: string;
  readonly docTabSubtitle: (person: string) => string;
  readonly docPaperHeading: (person: string) => string;
  readonly docPleaseCheck: string;
  readonly docPrintBtn: string;
  readonly docWhatsAppBtn: string;
  readonly docPictureBtn: string;
  readonly docBackToPageBtn: string;
  readonly docEmpty: string;
}

export const SHARE_CARD_STRINGS: Record<Lang, ShareCardStrings> = {
  en: {
    heading: 'Medicine list to show a doctor or pharmacist',
    medicines: 'Medicines',
    noMedicines: 'No medicines selected',
    foods: 'Food or drink',
    major: (n) => `${n} major ${n === 1 ? 'warning' : 'warnings'}`,
    moderate: (n) => `${n} moderate ${n === 1 ? 'warning' : 'warnings'}`,
    more: (n) => `+ ${n} more in the full list`,
    noClashNote: 'Our data is not complete. Ask a pharmacist to check this list.',
    disclaimer: 'Important',
    docTabHeading: 'One page for the doctor or pharmacist',
    docTabSubtitle: (person) => (person ? `Everything ${person} takes, what we found, and what we couldn't check.` : "Every medicine on this list, what we found, and what we couldn't check."),
    docPaperHeading: (person) => (person ? `${person}'s medicines` : 'My medicines'),
    docPleaseCheck: 'Please check',
    docPrintBtn: 'Print or save as PDF',
    docWhatsAppBtn: 'Copy for WhatsApp',
    docPictureBtn: 'Save as a picture',
    docBackToPageBtn: 'Back to doctor page',
    docEmpty: 'Add medicines first to prepare a one-page sheet for your doctor or pharmacist.',
  },
  hi: {
    heading: 'डॉक्टर या फार्मासिस्ट को दिखाने के लिए दवा सूची',
    medicines: 'दवाइयाँ',
    noMedicines: 'कोई दवा नहीं चुनी गई',
    foods: 'खाना या पेय',
    major: (n) => `${n} गंभीर चेतावनी`,
    moderate: (n) => `${n} मध्यम चेतावनी`,
    more: (n) => `+ ${n} और, पूरी सूची में`,
    noClashNote: 'हमारा डेटा अधूरा है। यह सूची फार्मासिस्ट से जँचवाएँ।',
    disclaimer: 'ज़रूरी',
    docTabHeading: 'डॉक्टर या फार्मासिस्ट के लिए एक पेज',
    docTabSubtitle: (person) => (person ? `${person} की सभी दवाइयाँ, हमने क्या पाया और क्या जाँच नहीं हो सकी।` : 'इस सूची की सभी दवाइयाँ, हमने क्या पाया और क्या जाँच नहीं हो सकी।'),
    docPaperHeading: (person) => (person ? `${person} की दवाइयाँ` : 'मेरी दवाइयाँ'),
    docPleaseCheck: 'कृपया जाँचें',
    docPrintBtn: 'प्रिंट करें या PDF सेव करें',
    docWhatsAppBtn: 'WhatsApp के लिए कॉपी करें',
    docPictureBtn: 'तस्वीर के रूप में सेव करें',
    docBackToPageBtn: 'डॉक्टर पेज पर लौटें',
    docEmpty: 'डॉक्टर या फार्मासिस्ट के लिए पेज तैयार करने हेतु पहले दवाइयाँ जोड़ें।',
  },
  te: {
    heading: 'డాక్టర్ లేదా ఫార్మసిస్ట్‌కు చూపించే మందుల జాబితా',
    medicines: 'మందులు',
    noMedicines: 'మందులు ఎంచుకోలేదు',
    foods: 'ఆహారం లేదా పానీయం',
    major: (n) => `${n} తీవ్ర హెచ్చరికలు`,
    moderate: (n) => `${n} మధ్యస్థ హెచ్చరికలు`,
    more: (n) => `+ మరో ${n}, పూర్తి జాబితాలో`,
    noClashNote: 'మా డేటా సంపూర్ణం కాదు. ఈ జాబితాను ఫార్మసిస్ట్‌తో తనిఖీ చేయించండి.',
    disclaimer: 'ముఖ్యం',
    docTabHeading: 'డాక్టర్ లేదా ఫార్మసిస్ట్ కోసం ఒక పేజీ',
    docTabSubtitle: (person) => (person ? `${person} తీసుకునే మందులన్నీ, మేము కనుగొన్నవి మరియు తనిఖీ చేయలేకపోయినవి.` : 'ఈ జాబితాలోని మందులన్నీ, మేము కనుగొన్నవి, తనిఖీ చేయలేకపోయినవి.'),
    docPaperHeading: (person) => (person ? `${person} మందులు` : 'నా మందులు'),
    docPleaseCheck: 'దయచేసి తనిఖీ చేయండి',
    docPrintBtn: 'ప్రింట్ చేయండి లేదా PDF సేవ్ చేయండి',
    docWhatsAppBtn: 'WhatsApp కోసం కాపీ చేయండి',
    docPictureBtn: 'చిత్రంగా సేవ్ చేయండి',
    docBackToPageBtn: 'డాక్టర్ పేజీకి తిరిగి వెళ్ళండి',
    docEmpty: 'డాక్టర్ లేదా ఫార్మసిస్ట్ కోసం పేజీ సిద్ధం చేయడానికి ముందుగా మందులు జోడించండి.',
  },
};
