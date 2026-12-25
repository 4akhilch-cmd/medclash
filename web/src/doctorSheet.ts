import { BRAIN_SOURCE, type BrainLoad } from './brainLoad';
import { ingredientsText } from './strength';
import { BRAIN_LOAD_STRINGS } from './i18n/brainLoad';
import { NUTRIENT_STRINGS } from './i18n/nutrients';
import { formatNutrientAmount, type NutrientTotals } from './nutrientTotals';
import type { DoseMap } from './doseOverrides';
import { parseDoseFact } from './doseFacts';
import { foodLabelForCountry, localizeFoodTextForCountry, LOOK_STRINGS } from './i18n/look';
import { TRIPLE_RISK_STRINGS } from './i18n/tripleRisk';
import { TRIPLE_SOURCES, type TripleRisk } from './tripleRisk';
import type { SwapRefusal } from './clinicalSafety';
import { pairDetail } from './coverageDetail';
import { localizeClash, localizePersonName, scheduleSlotLabel, STRINGS, type Lang } from './i18n';
import { extSourceLabel } from './i18n/brandsExt';
import { FORMULARY_STRINGS } from './i18n/formulary';
import { CLASH_CARD_STRINGS } from './i18n/clashCard';
import { brandAnswerSource } from './liveFormulary';
import { COVERAGE_STRINGS } from './i18n/coverage';
import { uncheckedPairs } from './pairMatrix';
import { dayScheduleWarnings } from './dayTotals';
import { TIMETABLE_SLOTS } from './timetable';
import type {
  BrandSummary,
  ClashItem,
  CountryCode,
  FoodItem,
  PathStep,
  SaferSwapItem,
  TimetableResult,
} from './types';

export function formatPathText(path: PathStep[]): string {
  const parts: string[] = [];
  for (let i = 0; i < path.length; i++) {
    const step = path[i]!;
    if ('label' in step && 'name' in step) {
      parts.push(step.name);
    } else if ('rel' in step) {
      const rel = step.rel;
      if (step.dir === 'in' || rel.endsWith('_REV')) {
        const clean = rel.endsWith('_REV') ? rel.slice(0, -4) : rel;
        parts.push(`<-[${clean}]-`);
      } else {
        parts.push(`-[${rel}]->`);
      }
    }
  }
  return parts.join(' ');
}

/** Plain-word directed arrows for the patient/doctor sheet (e.g. "Dolo 650 → contains → Paracetamol ← contains ← Sinarest"). */
export function formatPlainPathText(path: PathStep[], lang: Lang = 'en'): string {
  const verbs = CLASH_CARD_STRINGS[lang].verbs;
  const parts: string[] = [];
  for (const step of path) {
    if ('label' in step && 'name' in step) {
      parts.push(step.name);
    } else if ('rel' in step) {
      const incoming = step.dir === 'in' || step.rel.endsWith('_REV');
      const clean = step.rel.endsWith('_REV') ? step.rel.slice(0, -4) : step.rel;
      const verb = verbs[clean] ?? clean.toLowerCase().replace(/_/g, ' ');
      parts.push(incoming ? `← ${verb} ←` : `→ ${verb} →`);
    }
  }
  return parts.join(' ');
}

export interface DoctorSheetData {
  personName: string;
  dateStr: string;
  brands: BrandSummary[];
  foods: FoodItem[];
  clashes: ClashItem[];
  swaps: SaferSwapItem[];
  swapRefusal?: SwapRefusal | null;
  triple?: TripleRisk | null;
  brain?: BrainLoad | null;
  nutrients?: NutrientTotals;
  timetable?: TimetableResult | null;
  /** Tablets a day by medicine key, as set on the shelf. */
  doses?: DoseMap;
  lang: Lang;
  country?: CountryCode;
}

