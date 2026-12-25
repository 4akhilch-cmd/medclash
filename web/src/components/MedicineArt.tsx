// Clean SVG medicine containers (bottle, flask, box, jar, strip) ported from v2.html with form & colour heuristics.
import { strengthText } from '../strength';
import type { BrandSummary, CountryCode } from '../types';

export type ContainerType = 'bottle' | 'flask' | 'box' | 'jar' | 'strip';

export interface MedPalette {
  main: string;
  dark: string;
}

export const CONTAINER_TOP_Y: Record<ContainerType, number> = {
  bottle: 195,
  flask: 176,
  strip: 198,
  box: 262,
  jar: 252,
};

const PALETTES: readonly MedPalette[] = [
  { main: '#C3282F', dark: '#8F151B' },
  { main: '#12784B', dark: '#0A5133' },
  { main: '#F7B52C', dark: '#A66B00' },
  { main: '#1D5F86', dark: '#123F5A' },
  { main: '#D95A2B', dark: '#963410' },
  { main: '#6E3B7B', dark: '#492254' },
];

function hashName(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Deterministic apothecary colour from the medicine name (never copies brand trade dress). */
export function pickPalette(name: string): MedPalette {
  return PALETTES[hashName(name.trim().toLowerCase()) % PALETTES.length]!;
}

/**
 * Assigns colours across one shelf starting from each medicine's name-based choice,
 * stepping to the next distinct colour whenever a pack collides with its neighbour (or an
 * already-used colour while unused colours remain on the shelf).
 */
export function assignShelfPalettes(names: readonly string[]): MedPalette[] {
  const chosenIdx: number[] = [];
  const used = new Set<number>();
  for (const name of names) {
    let idx = hashName(name.trim().toLowerCase()) % PALETTES.length;
    const prev = chosenIdx[chosenIdx.length - 1];
    const avoidUsed = used.size < PALETTES.length;
    for (let step = 0; step < PALETTES.length; step++) {
      const candidate = (idx + step) % PALETTES.length;
      if (candidate !== prev && (!avoidUsed || !used.has(candidate))) {
        idx = candidate;
        break;
      }
    }
    chosenIdx.push(idx);
    used.add(idx);
  }
  return chosenIdx.map((i) => PALETTES[i]!);
}

/** Picks container shape from the medicine's real form and country pack. */
export function pickContainer(brand: Pick<BrandSummary, 'name' | 'form' | 'ingredients'>, country: CountryCode): ContainerType {
  const form = (brand.form || '').toLowerCase();
  const name = brand.name.toLowerCase();
  const hasCalcium = brand.ingredients.some((i) => /calcium\s*carbonate/i.test(i.name));

  if (/syrup|liquid|elixir|suspension|solution|drops|liquicap/.test(form) || (!form && /\b(nyquil|dayquil|syrup|elixir)\b/.test(name))) {
    return 'flask';
  }
  if (/chew|antacid|lozenge|gummy/.test(form) || hasCalcium || /\b(tums|rolaids)\b/.test(name)) {
    return 'jar';
  }
  if (country === 'in') {
    return 'strip';
  }
  if (/packet|powder|sachet|patch|inhaler/.test(form) || /\bsynthroid\b/.test(name)) {
    return 'box';
  }
  if (/caplet|capsule|gelcap|softgel/.test(form)) {
    return 'bottle';
  }
  return hashName(name) % 3 === 0 ? 'box' : 'bottle';
}

/** Shortens a long brand name so it reads crisply on the container label (full name always sits below the arch). */
export function labelName(fullName: string): string {
  const cleaned = fullName
    .replace(/\b(extra|regular|maximum|ultra|low\s*dose|severe|strength|cold\s*[&+]\s*flu|otc|xr|er|sr|cr|plus)\b/gi, '')
    .replace(/\b\d+(?:\.\d+)?(?:\s*(?:mg|mcg|ml|g|iu))?\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
  const base = cleaned.length >= 3 ? cleaned : fullName.trim();
  const words = base.split(' ');
  // "A to Z", not "A to": a tiny second word needs the one after it.
  const keep = (words[1]?.length ?? 9) <= 2 ? 3 : 2;
  const compact = words.slice(0, keep).join(' ');
  return compact.length > 13 ? `${compact.slice(0, 12).trimEnd()}…` : compact;
}

export function labelFontSize(text: string, max: number): number {
  const n = text.length;
  if (n <= 7) return max;
  if (n <= 9) return Math.max(15, Math.round(max * 0.84));
  if (n <= 11) return Math.max(14, Math.round(max * 0.72));
  return Math.max(13, Math.round(max * 0.62));
}

function normIngredientKey(name: string): string {
  const low = name.trim().toLowerCase();
  if (low.startsWith('acetaminophen') || low.startsWith('paracetamol')) return 'paracetamol';
  return low.replace(/[^a-z0-9]/g, '');
}

/**
 * Single-ingredient packs show their strength. Multi-ingredient packs show the strength of
 * the ingredient the active warning is about, or nothing (so e.g. Sinarest never shows 10 mg).
 */
export function primaryStrength(
  brand: Pick<BrandSummary, 'ingredients'>,
  focusIngredients: readonly string[] = []
): string {
  const dosed = brand.ingredients.filter((i): i is { name: string; mg: number } => i.mg !== null && i.mg > 0);
  if (dosed.length === 0) return '';
  if (brand.ingredients.length === 1) return strengthText(dosed[0]!);
  if (focusIngredients.length === 0) return '';
  const focus = new Set(focusIngredients.map(normIngredientKey));
  const matches = dosed.filter((i) => focus.has(normIngredientKey(i.name)));
  return matches.length === 1 ? strengthText(matches[0]!) : '';
}

function LabelBand({
  x,
  y,
  w,
  h,
  maxFs,
  name,
  strength,
  palette,
  gradId,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  maxFs: number;
  name: string;
  strength: string;
  palette: MedPalette;
  gradId: string;
}) {
  const fs = labelFontSize(name, maxFs);
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} fill="#FFFBF0" />
      <path d={`M${x} ${y + 6}h${w}M${x} ${y + h - 6}h${w}`} stroke={palette.main} strokeWidth="2.5" />
      <path d={`M${x} ${y + 10.5}h${w}M${x} ${y + h - 10.5}h${w}`} stroke="#D9A441" strokeWidth="1.3" />
      <text
        x={x + w / 2}
        y={y + h / 2 + (strength ? 2 : 8)}
        textAnchor="middle"
        fontFamily="var(--font-head)"
        fontSize={fs}
        fill={palette.dark}
      >
        {name}
      </text>
      {strength && (
        <text
          x={x + w / 2}
          y={y + h / 2 + 21}
          textAnchor="middle"
          fontFamily="var(--font-text)"
          fontWeight="600"
          fontSize="14.5"
          fill="#0B2427"
        >
          {strength}
        </text>
      )}
      <rect x={x} y={y} width={w} height={h} fill={`url(#${gradId})`} opacity=".45" />
    </g>
  );
}

