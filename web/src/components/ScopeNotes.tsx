import type { Lang } from '../i18n';
import { BRANDS_EXT_STRINGS } from '../i18n/brandsExt';
import { useDismissable } from '../useDismissable';

interface ScopeCopy {
  summary: string;
  items: ReadonlyArray<[title: string, body: string]>;
}

const SCOPE_COPY: Record<Lang, ScopeCopy> = {
  en: {
    summary: 'Clinical scope and limitations',
    items: [
      [
        'What it checks',
        'Duplicate ingredients (with daily totals at household doses), same drug class, enzyme (CYP) paths, direct and food interactions, dose spacing. Not a diagnosis tool.',
      ],
      [
        'Coverage',
        '1,056 Indian and 936 US brands, 237 ingredients, 1,392 interaction links. A name that matches no brand, or several products, is shown as not checked, never as "no clash".',
      ],
      [
        'Adult label doses only',
        "No children's dosing, no kidney or liver dose adjustment, no pregnancy or breastfeeding guidance, no allergies.",
      ],
      [
        'High-risk cabinets',
        'With a blood thinner, an ACE inhibitor or ARB plus a diuretic, lithium, methotrexate or digoxin, no swaps are suggested: ask a pharmacist.',
      ],
      [
        'Sources',
        `FDA drug labels (DailyMed) and FDA safety communications, cited on every edge. ${BRANDS_EXT_STRINGS.en.sourcesNote} Not yet reviewed by a licensed pharmacist.`,
      ],
      ['Demo households', 'Mom, Dad and Grandpa are synthetic, not real patients.'],
    ],
  },
  hi: {
    summary: 'क्लिनिकल दायरा और सीमाएँ',
    items: [
      [
        'यह क्या जाँचता है',
        'एक ही घटक का दोहराव (नमूना खुराक पर पूरे दिन के जोड़ के साथ), एक ही दवा वर्ग, एंजाइम (CYP) रास्ते, सीधा और खान-पान टकराव, तथा खुराक के बीच समय का अंतर। यह निदान करने का उपकरण नहीं है।',
      ],
      [
        'डेटा कवरेज',
        '1,056 भारतीय और 936 अमेरिकी ब्रांड, 237 घटक, 1,392 टकराव नियम। जो नाम किसी ब्रांड से न मिले, या कई उत्पादों से मिले, उसे "जाँचा नहीं गया" दिखाया जाता है — कभी "कोई टकराव नहीं" नहीं।',
      ],
      [
        'केवल बड़ों की लेबल खुराक',
        'बच्चों की खुराक, किडनी या लिवर के अनुसार खुराक बदलाव, गर्भावस्था या स्तनपान मार्गदर्शन, या एलर्जी इसमें शामिल नहीं हैं।',
      ],
      [
        'ज़्यादा जोखिम वाली दवा-सूचियाँ',
        'खून पतला करने वाली दवा, ACE इनहिबिटर या ARB के साथ डाइयूरेटिक, लिथियम, मेथोट्रेक्सेट या डिगॉक्सिन होने पर कोई बदलाव नहीं सुझाया जाता: फार्मासिस्ट से पूछें।',
      ],
      [
        'स्रोत',
        `हर नियम पर FDA दवा लेबल (DailyMed) और FDA सूचनाओं का हवाला दिया गया है। ${BRANDS_EXT_STRINGS.hi.sourcesNote} अभी लाइसेंस प्राप्त फार्मासिस्ट द्वारा समीक्षा नहीं की गई है।`,
      ],
      ['नमूना परिवार', 'माँ, पापा और दादाजी उदाहरण डेटा हैं, असली मरीज़ नहीं।'],
    ],
  },
  te: {
    summary: 'వైద్య పరిధి మరియు పరిమితులు',
    items: [
      [
        'ఇది ఏమి తనిఖీ చేస్తుంది',
        'ఒకే పదార్థం రెండుసార్లు రావడం (నమూనా మోతాదులతో రోజువారీ మొత్తం సహా), ఒకే రకం మందులు, ఎంజైమ్ (CYP) మార్గాలు, నేరుగా మరియు ఆహార ఘర్షణలు, మందుల మధ్య సమయ వ్యవధి. ఇది వ్యాధి నిర్ధారణ సాధనం కాదు.',
      ],
      [
        'డేటా పరిధి',
        '1,056 భారతీయ మరియు 936 అమెరికా బ్రాండ్లు, 237 పదార్థాలు, 1,392 ఘర్షణ నియమాలు. ఏ బ్రాండ్‌కూ సరిపోని పేరు లేదా పలు ఉత్పత్తులకు సరిపోయే పేరును "తనిఖీ చేయలేదు" అని చూపిస్తాం — ఎప్పుడూ "ఘర్షణ లేదు" అని కాదు.',
      ],
      [
        'పెద్దల లేబుల్ మోతాదులు మాత్రమే',
        'పిల్లల మోతాదులు, కిడ్నీ లేదా లివర్ ప్రకారం మోతాదు మార్పులు, గర్భధారణ లేదా పాలిచ్చే తల్లుల మార్గదర్శకాలు, అలెర్జీలు ఇందులో లేవు.',
      ],
      [
        'ఎక్కువ ప్రమాదం ఉన్న మందుల జాబితాలు',
        'రక్తం పల్చబరిచే మందు, ACE ఇన్హిబిటర్ లేదా ARB తో పాటు డయూరెటిక్, లిథియం, మెథోట్రెక్సేట్ లేదా డిగాక్సిన్ ఉంటే మార్పు సూచనలు ఇవ్వం: ఫార్మసిస్ట్‌ను అడగండి.',
      ],
      [
        'ఆధారాలు',
        `ప్రతి నియమానికి FDA మందుల లేబుల్స్ (DailyMed) మరియు FDA సూచనల లింకులు ఉన్నాయి. ${BRANDS_EXT_STRINGS.te.sourcesNote} ఇంకా లైసెన్స్ పొందిన ఫార్మసిస్ట్ సమీక్షించలేదు.`,
      ],
      ['నమూనా కుటుంబాలు', 'అమ్మ, నాన్న, తాతయ్య ఉదాహరణ డేటా మాత్రమే, నిజమైన రోగులు కారు.'],
    ],
  },
};

/** Footer panel mirroring the README's "Clinical scope and limitations" section. */
export function ScopeNotes({ lang = 'en' }: { lang?: Lang }) {
  const copy = SCOPE_COPY[lang];
  const { isOpen, setContainer, summaryProps } = useDismissable<HTMLDetailsElement, HTMLElement>();
  return (
    <details ref={setContainer} open={isOpen} className="scope-notes" data-testid="scope-notes" lang={lang}>
      <summary {...summaryProps}>{copy.summary}</summary>
      <ul>
        {copy.items.map(([title, body]) => (
          <li key={title}>
            <strong>{title}:</strong> {body}
          </li>
        ))}
      </ul>
    </details>
  );
}
