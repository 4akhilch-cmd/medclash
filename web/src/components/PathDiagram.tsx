import { useEffect, useRef } from 'react';
import cytoscape from 'cytoscape';
import type { PathNodeStep, PathStep, Severity } from '../types';

interface PathDiagramProps {
  path: PathStep[];
  severity: Severity;
  height?: number;
}

const NODE_COLORS: Record<string, { bg: string; border: string; text: string; shape: string }> = {
  Brand: { bg: '#0f766e', border: '#115e59', text: '#ffffff', shape: 'round-rectangle' },
  Ingredient: { bg: '#1e293b', border: '#0f172a', text: '#ffffff', shape: 'round-rectangle' },
  Enzyme: { bg: '#7c3aed', border: '#5b21b6', text: '#ffffff', shape: 'round-hexagon' },
  Food: { bg: '#ea580c', border: '#c2410c', text: '#ffffff', shape: 'round-rectangle' },
  DrugClass: { bg: '#2563eb', border: '#1d4ed8', text: '#ffffff', shape: 'round-rectangle' },
  Condition: { bg: '#059669', border: '#047857', text: '#ffffff', shape: 'round-rectangle' },
  Person: { bg: '#475569', border: '#334155', text: '#ffffff', shape: 'round-rectangle' },
};

function isNodeStep(step: PathStep): step is PathNodeStep {
  return 'label' in step && 'name' in step;
}

export function PathDiagram({ path, severity, height = 148 }: PathDiagramProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || path.length === 0) return;

    const nodes: cytoscape.ElementDefinition[] = [];
    const edges: cytoscape.ElementDefinition[] = [];

    const nodeSteps: { id: string; step: PathNodeStep; stepIndex: number }[] = [];
    for (let i = 0; i < path.length; i++) {
      const step = path[i];
      if (isNodeStep(step)) {
        const id = `n${nodeSteps.length}`;
        nodeSteps.push({ id, step, stepIndex: i });
        const style = NODE_COLORS[step.label] ?? {
          bg: '#334155',
          border: '#1e293b',
          text: '#ffffff',
          shape: 'round-rectangle',
        };
        const labelText = `${step.label.toUpperCase()}\n${step.name}`;
        const maxLen = Math.max(step.label.length, step.name.length);
        const estWidth = Math.max(108, Math.min(164, Math.round(maxLen * 7.2 + 28)));
        const estLines = step.name.length > 18 ? 3 : 2;
        const estHeight = estLines * 15 + 22;
        nodes.push({
          data: {
            id,
            label: labelText,
            nodeType: step.label,
            bg: style.bg,
            border: style.border,
            text: style.text,
            shape: style.shape,
            w: estWidth,
            h: estHeight,
          },
        });
      }
    }

    for (let i = 0; i < nodeSteps.length - 1; i++) {
      const left = nodeSteps[i]!;
      const right = nodeSteps[i + 1]!;
      const midStep = path[left.stepIndex + 1];
      const rawRel = midStep && 'rel' in midStep ? midStep.rel : 'RELATED';
      const isIncoming =
        (midStep && 'dir' in midStep && midStep.dir === 'in') || rawRel.endsWith('_REV');
      const cleanRel = rawRel.endsWith('_REV') ? rawRel.slice(0, -4) : rawRel;
      const meta = midStep && 'meta' in midStep && midStep.meta ? ` (${midStep.meta})` : '';
      const isClashEdge =
        cleanRel === 'INTERACTS_WITH' ||
        cleanRel === 'INHIBITS' ||
        cleanRel === 'INDUCES' ||
        cleanRel === 'METABOLIZED_BY';
      const edgeColor = isClashEdge
        ? severity === 'major'
          ? '#e11d48'
          : '#d97706'
        : '#64748b';

      edges.push({
        data: {
          id: `e${i}`,
          source: isIncoming ? right.id : left.id,
          target: isIncoming ? left.id : right.id,
          label: `${cleanRel}${meta}`,
          color: edgeColor,
          isClashEdge: isClashEdge ? 1 : 0,
        },
      });
    }

    const cy = cytoscape({
      container: el,
      elements: [...nodes, ...edges],
      userZoomingEnabled: false,
      userPanningEnabled: false,
      boxSelectionEnabled: false,
      autoungrabify: true,
      layout: {
        name: 'grid',
        rows: 1,
        cols: Math.max(1, nodeSteps.length),
        padding: 16,
        fit: true,
        avoidOverlap: true,
      },
      style: [
        {
          selector: 'node',
          style: {
            label: 'data(label)',
            'text-valign': 'center',
            'text-halign': 'center',
            'text-wrap': 'wrap',
            'text-max-width': '138px',
            'font-family': 'Inter, system-ui, sans-serif',
            'font-size': '10.5px',
            'font-weight': 600,
            color: 'data(text)',
            'background-color': 'data(bg)',
            'border-color': 'data(border)',
            'border-width': 2,
            shape: 'data(shape)' as cytoscape.Css.NodeShape,
            width: 'data(w)',
            height: 'data(h)',
            padding: '8px',
            'text-margin-y': 0,
          },
        },
        {
          selector: 'edge',
          style: {
            width: 2.5,
            'line-color': 'data(color)',
            'target-arrow-color': 'data(color)',
            'target-arrow-shape': 'triangle',
            'curve-style': 'bezier',
            label: 'data(label)',
            'font-family': 'JetBrains Mono, monospace',
            'font-size': '9px',
            'font-weight': 600,
            color: '#334155',
            'text-background-color': '#ffffff',
            'text-background-opacity': 0.92,
            'text-background-padding': '3px',
            'text-border-color': '#e2e8f0',
            'text-border-width': 1,
            'text-border-opacity': 0.9,
            'text-rotation': 'none',
            'text-margin-y': -12,
          },
        },
      ],
    });

    const fit = () => {
      cy.resize();
      cy.fit(undefined, 14);
      if (cy.zoom() > 1.12) {
        cy.zoom(1.12);
        cy.center();
      }
    };

    fit();
    const ro = new ResizeObserver(() => fit());
    ro.observe(el);

    return () => {
      ro.disconnect();
      cy.destroy();
    };
  }, [path, severity]);

  const srText = path
    .map((s) => {
      if ('label' in s) return `${s.label} ${s.name}`;
      const isIn = s.dir === 'in' || s.rel.endsWith('_REV');
      const clean = s.rel.endsWith('_REV') ? s.rel.slice(0, -4) : s.rel;
      return isIn ? `<-[${clean}]-` : `-[${clean}]->`;
    })
    .join(' ');

  const nodeCount = path.filter(isNodeStep).length;
  const minCanvasWidth = Math.max(320, nodeCount * 152);

  return (
    <div className="path-diagram-wrap">
      <div className="path-diagram-scroll">
        <div
          ref={containerRef}
          className="path-diagram-canvas"
          style={{ height: `${height}px`, minWidth: `${minCanvasWidth}px` }}
          role="img"
          aria-label={`Graph path: ${srText}`}
        />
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
