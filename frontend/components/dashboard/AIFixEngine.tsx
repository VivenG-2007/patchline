'use client';

import React, { useEffect, useRef } from 'react';

interface AIFixEngineProps {
  data?: {
    fixesGenerated?: number;
    fixesVerified?: number;
    prsCreated?: number;
    verificationRate?: number;
    featherlessCount?: number;
    fallbackCount?: number;
    fallbackModel?: string;
  };
  fixesGenerated?: number;
  fixesVerified?: number;
  prsCreated?: number;
}

function AnimatedNumber({ value, duration = 900 }: { value: number; duration?: number }) {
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

    const startTime = performance.now();
    let rafId = 0;

    function step(now: number) {
      const pct = Math.min((now - startTime) / duration, 1);
      const eased = 1 - Math.pow(1 - pct, 3);
      if (ref.current) ref.current.textContent = String(Math.round(value * eased));
      if (pct < 1) rafId = requestAnimationFrame(step);
    }
    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [value, duration]);
  return (
    <span ref={ref} className="count-up tabular-nums">
      {value}
    </span>
  );
}

export default function AIFixEngine({
  data,
  fixesGenerated: fgProp,
  fixesVerified: fvProp,
  prsCreated: prProp,
}: AIFixEngineProps) {
  const fixesGenerated = data?.fixesGenerated ?? fgProp ?? 0;
  const fixesVerified = data?.fixesVerified ?? fvProp ?? 0;
  const prsCreated = data?.prsCreated ?? prProp ?? 0;

  const rawRate =
    data?.verificationRate ??
    (fixesGenerated > 0 ? Math.round((fixesVerified / fixesGenerated) * 100) : 0);
  const verificationRate = Number.isFinite(rawRate) ? Math.min(100, Math.max(0, rawRate)) : 0;

  const radius = 46;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (circumference * verificationRate) / 100;

  const hasProviderMeta =
    typeof data?.featherlessCount === 'number' || typeof data?.fallbackCount === 'number';

  return (
    <article className="bg-surface-container border border-primary rounded-lg p-gutter-lg flex flex-col justify-between gap-gutter-md h-full">
      {/* Header */}
      <div className="flex items-center gap-gutter-sm">
        <span className="w-9 h-9 rounded-DEFAULT bg-surface-container-high border border-primary/50 flex items-center justify-center text-accent shrink-0">
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
            auto_awesome
          </span>
        </span>
        <div className="flex flex-col">
          <h2 className="font-title text-title-md text-on-surface">AI Fix Engine</h2>
          <p className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-accent shrink-0" aria-hidden="true" />
            <span className="font-label text-label-sm text-accent">PatchLine Intelligence Telemetry</span>
          </p>
        </div>
      </div>

      {/* Ring + 3 Stat Rows */}
      <div className="flex flex-col sm:flex-row items-center gap-gutter-lg">
        <div className="relative w-28 h-28 shrink-0 flex items-center justify-center">
          <svg
            viewBox="0 0 112 112"
            className="w-full h-full -rotate-90"
            role="img"
            aria-label={`${verificationRate}% Verified`}
          >
            <circle cx="56" cy="56" r={radius} fill="none" stroke="var(--dash-ring-track)" strokeWidth="10" />
            <circle
              cx="56"
              cy="56"
              r={radius}
              fill="none"
              stroke="var(--color-primary)"
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              style={{ transition: 'stroke-dashoffset 1.2s cubic-bezier(0.4,0,0.2,1)' }}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="font-headline text-title-md text-on-surface tabular-nums leading-none">
              {verificationRate}%
            </span>
            <span className="font-code text-code-sm text-on-surface-variant mt-1">Verified</span>
          </div>
        </div>

        <div className="flex-1 w-full flex flex-col gap-gutter-sm">
          <div className="flex items-center justify-between gap-gutter-sm">
            <span className="font-body text-body-md text-on-surface-variant">Fixes Generated</span>
            <span className="font-label text-label-lg text-accent tabular-nums">
              <AnimatedNumber value={fixesGenerated} />
            </span>
          </div>
          <div className="flex items-center justify-between gap-gutter-sm">
            <span className="font-body text-body-md text-on-surface-variant">Successfully Verified</span>
            <span className="font-label text-label-lg tabular-nums" style={{ color: 'var(--dash-ok-text)' }}>
              <AnimatedNumber value={fixesVerified} />
            </span>
          </div>
          <div className="flex items-center justify-between gap-gutter-sm">
            <span className="font-body text-body-md text-on-surface-variant">PRs Created</span>
            <span className="font-label text-label-lg text-accent tabular-nums">
              <AnimatedNumber value={prsCreated} />
            </span>
          </div>
        </div>
      </div>

      {/* Verification Rate Bar */}
      <div className="flex flex-col gap-gutter-xs">
        <div className="flex items-center justify-between">
          <span className="font-label text-label-md text-on-surface-variant">Verification Rate</span>
          <span className="font-label text-label-md text-accent tabular-nums">{verificationRate}%</span>
        </div>
        <div className="w-full h-1.5 bg-surface-container-high rounded-full overflow-hidden">
          <div
            className="h-full bg-primary rounded-full transition-all duration-1000"
            style={{ width: `${verificationRate}%` }}
          />
        </div>
      </div>

      {/* Optional Footer Row — rendered ONLY when real provider metadata is present */}
      {hasProviderMeta && (
        <div className="pt-gutter-sm border-t border-outline-variant flex flex-wrap items-center justify-between gap-gutter-sm">
          {typeof data?.featherlessCount === 'number' && (
            <span className="inline-flex items-center gap-1.5 text-on-surface-variant">
              <span className="material-symbols-outlined text-body-md text-accent" aria-hidden="true">
                auto_awesome
              </span>
              <span className="font-label text-label-md tabular-nums">
                Featherless <strong className="text-on-surface">{data.featherlessCount}</strong>
              </span>
            </span>
          )}
          {typeof data?.fallbackCount === 'number' && (
            <span className="inline-flex items-center gap-1.5" style={{ color: 'var(--dash-med-text)' }}>
              <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                swap_horiz
              </span>
              <span className="font-label text-label-md tabular-nums">
                Fallback {data.fallbackCount}
                {data.fallbackModel ? ` (${data.fallbackModel})` : ''}
              </span>
            </span>
          )}
        </div>
      )}
    </article>
  );
}
