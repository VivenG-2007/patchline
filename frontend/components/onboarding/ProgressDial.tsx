'use client';

import { useEffect, useRef } from 'react';

const R = 80;
const SWEEP = 320;
const START_ANGLE = 90 + (360 - SWEEP) / 2; // 110°
const END_ANGLE = START_ANGLE + SWEEP; // 430°
const TICK_STEPS = 40;
const COMET_SEGMENTS = 12;
const TAU_MS = 250; // ~250ms exponential easing time constant

function pointAt(deg: number): [number, number] {
  const a = (deg * Math.PI) / 180;
  return [100 + Math.cos(a) * R, 100 + Math.sin(a) * R];
}

function arcPath(a0: number, a1: number): string {
  const [x0, y0] = pointAt(a0);
  const [x1, y1] = pointAt(a1);
  return `M ${x0.toFixed(3)} ${y0.toFixed(3)} A ${R} ${R} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1.toFixed(3)} ${y1.toFixed(3)}`;
}

const TRACK_PATH = arcPath(START_ANGLE, END_ANGLE);

const TICKS = Array.from({ length: TICK_STEPS + 1 }, (_, i) => {
  const major = i % 5 === 0;
  return {
    i,
    major,
    angle: START_ANGLE + (SWEEP * i) / TICK_STEPS,
    x1: major ? 159 : 163,
    x2: 166,
    strokeWidth: major ? 1.6 : 1,
    opacity: major ? 0.48 : 0.21,
  };
});

export interface ProgressDialProps {
  value: number;
  label?: string;
}

