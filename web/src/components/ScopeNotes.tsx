const SCOPE_NOTES: ReadonlyArray<[title: string, body: string]> = [
  [
    'What it checks',
    'Duplicate ingredients (with daily totals at household doses), same drug class, enzyme (CYP) paths, direct and food interactions, dose spacing. Not a diagnosis tool.',
  ],
  [
    'Coverage',
    '1,026 Indian and 641 US brands, 113 ingredients, 139 interaction edges. A name that matches no brand, or several products, is shown as not checked, never as "no clash".',
  ],
  [
    'Adult label doses only',
    "No children's dosing, no kidney or liver dose adjustment, no pregnancy or breastfeeding guidance, no allergies.",
  ],
  [
    'High-risk cabinets',
    'With a blood thinner, an ACE inhibitor or ARB plus a diuretic, lithium or methotrexate, no swaps are suggested: ask a pharmacist.',
  ],
  [
    'Sources',
    'FDA drug labels (DailyMed) and FDA safety communications, cited on every edge. Not yet reviewed by a licensed pharmacist.',
  ],
  ['Demo households', 'Mom, Dad and Grandpa are synthetic, not real patients.'],
];

/** Footer panel mirroring the README's "Clinical scope and limitations" section. */
export function ScopeNotes() {
  return (
    <details className="scope-notes" data-testid="scope-notes" lang="en">
      <summary>Clinical scope and limitations</summary>
      <ul>
        {SCOPE_NOTES.map(([title, body]) => (
          <li key={title}>
            <strong>{title}:</strong> {body}
          </li>
        ))}
      </ul>
    </details>
  );
}
