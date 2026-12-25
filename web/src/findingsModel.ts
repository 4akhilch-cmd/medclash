// Unified ordered findings model for the Warnings screen (pair clashes + three-medicine kidney risk + brain load).
import { mealNames } from './meals';
import type { BrainLoad } from './brainLoad';
import { combinationTitle } from './clashCopy';
import { groupClashes, pathNode, type ClashGroup } from './clashGroups';
import { parseDoseFact } from './doseFacts';
import { localizePersonName, STRINGS, type Lang } from './i18n';
import { foodLabelForCountry, LOOK_STRINGS } from './i18n/look';
import type { TripleRisk } from './tripleRisk';
import type { ClashItem, CountryCode, Severity } from './types';

export type WarningFinding =
  | {
      kind: 'clash';
      id: string;
      severity: Severity;
      group: ClashGroup;
      brandKeys: string[];
    }
  | {
      kind: 'triple';
      id: string;
      severity: 'major';
      triple: TripleRisk;
      brandKeys: string[];
    }
  | {
      kind: 'brain';
      id: string;
      severity: 'major';
      brain: BrainLoad;
      brandKeys: string[];
    };

function findingPriority(f: WarningFinding): number {
  if (f.kind === 'clash' && f.group.lead.type === 'duplicate_ingredient') {
    const dose = parseDoseFact(f.group.lead);
    if (dose?.kind === 'daily' && dose.isOver) return 0;
    return 1;
  }
  if (f.kind === 'triple') return 2;
  if (f.kind === 'brain') return 3;
  if (f.severity === 'major') return 4;
  return 5;
}

/** Builds a single ordered list of all findings so the most serious leads and none are lost. */
export function buildWarningFindings(
  clashes: ClashItem[],
  triple?: TripleRisk | null,
  brain?: BrainLoad | null
): WarningFinding[] {
  const list: WarningFinding[] = groupClashes(clashes).map((group) => ({
    kind: 'clash',
    id: group.key,
    severity: group.severity,
    group,
    brandKeys: [...new Set(group.lead.brandKeys)],
  }));
  if (triple) {
    list.push({
      kind: 'triple',
      id: 'triple-kidney',
      severity: 'major',
      triple,
      brandKeys: [...new Set(triple.members.map((m) => m.brandKey))],
    });
  }
  if (brain) {
    list.push({
      kind: 'brain',
      id: 'brain-load',
      severity: 'major',
      brain,
      brandKeys: [...new Set(brain.members.map((m) => m.brandKey))],
    });
  }
  return list.sort((a, b) => findingPriority(a) - findingPriority(b));
}

/** Ingredients named by the active warning, used to pick the relevant strength on multi-ingredient packs. */
export function findingFocusIngredients(finding: WarningFinding | null): string[] {
  if (!finding) return [];
  if (finding.kind === 'triple') return [...new Set(finding.triple.members.map((m) => m.ingredient))];
  if (finding.kind === 'brain') return [...new Set(finding.brain.members.map((m) => m.ingredient))];
  const names: string[] = [];
  for (const clash of [finding.group.lead, ...finding.group.others]) {
    for (const step of clash.path) {
      if ('label' in step && step.label === 'Ingredient') names.push(step.name);
    }
  }
  return [...new Set(names)];
}

const FOOD_KEY_HINTS: [RegExp, string][] = [
  [/^low-sodium/i, 'potassiumsalt'],
  [/^potassium/i, 'highpotassium'],
  [/^fruit juice/i, 'fruitjuice'],
  [/dairy/i, 'dairy'],
  [/leafy/i, 'leafygreens'],
  [/caffeine/i, 'caffeine'],
  [/^soy/i, 'soyfoods'],
  [/fibre/i, 'highfibre'],
];

/** The food in plain words: the meal the person named when there is one, else the food itself. */
function localizedFood(clash: ClashItem, lang: Lang, country: CountryCode): string | undefined {
  if (clash.meals) return mealNames(clash.meals, lang);
  const food = pathNode(clash, 'Food');
  if (!food) return undefined;
  const key = FOOD_KEY_HINTS.find(([re]) => re.test(food))?.[1] ?? food.toLowerCase().replace(/[^a-z0-9]/g, '');
  return foodLabelForCountry(key, food, lang, country, STRINGS[lang].foodLabels);
}