export default function ProgressDial({
  value,
  label = 'Account setup progress',
}: ProgressDialProps) {
  const clamped = Math.min(100, Math.max(0, Number.isFinite(value) ? value : 0));
  const roundedAria = Math.round(clamped);

  const litRef = useRef<SVGPathElement | null>(null);
  const headRef = useRef<SVGGElement | null>(null);
  const cometRefs = useRef<Array<SVGPathElement | null>>([]);
  const numberRef = useRef<HTMLSpanElement | null>(null);

  const targetRef = useRef(clamped);
  const displayedRef = useRef(clamped);
  const activityRef = useRef(0);
  const rafRef = useRef<number | null>(null);
  const lastRef = useRef<number | null>(null);
  const wakeRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const prevTarget = targetRef.current;
    targetRef.current = clamped;
    const jump = Math.abs(clamped - prevTarget);
    if (jump > 0.1) {
      activityRef.current = Math.min(1, activityRef.current + jump / 16);
    }
    wakeRef.current?.();
  }, [clamped]);

  useEffect(() => {
    const mediaQuery = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    let reduced = mediaQuery?.matches ?? false;
    let disposed = false;

    const paint = (pct: number, cometSpanDeg: number) => {
      const f = Math.min(1, Math.max(0, pct / 100));
      const ang = START_ANGLE + f * SWEEP;

      if (litRef.current) {
        litRef.current.setAttribute('d', f > 0.0005 ? arcPath(START_ANGLE, ang) : '');
      }

      if (headRef.current) {
        const [kx, ky] = pointAt(ang);
        headRef.current.setAttribute('transform', `translate(${kx.toFixed(3)} ${ky.toFixed(3)})`);
      }

      if (numberRef.current) {
        numberRef.current.textContent = String(Math.round(pct));
      }

      const seg = cometSpanDeg / COMET_SEGMENTS;
      for (let j = 0; j < COMET_SEGMENTS; j++) {
        const el = cometRefs.current[j];
        if (!el) continue;
        if (reduced || f <= 0.02 || cometSpanDeg < 0.5) {
          el.setAttribute('d', '');
          el.setAttribute('opacity', '0');
          continue;
        }
        const a0 = Math.max(START_ANGLE, ang - (j + 1) * seg);
        const a1 = Math.min(END_ANGLE, ang - j * seg);
        if (a1 - a0 < 0.05) {
          el.setAttribute('d', '');
          el.setAttribute('opacity', '0');
          continue;
        }
        const w = 1 - j / COMET_SEGMENTS;
        el.setAttribute('d', arcPath(a0, a1));
        el.setAttribute('stroke-width', (5 + 8 * w).toFixed(2));
        el.setAttribute('opacity', (w * 0.52).toFixed(3));
      }
    };

    const tick = (now: number) => {
      rafRef.current = null;
      if (disposed || document.hidden) return;

      const dtMs = lastRef.current !== null ? Math.min(50, Math.max(0, now - lastRef.current)) : 16;
      lastRef.current = now;

      const target = targetRef.current;

      if (reduced) {
        displayedRef.current = target;
        activityRef.current = 0;
        paint(target, 0);
        return;
      }

      const current = displayedRef.current;
      const diff = target - current;
      const alpha = 1 - Math.exp(-dtMs / TAU_MS);
      const next = Math.abs(diff) < 0.04 ? target : current + diff * alpha;
      const speed = dtMs > 0 ? Math.abs(next - current) / (dtMs / 1000) : 0;

      displayedRef.current = next;

      // Scale comet tail with velocity and jump flare; settle to short static tail at 100%
      const velNorm = Math.min(1, speed / 38);
      activityRef.current = Math.max(velNorm, activityRef.current * Math.exp(-dtMs / 320));
      const f = Math.min(1, Math.max(0, next / 100));
      const maxDesignSpan = Math.min(54, f * SWEEP * 0.45);
      const targetStaticSpan = target >= 100 && Math.abs(target - next) < 0.25 ? Math.min(28, maxDesignSpan) : 0;
      const cometSpan = Math.max(targetStaticSpan, maxDesignSpan * activityRef.current);

      paint(next, cometSpan);

      const settled = Math.abs(target - next) < 0.04 && (activityRef.current < 0.015 || target >= 100 && Math.abs(cometSpan - targetStaticSpan) < 0.2);
      if (!settled) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        displayedRef.current = target;
        activityRef.current = 0;
        paint(target, target >= 100 ? Math.min(28, Math.min(54, SWEEP * 0.45)) : 0);
        lastRef.current = null;
      }
    };

    const wake = () => {
      if (disposed || document.hidden || rafRef.current !== null) return;
      if (reduced) {
        displayedRef.current = targetRef.current;
        activityRef.current = 0;
        paint(targetRef.current, 0);
        return;
      }
      lastRef.current = null;
      rafRef.current = requestAnimationFrame(tick);
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        if (rafRef.current !== null) {
          cancelAnimationFrame(rafRef.current);
          rafRef.current = null;
        }
        lastRef.current = null;
      } else {
        wake();
      }
    };

    const onMotionChange = (event: MediaQueryListEvent) => {
      reduced = event.matches;
      if (reduced) {
        if (rafRef.current !== null) {
          cancelAnimationFrame(rafRef.current);
          rafRef.current = null;
        }
        displayedRef.current = targetRef.current;
        activityRef.current = 0;
        paint(targetRef.current, 0);
      } else {
        wake();
      }
    };

    wakeRef.current = wake;
    document.addEventListener('visibilitychange', onVisibilityChange, { passive: true });
    mediaQuery?.addEventListener('change', onMotionChange);

    // Paint initial value immediately so SSR/hydration & mid-way refreshes never flash 0%
    const initialF = Math.min(1, Math.max(0, displayedRef.current / 100));
    paint(displayedRef.current, !reduced && initialF >= 1 ? Math.min(28, Math.min(54, SWEEP * 0.45)) : 0);
    if (!reduced && Math.abs(targetRef.current - displayedRef.current) > 0.04) {
      wake();
    }

    return () => {
      disposed = true;
      wakeRef.current = null;
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      document.removeEventListener('visibilitychange', onVisibilityChange);
      mediaQuery?.removeEventListener('change', onMotionChange);
    };
  }, []);

  const initialF = Math.min(1, Math.max(0, clamped / 100));
  const initialAng = START_ANGLE + initialF * SWEEP;
  const [initKx, initKy] = pointAt(initialAng);
  const initialLitPath = initialF > 0.0005 ? arcPath(START_ANGLE, initialAng) : '';

  return (
    <div
      className="relative flex items-center justify-center w-[160px] h-[160px] md:w-[200px] md:h-[200px] select-none pointer-events-none"
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={roundedAria}
      aria-valuetext={`${roundedAria}%`}
    >
      {/* Soft radial glow behind dial */}
      <div aria-hidden="true" className="setup-dial-glow pointer-events-none absolute -inset-4 rounded-full" />

      <svg className="relative block w-full h-full" viewBox="0 0 200 200" aria-hidden="true">
        {/* Outer ring ticks */}
        <g stroke="var(--dial-tick-color)" strokeLinecap="round">
          {TICKS.map((t) => (
            <line
              key={t.i}
              transform={`rotate(${t.angle} 100 100)`}
              x1={t.x1}
              x2={t.x2}
              y1="100"
              y2="100"
              strokeWidth={t.strokeWidth}
              opacity={t.opacity}
            />
          ))}
        </g>

        {/* Background track arc */}
        <path
          d={TRACK_PATH}
          fill="none"
          stroke="var(--dial-track-color)"
          strokeOpacity="var(--dial-track-opacity)"
          strokeWidth="5"
          strokeLinecap="round"
        />

        {/* 12-segment tapered comet tail behind leading knob */}
        <g fill="none" stroke="var(--dial-comet-color)" strokeLinecap="round">
          {Array.from({ length: COMET_SEGMENTS }, (_, j) => (
            <path
              key={j}
              ref={(el) => {
                cometRefs.current[j] = el;
              }}
              d=""
              opacity="0"
            />
          ))}
        </g>

        {/* Active progress arc */}
        <path
          ref={litRef}
          d={initialLitPath}
          fill="none"
          stroke="var(--dial-lit-color)"
          strokeWidth="5"
          strokeLinecap="round"
        />

        {/* Leading knob with soft halo and optional light-mode white ring */}
        <g ref={headRef} transform={`translate(${initKx.toFixed(3)} ${initKy.toFixed(3)})`}>
          <circle r="15" fill="var(--dial-halo-color)" fillOpacity="var(--dial-halo-opacity)" />
          <circle
            r="8.5"
            fill="var(--dial-knob-color)"
            stroke="var(--dial-knob-ring)"
            strokeWidth="var(--dial-knob-ring-width)"
          />
        </g>
      </svg>

      {/* Center Percentage */}
      <div className="pointer-events-none absolute inset-0 grid place-items-center" aria-hidden="true">
        <span className="inline-flex items-baseline gap-0.5 leading-none font-medium tracking-tighter tabular-nums text-[30px] md:text-[38px] text-on-surface">
          <span ref={numberRef} data-design-text-token="headline-lg">
            {roundedAria}
          </span>
          <span className="text-[0.45em] tracking-tight text-on-surface-variant" data-design-text-token="label-md">
            %
          </span>
        </span>
      </div>
    </div>
  );
}
