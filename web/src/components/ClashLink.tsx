// Animated Rani pink connector linking the clashing medicine arches on the peacock shelf.
import { useCallback, useEffect, useState, type RefObject } from 'react';
import type { BrandSummary, CountryCode } from '../types';
import { MED_SCALE } from './Alcove';
import { CONTAINER_TOP_Y, pickContainer } from './MedicineArt';

interface ClashLinkProps {
  shelfRef: RefObject<HTMLDivElement | null>;
  svgRefs: RefObject<Map<string, SVGSVGElement | null>>;
  highlightKeys: readonly string[];
  brands: readonly BrandSummary[];
  country: CountryCode;
  tagLabel: string;
  tallArch: boolean;
  linkKey: string;
}

interface LinkPoint {
  x: number;
  y: number;
  topY: number;
}

interface LinkGeometry {
  width: number;
  height: number;
  pathD: string;
  tagX: number;
  tagY: number;
}

function measurePoint(
  shelfRect: DOMRect,
  svg: SVGSVGElement,
  brand: BrandSummary,
  country: CountryCode,
  tallArch: boolean
): LinkPoint | null {
  const ctm = svg.getScreenCTM();
  if (!ctm) return null;
  const x = ctm.a * 110 + ctm.e - shelfRect.left;
  const artRect = svg.querySelector<SVGGElement>('[data-med-art]')?.getBoundingClientRect();
  const topYLocal = CONTAINER_TOP_Y[pickContainer(brand, country)];
  const fallbackY = ctm.d * (402 + (topYLocal - 402) * MED_SCALE - 7) + ctm.f - shelfRect.top;
  const y = artRect && artRect.height > 4 ? artRect.top - shelfRect.top - 5 : fallbackY;
  const topY = ctm.d * (56 - (tallArch ? 40 : 0)) + ctm.f - shelfRect.top;
  return { x, y, topY };
}

function buildBracketGeometry(shelfEl: HTMLDivElement, shelfRect: DOMRect, pts: LinkPoint[]): LinkGeometry {
  pts.sort((a, b) => a.x - b.x);
  const minY = Math.min(...pts.map((p) => p.y));
  const minTopY = Math.min(...pts.map((p) => p.topY));
  const barY = Math.max(14, Math.min(minTopY, minY - 22));
  const width = Math.max(shelfRect.width, shelfEl.scrollWidth);
  const height = Math.max(shelfRect.height, ...pts.map((p) => p.y + 8));

  if (pts.length === 1) {
    const p = pts[0]!;
    return { width, height, pathD: `M${p.x} ${p.y}V${barY}`, tagX: p.x, tagY: barY };
  }

  const first = pts[0]!;
  const last = pts[pts.length - 1]!;
  const maxRx = Math.max(0, (last.x - first.x) / 2 - 2);
  const rL = Math.max(0, Math.min(26, maxRx, first.y - barY));
  const rR = Math.max(0, Math.min(26, maxRx, last.y - barY));
  let pathD =
    `M${first.x} ${first.y}V${barY + rL}` +
    `Q${first.x} ${barY} ${first.x + rL} ${barY}` +
    `H${last.x - rR}` +
    `Q${last.x} ${barY} ${last.x} ${barY + rR}` +
    `V${last.y}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const mid = pts[i]!;
    pathD += ` M${mid.x} ${mid.y}V${barY}`;
  }
  return { width, height, pathD, tagX: (first.x + last.x) / 2, tagY: barY };
}

function measurePoints(
  shelfEl: HTMLDivElement,
  svgMap: Map<string, SVGSVGElement | null>,
  highlightKeys: readonly string[],
  brands: readonly BrandSummary[],
  country: CountryCode,
  tallArch: boolean
): LinkGeometry | null {
  const shelfRect = shelfEl.getBoundingClientRect();
  if (shelfRect.width < 10) return null;
  const byKey = new Map(brands.map((b) => [b.key, b]));
  const pts: LinkPoint[] = [];
  for (const key of highlightKeys) {
    const svg = svgMap.get(key);
    const brand = byKey.get(key);
    if (!svg || !brand) continue;
    const pt = measurePoint(shelfRect, svg, brand, country, tallArch);
    if (pt) pts.push(pt);
  }
  return pts.length > 0 ? buildBracketGeometry(shelfEl, shelfRect, pts) : null;
}

export function ClashLink(props: ClashLinkProps) {
  const { shelfRef, svgRefs, highlightKeys, brands, country, tagLabel, tallArch, linkKey } = props;
  const [geo, setGeo] = useState<LinkGeometry | null>(null);

  const recompute = useCallback(() => {
    const shelf = shelfRef.current;
    const map = svgRefs.current;
    if (!shelf || !map || highlightKeys.length === 0) {
      setGeo(null);
      return;
    }
    setGeo(measurePoints(shelf, map, highlightKeys, brands, country, tallArch));
  }, [shelfRef, svgRefs, highlightKeys, brands, country, tallArch]);

  useEffect(() => {
    const raf = requestAnimationFrame(recompute);
    const timer = window.setTimeout(recompute, 250);
    const shelf = shelfRef.current;
    const ro = shelf && typeof ResizeObserver !== 'undefined' ? new ResizeObserver(recompute) : null;
    if (ro && shelf) {
      ro.observe(shelf);
      for (const el of shelf.querySelectorAll('.mc-niche, .mc-niche-svg')) ro.observe(el);
    }
    window.addEventListener('resize', recompute);
    void document.fonts?.ready.then(recompute);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(timer);
      ro?.disconnect();
      window.removeEventListener('resize', recompute);
    };
  }, [recompute, shelfRef, linkKey]);

  if (!geo || !tagLabel) return null;

  return (
    <>
      <svg key={linkKey} className="mc-clash-link" width={geo.width} height={geo.height} aria-hidden="true">
        <path
          pathLength={100}
          d={geo.pathD}
          fill="none"
          stroke="var(--rani)"
          strokeWidth="5"
          strokeLinecap="round"
        />
      </svg>
      <div className="mc-clash-tag" style={{ left: `${geo.tagX}px`, top: `${geo.tagY}px` }} aria-hidden="true">
        {tagLabel}
      </div>
    </>
  );
}
