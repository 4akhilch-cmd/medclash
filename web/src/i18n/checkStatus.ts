// Strings for the "checking" and "check failed" cards.
import type { Lang } from '../i18n';

interface CheckStatusStrings {
  checking: string;
  failedTitle: string;
  failedBody: string;
}

export const CHECK_STATUS_STRINGS: Record<Lang, CheckStatusStrings> = {
  en: {
    checking: 'Checking these medicines…',
    failedTitle: 'The check did not finish',
    failedBody: 'These medicines have not been checked. Reload the page and try again, or ask a pharmacist.',
  },
  hi: {
    checking: 'इन दवाइयों की जाँच हो रही है…',
    failedTitle: 'जाँच पूरी नहीं हुई',
    failedBody: 'इन दवाइयों की जाँच नहीं हुई है। पेज दोबारा खोलकर फिर कोशिश करें, या फ़ार्मासिस्ट से पूछें।',
  },
  te: {
    checking: 'ఈ మందులను తనిఖీ చేస్తున్నాం…',
    failedTitle: 'తనిఖీ పూర్తి కాలేదు',
    failedBody: 'ఈ మందులను ఇంకా తనిఖీ చేయలేదు. పేజీని మళ్లీ తెరిచి ప్రయత్నించండి, లేదా ఫార్మసిస్ట్‌ను అడగండి.',
  },
};
