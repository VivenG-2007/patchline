'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { codebaseApi, type GraphEdge, type GraphNode, type GraphResponse } from '@/lib/codebaseApi';

interface GraphViewProps {
  repositoryId: string;
  repoName: string;
  onInspectFile: (filePath: string, line?: number) => void;
}

const NODE_COLORS: Record<string, string> = {
  Repository: '#818cf8',
  Directory: '#64748b',
  File: '#38bdf8',
  Configuration: '#fbbf24',
  Class: '#a78bfa',
  Interface: '#c084fc',
  Function: '#34d399',
  Method: '#2dd4bf',
  API: '#f472b6',
  DatabaseTable: '#fb923c',
  Framework: '#60a5fa',
  Dependency: '#94a3b8',
};

const REL_TYPES = ['', 'CALLS', 'IMPORTS', 'DEFINES', 'EXPOSES', 'QUERIES', 'CONTAINS', 'USES', 'DEPENDS_ON', 'EXTENDS', 'IMPLEMENTS'];
const NODE_TYPES = ['', 'File', 'Class', 'Interface', 'Function', 'Method', 'API', 'DatabaseTable', 'Framework', 'Dependency', 'Configuration'];

export default function GraphView({ repositoryId, repoName, onInspectFile }: GraphViewProps) {
  const [graph, setGraph] = useState<GraphResponse | null>(null);
  const [search, setSearch] = useState('');
  const [relType, setRelType] = useState('');
  const [nodeType, setNodeType] = useState('');
  const [loading, setLoading] = useState(false);
  const [selectedNode, setSelectedNode] = useState<GraphNode | null>(null);

  const loadGraph = useCallback(async () => {
    setLoading(true);
    try {
      const res = await codebaseApi.getGraph(repositoryId, {
        search: search.trim() || undefined,
        rel_type: relType || undefined,
        node_type: nodeType || undefined,
        limit: 70,
      });
      setGraph(res.data);
    } catch {
      setGraph(null);
    } finally {
      setLoading(false);
    }
  }, [repositoryId, search, relType, nodeType]);

  useEffect(() => {
    loadGraph();
    setSelectedNode(null);
  }, [loadGraph]);

  // Deterministic radial-layered layout by node type
  const positioned = useMemo(() => {
    const nodes = graph?.nodes || [];
    const width = 900;
    const height = 520;
    const cx = width / 2;
    const cy = height / 2;

    const groups: Record<string, GraphNode[]> = {};
    for (const n of nodes) {
      const g = n.type || 'Module';
      if (!groups[g]) groups[g] = [];
      groups[g].push(n);
    }

    const coords: Record<string, { x: number; y: number }> = {};
    const groupNames = Object.keys(groups);
    groupNames.forEach((gName, gIdx) => {
      const list = groups[gName];
      if (gName === 'Repository') {
        list.forEach((n) => {
          coords[n.node_id] = { x: cx, y: cy };
        });
        return;
      }
      const radius = 95 + (gIdx % 3) * 75;
      const baseAngle = (gIdx / Math.max(1, groupNames.length)) * Math.PI * 2;
      list.forEach((n, idx) => {
        const spread = (idx / Math.max(1, list.length)) * (Math.PI * 1.85) + baseAngle;
        const jitter = (idx % 2 === 0 ? 1 : -1) * 14;
        coords[n.node_id] = {
          x: Math.max(55, Math.min(width - 55, cx + Math.cos(spread) * (radius + jitter))),
          y: Math.max(40, Math.min(height - 40, cy + Math.sin(spread) * (radius * 0.72 + jitter))),
        };
      });
    });

    return { width, height, coords };
  }, [graph]);

  const connectedEdges: GraphEdge[] = useMemo(() => {
    if (!selectedNode || !graph) return [];
    return graph.edges.filter((e) => e.source === selectedNode.node_id || e.target === selectedNode.node_id);
  }, [selectedNode, graph]);

  const nodeById = useMemo(() => {
    const m: Record<string, GraphNode> = {};
    for (const n of graph?.nodes || []) m[n.node_id] = n;
    return m;
  }, [graph]);

  return (
    <div className="flex flex-col gap-3">
      {/* Filter bar */}
      <div className="rounded-lg bg-surface-container border border-outline p-3 flex flex-wrap items-center gap-2">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={`Search symbols or files in ${repoName}…`}
          className="flex-1 min-w-[180px] h-9 px-3 rounded-DEFAULT bg-surface-container-high border border-outline text-on-surface font-code text-[12px]"
        />
        <select
          value={nodeType}
          onChange={(e) => setNodeType(e.target.value)}
          aria-label="Filter by node type"
          className="h-9 px-2.5 rounded-DEFAULT bg-surface-container-high border border-outline text-on-surface font-label text-[12px]"
        >
          {NODE_TYPES.map((t) => (
            <option key={t || 'all'} value={t}>
              {t || 'All node types'}
            </option>
          ))}
        </select>
        <select
          value={relType}
          onChange={(e) => setRelType(e.target.value)}
          aria-label="Filter by relationship type"
          className="h-9 px-2.5 rounded-DEFAULT bg-surface-container-high border border-outline text-on-surface font-label text-[12px]"
        >
          {REL_TYPES.map((r) => (
            <option key={r || 'all'} value={r}>
              {r || 'All relationships'}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={loadGraph}
          className="h-9 px-3 rounded-DEFAULT bg-surface-container-high border border-outline text-on-surface hover:border-primary font-label text-[12px]"
        >
          Refresh
        </button>
      </div>

      {/* Stats + Legend */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-label text-on-surface-variant">
        <span>
          Showing {graph?.nodes.length ?? 0} / {graph?.total_nodes ?? 0} nodes ·{' '}
          {graph?.edges.length ?? 0} / {graph?.total_edges ?? 0} edges
          {graph?.neo4j_enabled ? ' (Neo4j synced)' : ' (Graph store)'}
        </span>
        <div className="flex flex-wrap items-center gap-2.5">
          {['File', 'Class', 'Function', 'API', 'DatabaseTable'].map((t) => (
            <span key={t} className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: NODE_COLORS[t] }} />
              {t}
            </span>
          ))}
        </div>
      </div>

      {/* Canvas + Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-3">
        <div className="xl:col-span-2 rounded-lg bg-surface-container border border-outline overflow-hidden min-h-[420px] flex items-center justify-center relative">
          {loading ? (
            <p className="font-label text-[12px] text-on-surface-variant">Loading repository graph…</p>
          ) : !graph || graph.nodes.length === 0 ? (
            <p className="font-body text-body-md text-on-surface-variant p-6 text-center">
              No graph nodes match the current filter.
            </p>
          ) : (
            <svg
              viewBox={`0 0 ${positioned.width} ${positioned.height}`}
              className="w-full h-[460px] select-none"
            >
              {/* Edges */}
              {graph.edges.map((e) => {
                const a = positioned.coords[e.source];
                const b = positioned.coords[e.target];
                if (!a || !b) return null;
                const highlight =
                  selectedNode &&
                  (e.source === selectedNode.node_id || e.target === selectedNode.node_id);
                return (
                  <line
                    key={e.edge_id}
                    x1={a.x}
                    y1={a.y}
                    x2={b.x}
                    y2={b.y}
                    stroke={highlight ? '#818cf8' : 'rgba(148,163,184,0.28)'}
                    strokeWidth={highlight ? 2 : 1}
                  />
                );
              })}

              {/* Nodes */}
              {graph.nodes.map((n) => {
                const p = positioned.coords[n.node_id];
                if (!p) return null;
                const isSel = selectedNode?.node_id === n.node_id;
                const fill = NODE_COLORS[n.type] || '#94a3b8';
                return (
                  <g
                    key={n.node_id}
                    transform={`translate(${p.x}, ${p.y})`}
                    onClick={() => setSelectedNode(n)}
                    className="cursor-pointer"
                  >
                    <circle
                      r={n.type === 'Repository' ? 14 : isSel ? 11 : 7}
                      fill={fill}
                      stroke={isSel ? '#ffffff' : '#0f172a'}
                      strokeWidth={isSel ? 2.5 : 1.5}
                    />
                    <text
                      y={18}
                      textAnchor="middle"
                      fill="#e2e8f0"
                      fontSize="10"
                      fontFamily="monospace"
                    >
                      {n.label.length > 20 ? `${n.label.slice(0, 18)}…` : n.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          )}
        </div>

        {/* Selected node inspector */}
        <aside className="rounded-lg bg-surface-container border border-outline p-4 flex flex-col gap-3">
          <h3 className="font-label text-label-sm uppercase text-soft-accent">Node Inspector</h3>
          {!selectedNode ? (
            <p className="font-body text-[13px] text-on-surface-variant">
              Click any node in the graph to inspect its type, file location, and connected components.
            </p>
          ) : (
            <>
              <div className="flex flex-col gap-1">
                <span className="font-label text-[11px] uppercase text-on-surface-variant">
                  {selectedNode.type}
                </span>
                <p className="font-code text-[13px] text-on-surface break-all">{selectedNode.label}</p>
                {selectedNode.file_path && (
                  <button
                    type="button"
                    onClick={() => onInspectFile(selectedNode.file_path!, selectedNode.start_line)}
                    className="mt-1 self-start inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-surface-container-high border border-primary/50 text-soft-accent hover:border-primary font-code text-[11px]"
                  >
                    <span className="material-symbols-outlined text-[14px]">description</span>
                    <span>
                      {selectedNode.file_path}
                      {selectedNode.start_line ? `:${selectedNode.start_line}` : ''}
                    </span>
                  </button>
                )}
              </div>

              <div className="pt-2 border-t border-outline-variant flex flex-col gap-1.5 max-h-[260px] overflow-y-auto">
                <span className="font-label text-[11px] uppercase text-on-surface-variant">
                  Relationships ({connectedEdges.length})
                </span>
                {connectedEdges.map((e) => {
                  const isOut = e.source === selectedNode.node_id;
                  const other = nodeById[isOut ? e.target : e.source];
                  return (
                    <div
                      key={e.edge_id}
                      className="text-[12px] font-code px-2 py-1 rounded-DEFAULT bg-surface border border-outline-variant flex items-center justify-between gap-2"
                    >
                      <span className="text-soft-accent shrink-0">
                        {isOut ? `—${e.type}→` : `←${e.type}—`}
                      </span>
                      <span className="text-on-surface truncate">{other?.label || (isOut ? e.target : e.source)}</span>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </aside>
      </div>
    </div>
  );
}
