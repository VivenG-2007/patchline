'use client';

import React, { useSyncExternalStore } from 'react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';

const emptySubscribe = () => () => {};
const getSnapshot = () => true;
const getServerSnapshot = () => false;

interface SeverityDistributionProps {
  critical: number;
  high: number;
  medium: number;
  low?: number;
  globalRiskScore?: number;
}

interface SeverityTooltipPayloadItem {
  name?: string;
  value?: number;
  payload?: { color?: string };
}

function SeverityTooltip({
  active,
  payload,
  total,
}: {
  active?: boolean;
  payload?: SeverityTooltipPayloadItem[];
  total: number;
}) {
  if (!active || !payload?.length || total <= 0) return null;
  const d = payload[0];
  const val = d.value ?? 0;
  const pct = Math.round((val / total) * 100);
  return (
    <div className="bg-surface-container-high border border-outline rounded-DEFAULT px-2.5 py-1.5 font-code text-code-sm text-on-surface shadow-lg flex items-center gap-1.5 tabular-nums">
      <span
        className="w-2 h-2 rounded-full shrink-0"
        style={{ backgroundColor: d.payload?.color }}
        aria-hidden="true"
      />
      <span>
        {d.name}: {val} ({pct}%)
      </span>
    </div>
  );
}

export default function SeverityDistributionChart({
  critical,
  high,
  medium,
  low = 0,
  globalRiskScore = 32,
}: SeverityDistributionProps) {
  const mounted = useSyncExternalStore(emptySubscribe, getSnapshot, getServerSnapshot);
  const total = critical + high + medium + low;

  const data = [
    { name: 'Critical', value: critical, color: 'var(--dash-crit-dot)' },
    { name: 'High', value: high, color: 'var(--dash-high-dot)' },
    { name: 'Medium', value: medium, color: 'var(--dash-med-dot)' },
    { name: 'Low', value: low, color: 'var(--dash-ok-dot)' },
  ].filter((d) => d.value > 0);

  const riskColor =
    globalRiskScore > 60
      ? 'var(--dash-crit-text)'
      : globalRiskScore > 30
      ? 'var(--dash-med-text)'
      : 'var(--dash-ok-text)';

  const ariaSummary = `Severity spectrum donut chart: ${critical} Critical, ${high} High, ${medium} Medium, ${low} Low. Risk index ${globalRiskScore} out of 100.`;

  return (
    <article className="bg-surface-container border border-outline rounded-lg p-gutter-lg flex flex-col justify-between gap-gutter-md h-full">
      <div className="flex items-start justify-between gap-gutter-sm">
        <div className="flex flex-col gap-1">
          <h2 className="font-title text-title-md text-on-surface">Severity Spectrum</h2>
          <p className="font-body text-body-md text-on-surface-variant">Breakdown by CVSS risk tier</p>
        </div>
        <span className="font-label text-label-sm bg-surface-container-high border border-outline text-on-surface-variant px-gutter-sm py-gutter-xs rounded-full shrink-0 tabular-nums">
          {total} {total === 1 ? 'issue' : 'issues'}
        </span>
      </div>

      {total === 0 ? (
        <div className="flex-1 min-h-[200px] flex flex-col items-center justify-center text-center gap-gutter-sm">
          <div className="w-12 h-12 rounded-lg bg-success-container border border-success/30 text-success flex items-center justify-center">
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              verified_user
            </span>
          </div>
          <div className="font-body text-label-lg text-on-surface">Zero Flaws Detected</div>
          <div className="font-body text-body-md text-on-surface-variant">All repositories passed checks.</div>
        </div>
      ) : !mounted ? (
        <div className="h-44 my-2 rounded-lg skeleton-obsidian" />
      ) : (
        <>
          <div className="flex items-center justify-center py-gutter-sm">
            <div className="relative w-44 h-44 flex items-center justify-center" role="img" aria-label={ariaSummary}>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Tooltip content={<SeverityTooltip total={total} />} />
                  <Pie
                    data={data}
                    cx="50%"
                    cy="50%"
                    innerRadius={52}
                    outerRadius={70}
                    paddingAngle={3}
                    dataKey="value"
                    strokeWidth={0}
                    animationBegin={0}
                    animationDuration={900}
                  >
                    {data.map((entry, i) => (
                      <Cell key={i} fill={entry.color} />
                    ))}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              {/* Center label */}
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center">
                <span className="font-label text-label-sm uppercase tracking-wider text-on-surface-variant">
                  RISK INDEX
                </span>
                <span
                  className="font-headline text-headline-lg tabular-nums leading-none mt-1 count-up"
                  style={{ color: riskColor }}
                >
                  {globalRiskScore}
                </span>
                <span className="font-code text-code-sm text-on-surface-variant tabular-nums">/100</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-gutter-sm">
            {data.map((item) => (
              <div
                key={item.name}
                className="bg-surface-container-high border border-outline rounded-DEFAULT px-gutter-sm py-gutter-xs flex items-center justify-between gap-gutter-xs"
              >
                <span className="inline-flex items-center gap-1.5 min-w-0">
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: item.color }}
                    aria-hidden="true"
                  />
                  <span className="font-label text-label-sm text-on-surface-variant truncate">{item.name}</span>
                </span>
                <span className="font-label text-label-md text-on-surface tabular-nums">{item.value}</span>
              </div>
            ))}
          </div>
        </>
      )}
    </article>
  );
}
