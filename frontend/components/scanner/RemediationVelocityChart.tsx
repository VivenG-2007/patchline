'use client';

import React, { useMemo, useSyncExternalStore } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

export interface VelocityPoint {
  day: string;
  found: number;
  fixed: number;
  sortKey: string;
}

interface RemediationVelocityChartProps {
  data: VelocityPoint[];
  loading: boolean;
  windowLabel?: string;
}

const emptySubscribe = () => () => {};
const getSnapshot = () => true;
const getServerSnapshot = () => false;

function computeNiceScale(rawMax: number): { max: number; ticks: number[] } {
  if (rawMax <= 0) {
    return { max: 4, ticks: [0, 1, 2, 3, 4] };
  }
  const targetSteps = 4;
  const roughStep = rawMax / targetSteps;
  const magnitude = Math.pow(10, Math.floor(Math.log10(roughStep)));
  const normalized = roughStep / magnitude;
  let niceStep: number;
  if (normalized <= 1) niceStep = 1 * magnitude;
  else if (normalized <= 2) niceStep = 2 * magnitude;
  else if (normalized <= 2.5) niceStep = 2.5 * magnitude;
  else if (normalized <= 5) niceStep = 5 * magnitude;
  else niceStep = 10 * magnitude;

  niceStep = Math.max(1, Math.ceil(niceStep));
  const niceMax = Math.ceil(rawMax / niceStep) * niceStep;
  const ticks: number[] = [];
  for (let v = 0; v <= niceMax; v += niceStep) {
    ticks.push(v);
  }
  if (ticks[ticks.length - 1] !== niceMax) {
    ticks.push(niceMax);
  }
  return { max: niceMax, ticks };
}

