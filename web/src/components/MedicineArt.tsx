// Apothecary glass vessels (bottle, flask, carton, frosted jar, blister strip) styled in Design A's finish.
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
  jarGradId: string;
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
      <rect x={x} y={y} width={w} height={h} fill="#FAF6EC" />
      <path d={`M${x} ${y + 6.5}h${w}M${x} ${y + h - 6.5}h${w}`} stroke={palette.main} strokeWidth="2.4" />
      <path d={`M${x} ${y + 11}h${w}M${x} ${y + h - 11}h${w}`} stroke="#C6963B" strokeWidth="1.2" />
      <text
        x={x + w / 2}
        y={y + h / 2 + (strength ? 1 : 8)}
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
          fill="#0E2326"
        >
          {strength}
        </text>
      )}
      <rect x={x} y={y} width={w} height={h} fill={`url(#${gradId})`} opacity=".26" />
    </g>
  );
}

function BottleShape({ name, strength, palette, gradId }: ShapeProps) {
  const ridges = Array.from({ length: 9 }, (_, i) => `M${81 + i * 7.2} 200v22`).join('');
  const bodyPath = 'M80 236h60c22 6 32 18 32 38v114a14 14 0 01-14 14H62a14 14 0 01-14-14V274c0-20 10-32 32-38z';
  return (
    <>
      <rect x="75" y="195" width="70" height="32" rx="6" fill="#F2F0EB" stroke="#C7C2B8" strokeWidth="1.3" />
      <path d={ridges} stroke="#CCC7BD" strokeWidth="1.8" />
      <rect x="75" y="195" width="70" height="32" rx="6" fill={`url(#${gradId})`} opacity=".42" />
      <rect x="82" y="227" width="56" height="9" fill={palette.dark} />
      <path d={bodyPath} fill={palette.main} />
      <path d={bodyPath} fill={`url(#${gradId})`} />
      <path d="M58 276c0-14 8-24 22-29v145h-11a7 7 0 01-11-6z" fill="#FFFFFF" opacity=".16" />
      <LabelBand x={49} y={284} w={122} h={84} maxFs={26} name={name} strength={strength} palette={palette} gradId={gradId} />
    </>
  );
}

function FlaskShape({ name, strength, palette, gradId }: ShapeProps) {
  const capRibs = Array.from({ length: 6 }, (_, i) => `M${90 + i * 8} 181v30`).join('');
  const bodyPath = 'M82 216h56v15l28 31v126a14 14 0 01-14 14H68a14 14 0 01-14-14V262l28-31z';
  return (
    <>
      <rect x="84" y="176" width="52" height="40" rx="5" fill="#18272A" stroke="rgba(255,255,255,0.22)" strokeWidth="1.3" />
      <path d={capRibs} stroke="rgba(255,255,255,0.16)" strokeWidth="1.6" />
      <rect x="84" y="176" width="52" height="40" rx="5" fill={`url(#${gradId})`} opacity=".5" />
      <path d={bodyPath} fill={palette.main} />
      <path d={bodyPath} fill={`url(#${gradId})`} />
      <path d="M62 266l22-26v150h-10a6 6 0 01-12-4z" fill="#FFFFFF" opacity=".16" />
      <LabelBand x={55} y={284} w={110} h={84} maxFs={24} name={name} strength={strength} palette={palette} gradId={gradId} />
    </>
  );
}

function BoxShape({ name, strength, palette }: ShapeProps) {
  const fs = labelFontSize(name, 19, 90);
  return (
    <>
      <path d="M48 282l16-20h108l-16 20z" fill="#FFFFFF" opacity=".88" />
      <path d="M48 282l16-20h108l-16 20z" fill={palette.main} opacity=".62" />
      <path d="M156 282l16-20v120l-16 20z" fill={palette.dark} />
      <rect x="48" y="282" width="108" height="120" fill={palette.main} />
      <path d="M48 295h108" stroke="#C6963B" strokeWidth="2.2" />
      <rect x="59" y="309" width="86" height="66" rx="7" fill="#FAF6EC" />
      <text x="102" y={strength ? 340 : 347} textAnchor="middle" fontFamily="var(--font-head)" fontSize={fs} fill={palette.dark}>
        {name}
      </text>
      {strength && (
        <text x="102" y="360" textAnchor="middle" fontFamily="var(--font-text)" fontWeight="600" fontSize="14" fill="#0E2326">
          {strength}
        </text>
      )}
    </>
  );
}

