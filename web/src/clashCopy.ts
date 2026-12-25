// Chooses the plain-language title, consequence and "what to do" line for a clash.
import { pathNode, type ClashGroup } from './clashGroups';
import { localizeClash, type Lang } from './i18n';
import { CLASH_CARD_STRINGS, type ClashCardStrings } from './i18n/clashCard';
import type { ClashItem } from './types';

/** "Dolo 650 + Sinarest", with the food named when the clash is with a food. */
export function combinationTitle(clash: ClashItem): string {
  const food = pathNode(clash, 'Food');
  const names = food ? [clash.brands[0] ?? '', food] : clash.brands;
  return [...new Set(names)].filter(Boolean).join(' + ');
}

/** The brand or food that changes how the other medicine is processed. */
function modifierName(clash: ClashItem): string {
  return pathNode(clash, 'Food') ?? clash.brands[1] ?? '';
}

const LEADS: Partial<Record<ClashItem['type'], (s: ClashCardStrings, c: ClashItem) => string>> = {
  duplicate_ingredient: (s, c) => s.leadDuplicate(pathNode(c, 'Ingredient') ?? ''),
  same_class: (s, c) => s.leadSameClass(pathNode(c, 'DrugClass') ?? ''),
  enzyme_clash: (s, c) => s.leadEnzyme(modifierName(c), pathNode(c, 'Ingredient') ?? ''),
  blocked_escape: (s, c) =>
    c.direction === 'activation_blocked'
      ? s.leadBlockedActivation(pathNode(c, 'Ingredient') ?? '')
      : s.leadBlocked(pathNode(c, 'Ingredient') ?? ''),
};

/** What can happen, in one sentence. Interactions and spacing rules use the sourced effect text. */
export function clashConsequence(clash: ClashItem, lang: Lang): string {
  const lead = LEADS[clash.type];
  return lead ? lead(CLASH_CARD_STRINGS[lang], clash) : localizeClash(clash, lang).detail;
}

/** One careful next step for the whole card. Never tells anyone to stop a prescribed medicine. */
export function clashAction(group: ClashGroup, lang: Lang): string {
  const s = CLASH_CARD_STRINGS[lang];
  const { lead } = group;
  if (lead.type === 'duplicate_ingredient') return s.actDuplicate;
  if (lead.type === 'spacing') return s.actSpacing(lead.spacingHours ?? 2);
  const food = pathNode(lead, 'Food');
  return food ? s.actFood(food) : s.actTogether;
}