export function buildDoctorQuestions(data: DoctorSheetData): string[] {
  const t = STRINGS[data.lang];
  const questions: string[] = [];

  for (const c of data.clashes.slice(0, 3)) {
    const pair = c.brands.join(' + ');
    if (data.lang === 'hi') {
      questions.push(`${pair} के बीच दिखाए गए टकराव के लिए क्या खुराक या दवा बदलनी चाहिए?`);
    } else if (data.lang === 'te') {
      questions.push(`${pair} మధ్య చూపిన ఘర్షణ కోసం మోతాదు లేదా మందు మార్చాలా?`);
    } else {
      questions.push(`For the flagged clash involving ${pair}, should the dose, timing, or brand be changed?`);
    }
  }

  for (const s of data.swaps.slice(0, 2)) {
    if (data.lang === 'hi') {
      questions.push(`क्या ${s.forBrand} के स्थान पर ${s.swapBrand} (${s.ingredient}) इस स्थिति के लिए उपयुक्त हो सकता है?`);
    } else if (data.lang === 'te') {
      questions.push(`${s.forBrand} కు బదులుగా ${s.swapBrand} (${s.ingredient}) తగిన ప్రత్యామ్నాయమా?`);
    } else {
      questions.push(`Could ${s.swapBrand} (${s.ingredient}) be considered instead of ${s.forBrand} for ${s.condition}?`);
    }
  }

  for (const q of t.sheetDefaultQuestions) {
    if (!questions.includes(q)) questions.push(q);
  }
  return questions.slice(0, 5);
}

function tripleLines(data: DoctorSheetData): string[] {
  if (!data.triple) return [];
  const s = TRIPLE_RISK_STRINGS[data.lang];
  const members = data.triple.members.map((m) => `• ${s.roles[m.role]}: ${m.brand} (${m.ingredient})`);
  return ['', `*${s.sheetHeading}*`, ...members, s.body, `${s.todoLabel} ${s.todo}`, ...TRIPLE_SOURCES.map((x) => x.url)];
}

function nutrientLines(data: DoctorSheetData): string[] {
  const over = data.nutrients?.over ?? [];
  if (over.length === 0) return [];
  const s = NUTRIENT_STRINGS[data.lang];
  const rows = over.map((n) => {
    const show = (mg: number) => formatNutrientAmount(mg, n.displayUnit, n.ingredientKey);
    const line = n.basis === 'daily' ? s.perDay : s.oneOfEach;
    return `• ${s.overTitle(n.ingredient)}. ${line(show(n.totalMg), show(n.limitMg))} ${s.from}: ${n.products.map((p) => p.brand).join(' + ')}`;
  });
  return ['', `*${s.heading}*`, ...rows, s.advice];
}

function brainLines(data: DoctorSheetData): string[] {
  if (!data.brain) return [];
  const s = BRAIN_LOAD_STRINGS[data.lang];
  const members = data.brain.members.map((m) => `• ${m.brand} (${m.ingredient})`);
  return ['', `*${s.sheetHeading}*`, ...members, s.body, `${s.todoLabel} ${s.todo}`, BRAIN_SOURCE.url];
}

function gapLines(data: DoctorSheetData): string[] {
  const gaps = uncheckedPairs(data.brands, data.clashes, data.swapRefusal ?? null);
  if (gaps.length === 0) return [];
  const s = COVERAGE_STRINGS[data.lang];
  const pairs = gaps.map((g) => `• ${g.a.name} + ${g.b.name} (${pairDetail(g, s)})`);
  return ['', `*${s.sheetHeading} (${gaps.length}):*`, s.sheetIntro, ...pairs];
}

/** "6 a day", or a plain note that nobody entered a dose. */
export function doseWords(dose: number | null | undefined, lang: Lang): string {
  const s = LOOK_STRINGS[lang];
  return typeof dose === 'number' ? s.dosePerDayShort(dose) : s.sheetDoseMissing;
}

/** " 4,300 mg a day. Adult limit: 4,000 mg a day." for a duplicate with known doses, else nothing. */
export function dailyTotalWords(clash: ClashItem, lang: Lang): string {
  const fact = parseDoseFact(clash);
  if (fact?.kind !== 'daily') return '';
  const s = CLASH_CARD_STRINGS[lang];
  const mg = (n: number) => n.toLocaleString('en-US');
  return ` ${s.perDay(mg(fact.totalMg))}. ${s.adultLimit(mg(fact.limitMg))}.`;
}

/**
 * Format the entire Doctor Visit Sheet as clean plain text ready to paste into WhatsApp.
 */
