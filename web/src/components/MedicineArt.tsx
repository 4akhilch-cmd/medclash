// Clean SVG medicine containers (bottle, flask, box, jar, strip) ported from v2.html with form & colour heuristics.
import type { BrandSummary, CountryCode } from '../types';
import {
  CONTAINER_TOP_Y,
  assignShelfPalettes,
  labelFontSize,
  labelName,
  pickContainer,
  pickPalette,
  primaryStrength,
  type ContainerType,
  type MedPalette,
} from './medicineArtModel';

export {
  CONTAINER_TOP_Y,
  assignShelfPalettes,
  labelFontSize,
  labelName,
  pickContainer,
  pickPalette,
  primaryStrength,
  type ContainerType,
  type MedPalette,
};

interface ShapeProps {
  name: string;
  strength: string;
  palette: MedPalette;
  gradId: string;
}

interface LabelBandProps {
  x: number;
  y: number;
  w: number;
  h: number;
  maxFs: number;
  name: string;
  strength: string;
  palette: MedPalette;
  gradId: string;
}

function LabelBand({ x, y, w, h, maxFs, name, strength, palette, gradId }: LabelBandProps) {
  const fs = labelFontSize(name, maxFs, w);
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
      <LabelBand x={48} y={284} w={124} h={84} maxFs={26} name={name} strength={strength} palette={palette} gradId={gradId} />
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
      <LabelBand x={53} y={284} w={114} h={84} maxFs={24} name={name} strength={strength} palette={palette} gradId={gradId} />
    </>
  );
}

function BoxShape({ name, strength, palette }: ShapeProps) {
  const fs = labelFontSize(name, 19, 90);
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
  const fs = labelFontSize(name, 24, 126);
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
      <LabelBand x={47} y={314} w={126} h={74} maxFs={24} name={name} strength={strength} palette={palette} gradId={gradId} />
    </>
  );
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
