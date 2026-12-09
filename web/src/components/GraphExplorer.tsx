import { useEffect, useRef, useState } from 'react';
import type cytoscape from 'cytoscape';
import { Expand, Maximize2, MousePointerClick, RotateCcw } from 'lucide-react';
import type { MedClashWorkerClient } from '../workerClient';
import type { SubgraphData } from '../types';

interface GraphExplorerProps {
  db: MedClashWorkerClient;
  brandKeys: string[];
  foodKeys: string[];
}

const NODE_PALETTE: Record<string, { bg: string; border: string; shape: string }> = {
  Brand: { bg: '#0f766e', border: '#115e59', shape: 'round-rectangle' },
  Ingredient: { bg: '#1e293b', border: '#0f172a', shape: 'round-rectangle' },
  Enzyme: { bg: '#7c3aed', border: '#5b21b6', shape: 'round-hexagon' },
  Food: { bg: '#ea580c', border: '#c2410c', shape: 'round-rectangle' },
  DrugClass: { bg: '#2563eb', border: '#1d4ed8', shape: 'round-rectangle' },
  Condition: { bg: '#059669', border: '#047857', shape: 'round-rectangle' },
  Person: { bg: '#475569', border: '#334155', shape: 'round-rectangle' },
};

export function GraphExplorer({ db, brandKeys, foodKeys }: GraphExplorerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const cyRef = useRef<cytoscape.Core | null>(null);

  const [graphData, setGraphData] = useState<SubgraphData>({ nodes: [], edges: [] });
  const [selectedNode, setSelectedNode] = useState<{ label: string; name: string; added: number } | null>(null);
  const [expandedSet, setExpandedSet] = useState<Set<string>>(new Set());

  // Reset to whole-cabinet subgraph whenever cabinet changes
  useEffect(() => {
    let cancelled = false;
    void db.getCabinetSubgraph(brandKeys, foodKeys).then((initial) => {
      if (cancelled) return;
      setGraphData(initial);
      setSelectedNode(null);
      setExpandedSet(new Set());
    });
    return () => {
      cancelled = true;
    };
  }, [db, brandKeys, foodKeys]);

  // Render Cytoscape
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const elements: cytoscape.ElementDefinition[] = [
      ...graphData.nodes.map((n) => {
        const pal = NODE_PALETTE[n.label] ?? { bg: '#334155', border: '#1e293b', shape: 'round-rectangle' };
        const maxLen = Math.max(n.label.length, n.name.length);
        const estWidth = Math.max(100, Math.min(160, Math.round(maxLen * 7 + 26)));
        const estHeight = n.name.length > 18 ? 62 : 48;
        return {
          data: {
            id: n.id,
            label: `${n.label}\n${n.name}`,
            nodeLabel: n.label,
            nodeName: n.name,
            bg: pal.bg,
            border: pal.border,
            shape: pal.shape,
            w: estWidth,
            h: estHeight,
          },
        };
      }),
      ...graphData.edges.map((e) => {
        const isDanger =
          e.rel === 'INTERACTS_WITH' || e.rel === 'INHIBITS' || e.rel === 'INDUCES';
        return {
          data: {
            id: e.id,
            source: e.source,
            target: e.target,
            label: e.rel,
            color: isDanger ? '#e11d48' : '#64748b',
            width: isDanger ? 3 : 2,
          },
        };
      }),
    ];

    let cancelled = false;
    let cyInstance: cytoscape.Core | null = null;

    void import('cytoscape').then(({ default: cytoscapeLib }) => {
      if (cancelled || !el) return;

      const cy = cytoscapeLib({
        container: el,
        elements,
        wheelSensitivity: 0.25,
        layout: {
          name: 'cose',
          animate: false,
          padding: 36,
          nodeRepulsion: () => 9000,
          idealEdgeLength: () => 115,
          nodeOverlap: 20,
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
              'font-family': 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
              'font-size': '10.5px',
              'font-weight': 600,
              color: '#ffffff',
              'background-color': 'data(bg)',
              'border-color': 'data(border)',
              'border-width': 2,
              shape: 'data(shape)' as cytoscape.Css.NodeShape,
              width: 'data(w)',
              height: 'data(h)',
              padding: '8px',
            },
          },
          {
            selector: 'node:selected',
            style: {
              'border-color': '#fbbf24',
              'border-width': 4,
            },
          },
          {
            selector: 'edge',
            style: {
              width: 'data(width)',
              'line-color': 'data(color)',
              'target-arrow-color': 'data(color)',
              'target-arrow-shape': 'triangle',
              'curve-style': 'bezier',
              'control-point-step-size': 48,
              label: 'data(label)',
              'font-family': 'ui-monospace, SFMono-Regular, Menlo, monospace',
              'font-size': '8.5px',
              'font-weight': 600,
              color: '#334155',
              'text-background-color': '#ffffff',
              'text-background-opacity': 0.9,
              'text-background-padding': '2px',
            },
          },
        ],
      });

      cy.on('tap', 'node', (evt) => {
        const node = evt.target;
        const nLabel = String(node.data('nodeLabel') ?? '');
        const nName = String(node.data('nodeName') ?? '');
        if (!nLabel || !nName) return;

        void db.expandNodeNeighbours(nLabel, nName).then((exp) => {
          if (cancelled) return;
          setGraphData((prev) => {
            const nodeMap = new Map(prev.nodes.map((x) => [x.id, x]));
            const edgeMap = new Map(prev.edges.map((x) => [x.id, x]));
            let added = 0;
            for (const n of exp.nodes) {
              if (!nodeMap.has(n.id)) {
                nodeMap.set(n.id, n);
                added++;
              }
            }
            for (const e of exp.edges) {
              if (!edgeMap.has(e.id)) edgeMap.set(e.id, e);
            }
            setSelectedNode({ label: nLabel, name: nName, added });
            return {
              nodes: Array.from(nodeMap.values()),
              edges: Array.from(edgeMap.values()),
            };
          });
          setExpandedSet((prev) => new Set(prev).add(`${nLabel}:${nName}`));
        });
      });

      cyInstance = cy;
      cyRef.current = cy;
      cy.fit(undefined, 32);
    });

    return () => {
      cancelled = true;
      cyInstance?.destroy();
      cyRef.current = null;
    };
  }, [graphData, db]);

  const handleReset = () => {
    void db.getCabinetSubgraph(brandKeys, foodKeys).then((initial) => {
      setGraphData(initial);
      setSelectedNode(null);
      setExpandedSet(new Set());
    });
  };

  const handleFit = () => {
    cyRef.current?.fit(undefined, 32);
  };

  return (
    <div className="explorer-card">
      <div className="explorer-toolbar">
        <div className="explorer-title-group">
          <h2 className="section-title">
            <Expand size={17} />
            Cabinet Subgraph Explorer
          </h2>
          <span className="explorer-hint">
            <MousePointerClick size={13} />
            Click any node to expand its Relate neighbours ({graphData.nodes.length} nodes · {graphData.edges.length} edges)
          </span>
        </div>

        <div className="explorer-controls">
          <button type="button" className="cypher-toggle-btn" onClick={handleFit}>
            <Maximize2 size={14} />
            Fit view
          </button>
          <button type="button" className="cypher-toggle-btn" onClick={handleReset}>
            <RotateCcw size={14} />
            Reset subgraph
          </button>
        </div>
      </div>

      <div className="explorer-legend" aria-label="Node type legend">
        {Object.entries(NODE_PALETTE).map(([label, style]) => (
          <span key={label} className="legend-item">
            <span className="legend-dot" style={{ backgroundColor: style.bg }} />
            {label}
          </span>
        ))}
      </div>

      {graphData.nodes.length === 0 ? (
        <div className="explorer-empty">
          Add medicines or select Grandpa, Mom, or Dad in the cabinet panel to explore the live graph.
        </div>
      ) : (
        <div
          ref={containerRef}
          className="explorer-canvas"
          role="region"
          tabIndex={0}
          aria-label="Interactive cabinet knowledge graph. Click nodes to expand neighbours."
        />
      )}

      {selectedNode && (
        <div className="explorer-status-bar" role="status">
          <span>
            Expanded <strong>{selectedNode.label}: {selectedNode.name}</strong> —{' '}
            {selectedNode.added > 0
              ? `added ${selectedNode.added} neighbour node${selectedNode.added === 1 ? '' : 's'} from Relate.`
              : 'all direct neighbours are already visible.'}
          </span>
          <span className="expanded-count">{expandedSet.size} expanded</span>
        </div>
      )}
    </div>
  );
}

export default GraphExplorer;
