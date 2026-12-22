// Reads how many times a day a medicine is taken, and how many units each time, from the household dose text.

export interface DoseTimes {
  /** Tablets, caplets or capsules swallowed at one time. */
  units: number;
  /** Times a day shown in the schedule. */
  times: number;
  /** Times taken during the night, after the last slot of the schedule. */
  overnight: number;
}

const UNITS_RE = /^(\d+)\s+(?:tab|cap|liquicap|softgel|pill)/i;
const NIGHT_RE = /\b(?:bedtime|night)\b.*\bovernight\b/i;

/** `perDay` counts single units, so "2 caplets 3x daily" is 6 a day: 3 times, 2 each. */
export function doseTimes(doseText: string, perDay: number): DoseTimes {
  const total = Math.max(1, Math.round(perDay));
  const stated = Number(UNITS_RE.exec(doseText.trim())?.[1] ?? 1);
  const units = stated > 0 && total % stated === 0 ? stated : 1;
  const times = total / units;
  // A night medicine is never spread over the day.
  return NIGHT_RE.test(doseText) ? { units, times: 1, overnight: times - 1 } : { units, times, overnight: 0 };
}