function JarShape({ name, strength, palette, jarGradId }: ShapeProps) {
  const fs = labelFontSize(name, 24, 126);
  const glassPath = 'M60 276h100q13 5 13 18v94a14 14 0 01-14 14H61a14 14 0 01-14-14v-94q0-13 13-18z';
  return (
    <>
      <rect x="58" y="252" width="104" height="24" rx="7" fill="#C6963B" />
      <rect x="58" y="252" width="104" height="8" rx="3" fill="#E3BE70" opacity=".62" />
      <path d={glassPath} fill={`url(#${jarGradId})`} />
      <path d="M56 296c0-8 4-13 11-16v112h-7a5 5 0 01-4-5z" fill="#FFFFFF" opacity=".25" />
      <rect x="47" y="298" width="126" height="62" fill={palette.main} />
      <path d="M47 304h126M47 354h126" stroke="rgba(255,255,255,0.48)" strokeWidth="1.4" />
      <text x="110" y={strength ? 327 : 335} textAnchor="middle" fontFamily="var(--font-head)" fontSize={fs} fill="#FFFFFF">
        {name}
      </text>
      {strength && (
        <text x="110" y="346" textAnchor="middle" fontFamily="var(--font-text)" fontWeight="600" fontSize="14.5" fill="#FFF7E6">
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
      <rect x="47" y="198" width="126" height="204" rx="10" fill="#D5DCDF" stroke="rgba(14,35,38,0.16)" strokeWidth="1.5" />
      <path d="M47 303h126" stroke="#9AA9AD" strokeWidth="1.8" strokeDasharray="5 4" />
      {cells.map(([cx, cy], i) => (
        <g key={i}>
          <ellipse cx={cx} cy={cy + 2} rx="14.5" ry="10.5" fill="#092124" opacity=".14" />
          <ellipse cx={cx} cy={cy} rx="14" ry="10" fill={palette.main} />
          <ellipse cx={cx - 3.5} cy={cy - 3.2} rx="6.5" ry="3" fill="#FFFFFF" opacity=".46" />
        </g>
      ))}
      <rect x="47" y="198" width="126" height="204" rx="10" fill={`url(#${gradId})`} opacity=".38" />
      <LabelBand x={48} y={314} w={124} h={74} maxFs={24} name={name} strength={strength} palette={palette} gradId={gradId} />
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
  const jarGradId = `${idPrefix}-jar`;
  const props: ShapeProps = { name, strength, palette: chosenPalette, gradId, jarGradId };

  return (
    <g>
      <defs>
        <linearGradient id={gradId} x1="0" x2="1" y1="0" y2="0">
          <stop offset="0%" stopColor="#041518" stopOpacity=".36" />
          <stop offset="22%" stopColor="#FFFFFF" stopOpacity=".22" />
          <stop offset="40%" stopColor="#FFFFFF" stopOpacity="0" />
          <stop offset="78%" stopColor="#041518" stopOpacity=".14" />
          <stop offset="100%" stopColor="#041518" stopOpacity=".46" />
        </linearGradient>
        <linearGradient id={jarGradId} x1="0" x2="1" y1="0" y2="0">
          <stop offset="0%" stopColor="#A8C4C7" />
          <stop offset="28%" stopColor="#E2F0F1" />
          <stop offset="76%" stopColor="#BFD6D9" />
          <stop offset="100%" stopColor="#8FAFB3" />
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
