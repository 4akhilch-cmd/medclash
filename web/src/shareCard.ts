import { formatPathText } from './doctorSheet';
import { localizeClash, STRINGS, type Lang } from './i18n';
import type { BrandSummary, ClashItem, FoodItem, SaferSwapItem } from './types';

export interface ShareCardInput {
  personName: string;
  dateStr: string;
  brands: BrandSummary[];
  foods: FoodItem[];
  clashes: ClashItem[];
  swaps: SaferSwapItem[];
  lang: Lang;
}

export interface ShareCardClashRow {
  severity: 'major' | 'moderate';
  badge: string;
  title: string;
  pathText: string;
  source: string;
}

export interface ShareCardModel {
  personName: string;
  dateStr: string;
  medicinesLine: string;
  foodsLine: string;
  majorCount: number;
  moderateCount: number;
  swapCount: number;
  clashes: ShareCardClashRow[];
  extraClashCount: number;
  swapHint: string | null;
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

/**
 * Pure data builder for the WhatsApp PNG share card (unit-testable in Node/Vitest).
 */
export function buildShareCardModel(input: ShareCardInput): ShareCardModel {
  const t = STRINGS[input.lang];
  const majorCount = input.clashes.filter((c) => c.severity === 'major').length;
  const moderateCount = input.clashes.filter((c) => c.severity === 'moderate').length;

  const medicinesLine =
    input.brands.length > 0
      ? input.brands.map((b) => b.name).join(' · ')
      : 'No medicines selected';

  const foodsLine =
    input.foods.length > 0 ? input.foods.map((f) => f.name).join(', ') : '';

  const shown = input.clashes.slice(0, MAX_CLASHES_ON_CARD).map((c) => {
    const loc = localizeClash(c, input.lang);
    return {
      severity: c.severity,
      badge: c.severity === 'major' ? t.majorClashBadge : t.moderateClashBadge,
      title: loc.title,
      pathText: formatPathText(c.path),
      source: c.source,
    };
  });

  const extraClashCount = Math.max(0, input.clashes.length - MAX_CLASHES_ON_CARD);

  const firstSwap = input.swaps[0];
  const swapHint = firstSwap
    ? `Verified swap candidate: ${firstSwap.forBrand} → ${firstSwap.swapBrand} (${firstSwap.ingredient})`
    : null;

  const safeSlug =
    input.personName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'cabinet';

  return {
    personName: input.personName,
    dateStr: input.dateStr,
    medicinesLine,
    foodsLine,
    majorCount,
    moderateCount,
    swapCount: input.swaps.length,
    clashes: shown,
    extraClashCount,
    swapHint,
    noClashHeadline: t.noClashTitle,
    disclaimer: `${t.disclaimerStrong} ${t.disclaimerRest}`,
    footerBrand: FOOTER_BRAND[input.lang],
    filename: `medclash-${safeSlug}-summary.png`,
  };
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 4
): string[] {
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

  if (lines.length > maxLines) {
    lines.length = maxLines;
  }
  const lastIdx = lines.length - 1;
  if (lastIdx >= 0 && ctx.measureText(lines[lastIdx]!).width > maxWidth) {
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
  r: number
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/**
 * Render a clean, crisp 1080px-wide WhatsApp-friendly PNG summary card onto a canvas.
 */
export function renderShareCardToCanvas(
  canvas: HTMLCanvasElement,
  model: ShareCardModel
): void {
  const width = 1080;
  const pad = 52;
  const contentW = width - pad * 2;
  const fontSans = "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
  const fontMono = "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";

  // Pass 1: measure height
  canvas.width = width;
  canvas.height = 1600;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.font = `500 24px ${fontSans}`;
  const medLines = wrapText(ctx, model.medicinesLine, contentW - 40, 3);
  const foodLines = model.foodsLine
    ? wrapText(ctx, `Also has: ${model.foodsLine}`, contentW - 40, 2)
    : [];

  let cursorY = 186; // after header
  cursorY += 44 + medLines.length * 32 + (foodLines.length > 0 ? foodLines.length * 28 + 12 : 0) + 32;
  cursorY += 86; // metric pills row

  const clashLayouts = model.clashes.map((c) => {
    ctx.font = `700 24px ${fontSans}`;
    const titleLines = wrapText(ctx, c.title, contentW - 56, 2);
    ctx.font = `500 18px ${fontMono}`;
    const pathLines = wrapText(ctx, c.pathText, contentW - 64, 3);
    const boxH = 56 + titleLines.length * 30 + pathLines.length * 25 + 34;
    return { clash: c, titleLines, pathLines, boxH };
  });

  if (clashLayouts.length === 0) {
    cursorY += 126;
  } else {
    for (const cl of clashLayouts) {
      cursorY += cl.boxH + 18;
    }
    if (model.extraClashCount > 0) {
      cursorY += 40;
    }
  }

  if (model.swapHint) {
    cursorY += 74;
  }

  ctx.font = `500 20px ${fontSans}`;
  const disclaimerLines = wrapText(ctx, model.disclaimer, contentW - 48, 3);
  const footerH = 74 + disclaimerLines.length * 28 + 44;
  const totalHeight = Math.max(760, cursorY + footerH + 36);

  // Pass 2: draw at exact height
  canvas.width = width;
  canvas.height = totalHeight;

  // Background
  ctx.fillStyle = '#f4f7f7';
  ctx.fillRect(0, 0, width, totalHeight);

  // Top header band
  const headerGrad = ctx.createLinearGradient(0, 0, width, 160);
  headerGrad.addColorStop(0, '#0f172a');
  headerGrad.addColorStop(1, '#115e59');
  ctx.fillStyle = headerGrad;
  ctx.fillRect(0, 0, width, 156);

  // Brand pill + title
  ctx.fillStyle = '#14b8a6';
  drawRoundedRect(ctx, pad, 38, 12, 78, 6);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.font = `800 40px ${fontSans}`;
  ctx.fillText('MedClash', pad + 28, 78);

  ctx.fillStyle = '#ccfbf1';
  ctx.font = `500 22px ${fontSans}`;
  ctx.fillText('Medicine Cabinet Clash Summary', pad + 28, 114);

  // Right side household + date
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 28px ${fontSans}`;
  ctx.fillText(model.personName, width - pad, 76);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = `500 20px ${fontSans}`;
  ctx.fillText(model.dateStr, width - pad, 110);
  ctx.textAlign = 'left';

  let y = 186;

  // Household medicines card
  const medCardH =
    44 + medLines.length * 32 + (foodLines.length > 0 ? foodLines.length * 28 + 12 : 0) + 18;
  ctx.fillStyle = '#ffffff';
  drawRoundedRect(ctx, pad, y, contentW, medCardH, 18);
  ctx.fill();
  ctx.strokeStyle = '#dce5e5';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#0f766e';
  ctx.font = `700 18px ${fontSans}`;
  ctx.fillText('MEDICINES IN CABINET', pad + 22, y + 34);

  ctx.fillStyle = '#0f172a';
  ctx.font = `600 24px ${fontSans}`;
  medLines.forEach((line, i) => {
    ctx.fillText(line, pad + 22, y + 68 + i * 32);
  });

  if (foodLines.length > 0) {
    ctx.fillStyle = '#92400e';
    ctx.font = `600 20px ${fontSans}`;
    const foodStartY = y + 68 + medLines.length * 32 + 8;
    foodLines.forEach((line, i) => {
      ctx.fillText(line, pad + 22, foodStartY + i * 28);
    });
  }

  y += medCardH + 22;

  // Metric pills row
  const pills = [
    {
      label: `${model.majorCount} Major`,
      bg: model.majorCount > 0 ? '#ffe4e6' : '#e2e8f0',
      fg: model.majorCount > 0 ? '#be123c' : '#334155',
    },
    {
      label: `${model.moderateCount} Moderate`,
      bg: model.moderateCount > 0 ? '#fef3c7' : '#e2e8f0',
      fg: model.moderateCount > 0 ? '#92400e' : '#334155',
    },
    {
      label: `${model.swapCount} Verified Swap${model.swapCount === 1 ? '' : 's'}`,
      bg: model.swapCount > 0 ? '#d1fae5' : '#e2e8f0',
      fg: model.swapCount > 0 ? '#065f46' : '#334155',
    },
  ];
  const pillW = Math.floor((contentW - 32) / 3);
  pills.forEach((p, idx) => {
    const px = pad + idx * (pillW + 16);
    ctx.fillStyle = p.bg;
    drawRoundedRect(ctx, px, y, pillW, 56, 14);
    ctx.fill();
    ctx.fillStyle = p.fg;
    ctx.font = `700 22px ${fontSans}`;
    ctx.textAlign = 'center';
    ctx.fillText(p.label, px + pillW / 2, y + 36);
    ctx.textAlign = 'left';
  });

  y += 78;

  // Clashes list or No Clash box
  if (clashLayouts.length === 0) {
    ctx.fillStyle = '#ecfdf5';
    drawRoundedRect(ctx, pad, y, contentW, 108, 18);
    ctx.fill();
    ctx.strokeStyle = '#6ee7b7';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#065f46';
    ctx.font = `700 28px ${fontSans}`;
    ctx.fillText(model.noClashHeadline, pad + 26, y + 52);

    ctx.fillStyle = '#047857';
    ctx.font = `500 20px ${fontSans}`;
    ctx.fillText('All 5 Relate multi-hop queries found no documented clash in this dataset.', pad + 26, y + 86);
    y += 126;
  } else {
    for (const item of clashLayouts) {
      const isMajor = item.clash.severity === 'major';
      ctx.fillStyle = '#ffffff';
      drawRoundedRect(ctx, pad, y, contentW, item.boxH, 16);
      ctx.fill();
      ctx.strokeStyle = isMajor ? '#fda4af' : '#fcd34d';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Left accent stripe
      ctx.fillStyle = isMajor ? '#e11d48' : '#d97706';
      drawRoundedRect(ctx, pad, y, 10, item.boxH, 5);
      ctx.fill();

      // Severity pill
      ctx.fillStyle = isMajor ? '#ffe4e6' : '#fef3c7';
      drawRoundedRect(ctx, pad + 26, y + 16, 170, 30, 999);
      ctx.fill();
      ctx.fillStyle = isMajor ? '#be123c' : '#92400e';
      ctx.font = `700 15px ${fontSans}`;
      ctx.fillText(item.clash.badge.toUpperCase(), pad + 40, y + 36);

      // Title
      ctx.fillStyle = '#0f172a';
      ctx.font = `700 24px ${fontSans}`;
      item.titleLines.forEach((line, i) => {
        ctx.fillText(line, pad + 26, y + 76 + i * 30);
      });

      // Path pill box
      const pathY = y + 58 + item.titleLines.length * 30 + 10;
      const pathBoxH = item.pathLines.length * 25 + 16;
      ctx.fillStyle = '#f8fafc';
      drawRoundedRect(ctx, pad + 26, pathY, contentW - 48, pathBoxH, 10);
      ctx.fill();
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = '#334155';
      ctx.font = `500 18px ${fontMono}`;
      item.pathLines.forEach((line, i) => {
        ctx.fillText(line, pad + 38, pathY + 26 + i * 25);
      });

      y += item.boxH + 18;
    }

    if (model.extraClashCount > 0) {
      ctx.fillStyle = '#475569';
      ctx.font = `600 20px ${fontSans}`;
      ctx.fillText(
        `+ ${model.extraClashCount} more clash${model.extraClashCount === 1 ? '' : 'es'} in full MedClash view`,
        pad + 8,
        y + 22
      );
      y += 40;
    }
  }

  if (model.swapHint) {
    ctx.fillStyle = '#ecfdf5';
    drawRoundedRect(ctx, pad, y, contentW, 56, 14);
    ctx.fill();
    ctx.strokeStyle = '#6ee7b7';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#065f46';
    ctx.font = `600 20px ${fontSans}`;
    ctx.fillText(model.swapHint, pad + 20, y + 35);
    y += 74;
  }

  // Disclaimer & footer banner
  const footerY = totalHeight - footerH - 24;
  ctx.fillStyle = '#0f172a';
  drawRoundedRect(ctx, pad, footerY, contentW, footerH, 16);
  ctx.fill();

  ctx.fillStyle = '#fbbf24';
  ctx.font = `700 17px ${fontSans}`;
  ctx.fillText('MEDICAL DISCLAIMER', pad + 24, footerY + 32);

  ctx.fillStyle = '#f8fafc';
  ctx.font = `500 20px ${fontSans}`;
  disclaimerLines.forEach((line, i) => {
    ctx.fillText(line, pad + 24, footerY + 62 + i * 28);
  });

  ctx.fillStyle = '#94a3b8';
  ctx.font = `500 17px ${fontSans}`;
  ctx.fillText(model.footerBrand, pad + 24, footerY + footerH - 18);
}

export async function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Could not generate PNG blob'));
    }, 'image/png');
  });
}
