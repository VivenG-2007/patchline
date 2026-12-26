'use client';

import React, { useEffect, useRef } from 'react';

interface DashboardMetricsProps {
  kpis: {
    connectedRepos: { value: number; deltaLabel?: string | null };
    openFindings: { value: number };
    criticalIssues: { value: number };
    aiFixesApplied: { value: number; windowLabel?: string | null };
  };
  severityBreakdown: { critical: number; high: number; medium: number };
  activePipelineCount?: number;
  clearanceRate?: number;
  averageFixTime?: string;
  daemonHealthy?: boolean;
}

function AnimatedNumber({ value }: { value: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      el.textContent = String(value);
      return;
    }

    const start = 0;
    const end = value;
    const dur = 800;
    const startTime = performance.now();
    let rafId = 0;

    function step(now: number) {
      const pct = Math.min((now - startTime) / dur, 1);
      const eased = 1 - Math.pow(1 - pct, 3);
      if (ref.current) ref.current.textContent = String(Math.round(start + (end - start) * eased));
      if (pct < 1) rafId = requestAnimationFrame(step);
    }
    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [value]);
  return (
    <span ref={ref} className="count-up tabular-nums">
      {value}
    </span>
  );
}

export default function DashboardMetrics({
  kpis,
  severityBreakdown,
  activePipelineCount = 1,
  clearanceRate = 96.2,
  averageFixTime = '1.4 min',
  daemonHealthy = true,
}: DashboardMetricsProps) {
  const cards = [
    {
      label: 'REPOSITORIES',
      value: kpis.connectedRepos.value,
      unit: 'connected',
      icon: 'monitoring',
      iconWrapClass: 'bg-surface-container-high border border-outline text-accent',
      sub: (
        <span
          className="font-label text-label-md tabular-nums"
          style={{ color: clearanceRate > 0 ? 'var(--dash-ok-text)' : 'var(--color-on-surface-variant)' }}
        >
          ↑ {clearanceRate}% clearance
        </span>
      ),
      stagger: 'stagger-1',
    },
    {
      label: 'ACTIVE PIPELINES',
      value: activePipelineCount,
      unit: 'live',
      icon: 'show_chart',
      iconWrapClass: 'bg-surface-container-high border border-outline text-accent',
      sub: daemonHealthy ? (
        <span className="inline-flex items-center gap-gutter-xs">
          <span
            className="w-2 h-2 rounded-full shrink-0 pulse-dot"
            style={{ backgroundColor: 'var(--dash-ok-dot)' }}
            aria-hidden="true"
          />
          <span className="font-label text-label-md" style={{ color: 'var(--dash-ok-text)' }}>
            Daemon Healthy
          </span>
        </span>
      ) : (
        <span className="inline-flex items-center gap-gutter-xs">
          <span
            className="w-2 h-2 rounded-full shrink-0"
            style={{ backgroundColor: 'var(--dash-crit-dot)' }}
            aria-hidden="true"
          />
          <span className="font-label text-label-md" style={{ color: 'var(--dash-crit-text)' }}>
            Daemon Unhealthy
          </span>
        </span>
      ),
      stagger: 'stagger-2',
    },
    {
      label: 'VULNERABILITIES',
      value: kpis.openFindings.value,
      unit: 'open',
      icon: 'gpp_maybe',
      iconWrapClass: 'bg-error-container border border-error/30 text-error',
      sub: (
        <div className="flex flex-wrap items-center gap-gutter-sm">
          <span className="inline-flex items-center gap-1">
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: 'var(--dash-crit-dot)' }}
              aria-hidden="true"
            />
            <span className="font-label text-label-md tabular-nums" style={{ color: 'var(--dash-crit-text)' }}>
              {severityBreakdown.critical} Crit
            </span>
          </span>
          <span className="inline-flex items-center gap-1">
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: 'var(--dash-high-dot)' }}
              aria-hidden="true"
            />
            <span className="font-label text-label-md tabular-nums" style={{ color: 'var(--dash-high-text)' }}>
              {severityBreakdown.high} High
            </span>
          </span>
          <span className="inline-flex items-center gap-1">
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: 'var(--dash-med-dot)' }}
              aria-hidden="true"
            />
            <span className="font-label text-label-md tabular-nums" style={{ color: 'var(--dash-med-text)' }}>
              {severityBreakdown.medium} Med
            </span>
          </span>
        </div>
      ),
      stagger: 'stagger-3',
    },
    {
      label: 'AI FIXES SHIPPED',
      value: kpis.aiFixesApplied.value,
      unit: 'PRs',
      icon: 'auto_awesome',
      iconWrapClass: 'bg-surface-container-high border border-outline text-accent',
      sub: (
        <span className="inline-flex items-center gap-gutter-xs">
          <span className="w-2 h-2 rounded-full bg-accent shrink-0" aria-hidden="true" />
          <span className="font-label text-label-md text-accent tabular-nums">
            {kpis.aiFixesApplied.windowLabel ?? `avg ${averageFixTime}`}
          </span>
        </span>
      ),
      stagger: 'stagger-4',
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md items-stretch">
      {cards.map(({ label, value, unit, icon, iconWrapClass, sub, stagger }) => (
        <article
          key={label}
          className={`bg-surface-container border border-outline rounded-lg p-gutter-lg flex flex-col justify-between gap-gutter-md h-full group animate-fade-rise-in ${stagger}`}
        >
          <div className="flex items-center justify-between gap-gutter-sm">
            <span className="font-label text-label-sm uppercase text-on-surface-variant">{label}</span>
            <span
              className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform ${iconWrapClass}`}
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                {icon}
              </span>
            </span>
          </div>

          <div className="flex items-baseline gap-gutter-sm min-w-0 flex-wrap">
            <span className="font-headline text-headline-lg text-on-surface tabular-nums leading-none">
              <AnimatedNumber value={value} />
            </span>
            <span className="font-body text-body-md text-on-surface-variant">{unit}</span>
          </div>

          <div className="pt-gutter-sm border-t border-outline-variant flex items-center gap-gutter-xs">
            {sub}
          </div>
        </article>
      ))}
    </div>
  );
}
