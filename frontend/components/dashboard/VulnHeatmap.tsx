'use client';

import React, { useState } from 'react';

const VULN_TYPES = [
  'SQL Injection',
  'XSS',
  'Secrets',
  'Cmd Injection',
  'Weak Crypto',
  'Path Traversal',
];

const WEEKS = ['W1', 'W2', 'W3', 'W4', 'W5', 'W6', 'W7', 'W8', 'W9', 'W10', 'W11', 'W12'];

const HEAT_CLASSES = ['dash-heat-0', 'dash-heat-1', 'dash-heat-2', 'dash-heat-3', 'dash-heat-4'];
const HEAT_LABELS = ['0 findings', 'Low', 'Medium', 'High', 'Critical'];

interface TooltipState {
  row: number;
  col: number;
  val: number;
  x: number;
  y: number;
}

interface VulnHeatmapProps {
  data?: { type: string; weeks: number[] }[];
}

export default function VulnHeatmap({ data }: VulnHeatmapProps) {
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);

  const matrix: Record<string, number[]> = {};
  for (const t of VULN_TYPES) {
    matrix[t] = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  }
  if (data && Array.isArray(data)) {
    for (const item of data) {
      if (matrix[item.type] && Array.isArray(item.weeks)) {
        matrix[item.type] = item.weeks;
      }
    }
  }

  function getIntensity(count: number): number {
    if (count <= 0) return 0;
    if (count === 1) return 1;
    if (count <= 3) return 2;
    if (count <= 6) return 3;
    return 4;
  }

  const totalFindings = VULN_TYPES.reduce(
    (sum, t) => sum + (matrix[t] ?? []).reduce((s, n) => s + (n || 0), 0),
    0
  );

  return (
    <article className="bg-surface-container border border-outline rounded-lg p-gutter-lg flex flex-col justify-between gap-gutter-md h-full">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-gutter-sm">
        <div className="flex flex-col gap-1">
          <h2 className="font-title text-title-md text-on-surface">Vulnerability Heatmap</h2>
          <p className="font-body text-body-md text-on-surface-variant">Finding frequency — last 12 weeks</p>
        </div>

        {/* Scale Legend */}
        <div className="flex items-center gap-1.5" aria-hidden="true">
          <span className="font-code text-code-sm text-on-surface-variant">0</span>
          <span className="w-2.5 h-2.5 rounded-sm dash-heat-0 border border-outline" />
          <span className="w-2.5 h-2.5 rounded-sm dash-heat-1" />
          <span className="w-2.5 h-2.5 rounded-sm dash-heat-2" />
          <span className="w-2.5 h-2.5 rounded-full dash-heat-3" />
          <span className="w-2.5 h-2.5 rounded-full dash-heat-4" />
          <span className="font-code text-code-sm text-on-surface-variant">High</span>
        </div>
      </div>

      {/* 6x12 Heatmap Grid */}
      <div
        className="overflow-x-auto"
        role="img"
        aria-label={`Vulnerability frequency heatmap across 6 categories and 12 weeks: ${totalFindings} total findings recorded`}
      >
        <div className="min-w-[460px] flex flex-col gap-gutter-xs">
          {/* Week headers */}
          <div className="grid grid-cols-[104px_repeat(12,minmax(0,1fr))] gap-1 items-center">
            <span />
            {WEEKS.map((w, idx) => (
              <span
                key={w}
                className={`font-code text-code-sm text-center ${
                  idx === WEEKS.length - 1 ? 'text-on-surface-variant' : 'text-empty-muted'
                }`}
              >
                {w}
              </span>
            ))}
          </div>

          {/* Rows */}
          {VULN_TYPES.map((vuln, row) => {
            const rowCounts = matrix[vuln] || [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
            return (
              <div key={vuln} className="grid grid-cols-[104px_repeat(12,minmax(0,1fr))] gap-1 items-center">
                <span className="font-code text-code-sm text-on-surface-variant truncate pr-1" title={vuln}>
                  {vuln}
                </span>

                {WEEKS.map((_, col) => {
                  const count = rowCounts[col] || 0;
                  const intensity = getIntensity(count);
                  const heatClass = HEAT_CLASSES[intensity];
                  const isHovered = tooltip?.row === row && tooltip?.col === col;

                  return (
                    <div
                      key={col}
                      className="relative"
                      onMouseEnter={(e) => {
                        const rect = e.currentTarget.getBoundingClientRect();
                        setTooltip({ row, col, val: count, x: rect.left, y: rect.top });
                      }}
                      onMouseLeave={() => setTooltip(null)}
                    >
                      <div
                        className={`h-4 rounded-sm transition-all duration-100 ${heatClass} ${
                          isHovered ? 'border border-primary' : 'border border-transparent'
                        }`}
                        style={{
                          transform: isHovered ? 'scale(1.15)' : 'scale(1)',
                          cursor: 'default',
                        }}
                      />
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>

      {/* Floating tooltip */}
      {tooltip !== null && (
        <div
          className="fixed z-50 pointer-events-none"
          style={{
            left: tooltip.x + 8,
            top: tooltip.y - 54,
          }}
        >
          <div className="px-2.5 py-1.5 rounded-DEFAULT font-code text-code-sm whitespace-nowrap bg-surface-container-high border border-outline text-on-surface shadow-lg">
            <div className="text-on-surface-variant mb-0.5">
              {WEEKS[tooltip.col]} — {VULN_TYPES[tooltip.row]}
            </div>
            <div className="text-accent tabular-nums">
              {tooltip.val} finding{tooltip.val === 1 ? '' : 's'} ({HEAT_LABELS[getIntensity(tooltip.val)]})
            </div>
          </div>
        </div>
      )}
    </article>
  );
}
