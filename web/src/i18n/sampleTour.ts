// Plain-language 30-second sample case walkthrough in en / hi / te.
import type { Lang } from '../i18n';

export interface SampleTourStrings {
  readonly ariaLabel: string;
  readonly badge: string;
  readonly exitBtn: string;
  readonly loadingEngine: string;
  readonly step1Short: string;
  readonly step2Short: string;
  readonly step3Short: string;
  readonly step4Short: string;
  readonly step1Title: string;
  readonly step1Desc: string;
  readonly step1Cta: string;
  readonly step2Title: (clashCount: number) => string;
  readonly step2Desc: string;
  readonly step2Cta: string;
  readonly step3Title: string;
  readonly step3Desc: string;
  readonly step3Cta: string;
  readonly step4Title: string;
  readonly step4Desc: string;
  readonly step4JumpUnchecked: string;
  readonly step4DoneCta: string;
}

const EN: SampleTourStrings = {
  ariaLabel: '30-second sample case walkthrough',
  badge: 'Sample case · 30 s',
  exitBtn: 'Exit',
  loadingEngine: 'Starting checker…',
  step1Short: 'Double dose',
  step2Short: 'AI vs graph',
  step3Short: 'Visible path',
  step4Short: 'Not checked',
  step1Title: '1. Spot the hidden double dose',
  step1Desc:
    'Mom takes two everyday medicines for fever and a cold. Neither box warns about the other, but Tylenol Extra Strength and NyQuil share an ingredient: together 4,300 mg a day, over the 4,000 mg adult limit.',
  step1Cta: 'See the double dose',
  step2Title: (n) => `2. Ask the AI, then verify against the graph (${n} ${n === 1 ? 'clash' : 'clashes'})`,
  step2Desc:
    'Run an AI second opinion and check every AI claim against the local medicine graph. If the AI is busy, a saved real answer (labelled with model and date) is shown instead.',
  step2Cta: 'Check AI against graph',
  step3Title: '3. Now India: one ingredient behind many brand names',
  step3Desc:
    'Dolo 650 and Sinarest both contain paracetamol: 4,100 mg a day. See the path that proves it, and which pairs we could not check.',
  step3Cta: 'See Dolo 650 + Sinarest path',
  step4Title: '4. Visible path & what could not be checked',
  step4Desc:
    'The card shows the path Dolo 650 → Paracetamol ← Sinarest (4,100 mg a day). Pairs we could not check are listed under it. Information only, not medical advice.',
  step4JumpUnchecked: 'Jump to unchecked pairs',
  step4DoneCta: 'Exit sample case',
};

const HI: SampleTourStrings = {
  ariaLabel: '30 सेकंड का नमूना केस मार्गदर्शन',
  badge: 'नमूना केस · 30 सेकंड',
  exitBtn: 'बाहर निकलें',
  loadingEngine: 'जाँच शुरू हो रही है…',
  step1Short: 'दोहरी खुराक',
  step2Short: 'AI बनाम ग्राफ़',
  step3Short: 'साफ़ रास्ता',
  step4Short: 'अजाँची जोड़ियाँ',
  step1Title: '1. छिपी दोहरी खुराक पकड़ें',
  step1Desc:
    'माँ बुख़ार और ज़ुकाम की दो आम दवाइयाँ ले रही हैं। किसी डिब्बे पर दूसरी की चेतावनी नहीं है — पर Tylenol Extra Strength और NyQuil में एक ही सामग्री है: कुल 4,300 mg रोज़, 4,000 mg की वयस्क सीमा से ज़्यादा।',
  step1Cta: 'दोहरी खुराक देखें',
  step2Title: (n) => `2. AI से दूसरी राय लें, फिर ग्राफ़ से जाँचें (${n} टकराव)`,
  step2Desc:
    'AI की दूसरी राय लेकर हर दावे को लोकल दवा ग्राफ़ से मिलाएँ। यदि AI व्यस्त है, तो मॉडल और तारीख़ के लेबल के साथ सहेजा गया असली उत्तर दिखेगा।',
  step2Cta: 'AI उत्तर ग्राफ़ से मिलाएँ',
  step3Title: '3. अब भारत: एक ही सामग्री, कई ब्रांड नाम',
  step3Desc:
    'भारत पर जाएँ (Dolo 650 + Sinarest = 4,100 mg/दिन Paracetamol), साफ़ तत्व-रास्ता देखें, AI उत्तर जाँचें, और देखें किन जोड़ियों की जाँच नहीं हो सकी।',
  step3Cta: 'Dolo 650 + Sinarest का रास्ता देखें',
  step4Title: '4. साफ़ रास्ता और क्या जाँचा नहीं जा सका',
  step4Desc:
    'कार्ड में Dolo 650 → Paracetamol ← Sinarest का रास्ता दिखता है (4,100 mg रोज़)। जिन जोड़ियों की जाँच नहीं हो सकी, वे उसके नीचे हैं। केवल जानकारी के लिए, चिकित्सीय सलाह नहीं।',
  step4JumpUnchecked: 'अजाँची जोड़ियाँ देखें',
  step4DoneCta: 'नमूना केस बंद करें',
};