function hindiDuplicateHeading(person: string): string {
  const male = /^(dad|grandpa)$/i.test(person);
  const name = localizePersonName(person, 'hi');
  return male ? `${name} एक ही दवा दो बार ले रहे हैं` : `${name} एक ही दवा दो बार ले रही हैं`;
}

function isFoodOnlyClash(lead: ClashItem, food: string | undefined): boolean {
  return lead.type === 'food_interaction' || (Boolean(food) && lead.brandKeys.length <= 1 && lead.type !== 'spacing');
}

function clashHeadline(
  lead: ClashItem,
  activePerson: string,
  personLabel: string,
  lang: Lang,
  country: CountryCode
): string {
  const s = LOOK_STRINGS[lang];
  if (lead.type === 'duplicate_ingredient') {
    if (!personLabel) return s.heroDuplicateCustom;
    return lang === 'hi' ? hindiDuplicateHeading(activePerson) : s.heroDuplicateNamed(personLabel);
  }
  const food = localizedFood(lead, lang, country);
  if (isFoodOnlyClash(lead, food)) {
    return s.heroFoodClash(food ?? '', lead.brands[0] ?? '');
  }
  if (lead.type === 'spacing' && lead.brands.length >= 2) {
    return s.heroSpacing(lead.brands[0]!, food ?? lead.brands[1]!, lead.spacingHours ?? 2);
  }
  if (lead.brands.length >= 2) {
    return s.heroPairClash(lead.brands[0]!, lead.brands[1]!);
  }
  return s.heroSingleClash(lead.brands[0] ?? combinationTitle(lead));
}

/** Plain-language main heading for the active finding on the Warnings screen. */
export function findingHeadline(
  finding: WarningFinding,
  activePerson: string,
  lang: Lang,
  country: CountryCode
): string {
  const s = LOOK_STRINGS[lang];
  const personLabel = activePerson && activePerson !== 'Custom' ? localizePersonName(activePerson, lang) : '';
  if (finding.kind === 'triple') {
    return personLabel ? s.heroTripleNamed(personLabel) : s.heroTripleCustom;
  }
  if (finding.kind === 'brain') {
    return personLabel ? s.heroBrainNamed(personLabel) : s.heroBrainCustom;
  }
  return clashHeadline(finding.group.lead, activePerson, personLabel, lang, country);
}

/** Short label shown inside the Rani pink pill on the peacock wall connector. */
export function findingLinkTag(finding: WarningFinding, lang: Lang, country: CountryCode): string {
  const s = LOOK_STRINGS[lang];
  if (finding.kind === 'triple') return s.tripleRiskTag;
  if (finding.kind === 'brain') return s.brainLoadTag;
  const { lead } = finding.group;
  const food = localizedFood(lead, lang, country);
  if (food && lead.brandKeys.length <= 1) return s.foodClashTag(food);
  if (lead.type === 'blocked_escape' && lead.direction === 'activation_blocked') {
    return s.blockedActivationTag;
  }
  return s.clashTag[lead.type];
}

/** Calm one-line summary for secondary findings listed below the hero actions. */
export function findingCalmSummary(finding: WarningFinding, lang: Lang, country: CountryCode): string {
  const s = LOOK_STRINGS[lang];
  if (finding.kind === 'triple') return s.alsoTripleRow;
  if (finding.kind === 'brain') return s.alsoBrainRow;
  const { lead } = finding.group;
  const food = localizedFood(lead, lang, country);
  if (lead.type === 'spacing' && lead.brands.length >= 2) {
    return s.alsoSpacingRow(lead.brands[0]!, food ?? lead.brands[1]!, lead.spacingHours ?? 2);
  }
  if (food && lead.brandKeys.length <= 1) {
    return s.alsoFoodRow(food, lead.brands[0] ?? '');
  }
  return s.alsoGenericRow(combinationTitle(lead));
}
