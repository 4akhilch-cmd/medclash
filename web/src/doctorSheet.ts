import type { SwapRefusal } from './clinicalSafety';
import { pairDetail } from './coverageDetail';
import { STRINGS, localizeClash, type Lang } from './i18n';
import { COVERAGE_STRINGS } from './i18n/coverage';
import { uncheckedPairs } from './pairMatrix';
import { dayScheduleWarnings } from './dayTotals';
import { TIMETABLE_SLOTS } from './timetable';
import type {
  BrandSummary,
  ClashItem,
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

export interface DoctorSheetData {
  personName: string;
  dateStr: string;
  brands: BrandSummary[];
  foods: FoodItem[];
  clashes: ClashItem[];
  swaps: SaferSwapItem[];
  swapRefusal?: SwapRefusal | null;
  timetable?: TimetableResult | null;
  lang: Lang;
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

function gapLines(data: DoctorSheetData): string[] {
  const gaps = uncheckedPairs(data.brands, data.clashes, data.swapRefusal ?? null);
  if (gaps.length === 0) return [];
  const s = COVERAGE_STRINGS[data.lang];
  const pairs = gaps.map((g) => `• ${g.a.name} + ${g.b.name} (${pairDetail(g, s)})`);
  return ['', `*${s.sheetHeading} (${gaps.length}):*`, s.sheetIntro, ...pairs];
}

/**
 * Format the entire Doctor Visit Sheet as clean plain text ready to paste into WhatsApp.
 */
export function buildWhatsAppSummary(data: DoctorSheetData): string {
  const t = STRINGS[data.lang];
  const lines: string[] = [];

  lines.push(`*MedClash — ${t.doctorSheetTitle}*`);
  lines.push(`${t.sheetPatientLabel}: ${data.personName} | ${t.sheetDateLabel}: ${data.dateStr}`);
  lines.push('');

  lines.push(`*${t.sheetMedsHeading} (${data.brands.length}):*`);
  if (data.brands.length === 0) {
    lines.push('• (none)');
  } else {
    for (const b of data.brands) {
      const ings = b.ingredients
        .map((i) => (i.mg ? `${i.name} ${i.mg} mg` : i.name))
        .join(' + ');
      lines.push(`• ${b.name}${ings ? ` (${ings})` : ''}`);
    }
  }

  if (data.foods.length > 0) {
    lines.push('');
    lines.push(`*${t.sheetFoodsHeading}:* ${data.foods.map((f) => f.name).join(', ')}`);
  }

  lines.push('');
  lines.push(`*${t.sheetClashesHeading} (${data.clashes.length}):*`);
  if (data.clashes.length === 0) {
    lines.push(`• ${t.sheetNoClashes}`);
  } else {
    data.clashes.forEach((c, idx) => {
      const loc = localizeClash(c, data.lang);
      const badge = c.severity === 'major' ? t.majorClashBadge : t.moderateClashBadge;
      lines.push(`${idx + 1}. [${badge}] ${loc.title}`);
      lines.push(`   ${t.sheetPathLabel}: ${formatPathText(c.path)}`);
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
      lines.push(`• ${tn.spacingAdvice ?? tn.detail}`);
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
      for (const warning of dayScheduleWarnings(data.timetable, data.lang)) lines.push(`• ⚠ ${warning}`);
      for (const slot of TIMETABLE_SLOTS) {
        const items = data.timetable.slots[slot.key] ?? [];
        if (items.length === 0) continue;
        const names = items.map((x) => x.brandName).join(', ');
        lines.push(`• ${t.scheduleSlotLabels[slot.key]}: ${names}`);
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