const TE: SampleTourStrings = {
  ariaLabel: '30 సెకన్ల నమూనా కేసు మార్గదర్శి',
  badge: 'నమూనా కేసు · 30 సె',
  exitBtn: 'నిష్క్రమించు',
  loadingEngine: 'తనిఖీ మొదలవుతోంది…',
  step1Short: 'రెట్టింపు మోతాదు',
  step2Short: 'AI vs గ్రాఫ్',
  step3Short: 'స్పష్టమైన మార్గం',
  step4Short: 'తనిఖీ కానివి',
  step1Title: '1. దాగిన రెట్టింపు మోతాదును గుర్తించండి',
  step1Desc:
    'అమ్మ జ్వరం, జలుబు కోసం రెండు సాధారణ మందులు తీసుకుంటున్నారు. ఏ పెట్టెపైనా మరొకదాని హెచ్చరిక లేదు — కానీ Tylenol Extra Strength, NyQuil రెండింటిలో ఒకే పదార్థం ఉంది: రోజుకు మొత్తం 4,300 mg, పెద్దల పరిమితి 4,000 mg కంటే ఎక్కువ.',
  step1Cta: 'రెట్టింపు మోతాదు చూడండి',
  step2Title: (n) => `2. AI రెండో అభిప్రాయం అడిగి, గ్రాఫ్‌తో సరిపోల్చండి (${n} ఘర్షణలు)`,
  step2Desc:
    'AI రెండో అభిప్రాయాన్ని పొంది ప్రతి విషయాన్ని లోకల్ మందుల గ్రాఫ్‌తో సరిచూడండి. AI బిజీగా ఉంటే, మోడల్ మరియు తేదీ లేబుల్‌తో సేవ్ చేసిన అసలు సమాధానం కనిపిస్తుంది.',
  step2Cta: 'AI సమాధానాన్ని గ్రాఫ్‌తో సరిచూడండి',
  step3Title: '3. ఇప్పుడు భారత్: ఒకే పదార్థం, అనేక బ్రాండ్ పేర్లు',
  step3Desc:
    'భారత్‌కు మారండి (Dolo 650 + Sinarest = రోజుకు 4,100 mg Paracetamol), స్పష్టమైన మార్గాన్ని చూడండి, AI సమాధానాన్ని సరిచూడండి, మరియు ఏ జంటలు తనిఖీ కాలేదో చూడండి.',
  step3Cta: 'Dolo 650 + Sinarest మార్గం చూడండి',
  step4Title: '4. స్పష్టమైన మార్గం మరియు తనిఖీ చేయలేనివి',
  step4Desc:
    'కార్డులో Dolo 650 → Paracetamol ← Sinarest మార్గం కనిపిస్తుంది (రోజుకు 4,100 mg). తనిఖీ చేయలేని జంటలు దాని కింద ఉన్నాయి. సమాచారం మాత్రమే, వైద్య సలహా కాదు.',
  step4JumpUnchecked: 'తనిఖీ కాని జంటలకు వెళ్ళండి',
  step4DoneCta: 'నమూనా కేసు మూసివేయండి',
};

export const SAMPLE_TOUR_STRINGS: Record<Lang, SampleTourStrings> = { en: EN, hi: HI, te: TE };
