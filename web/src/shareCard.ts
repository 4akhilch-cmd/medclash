import { brainBrands, type BrainLoad } from './brainLoad';
import { localizeClash, localizePersonName, STRINGS, type Lang } from './i18n';
import { BRAIN_LOAD_STRINGS } from './i18n/brainLoad';
import { NUTRIENT_STRINGS } from './i18n/nutrients';
import { formatNutrientAmount, type NutrientOverItem, type NutrientTotals } from './nutrientTotals';
import { foodLabelForCountry, localizeFoodTextForCountry } from './i18n/look';
import { SHARE_CARD_STRINGS, type ShareCardStrings } from './i18n/shareCard';
import { TRIPLE_RISK_STRINGS } from './i18n/tripleRisk';
import { tripleBrands, type TripleRisk } from './tripleRisk';
import type { BrandSummary, ClashItem, CountryCode, FoodItem } from './types';

export interface ShareCardInput {
  personName: string;
  dateStr: string;
  brands: BrandSummary[];
  foods: FoodItem[];
  clashes: ClashItem[];
  triple?: TripleRisk | null;
  brain?: BrainLoad | null;
  nutrients?: NutrientTotals;
  lang: Lang;
  country?: CountryCode;
}

export interface ShareCardClashRow {
  severity: 'major' | 'moderate';
  badge: string;
  title: string;
  detail: string;
}

export interface ShareCardModel {
  personName: string;
  dateStr: string;
  medicinesLine: string;
  foodsLine: string;
  majorCount: number;
  moderateCount: number;
  clashes: ShareCardClashRow[];
  extraClashCount: number;
  labels: ShareCardStrings;
  noClashHeadline: string;
  disclaimer: string;
  footerBrand: string;
  filename: string;
}

const FOOTER_BRAND: Record<Lang, string> = {
  en: 'MedClash · Graph checks run on your device; optional AI opinion runs online',
  hi: 'MedClash · ग्राफ़ जाँच आपके डिवाइस पर चलती है; वैकल्पिक AI राय ऑनलाइन चलती है',
  te: 'MedClash · గ్రాఫ్ తనిఖీలు మీ పరికరంలో నడుస్తాయి; ఐచ్ఛిక AI అభిప్రాయం ఆన్‌లైన్‌లో నడుస్తుంది',
};

const MAX_CLASHES_ON_CARD = 4;
const FONT_NAME = "'MC Name', Georgia, serif";
const FONT_HEAD = "'MC Head', Georgia, serif";
const FONT_TEXT = "'MC Text', system-ui, -apple-system, 'Segoe UI', sans-serif";

function tripleRow(triple: TripleRisk, lang: Lang): ShareCardClashRow {
  const t = TRIPLE_RISK_STRINGS[lang];
  return { severity: 'major', badge: t.badge, title: tripleBrands(triple).join(' + '), detail: t.body };
}

function brainRow(brain: BrainLoad, lang: Lang): ShareCardClashRow {
  const b = BRAIN_LOAD_STRINGS[lang];
  return { severity: 'major', badge: b.badge, title: brainBrands(brain).join(' + '), detail: b.body };
}

function nutrientRow(n: NutrientOverItem, lang: Lang): ShareCardClashRow {
  const s = NUTRIENT_STRINGS[lang];
  const show = (mg: number) => formatNutrientAmount(mg, n.displayUnit, n.ingredientKey);
  const line = n.basis === 'daily' ? s.perDay : s.oneOfEach;
  return { severity: 'moderate', badge: s.heading, title: s.overTitle(n.ingredient), detail: `${line(show(n.totalMg), show(n.limitMg))} ${s.advice}` };
}

/**
 * Pure data builder for the WhatsApp PNG share card (unit-testable in Node/Vitest).
 */
