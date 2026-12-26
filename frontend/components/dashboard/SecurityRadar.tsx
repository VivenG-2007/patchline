'use client';

import React, { useSyncExternalStore } from 'react';
import {
  Radar,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  ResponsiveContainer,
} from 'recharts';

const emptySubscribe = () => () => {};
const getSnapshot = () => true;
const getServerSnapshot = () => false;

interface SecurityRadarProps {
  data?: { axis: string; value: number }[];
}

const EMPTY_RADAR = [
  { axis: 'Secrets', value: 0 },
  { axis: 'Injection', value: 0 },
  { axis: 'XSS', value: 0 },
  { axis: 'Crypto', value: 0 },
  { axis: 'Commands', value: 0 },
  { axis: 'Dependencies', value: 0 },
];

export default function SecurityRadar({ data }: SecurityRadarProps) {
  const mounted = useSyncExternalStore(emptySubscribe, getSnapshot, getServerSnapshot);
  const radarData = data && data.length > 0 ? data : EMPTY_RADAR;
  const allZero = radarData.every((d) => d.value === 0);
  const ariaLabel = `Security exposure radar chart: ${radarData
    .map((d) => `${d.axis} ${d.value}`)
    .join(', ')}`;

  return (
    <article className="bg-surface-container border border-outline rounded-lg p-gutter-lg flex flex-col justify-between gap-gutter-md h-full">
      <div className="flex flex-wrap items-start justify-between gap-gutter-sm">
        <div className="flex flex-col gap-1">
          <h2 className="font-title text-title-md text-on-surface">Security Exposure</h2>
          <p className="font-body text-body-md text-on-surface-variant">Attack surface by category</p>
        </div>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-accent shrink-0" aria-hidden="true" />
          <span className="font-label text-label-sm text-on-surface-variant">Exposure surface</span>
        </span>
      </div>

      {!mounted ? (
        <div className="h-56 rounded-lg skeleton-obsidian" />
      ) : (
        <div className="flex flex-col items-center gap-gutter-xs">
          <div className="h-56 w-full max-w-[340px]" role="img" aria-label={ariaLabel}>
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={radarData} cx="50%" cy="50%" outerRadius="70%">
                <PolarGrid stroke="var(--dash-radar-grid)" gridType="polygon" />
                <PolarAngleAxis
                  dataKey="axis"
                  tick={{
                    fontSize: 11,
                    fontFamily: 'var(--font-code)',
                    fill: 'var(--color-on-surface-variant)',
                  }}
                />
                <Radar
                  name="Exposure"
                  dataKey="value"
                  stroke="var(--dash-radar-stroke)"
                  strokeWidth={1.5}
                  fill="var(--dash-radar-fill)"
                  fillOpacity={1}
                  dot={
                    {
                      r: 2.5,
                      fill: 'var(--dash-radar-stroke)',
                      stroke: 'var(--dash-radar-stroke)',
                      strokeWidth: 0,
                    } as any
                  }
                  activeDot={{ r: 4, fill: 'var(--color-primary)' }}
                />
              </RadarChart>
            </ResponsiveContainer>
          </div>
          {allZero && (
            <p className="font-code text-code-sm text-empty-muted">
              No exposure detected across categories.
            </p>
          )}
        </div>
      )}
    </article>
  );
}