export function buildWhatsAppSummary(data: DoctorSheetData): string {
  const t = STRINGS[data.lang];
  const lines: string[] = [];

  const country = data.country ?? 'in';
  lines.push(`*MedClash — ${t.doctorSheetTitle}*`);
  lines.push(`${t.sheetPatientLabel}: ${localizePersonName(data.personName, data.lang)} | ${t.sheetDateLabel}: ${data.dateStr}`);
  lines.push('');

  lines.push(`*${t.sheetMedsHeading} (${data.brands.length}):*`);
  if (data.brands.length === 0) {
    lines.push('• (none)');
  } else {
    for (const b of data.brands) {
      const ings = ingredientsText(b.ingredients);
      const src = brandAnswerSource(b);
      const extTag = b.extSource
        ? ` [${extSourceLabel(b.extSource, data.lang)}]`
        : src !== 'graph'
          ? ` [${FORMULARY_STRINGS[data.lang].sourcePhrase[src]}]`
          : '';
      lines.push(`• ${b.name}${ings ? ` (${ings})` : ''}${extTag}: ${doseWords(data.doses?.[b.key], data.lang)}`);
    }
  }

  if (data.foods.length > 0) {
    const foodNames = data.foods.map((f) =>
      foodLabelForCountry(f.key, f.name, data.lang, country, t.foodLabels)
    );
    lines.push('');
    lines.push(`*${t.sheetFoodsHeading}:* ${foodNames.join(', ')}`);
  }

  lines.push(...tripleLines(data));
  lines.push(...brainLines(data));
  lines.push(...nutrientLines(data));

  lines.push('');
  const overCount = data.nutrients?.over.length ?? 0;
  lines.push(`*${t.sheetClashesHeading} (${data.clashes.length + overCount}):*`);
  if (data.clashes.length === 0) {
    lines.push(`• ${overCount > 0 ? NUTRIENT_STRINGS[data.lang].noOtherClash : t.sheetNoClashes}`);
  } else {
    data.clashes.forEach((c, idx) => {
      const loc = localizeClash(c, data.lang);
      const badge = c.severity === 'major' ? t.majorClashBadge : t.moderateClashBadge;
      const title = localizeFoodTextForCountry(loc.title, data.lang, country);
      const pathText = localizeFoodTextForCountry(formatPathText(c.path), data.lang, country);
      lines.push(`${idx + 1}. [${badge}] ${title}${dailyTotalWords(c, data.lang)}`);
      lines.push(`   ${t.sheetPathLabel}: ${pathText}`);
      lines.push(`   ${t.sourceLabel} ${c.source}`);
    });
  }

  lines.push(...gapLines(data));

  const timingNotes = data.clashes.filter(
    (c) => c.type === 'spacing' || c.type === 'food_interaction' || Boolean(c.spacingAdvice)
  );
  if (timingNotes.length > 0) {
    lines.push('');
    lines.push(`*${t.sheetTimingNotesHeading}:*`);
    for (const tn of timingNotes) {
      lines.push(`• ${localizeFoodTextForCountry(tn.spacingAdvice ?? tn.detail, data.lang, country)}`);
    }
  }

  if (data.timetable && !data.timetable.empty) {
    lines.push('');
    lines.push(`*${t.sheetScheduleHeading}:*`);
    if (!data.timetable.feasible) {
      lines.push(`• ${t.scheduleConflictTitle}`);
      for (const c of data.timetable.conflicts) {
        lines.push(`  - ${c.brand} ↔ ${c.other} (≥ ${c.hours}h): ${c.reason}`);
      }
    } else {
      for (const warning of dayScheduleWarnings(data.timetable, data.lang, country)) lines.push(`• ⚠ ${warning}`);
      for (const slot of TIMETABLE_SLOTS) {
        const items = data.timetable.slots[slot.key] ?? [];
        if (items.length === 0) continue;
        const names = items.map((x) => x.brandName).join(', ');
        lines.push(`• ${scheduleSlotLabel(slot.key, data.lang, country)}: ${names}`);
      }
    }
  }

  const questions = buildDoctorQuestions(data);
  lines.push('');
  lines.push(`*${t.sheetQuestionsHeading}:*`);
  questions.forEach((q, idx) => {
    lines.push(`${idx + 1}. ${q}`);
  });

  lines.push('');
  lines.push(`_${t.disclaimerStrong} ${t.disclaimerRest}_`);

  return lines.join('\n');
}