function BottleShape({ name, strength, palette, gradId }: ShapeProps) {
  const ridges = Array.from({ length: 9 }, (_, i) => `M${81 + i * 7.3} 200v22`).join('');
  const bodyPath = 'M80 236h60c22 6 32 18 32 38v114a14 14 0 01-14 14H62a14 14 0 01-14-14V274c0-20 10-32 32-38z';
  return (
    <>
      <rect x="75" y="195" width="70" height="32" rx="6" fill="#fff" />
      <path d={ridges} stroke="#C9CFCF" strokeWidth="2" />
      <rect x="75" y="195" width="70" height="32" rx="6" fill={`url(#${gradId})`} opacity=".6" />
      <rect x="82" y="227" width="56" height="9" fill={palette.dark} />
      <path d={bodyPath} fill={palette.main} />
      <path d={bodyPath} fill={`url(#${gradId})`} />
      <LabelBand x={48} y={284} w={124} h={84} maxFs={28} name={name} strength={strength} palette={palette} gradId={gradId} />
    </>
  );
}

function FlaskShape({ name, strength, palette, gradId }: ShapeProps) {
  const bodyPath = 'M80 216h60v14l27 30v128a14 14 0 01-14 14H67a14 14 0 01-14-14V260l27-30z';
  return (
    <>
      <rect x="84" y="176" width="52" height="40" rx="5" fill="#17282B" />
      <rect x="84" y="176" width="52" height="40" rx="5" fill={`url(#${gradId})`} />
      <path d={bodyPath} fill={palette.main} />
      <path d={bodyPath} fill={`url(#${gradId})`} />
      <path d="M62 266l22-24v26l-10 12v112h-7q-5 0-5-6z" fill="#fff" opacity=".2" />
      <LabelBand x={53} y={284} w={114} h={84} maxFs={26} name={name} strength={strength} palette={palette} gradId={gradId} />
    </>
  );
}

