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
}

export const SHARE_CARD_STRINGS: Record<Lang, ShareCardStrings> = {
  en: {
    heading: 'Medicine list to show a doctor or pharmacist',
    medicines: 'MEDICINES',
    noMedicines: 'No medicines selected',
    foods: 'Food or drink',
    major: (n) => `${n} major ${n === 1 ? 'warning' : 'warnings'}`,
    moderate: (n) => `${n} moderate ${n === 1 ? 'warning' : 'warnings'}`,
    more: (n) => `+ ${n} more in the full list`,
    noClashNote: 'Our data is not complete. Ask a pharmacist to check this list.',
    disclaimer: 'IMPORTANT',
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
  },
};