export function buildShareCardModel(input: ShareCardInput): ShareCardModel {
  const t = STRINGS[input.lang];
  const labels = SHARE_CARD_STRINGS[input.lang];
  const country = input.country ?? 'in';
  const majorCount = input.clashes.filter((c) => c.severity === 'major').length;
  const moderateCount = input.clashes.filter((c) => c.severity === 'moderate').length;

  const medicinesLine =
    input.brands.length > 0 ? input.brands.map((b) => b.name).join(' · ') : labels.noMedicines;
  const foodsLine =
    input.foods.length > 0
      ? input.foods
          .map((f) => foodLabelForCountry(f.key, f.name, input.lang, country, t.foodLabels))
          .join(', ')
      : '';

  const rows: ShareCardClashRow[] = [];
  if (input.triple) rows.push(tripleRow(input.triple, input.lang));
  if (input.brain) rows.push(brainRow(input.brain, input.lang));
  if (input.nutrients?.over[0]) rows.push(nutrientRow(input.nutrients.over[0], input.lang));
  const shown = input.clashes.slice(0, Math.max(0, MAX_CLASHES_ON_CARD - rows.length)).map((c) => {
    const loc = localizeClash(c, input.lang);
    return {
      severity: c.severity,
      badge: c.severity === 'major' ? t.majorClashBadge : t.moderateClashBadge,
      title: localizeFoodTextForCountry(loc.title, input.lang, country),
      detail: localizeFoodTextForCountry(loc.detail, input.lang, country),
    };
  });

  const extraClashCount = Math.max(0, input.clashes.length - shown.length);
  const safeSlug =
    input.personName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'cabinet';

  return {
    personName: localizePersonName(input.personName, input.lang),
    dateStr: input.dateStr,
    medicinesLine,
    foodsLine,
    majorCount,
    moderateCount,
    clashes: [...rows, ...shown],
    extraClashCount,
    labels,
    noClashHeadline: t.noClashTitle,
    disclaimer: `${t.disclaimerStrong} ${t.disclaimerRest}`,
    footerBrand: FOOTER_BRAND[input.lang],
    filename: `medclash-${safeSlug}-summary.png`,
  };
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines = 4): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      if (lines.length >= maxLines - 1) {
        current = word;
        break;
      }
      current = word;
    }
  }
  if (current) lines.push(current);

  if (lines.length > maxLines) lines.length = maxLines;
  const lastIdx = lines.length - 1;
  const cut = lines.join(' ').length < words.join(' ').length;
  if (lastIdx >= 0 && (cut || ctx.measureText(lines[lastIdx]!).width > maxWidth)) {
    let trimmed = lines[lastIdx]!;
    while (trimmed.length > 4 && ctx.measureText(`${trimmed}…`).width > maxWidth) {
      trimmed = trimmed.slice(0, -1);
    }
    lines[lastIdx] = `${trimmed}…`;
  }
  return lines;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number
): void {
  const r = Math.min(radius, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawHeader(ctx: CanvasRenderingContext2D, width: number, pad: number, model: ShareCardModel): void {
  ctx.fillStyle = '#07393E';
  ctx.fillRect(0, 0, width, 162);

  // Marigold vertical accent
  ctx.fillStyle = '#F7B52C';
  drawRoundedRect(ctx, pad, 38, 10, 84, 5);
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = `400 48px ${FONT_NAME}`;
  ctx.fillText('MedClash', pad + 26, 84);

  ctx.fillStyle = '#CFE2E1';
  ctx.font = `500 22px ${FONT_TEXT}`;
  ctx.fillText(model.labels.heading, pad + 26, 120);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `400 34px ${FONT_HEAD}`;
  ctx.fillText(model.personName, width - pad, 82);

  ctx.fillStyle = '#F7B52C';
  ctx.font = `600 20px ${FONT_TEXT}`;
  ctx.fillText(model.dateStr, width - pad, 116);
  ctx.textAlign = 'left';
}

function drawMetricPills(
  ctx: CanvasRenderingContext2D,
  pad: number,
  y: number,
  contentW: number,
  model: ShareCardModel
): number {
  const pills = [
    {
      label: model.labels.major(model.majorCount),
      bg: model.majorCount > 0 ? '#FCE4EC' : '#FFFFFF',
      border: model.majorCount > 0 ? '#C2185B' : '#C9D8D5',
      fg: model.majorCount > 0 ? '#9E134A' : '#456065',
    },
    {
      label: model.labels.moderate(model.moderateCount),
      bg: model.moderateCount > 0 ? '#FEF3D6' : '#FFFFFF',
      border: model.moderateCount > 0 ? '#F7B52C' : '#C9D8D5',
      fg: model.moderateCount > 0 ? '#7A4E00' : '#456065',
    },
  ];
  const pillW = Math.floor((contentW - 16) / 2);
  pills.forEach((p, idx) => {
    const px = pad + idx * (pillW + 16);
    ctx.fillStyle = p.bg;
    drawRoundedRect(ctx, px, y, pillW, 56, 16);
    ctx.fill();
    ctx.strokeStyle = p.border;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = p.fg;
    ctx.font = `700 22px ${FONT_TEXT}`;
    ctx.textAlign = 'center';
    ctx.fillText(p.label, px + pillW / 2, y + 36);
    ctx.textAlign = 'left';
  });
  return y + 78;
}

/**
 * Render a crisp 1080px-wide WhatsApp-friendly PNG summary card matching the MedClash peacock / marigold / pink palette.
 */
export function renderShareCardToCanvas(canvas: HTMLCanvasElement, model: ShareCardModel): void {
  const width = 1080;
  const pad = 52;
  const contentW = width - pad * 2;

  canvas.width = width;
  canvas.height = 1600;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.font = `600 24px ${FONT_TEXT}`;
  const medLines = wrapText(ctx, model.medicinesLine, contentW - 44, 3);
  const foodLines = model.foodsLine
    ? wrapText(ctx, `${model.labels.foods}: ${model.foodsLine}`, contentW - 44, 2)
    : [];

  let cursorY = 192;
  cursorY += 48 + medLines.length * 32 + (foodLines.length > 0 ? foodLines.length * 28 + 12 : 0) + 32;
  cursorY += 86;

  const clashLayouts = model.clashes.map((c) => {
    ctx.font = `700 24px ${FONT_TEXT}`;
    const titleLines = wrapText(ctx, c.title, contentW - 60, 2);
    ctx.font = `500 20px ${FONT_TEXT}`;
    const detailLines = wrapText(ctx, c.detail, contentW - 68, 3);
    const boxH = 58 + titleLines.length * 30 + detailLines.length * 26 + 34;
    return { clash: c, titleLines, detailLines, boxH };
  });

  if (clashLayouts.length === 0) {
    cursorY += 126;
  } else {
    for (const cl of clashLayouts) cursorY += cl.boxH + 18;
    if (model.extraClashCount > 0) cursorY += 40;
  }

  ctx.font = `500 20px ${FONT_TEXT}`;
  const disclaimerLines = wrapText(ctx, model.disclaimer, contentW - 48, 3);
  const footerH = 74 + disclaimerLines.length * 28 + 44;
  const totalHeight = Math.max(760, cursorY + footerH + 36);

  canvas.width = width;
  canvas.height = totalHeight;

  ctx.fillStyle = '#E6EEEC';
  ctx.fillRect(0, 0, width, totalHeight);
  drawHeader(ctx, width, pad, model);

  let y = 192;
  const medCardH =
    48 + medLines.length * 32 + (foodLines.length > 0 ? foodLines.length * 28 + 12 : 0) + 18;
  ctx.fillStyle = '#FFFFFF';
  drawRoundedRect(ctx, pad, y, contentW, medCardH, 20);
  ctx.fill();
  ctx.strokeStyle = '#C9D8D5';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#07393E';
  ctx.font = `700 19px ${FONT_TEXT}`;
  ctx.fillText(model.labels.medicines, pad + 24, y + 36);

  ctx.fillStyle = '#0B2427';
  ctx.font = `600 24px ${FONT_TEXT}`;
  medLines.forEach((line, i) => ctx.fillText(line, pad + 24, y + 70 + i * 32));

  if (foodLines.length > 0) {
    ctx.fillStyle = '#7A4E00';
    ctx.font = `600 20px ${FONT_TEXT}`;
    const foodStartY = y + 70 + medLines.length * 32 + 8;
    foodLines.forEach((line, i) => ctx.fillText(line, pad + 24, foodStartY + i * 28));
  }

  y = drawMetricPills(ctx, pad, y + medCardH + 22, contentW, model);

  if (clashLayouts.length === 0) {
    ctx.fillStyle = '#FFFFFF';
    drawRoundedRect(ctx, pad, y, contentW, 110, 20);
    ctx.fill();
    ctx.strokeStyle = '#C9D8D5';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#07393E';
    ctx.font = `400 30px ${FONT_HEAD}`;
    ctx.fillText(model.noClashHeadline, pad + 26, y + 52);

    ctx.fillStyle = '#456065';
    ctx.font = `500 20px ${FONT_TEXT}`;
    ctx.fillText(model.labels.noClashNote, pad + 26, y + 86);
  } else {
    for (const item of clashLayouts) {
      const isMajor = item.clash.severity === 'major';
      ctx.fillStyle = '#FFFFFF';
      drawRoundedRect(ctx, pad, y, contentW, item.boxH, 18);
      ctx.fill();
      ctx.strokeStyle = '#C9D8D5';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = isMajor ? '#C2185B' : '#F7B52C';
      drawRoundedRect(ctx, pad, y, 10, item.boxH, 5);
      ctx.fill();

      const badge = item.clash.badge;
      ctx.font = `700 16px ${FONT_TEXT}`;
      ctx.fillStyle = isMajor ? '#FCE4EC' : '#FEF3D6';
      drawRoundedRect(ctx, pad + 26, y + 16, ctx.measureText(badge).width + 28, 30, 15);
      ctx.fill();
      ctx.fillStyle = isMajor ? '#9E134A' : '#7A4E00';
      ctx.fillText(badge, pad + 40, y + 37);

      ctx.fillStyle = '#0B2427';
      ctx.font = `700 24px ${FONT_TEXT}`;
      item.titleLines.forEach((line, i) => ctx.fillText(line, pad + 26, y + 78 + i * 30));

      const pathY = y + 60 + item.titleLines.length * 30 + 10;
      const pathBoxH = item.detailLines.length * 26 + 16;
      ctx.fillStyle = '#F2F7F6';
      drawRoundedRect(ctx, pad + 26, pathY, contentW - 50, pathBoxH, 12);
      ctx.fill();

      ctx.fillStyle = '#0B2427';
      ctx.font = `500 20px ${FONT_TEXT}`;
      item.detailLines.forEach((line, i) => ctx.fillText(line, pad + 38, pathY + 28 + i * 26));

      y += item.boxH + 18;
    }

    if (model.extraClashCount > 0) {
      ctx.fillStyle = '#456065';
      ctx.font = `600 20px ${FONT_TEXT}`;
      ctx.fillText(model.labels.more(model.extraClashCount), pad + 8, y + 22);
    }
  }

  const footerY = totalHeight - footerH - 24;
  ctx.fillStyle = '#04272B';
  drawRoundedRect(ctx, pad, footerY, contentW, footerH, 18);
  ctx.fill();

  ctx.fillStyle = '#F7B52C';
  ctx.font = `700 18px ${FONT_TEXT}`;
  ctx.fillText(model.labels.disclaimer, pad + 26, footerY + 34);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = `500 20px ${FONT_TEXT}`;
  disclaimerLines.forEach((line, i) => ctx.fillText(line, pad + 26, footerY + 64 + i * 28));

  ctx.fillStyle = '#B8D2D0';
  ctx.font = `500 17px ${FONT_TEXT}`;
  ctx.fillText(model.footerBrand, pad + 26, footerY + footerH - 18);
}

export async function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Could not generate PNG blob'));
    }, 'image/png');
  });
}
