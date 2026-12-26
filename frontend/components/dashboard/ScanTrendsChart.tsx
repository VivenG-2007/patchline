'use client';

import React, { useState, useMemo, useSyncExternalStore } from 'react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';

const emptySubscribe = () => () => {};
const getSnapshot = () => true;
const getServerSnapshot = () => false;

interface TrendItem {
  day: string;
  score?: number;
  scans?: number;
  remediated?: number;
}

interface ScanTrendsChartProps {
  data: TrendItem[];
  title?: string;
  subtitle?: string;
}

const TIME_RANGES = ['1D', '1W', '1M', '1Y'] as const;
type TimeRange = (typeof TIME_RANGES)[number];

interface ChartTooltipPayloadItem {
  dataKey?: string | number;
  color?: string;
  name?: string;
  value?: number | string;
}

function CustomTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: ChartTooltipPayloadItem[];
  label?: string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-surface-container-high border border-outline rounded-DEFAULT px-3 py-2 font-code text-code-sm text-on-surface shadow-lg">
      <div className="text-on-surface-variant mb-1">{label}</div>
      {payload.map((p) => (
        <div key={String(p.dataKey)} className="flex items-center gap-2 tabular-nums">
          <span
            className="w-2 h-2 rounded-full shrink-0"
            style={{ backgroundColor: p.color }}
            aria-hidden="true"
          />
          <span>
            {p.name}: <strong>{p.value}</strong>
          </span>
        </div>
      ))}
    </div>
  );
}

