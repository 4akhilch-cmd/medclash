// Precision crimson caliper bridge drawn above the clashing apothecary niches on the peacock shelf.
import { useCallback, useEffect, useState, type RefObject } from 'react';
import type { BrandSummary, CountryCode } from '../types';
import { ARCH_CROWN_Y, TALL_ARCH_UP } from './Alcove';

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
}

interface LinkGeometry {
  width: number;
  height: number;
  pathD: string;
  dots: LinkPoint[];
  tagX: number;
  tagY: number;
}

function measurePoint(shelfRect: DOMRect, svg: SVGSVGElement, tallArch: boolean): LinkPoint | null {
  const ctm = svg.getScreenCTM();
  if (!ctm) return null;
  const x = ctm.a * 110 + ctm.e - shelfRect.left;
  const crownLocalY = ARCH_CROWN_Y - (tallArch ? TALL_ARCH_UP : 0);
  const crownY = ctm.d * crownLocalY + ctm.f - shelfRect.top;
  return { x, y: Math.max(18, crownY - 5) };
}

function buildBracketGeometry(shelfEl: HTMLDivElement, shelfRect: DOMRect, pts: LinkPoint[]): LinkGeometry {
  pts.sort((a, b) => a.x - b.x);
  const minY = Math.min(...pts.map((p) => p.y));
  const barY = Math.max(13, minY - 21);
  const width = Math.max(shelfRect.width, shelfEl.scrollWidth);
  const height = Math.max(minY + 12, 48);

  if (pts.length === 1) {
    const p = pts[0]!;
    const tagX = Math.max(66, Math.min(width - 66, p.x));
    return { width, height, pathD: `M${p.x} ${p.y}V${barY}`, dots: [p], tagX, tagY: barY };
  }

  const first = pts[0]!;
  const last = pts[pts.length - 1]!;
  const maxRx = Math.max(0, (last.x - first.x) / 2 - 2);
  const rL = Math.max(0, Math.min(8, maxRx, first.y - barY));
  const rR = Math.max(0, Math.min(8, maxRx, last.y - barY));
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
  return { width, height, pathD, dots: pts, tagX: (first.x + last.x) / 2, tagY: barY };
}

function measurePoints(
  shelfEl: HTMLDivElement,
  svgMap: Map<string, SVGSVGElement | null>,
  highlightKeys: readonly string[],
  brands: readonly BrandSummary[],
  tallArch: boolean
): LinkGeometry | null {
  const shelfRect = shelfEl.getBoundingClientRect();
  if (shelfRect.width < 10) return null;
  const present = new Set(brands.map((b) => b.key));
  const pts: LinkPoint[] = [];
  for (const key of highlightKeys) {
    if (!present.has(key)) continue;
    const svg = svgMap.get(key);
    const pt = svg ? measurePoint(shelfRect, svg, tallArch) : null;
    if (pt) pts.push(pt);
  }
  return pts.length > 0 ? buildBracketGeometry(shelfEl, shelfRect, pts) : null;
}

function useLinkGeometry(p: Pick<ClashLinkProps, 'shelfRef' | 'svgRefs' | 'highlightKeys' | 'brands' | 'tallArch' | 'linkKey'>) {
  const { shelfRef, svgRefs, highlightKeys, brands, tallArch, linkKey } = p;
  const [geo, setGeo] = useState<LinkGeometry | null>(null);

  const recompute = useCallback(() => {
    const shelf = shelfRef.current;
    const map = svgRefs.current;
    setGeo(shelf && map && highlightKeys.length > 0 ? measurePoints(shelf, map, highlightKeys, brands, tallArch) : null);
  }, [shelfRef, svgRefs, highlightKeys, brands, tallArch]);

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

  return geo;
}

export function ClashLink(props: ClashLinkProps) {
  const geo = useLinkGeometry(props);
  if (!geo || !props.tagLabel) return null;

  return (
    <>
      <svg key={props.linkKey} className="mc-clash-link" width={geo.width} height={geo.height} aria-hidden="true">
        <path pathLength={100} d={geo.pathD} fill="none" stroke="var(--rani)" strokeWidth="2" strokeLinecap="round" />
        {geo.dots.map((dot, idx) => (
          <circle key={idx} cx={dot.x} cy={dot.y} r="3.5" fill="var(--rani)" />
        ))}
      </svg>
      <div className="mc-clash-tag" style={{ left: `${geo.tagX}px`, top: `${geo.tagY}px` }} aria-hidden="true">
        {props.tagLabel}
      </div>
    </>
  );
}