function BoxShape({ name, strength, palette }: ShapeProps) {
  const fs = labelFontSize(name, 19);
  return (
    <>
      <path d="M50 282l13-20h108l-13 20z" fill="#fff" opacity=".9" />
      <path d="M50 282l13-20h108l-13 20z" fill={palette.main} opacity=".55" />
      <path d="M158 282l13-20v118l-13 22z" fill={palette.dark} />
      <rect x="50" y="282" width="108" height="120" fill={palette.main} />
      <path d="M50 296h108" stroke="#FFFBF0" strokeWidth="3" />
      <rect x="59" y="309" width="90" height="62" rx="31" fill="#FFFBF0" />
      <text x="104" y={strength ? 340 : 346} textAnchor="middle" fontFamily="var(--font-head)" fontSize={fs} fill={palette.dark}>
        {name}
      </text>
      {strength && (
        <text x="104" y="359" textAnchor="middle" fontFamily="var(--font-text)" fontWeight="600" fontSize="14" fill="#0B2427">
          {strength}
        </text>
      )}
    </>
  );
}

const JAR_PILLS: readonly [number, number][] = [
  [68, 384], [90, 389], [113, 385], [136, 389], [153, 378], [79, 369], [126, 371],
];
const JAR_FILLS = ['#fff', '#FFD0DF', '#FFE3A6'] as const;

function JarShape({ name, strength, palette, gradId }: ShapeProps) {
  const fs = labelFontSize(name, 25);
  const glassPath = 'M60 276h100q13 5 13 18v94a14 14 0 01-14 14H61a14 14 0 01-14-14v-94q0-13 13-18z';
  return (
    <>
      <rect x="58" y="252" width="104" height="24" rx="7" fill="#D9A441" />
      <rect x="58" y="252" width="104" height="24" rx="7" fill={`url(#${gradId})`} />
      <path d={glassPath} fill="#CFE8EC" />
      {JAR_PILLS.map(([cx, cy], i) => (
        <ellipse key={i} cx={cx} cy={cy} rx="13" ry="9" fill={JAR_FILLS[i % 3]} stroke="#0B2427" strokeOpacity=".1" />
      ))}
      <path d={glassPath} fill={`url(#${gradId})`} opacity=".55" />
      <rect x="47" y="296" width="126" height="60" fill={palette.main} />
      <text x="110" y={strength ? 325 : 333} textAnchor="middle" fontFamily="var(--font-head)" fontSize={fs} fill="#fff">
        {name}
      </text>
      {strength && (
        <text x="110" y="344" textAnchor="middle" fontFamily="var(--font-text)" fontWeight="600" fontSize="14.5" fill="#fff">
          {strength}
        </text>
      )}
    </>
  );
}

function StripShape({ name, strength, palette, gradId }: ShapeProps) {
  const cells: [number, number][] = [];
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) cells.push([74 + c * 36, 223 + r * 30]);
  }
  return (
    <>
      <rect x="47" y="198" width="126" height="204" rx="9" fill="#D4DADD" />
      <path d="M47 303h126" stroke="#AEB9BD" strokeWidth="2" strokeDasharray="5 4" />
      {cells.map(([cx, cy], i) => (
        <g key={i}>
          <ellipse cx={cx} cy={cy} rx="14" ry="10" fill={palette.main} />
          <ellipse cx={cx - 3} cy={cy - 3.5} rx="7" ry="3.4" fill="#fff" opacity=".5" />
        </g>
      ))}
      <rect x="47" y="198" width="126" height="204" rx="9" fill={`url(#${gradId})`} opacity=".5" />
      <LabelBand x={47} y={314} w={126} h={74} maxFs={26} name={name} strength={strength} palette={palette} gradId={gradId} />
    </>
  );
}

interface ShapeProps {
  name: string;
  strength: string;
  palette: MedPalette;
  gradId: string;
}

interface MedicineArtProps {
  brand: Pick<BrandSummary, 'key' | 'name' | 'form' | 'ingredients'>;
  country: CountryCode;
  idPrefix: string;
  palette?: MedPalette;
  focusIngredients?: readonly string[];
}

export function MedicineArt({ brand, country, idPrefix, palette, focusIngredients }: MedicineArtProps) {
  const container = pickContainer(brand, country);
  const chosenPalette = palette ?? pickPalette(brand.name);
  const name = labelName(brand.name);
  const strength = primaryStrength(brand, focusIngredients);
  const gradId = `${idPrefix}-shade`;
  const props: ShapeProps = { name, strength, palette: chosenPalette, gradId };

  return (
    <g>
      <defs>
        <linearGradient id={gradId}>
          <stop offset="0" stopColor="#000" stopOpacity=".26" />
          <stop offset=".16" stopColor="#fff" stopOpacity=".2" />
          <stop offset=".3" stopColor="#fff" stopOpacity="0" />
          <stop offset=".72" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity=".34" />
        </linearGradient>
      </defs>
      {container === 'bottle' && <BottleShape {...props} />}
      {container === 'flask' && <FlaskShape {...props} />}
      {container === 'box' && <BoxShape {...props} />}
      {container === 'jar' && <JarShape {...props} />}
      {container === 'strip' && <StripShape {...props} />}
    </g>
  );
}
