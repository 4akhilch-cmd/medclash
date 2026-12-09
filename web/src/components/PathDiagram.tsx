import { useId } from 'react';
import type { PathNodeStep, PathStep, Severity } from '../types';

interface PathDiagramProps {
  path: PathStep[];
  severity: Severity;
  height?: number;
}

const NODE_COLORS: Record<string, { bg: string; border: string; text: string }> = {
  Brand: { bg: '#0f766e', border: '#115e59', text: '#ffffff' },
  Ingredient: { bg: '#1e293b', border: '#0f172a', text: '#ffffff' },
  Enzyme: { bg: '#7c3aed', border: '#5b21b6', text: '#ffffff' },
  Food: { bg: '#ea580c', border: '#c2410c', text: '#ffffff' },
  DrugClass: { bg: '#2563eb', border: '#1d4ed8', text: '#ffffff' },
  Condition: { bg: '#059669', border: '#047857', text: '#ffffff' },
  Person: { bg: '#475569', border: '#334155', text: '#ffffff' },
};

function isNodeStep(step: PathStep): step is PathNodeStep {
  return 'label' in step && 'name' in step;
}

/**
 * Crisp zero-overhead SVG multi-hop path diagram for clash cards.
 * Keeps Cytoscape (451 KB) 100% lazy-loaded for the interactive Graph Explorer tab.
 */
