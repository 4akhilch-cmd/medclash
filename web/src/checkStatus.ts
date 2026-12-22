// Which cabinet a check result belongs to, so "No clash found" never shows for a cabinet not checked yet.
export type CheckStatus = 'empty' | 'checking' | 'failed' | 'done';

/** The person counts too: their stored doses decide the daily totals. */
export function brandSig(person: string, brandKeys: string[], foodKeys: string[]): string {
  return `${person}|${brandKeys.join(',')}|${foodKeys.join(',')}`;
}

/** `current` is this cabinet's signature; `checkedFor` and `failedFor` are the signatures of the last finished and last failed checks. */
export function checkStatus(
  medicineCount: number,
  current: string,
  checkedFor: string,
  failedFor: string
): CheckStatus {
  if (medicineCount === 0) return 'empty';
  if (checkedFor === current) return 'done';
  return failedFor === current ? 'failed' : 'checking';
}