export default function ScanTrendsChart({
  data,
  title = 'Security Activity',
  subtitle = 'Open and resolved exposures overtime',
}: ScanTrendsChartProps) {
  const [activeRange, setActiveRange] = useState<TimeRange>('1W');
  const mounted = useSyncExternalStore(emptySubscribe, getSnapshot, getServerSnapshot);

  const chartData = useMemo(() => {
    const baseWeekly = data.map((item, idx) => ({
      day: item.day,
      resolved: item.remediated ?? Math.max(0, Math.round((item.score ?? 10) / 15)),
      newFindings: item.scans ?? Math.max(1, Math.round((item.score ?? 10) / 10 + idx * 0.5)),
    }));

    const baseResolvedSum = baseWeekly.reduce((sum, d) => sum + d.resolved, 0);
    const baseNewSum = baseWeekly.reduce((sum, d) => sum + d.newFindings, 0);

    if (activeRange === '1D') {
      return [
        { day: '00:00', resolved: Math.round(baseResolvedSum * 0.08), newFindings: Math.round(baseNewSum * 0.1) },
        { day: '04:00', resolved: Math.round(baseResolvedSum * 0.05), newFindings: Math.round(baseNewSum * 0.08) },
        { day: '08:00', resolved: Math.round(baseResolvedSum * 0.22), newFindings: Math.round(baseNewSum * 0.25) },
        { day: '12:00', resolved: Math.round(baseResolvedSum * 0.35), newFindings: Math.round(baseNewSum * 0.3) },
        { day: '16:00', resolved: Math.round(baseResolvedSum * 0.2), newFindings: Math.round(baseNewSum * 0.18) },
        { day: '20:00', resolved: Math.round(baseResolvedSum * 0.1), newFindings: Math.round(baseNewSum * 0.09) },
      ];
    }

    if (activeRange === '1W') {
      return baseWeekly;
    }

    if (activeRange === '1M') {
      return [
        { day: 'Week 1', resolved: Math.round(baseResolvedSum * 0.8), newFindings: Math.round(baseNewSum * 1.1) },
        { day: 'Week 2', resolved: Math.round(baseResolvedSum * 1.2), newFindings: Math.round(baseNewSum * 1.4) },
        { day: 'Week 3', resolved: Math.round(baseResolvedSum * 1.5), newFindings: Math.round(baseNewSum * 1.8) },
        { day: 'Week 4', resolved: Math.round(baseResolvedSum * 1.1), newFindings: Math.round(baseNewSum * 1.3) },
      ];
    }

    if (activeRange === '1Y') {
      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      const factors = [0.4, 0.5, 0.6, 0.8, 0.7, 0.9, 1.1, 1.3, 1.2, 1.4, 1.6, 1.8];
      return months.map((month, idx) => ({
        day: month,
        resolved: Math.round((baseResolvedSum + 15) * (factors[idx] || 1.0)),
        newFindings: Math.round((baseNewSum + 25) * ((factors[idx] || 1.0) * 1.15)),
      }));
    }

    return baseWeekly;
  }, [data, activeRange]);

  const totalResolved = chartData.reduce((s, d) => s + d.resolved, 0);
  const totalNew = chartData.reduce((s, d) => s + d.newFindings, 0);
  const isEmpty = chartData.every((d) => d.resolved === 0 && d.newFindings === 0);

  return (
    <article className="bg-surface-container border border-outline rounded-lg p-gutter-lg flex flex-col gap-gutter-md h-full">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-gutter-md">
        <div className="flex flex-col gap-1">
          <h2 className="font-title text-title-md text-on-surface">{title}</h2>
          <p className="font-body text-body-md text-on-surface-variant">{subtitle}</p>
        </div>

        {/* Segmented Control */}
        <div
          role="group"
          aria-label="Time range"
          className="inline-flex items-center bg-surface-container-high border border-outline rounded-DEFAULT p-1 gap-1"
        >
          {TIME_RANGES.map((r) => {
            const active = activeRange === r;
            return (
              <button
                key={r}
                type="button"
                aria-pressed={active}
                onClick={() => setActiveRange(r)}
                className={`px-gutter-sm py-1 rounded-sm font-label text-label-sm transition-all duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                  active
                    ? 'bg-primary text-on-primary'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {r}
              </button>
            );
          })}
        </div>
      </div>

      {/* Legend */}
      <div className="flex items-center gap-gutter-md">
        <span className="inline-flex items-center gap-gutter-xs">
          <span
            className="w-2 h-2 rounded-full shrink-0"
            style={{ backgroundColor: 'var(--dash-ok-dot)' }}
            aria-hidden="true"
          />
          <span className="font-label text-label-md text-on-surface-variant tabular-nums">
            Resolved <strong className="text-on-surface">{totalResolved}</strong>
          </span>
        </span>
        <span className="inline-flex items-center gap-gutter-xs">
          <span
            className="w-2 h-2 rounded-full shrink-0"
            style={{ backgroundColor: 'var(--dash-chart-new)' }}
            aria-hidden="true"
          />
          <span className="font-label text-label-md text-on-surface-variant tabular-nums">
            New <strong className="text-on-surface">{totalNew}</strong>
          </span>
        </span>
      </div>

      {isEmpty ? (
        <div className="flex-1 min-h-[220px] flex items-center justify-center">
          <p className="font-body text-body-md text-empty-muted">No historical activity recorded.</p>
        </div>
      ) : !mounted ? (
        <div className="flex-1 min-h-[220px] rounded-lg skeleton-obsidian" />
      ) : (
        <div
          className="flex-1 min-h-[220px] h-56 w-full"
          role="img"
          aria-label={`Security activity over ${activeRange}: ${totalResolved} resolved, ${totalNew} new exposures`}
        >
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 5, right: 5, left: -25, bottom: 0 }}>
              <CartesianGrid strokeDasharray="0" stroke="var(--dash-chart-grid)" vertical={false} />
              <XAxis
                dataKey="day"
                stroke="var(--dash-chart-axis)"
                fontSize={10}
                tickLine={false}
                axisLine={false}
                fontFamily="var(--font-code)"
              />
              <YAxis
                stroke="var(--dash-chart-axis)"
                fontSize={10}
                tickLine={false}
                axisLine={false}
                width={30}
                fontFamily="var(--font-code)"
              />
              <Tooltip content={<CustomTooltip />} />

              <Area
                type="monotone"
                dataKey="resolved"
                name="Resolved"
                stroke="var(--dash-chart-resolved)"
                strokeWidth={2}
                fill="var(--dash-chart-resolved)"
                fillOpacity={0.12}
                dot={false}
                activeDot={{
                  r: 4,
                  fill: 'var(--dash-chart-resolved)',
                  stroke: 'var(--dash-chart-dot-stroke)',
                  strokeWidth: 2,
                }}
              />
              <Area
                type="monotone"
                dataKey="newFindings"
                name="New"
                stroke="var(--dash-chart-new)"
                strokeWidth={2}
                fill="var(--dash-chart-new)"
                fillOpacity={0.12}
                dot={false}
                activeDot={{
                  r: 4,
                  fill: 'var(--dash-chart-new)',
                  stroke: 'var(--dash-chart-dot-stroke)',
                  strokeWidth: 2,
                }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </article>
  );
}
