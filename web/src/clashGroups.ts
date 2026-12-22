// Groups clashes that concern the same medicines (and food) so one combination shows as one card.
import type { ClashItem, ClashType, PathNodeStep, Severity } from './types';

export interface ClashGroup {
  key: string;
  /** Worst severity in the group. */
  severity: Severity;
  /** The clash the card opens with. */
  lead: ClashItem;
  /** The other reasons for the same combination. */
  others: ClashItem[];
}

/** Most concrete consequence first: this decides which reason leads a grouped card. */
const LEAD_ORDER: ClashType[] = [
  'duplicate_ingredient',
  'direct_interaction',
  'food_interaction',
  'blocked_escape',
  'enzyme_clash',
  'same_class',
  'spacing',
];

export function pathNode(clash: ClashItem, label: string): string | undefined {
  const step = clash.path.find((s): s is PathNodeStep => 'label' in s && s.label === label);
  return step?.name;
}

/** Same brands plus same food gives the same key, whatever order the query returned them in. */
export function combinationKey(clash: ClashItem): string {
  const brands = [...new Set(clash.brandKeys)].sort().join('+');
  return `${brands}|${pathNode(clash, 'Food') ?? ''}`;
}

function toGroup(key: string, clashes: ClashItem[]): ClashGroup {
  const [lead, ...others] = [...clashes].sort((a, b) => LEAD_ORDER.indexOf(a.type) - LEAD_ORDER.indexOf(b.type));
  const severity = clashes.some((c) => c.severity === 'major') ? 'major' : 'moderate';
  return { key, severity, lead: lead!, others };
}

/** One group per combination, major groups first, otherwise in the order they were found. */
export function groupClashes(clashes: ClashItem[]): ClashGroup[] {
  const byKey = new Map<string, ClashItem[]>();
  for (const clash of clashes) {
    const key = combinationKey(clash);
    byKey.set(key, [...(byKey.get(key) ?? []), clash]);
  }
  const groups = [...byKey].map(([key, items]) => toGroup(key, items));
  const rank = (g: ClashGroup) => (g.severity === 'major' ? 0 : 1);
  return groups.sort((a, b) => rank(a) - rank(b));
}