export function PathDiagram({ path, severity, height = 148 }: PathDiagramProps) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');

  const nodeSteps: { step: PathNodeStep; stepIndex: number; width: number; x: number }[] = [];
  const gap = 112;
  let cursorX = 16;

  for (let i = 0; i < path.length; i++) {
    const step = path[i];
    if (step && isNodeStep(step)) {
      const maxLen = Math.max(step.label.length, step.name.length);
      const width = Math.max(114, Math.min(168, Math.round(maxLen * 7.2 + 30)));
      nodeSteps.push({ step, stepIndex: i, width, x: cursorX });
      cursorX += width + gap;
    }
  }

  const svgWidth = Math.max(360, cursorX - gap + 16);
  const nodeH = 58;
  const centerY = Math.round(height / 2) + 6;
  const nodeY = centerY - Math.round(nodeH / 2);

  const srText = path
    .map((s) => {
      if ('label' in s) return `${s.label} ${s.name}`;
      const isIn = s.dir === 'in' || s.rel.endsWith('_REV');
      const clean = s.rel.endsWith('_REV') ? s.rel.slice(0, -4) : s.rel;
      return isIn ? `<-[${clean}]-` : `-[${clean}]->`;
    })
    .join(' ');

  return (
    <div className="path-diagram-wrap">
      <div
        className="path-diagram-scroll"
        tabIndex={0}
        role="region"
        aria-label={`Scrollable graph path: ${srText}`}
      >
        <div
          className="path-diagram-canvas"
          style={{ height: `${height}px`, minWidth: `${svgWidth}px` }}
          role="img"
          aria-label={`Graph path: ${srText}`}
        >
          <svg
            width="100%"
            height={height}
            viewBox={`0 0 ${svgWidth} ${height}`}
            preserveAspectRatio="xMidYMid meet"
            aria-hidden="true"
          >
            <defs>
              <marker
                id={`arrow-clash-${uid}`}
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path
                  d="M 0 1 L 10 5 L 0 9 z"
                  fill={severity === 'major' ? '#e11d48' : '#d97706'}
                />
              </marker>
              <marker
                id={`arrow-neutral-${uid}`}
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#64748b" />
              </marker>
            </defs>

            {/* Edges */}
            {nodeSteps.slice(0, -1).map((left, i) => {
              const right = nodeSteps[i + 1]!;
              const midStep = path[left.stepIndex + 1];
              const rawRel = midStep && 'rel' in midStep ? midStep.rel : 'RELATED';
              const isIncoming =
                (midStep && 'dir' in midStep && midStep.dir === 'in') || rawRel.endsWith('_REV');
              const cleanRel = rawRel.endsWith('_REV') ? rawRel.slice(0, -4) : rawRel;
              const meta = midStep && 'meta' in midStep && midStep.meta ? ` (${midStep.meta})` : '';
              const label = `${cleanRel}${meta}`;
              const isClashEdge =
                cleanRel === 'INTERACTS_WITH' ||
                cleanRel === 'INHIBITS' ||
                cleanRel === 'INDUCES' ||
                cleanRel === 'METABOLIZED_BY';
              const stroke = isClashEdge
                ? severity === 'major'
                  ? '#e11d48'
                  : '#d97706'
                : '#64748b';
              const marker = isClashEdge ? `url(#arrow-clash-${uid})` : `url(#arrow-neutral-${uid})`;

              const x1 = isIncoming ? right.x - 4 : left.x + left.width + 4;
              const x2 = isIncoming ? left.x + left.width + 4 : right.x - 4;
              const midX = (left.x + left.width + right.x) / 2;
              const badgeW = Math.min(gap + 14, Math.max(58, label.length * 6 + 14));

              return (
                <g key={`e-${i}`}>
                  <line
                    x1={x1}
                    y1={centerY}
                    x2={x2}
                    y2={centerY}
                    stroke={stroke}
                    strokeWidth={2.5}
                    markerEnd={marker}
                  />
                  <rect
                    x={midX - badgeW / 2}
                    y={centerY - 26}
                    width={badgeW}
                    height={19}
                    rx={5}
                    fill="#ffffff"
                    stroke="#e2e8f0"
                    strokeWidth={1}
                  />
                  <text
                    x={midX}
                    y={centerY - 13}
                    textAnchor="middle"
                    fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                    fontSize="9"
                    fontWeight="700"
                    fill="#334155"
                  >
                    {label.length > 18 ? `${label.slice(0, 17)}…` : label}
                  </text>
                </g>
              );
            })}

            {/* Nodes */}
            {nodeSteps.map((n, idx) => {
              const style = NODE_COLORS[n.step.label] ?? {
                bg: '#334155',
                border: '#1e293b',
                text: '#ffffff',
              };
              const cx = n.x + n.width / 2;
              const displayName =
                n.step.name.length > 20 ? `${n.step.name.slice(0, 19)}…` : n.step.name;
              return (
                <g key={`n-${idx}`}>
                  <rect
                    x={n.x}
                    y={nodeY}
                    width={n.width}
                    height={nodeH}
                    rx={n.step.label === 'Enzyme' ? 18 : 10}
                    fill={style.bg}
                    stroke={style.border}
                    strokeWidth={2}
                  />
                  <text
                    x={cx}
                    y={nodeY + 22}
                    textAnchor="middle"
                    fontFamily="system-ui, -apple-system, BlinkMacSystemFont, sans-serif"
                    fontSize="9.5"
                    fontWeight="700"
                    letterSpacing="0.04em"
                    fill={style.text}
                  >
                    {n.step.label.toUpperCase()}
                  </text>
                  <text
                    x={cx}
                    y={nodeY + 41}
                    textAnchor="middle"
                    fontFamily="system-ui, -apple-system, BlinkMacSystemFont, sans-serif"
                    fontSize="11.5"
                    fontWeight="700"
                    fill={style.text}
                  >
                    {displayName}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      <div className="path-breadcrumb" aria-hidden="true">
        {path.map((step, idx) => {
          if ('label' in step) {
            return (
              <span key={idx} className={`crumb-node crumb-${step.label.toLowerCase()}`}>
                <span className="crumb-label">{step.label}</span> {step.name}
              </span>
            );
          }
          const isIn = step.dir === 'in' || step.rel.endsWith('_REV');
          const clean = step.rel.endsWith('_REV') ? step.rel.slice(0, -4) : step.rel;
          return (
            <span key={idx} className="crumb-rel">
              {isIn ? `←${clean}─` : `─${clean}→`}
            </span>
          );
        })}
      </div>
    </div>
  );
}
