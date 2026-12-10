// Swap refusal for high-risk cabinets. Mirrors data/medclash/safety.py so the CLI, the agent and the
// web app say the same thing: queries/high_risk_cabinet.cypher flags the cabinet, and the swap list is
// replaced by a pharmacist referral.

export const SWAP_REFUSAL_MESSAGE = 'Ask a pharmacist before changing anything in this cabinet';

const HIGH_RISK_RULES: ReadonlyArray<[flag: string, label: string]> = [
  ['anticoagulant', 'an anticoagulant (blood thinner)'],
  ['raas_diuretic', 'an ACE inhibitor or ARB together with a diuretic'],
  ['lithium', 'lithium'],
  ['methotrexate', 'methotrexate'],
];

export interface SwapRefusal {
  message: string;
  reasons: string[];
  triggers: string[];
}

/** Turn the single high_risk_cabinet row into a refusal, or null when the cabinet is not high risk. */
export function buildSwapRefusal(row: Record<string, unknown> | undefined): SwapRefusal | null {
  if (!row?.high_risk) return null;
  const triggers = Array.isArray(row.triggers) ? row.triggers.map(String).filter(Boolean).sort() : [];
  return {
    message: SWAP_REFUSAL_MESSAGE,
    reasons: HIGH_RISK_RULES.filter(([flag]) => row[flag]).map(([, label]) => label),
    triggers,
  };
}

/** One line for display: "Ask a pharmacist ... (this cabinet contains Apixaban: an anticoagulant ...)." */
export function swapRefusalText(refusal: SwapRefusal): string {
  if (refusal.reasons.length === 0) return `${refusal.message}.`;
  const found = refusal.triggers.length ? `${refusal.triggers.join(', ')}: ` : '';
  return `${refusal.message} (this cabinet contains ${found}${refusal.reasons.join('; ')}).`;
}
