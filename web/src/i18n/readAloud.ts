// Short plain-language strings for Read aloud (English, Hindi, Telugu).
import type { Lang } from '../i18n';

export interface ReadAloudStrings {
  readAloud: string;
  stopReading: string;
  readClashLabel: (title: string) => string;
  readScheduleLabel: string;
  noVoice: (langName: string) => string;
  languageName: string;
  disclaimer: string;
}

const en: ReadAloudStrings = {
  readAloud: 'Read aloud',
  stopReading: 'Stop reading',
  readClashLabel: (title) => `Read aloud: ${title}`,
  readScheduleLabel: 'Read aloud: daily schedule',
  noVoice: (name) => `No ${name} voice is available in this browser.`,
  languageName: 'English',
  disclaimer: 'Information only, not medical advice.',
};

const hi: ReadAloudStrings = {
  readAloud: 'बोलकर सुनें',
  stopReading: 'पढ़ना रोकें',
  readClashLabel: (title) => `बोलकर सुनें: ${title}`,
  readScheduleLabel: 'बोलकर सुनें: दैनिक शेड्यूल',
  noVoice: (name) => `इस ब्राउज़र में ${name} की आवाज़ उपलब्ध नहीं है।`,
  languageName: 'हिन्दी',
  disclaimer: 'सिर्फ़ जानकारी के लिए, डॉक्टर की सलाह नहीं।',
};

const te: ReadAloudStrings = {
  readAloud: 'బిగ్గరగా చదవండి',
  stopReading: 'చదవడం ఆపండి',
  readClashLabel: (title) => `బిగ్గరగా చదవండి: ${title}`,
  readScheduleLabel: 'బిగ్గరగా చదవండి: రోజువారీ షెడ్యూల్',
  noVoice: (name) => `ఈ బ్రౌజర్‌లో ${name} వాయిస్ అందుబాటులో లేదు.`,
  languageName: 'తెలుగు',
  disclaimer: 'సమాచారం కోసం మాత్రమే, వైద్య సలహా కాదు.',
};

export const READ_ALOUD_STRINGS: Record<Lang, ReadAloudStrings> = { en, hi, te };
