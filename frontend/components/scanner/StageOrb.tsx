'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import { useTheme } from '@/context/ThemeContext';

export type OrbStatus = 'pending' | 'active' | 'done' | 'failed';

interface StageOrbProps {
  status: OrbStatus;
  /** 0..1 fill level (used for active; done targets 1, pending targets 0) */
  fill: number;
  seed: number;
  stageNumber: number;
}

interface Particle {
  x: number;
  y: number;
  size: number;
  alpha: number;
  isLight: boolean;
}

const LOGICAL_SIZE = 192;
const PARTICLE_COUNT = 420;
const FAILED_PARTICLE_COUNT = 72;
const TWEEN_DURATION_MS = 900;

function createSeededRandom(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function generateParticles(seed: number): Particle[] {
  const rand = createSeededRandom(seed);
  const cx = LOGICAL_SIZE / 2;
  const cy = LOGICAL_SIZE / 2;
  const r = LOGICAL_SIZE * 0.46;
  const particles: Particle[] = [];

  for (let i = 0; i < PARTICLE_COUNT; i++) {
    const angle = rand() * Math.PI * 2;
    const radFrac = rand() < 0.28 ? 0.76 + rand() * 0.21 : Math.sqrt(rand()) * 0.95;
    const x = cx + Math.cos(angle) * r * radFrac;
    const y = cy + Math.sin(angle) * r * radFrac;
    const size = rand() < 0.2 ? 1.5 : 0.95;
    const alpha = 0.38 + rand() * 0.62;
    const isLight = rand() < 0.34;
    particles.push({ x, y, size, alpha, isLight });
  }

  // Sort bottom-first (descending y) so raising fill reveals particles bottom to top
  particles.sort((a, b) => b.y - a.y);
  return particles;
}

function readTokenPair(el: HTMLElement, status: OrbStatus): { c1: string; c2: string } {
  const style = getComputedStyle(el);
  if (status === 'done') {
    return {
      c1: style.getPropertyValue('--orb-done-particle-1').trim() || '61, 220, 151',
      c2: style.getPropertyValue('--orb-done-particle-2').trim() || '168, 240, 207',
    };
  }
  if (status === 'failed') {
    return {
      c1: style.getPropertyValue('--orb-failed-particle-1').trim() || '255, 90, 110',
      c2: style.getPropertyValue('--orb-failed-particle-2').trim() || '255, 163, 175',
    };
  }
  return {
    c1: style.getPropertyValue('--orb-active-particle-1').trim() || '108, 140, 255',
    c2: style.getPropertyValue('--orb-active-particle-2').trim() || '169, 189, 255',
  };
}

function drawOrbCanvas(
  canvas: HTMLCanvasElement,
  particles: Particle[],
  status: OrbStatus,
  fillLevel: number
) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const targetDim = Math.round(LOGICAL_SIZE * dpr);
  if (canvas.width !== targetDim || canvas.height !== targetDim) {
    canvas.width = targetDim;
    canvas.height = targetDim;
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.save();
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, LOGICAL_SIZE, LOGICAL_SIZE);

  if (status === 'pending' || fillLevel <= 0) {
    ctx.restore();
    return;
  }

  const cx = LOGICAL_SIZE / 2;
  const cy = LOGICAL_SIZE / 2;
  const r = LOGICAL_SIZE * 0.46;
  const { c1, c2 } = readTokenPair(canvas, status);

  const clampedFill = Math.max(0, Math.min(1, fillLevel));
  const fillTopY = cy + r - 2 * r * clampedFill;

  // Clip to circular orb interior
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();

  // Volumetric radial base scaled by current fill height
  const grad = ctx.createRadialGradient(cx, cy + r * 0.25, r * 0.1, cx, cy, r);
  grad.addColorStop(0, `rgba(${c1}, ${(0.22 * clampedFill).toFixed(3)})`);
  grad.addColorStop(0.75, `rgba(${c1}, ${(0.08 * clampedFill).toFixed(3)})`);
  grad.addColorStop(1, `rgba(${c1}, ${(0.3 * clampedFill).toFixed(3)})`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, fillTopY, LOGICAL_SIZE, LOGICAL_SIZE - fillTopY);

  // Draw bottom-up particles below fillTopY
  const limit = status === 'failed' ? Math.min(FAILED_PARTICLE_COUNT, particles.length) : particles.length;
  for (let i = 0; i < limit; i++) {
    const p = particles[i];
    if (p.y < fillTopY) break;
    ctx.fillStyle = p.isLight
      ? `rgba(${c2}, ${p.alpha.toFixed(2)})`
      : `rgba(${c1}, ${p.alpha.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function StageOrbInner({ status, fill, seed, stageNumber }: StageOrbProps) {
  const { resolvedTheme } = useTheme();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const currentFillRef = useRef<number>(status === 'done' ? 1 : status === 'pending' ? 0 : fill);
  const prevStatusRef = useRef<OrbStatus>(status);
  const rafRef = useRef<number | null>(null);

  const particles = useMemo(() => generateParticles(seed), [seed]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    const targetFill =
      status === 'done'
        ? 1
        : status === 'pending'
          ? 0
          : status === 'failed'
            ? 0.45
            : Math.max(0.15, Math.min(0.95, fill));

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const transitioningToDone = prevStatusRef.current !== 'done' && status === 'done';
    prevStatusRef.current = status;

    if (transitioningToDone && !reducedMotion && currentFillRef.current < 1) {
      const startFill = currentFillRef.current;
      const startTime = performance.now();

      const tick = (now: number) => {
        const elapsed = now - startTime;
        const progress = Math.min(1, elapsed / TWEEN_DURATION_MS);
        const eased = 1 - Math.pow(1 - progress, 3);
        const nextFill = startFill + (1 - startFill) * eased;
        currentFillRef.current = nextFill;
        drawOrbCanvas(canvas, particles, status, nextFill);

        if (progress < 1) {
          rafRef.current = requestAnimationFrame(tick);
        } else {
          rafRef.current = null;
        }
      };

      rafRef.current = requestAnimationFrame(tick);
    } else {
      currentFillRef.current = targetFill;
      drawOrbCanvas(canvas, particles, status, targetFill);
    }

    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [status, fill, particles, resolvedTheme]);

  const orbClass =
    status === 'done'
      ? 'orb-done'
      : status === 'active'
        ? 'orb-active'
        : status === 'failed'
          ? 'orb-failed'
          : 'orb-pending';

  return (
    <span
      className={`relative w-[72px] h-[72px] md:w-20 md:h-20 lg:w-24 lg:h-24 rounded-full flex items-center justify-center shrink-0 overflow-hidden ${orbClass}`}
    >
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="absolute inset-0 w-full h-full pointer-events-none"
      />
      {status === 'done' ? (
        <span
          className="material-symbols-outlined text-[24px] lg:text-[28px] relative z-10"
          aria-hidden="true"
        >
          check
        </span>
      ) : status === 'failed' ? (
        <span
          className="material-symbols-outlined text-[24px] lg:text-[28px] relative z-10"
          aria-hidden="true"
        >
          close
        </span>
      ) : status === 'active' ? (
        <span className="relative z-10 flex items-center justify-center font-label text-title-md font-semibold">
          {stageNumber}
        </span>
      ) : (
        <span className="relative z-10 font-label text-title-md font-medium">
          {stageNumber}
        </span>
      )}
    </span>
  );
}

const StageOrb = React.memo(StageOrbInner);
export default StageOrb;