function formatCompactTick(value: number): string {
  if (value >= 1_000_000) return `${+(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `${+(value / 1_000).toFixed(1)}k`;
  return String(value);
}

interface CustomBarShapeProps {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  fill?: string;
  value?: number;
  payload?: VelocityPoint;
  name?: string;
}

function FlatTopBarShape({ x = 0, y = 0, width = 0, height = 0, fill, value = 0, name }: CustomBarShapeProps) {
  // Zero value draws NO bar (no zero-height artifact)
  if (!value || value <= 0 || width <= 0) return null;

  // Minimum visible height of 2px for any non-zero value
  const minH = 2;
  const drawH = Math.max(minH, height);
  const drawY = height < minH ? y - (minH - height) : y;
  const r = Math.min(2, width / 2, drawH);

  const d = [
    `M ${x},${drawY + drawH}`,
    `L ${x},${drawY + r}`,
    `Q ${x},${drawY} ${x + r},${drawY}`,
    `L ${x + width - r},${drawY}`,
    `Q ${x + width},${drawY} ${x + width},${drawY + r}`,
    `L ${x + width},${drawY + drawH}`,
    'Z',
  ].join(' ');

  return (
    <path d={d} fill={fill}>
      <title>{`${name}: ${value}`}</title>
    </path>
  );
}

interface TooltipEntry {
  dataKey?: string;
  name?: string;
  value?: number;
  color?: string;
}

function VelocityTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: TooltipEntry[];
  label?: string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-surface-container-high border border-outline rounded-DEFAULT px-3 py-2 font-code text-code-sm text-on-surface shadow-lg">
      <div className="text-on-surface-variant mb-1">{label}</div>
      {payload.map((entry) => (
        <div key={String(entry.dataKey)} className="flex items-center gap-2 tabular-nums">
          <span
            className="w-2.5 h-2.5 rounded-sm shrink-0"
            style={{ backgroundColor: entry.color }}
            aria-hidden="true"
          />
          <span>
            {entry.name}: <strong className="text-on-surface">{entry.value ?? 0}</strong>
          </span>
        </div>
      ))}
    </div>
  );
}

function RemediationVelocityChartInner({
  data,
  loading,
  windowLabel = '14-day window',
}: RemediationVelocityChartProps) {
  const mounted = useSyncExternalStore(emptySubscribe, getSnapshot, getServerSnapshot);

  const reducedMotion = useMemo(() => {
    if (!mounted || typeof window === 'undefined') return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }, [mounted]);

  const { scale, totalFound, totalFixed, yAxisWidth } = useMemo(() => {
    let maxVal = 0;
    let foundSum = 0;
    let fixedSum = 0;
    for (const pt of data) {
      foundSum += pt.found;
      fixedSum += pt.fixed;
      if (pt.found > maxVal) maxVal = pt.found;
      if (pt.fixed > maxVal) maxVal = pt.fixed;
    }
    const computed = computeNiceScale(maxVal);
    const maxLabelLen = formatCompactTick(computed.max).length;
    const width = Math.max(36, maxLabelLen * 8 + 16);
    return {
      scale: computed,
      totalFound: foundSum,
      totalFixed: fixedSum,
      yAxisWidth: width,
    };
  }, [data]);

  const ariaLabel = `${totalFound} vulnerabilities found and ${totalFixed} patches verified over the last ${data.length || 14} active day${data.length === 1 ? '' : 's'}`;

  return (
    <section
      aria-labelledby="velocity-title"
      className="bg-surface-container border border-outline rounded-lg p-6 flex flex-col gap-gutter-md"
    >
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-gutter-sm">
        <div className="flex flex-col gap-gutter-xs">
          <h2 id="velocity-title" className="font-body text-title-md font-semibold text-on-surface">
            Remediation Velocity
          </h2>
          <p className="font-body text-body-md text-on-surface-variant">
            Findings detected vs. patches verified &amp; merged per day
          </p>
        </div>
        <span className="font-code text-code-sm text-muted-disabled shrink-0">{windowLabel}</span>
      </div>

      {/* Chart Body (fixed height prevents layout shift across loading/empty/loaded) */}
      {loading ? (
        <div className="h-[224px] w-full rounded-DEFAULT skeleton-obsidian" aria-label="Loading remediation velocity chart" />
      ) : data.length === 0 ? (
        <div className="h-[224px] w-full flex items-center justify-center text-center">
          <p className="font-body text-body-md text-on-surface-variant">
            No scans recorded in this window yet.
          </p>
        </div>
      ) : !mounted ? (
        <div className="h-[224px] w-full rounded-DEFAULT skeleton-obsidian" />
      ) : (
        <div className="overflow-x-auto pt-gutter-sm">
          <div className="min-w-[520px] md:min-w-0 flex flex-col gap-gutter-sm">
            <div className="h-[190px] w-full" role="img" aria-label={ariaLabel}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={data}
                  barGap={6}
                  margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
                >
                  <CartesianGrid
                    strokeDasharray="0"
                    stroke="var(--hist-chart-grid)"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="day"
                    stroke="var(--hist-muted-disabled)"
                    tick={{ fill: 'var(--hist-muted-disabled)', fontSize: 12, fontFamily: 'var(--font-code)' }}
                    tickLine={false}
                    axisLine={false}
                    interval="preserveStartEnd"
                    minTickGap={24}
                  />
                  <YAxis
                    domain={[0, scale.max]}
                    ticks={scale.ticks}
                    tickFormatter={formatCompactTick}
                    stroke="var(--hist-muted-disabled)"
                    tick={{ fill: 'var(--hist-muted-disabled)', fontSize: 12, fontFamily: 'var(--font-code)' }}
                    tickLine={false}
                    axisLine={false}
                    width={yAxisWidth}
                    allowDecimals={false}
                  />
                  <Tooltip
                    cursor={{ fill: 'var(--color-primary-container)', fillOpacity: 0.25 }}
                    content={<VelocityTooltip />}
                  />
                  <Bar
                    dataKey="found"
                    name="Vulnerabilities Found"
                    fill="var(--color-primary)"
                    maxBarSize={56}
                    isAnimationActive={!reducedMotion}
                    shape={<FlatTopBarShape name="Vulnerabilities Found" />}
                  />
                  <Bar
                    dataKey="fixed"
                    name="Patches Verified"
                    fill="var(--dash-chart-resolved)"
                    maxBarSize={56}
                    isAnimationActive={!reducedMotion}
                    shape={<FlatTopBarShape name="Patches Verified" />}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* Centered Legend */}
            <div className="flex flex-wrap items-center justify-center gap-gutter-lg pt-gutter-xs">
              <div className="flex items-center gap-gutter-xs">
                <span
                  className="w-3 h-3 rounded-sm shrink-0"
                  style={{ backgroundColor: 'var(--dash-chart-resolved)' }}
                  aria-hidden="true"
                />
                <span className="font-code text-code-sm text-on-surface-variant">Patches Verified</span>
              </div>
              <div className="flex items-center gap-gutter-xs">
                <span className="w-3 h-3 rounded-sm bg-primary shrink-0" aria-hidden="true" />
                <span className="font-code text-code-sm text-on-surface-variant">Vulnerabilities Found</span>
              </div>
            </div>

            {/* Accessible screen-reader data table */}
            <table className="sr-only">
              <caption>Remediation velocity per day</caption>
              <thead>
                <tr>
                  <th scope="col">Day</th>
                  <th scope="col">Vulnerabilities Found</th>
                  <th scope="col">Patches Verified</th>
                </tr>
              </thead>
              <tbody>
                {data.map((row) => (
                  <tr key={row.sortKey}>
                    <td>{row.day}</td>
                    <td>{row.found}</td>
                    <td>{row.fixed}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}

const RemediationVelocityChart = React.memo(RemediationVelocityChartInner);
export default RemediationVelocityChart;
