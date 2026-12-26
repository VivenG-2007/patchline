'use client';

import React, { useEffect, useRef } from 'react';
import Link from 'next/link';
import { useTheme } from '@/context/ThemeContext';

const BLEED = 48;
const LAP = 0.9;
const TAU = Math.PI * 2;
const WHITE: [number, number, number] = [255, 255, 255];

type Rgb = [number, number, number];
type StartCorner = 'top-right' | 'bottom-left';

interface Segment {
  length: number;
  x: number;
  y: number;
  dx: number;
  dy: number;
  angle: number | null;
}

interface Shape {
  r: number;
  segments: Segment[];
  total: number;
}

interface Point {
  x: number;
  y: number;
  nx: number;
  ny: number;
}

interface Pulse {
  origin: number;
  age: number;
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const wrap = (value: number, total: number) => ((value % total) + total) % total;
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (2 - 2 * t) ** 3 / 2);
const mix = (a: Rgb, b: Rgb, t: number): Rgb => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];
const rgba = (rgb: Rgb, alpha: number) =>
  `rgba(${Math.round(rgb[0])}, ${Math.round(rgb[1])}, ${Math.round(rgb[2])}, ${clamp(alpha, 0, 1).toFixed(3)})`;

function resolveCssColor(element: HTMLElement, raw: string): string {
  const trimmed = raw.trim();
  const varMatch = trimmed.match(/^var\(\s*(--[^,\s)]+)\s*(?:,\s*([^)]+))?\)$/);
  if (varMatch) {
    const resolved = getComputedStyle(element).getPropertyValue(varMatch[1]).trim();
    if (resolved) return resolved;
    if (varMatch[2]) return varMatch[2].trim();
  }
  return trimmed;
}

function createColorParser() {
  let ctx: CanvasRenderingContext2D | null = null;
  return (element: HTMLElement, rawColor: string): Rgb => {
    const color = resolveCssColor(element, rawColor);
    if (!ctx) ctx = document.createElement('canvas').getContext('2d');
    if (!ctx) return WHITE;
    ctx.fillStyle = 'rgb(0, 0, 0)';
    ctx.fillStyle = color;
    const value = String(ctx.fillStyle);
    if (value.startsWith('#')) {
      const hex = parseInt(value.slice(1, 7), 16);
      return [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
    }
    const parts = value.match(/[\d.]+/g)?.map(Number) ?? WHITE;
    return [parts[0] ?? 255, parts[1] ?? 255, parts[2] ?? 255];
  };
}

function outline(width: number, height: number, radius: number): Shape {
  const r = Math.max(0, Math.min(radius, width / 2, height / 2));
  const arc = (Math.PI * r) / 2;
  const across = Math.max(0, width - 2 * r);
  const down = Math.max(0, height - 2 * r);
  const segments: Segment[] = [
    { length: across, x: r, y: 0, dx: 1, dy: 0, angle: null },
    { length: arc, x: width - r, y: r, dx: 0, dy: 0, angle: -Math.PI / 2 },
    { length: down, x: width, y: r, dx: 0, dy: 1, angle: null },
    { length: arc, x: width - r, y: height - r, dx: 0, dy: 0, angle: 0 },
    { length: across, x: width - r, y: height, dx: -1, dy: 0, angle: null },
    { length: arc, x: r, y: height - r, dx: 0, dy: 0, angle: Math.PI / 2 },
    { length: down, x: 0, y: height - r, dx: 0, dy: -1, angle: null },
    { length: arc, x: r, y: r, dx: 0, dy: 0, angle: Math.PI },
  ];
  return {
    r,
    segments,
    total: Math.max(
      1,
      segments.reduce((sum, segment) => sum + segment.length, 0)
    ),
  };
}

function pointAt(shape: Shape, distance: number, point: Point): Point {
  let s = wrap(distance, shape.total);
  for (const segment of shape.segments) {
    if (segment.length > 0 && s <= segment.length) {
      if (segment.angle === null) {
        point.x = segment.x + segment.dx * s;
        point.y = segment.y + segment.dy * s;
        point.nx = segment.dy;
        point.ny = -segment.dx;
      } else {
        const angle = segment.angle + s / shape.r;
        point.nx = Math.cos(angle);
        point.ny = Math.sin(angle);
        point.x = segment.x + point.nx * shape.r;
        point.y = segment.y + point.ny * shape.r;
      }
      return point;
    }
    s -= segment.length;
  }
  return point;
}

function project(shape: Shape, px: number, py: number): number {
  let best = Infinity;
  let found = 0;
  let offset = 0;
  shape.segments.forEach((segment) => {
    if (segment.length > 0) {
      let s = 0;
      let x = 0;
      let y = 0;
      if (segment.angle === null) {
        s = clamp((px - segment.x) * segment.dx + (py - segment.y) * segment.dy, 0, segment.length);
        x = segment.x + segment.dx * s;
        y = segment.y + segment.dy * s;
      } else {
        let angle = wrap(Math.atan2(py - segment.y, px - segment.x) - segment.angle, TAU);
        if (angle > Math.PI / 2) angle = angle > Math.PI * 1.25 ? 0 : Math.PI / 2;
        s = angle * shape.r;
        x = segment.x + Math.cos(segment.angle + angle) * shape.r;
        y = segment.y + Math.sin(segment.angle + angle) * shape.r;
      }
      const distance = (px - x) ** 2 + (py - y) ** 2;
      if (distance < best) {
        best = distance;
        found = offset + s;
      }
    }
    offset += segment.length;
  });
  return found;
}

export interface StarBorderButtonProps {
  color?: string;
  trailColor?: string;
  duration?: number;
  radius?: number;
  startCorner?: StartCorner;
  light?: boolean;
  thickness?: number;
  trailLength?: number;
  glow?: number;
  hover?: 'lap' | 'none';
  clickPulse?: boolean;
  href?: string;
  onClick?: React.MouseEventHandler<HTMLElement>;
  type?: 'button' | 'submit' | 'reset';
  disabled?: boolean;
  id?: string;
  className?: string;
  style?: React.CSSProperties;
  children: React.ReactNode;
  'data-component-id'?: string;
  'data-component-type'?: string;
  'data-component-variant'?: string;
}

export default function StarBorderButton({
  color = 'var(--landing-star-launch-color)',
  trailColor = 'var(--landing-star-launch-trail)',
  duration = 4,
  radius = 8,
  startCorner = 'top-right',
  light = false,
  thickness = 1,
  trailLength = 0.3,
  glow = 0.6,
  hover = 'lap',
  clickPulse = true,
  href,
  onClick,
  type = 'button',
  disabled = false,
  id,
  className = '',
  style,
  children,
  ...dataProps
}: StarBorderButtonProps) {
  const rootRef = useRef<HTMLElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const { resolvedTheme } = useTheme();

  const settingsRef = useRef({
    light,
    color,
    trailColor,
    duration: Math.max(0.3, duration),
    thickness: Math.max(0.5, thickness),
    radius: Math.max(0, radius),
    trailLength: clamp(trailLength, 0, 1),
    stars: 1,
    glow: clamp(glow, 0, 1),
    direction: 1,
    hover,
    clickPulse,
    startCorner,
  });

  const colorsRef = useRef<{ head: Rgb; tail: Rgb }>({ head: WHITE, tail: WHITE });
  const parserRef = useRef<((el: HTMLElement, raw: string) => Rgb) | null>(null);
  const redrawRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    settingsRef.current = {
      light,
      color,
      trailColor,
      duration: Math.max(0.3, duration),
      thickness: Math.max(0.5, thickness),
      radius: Math.max(0, radius),
      trailLength: clamp(trailLength, 0, 1),
      stars: 1,
      glow: clamp(glow, 0, 1),
      direction: 1,
      hover,
      clickPulse,
      startCorner,
    };
    const root = rootRef.current;
    if (root) {
      if (!parserRef.current) parserRef.current = createColorParser();
      const parseColor = parserRef.current;
      // Wait one frame after theme class flips so CSS custom properties are updated
      const syncColors = () => {
        colorsRef.current.head = parseColor(root, color);
        colorsRef.current.tail = parseColor(root, trailColor || color);
        redrawRef.current?.();
      };
      syncColors();
      const rafId = requestAnimationFrame(syncColors);
      return () => cancelAnimationFrame(rafId);
    }
  }, [light, color, trailColor, duration, thickness, radius, trailLength, glow, hover, clickPulse, startCorner, resolvedTheme]);

  useEffect(() => {
    const root = rootRef.current;
    const canvas = canvasRef.current;
    if (!root || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (!parserRef.current) parserRef.current = createColorParser();
    const parseColor = parserRef.current;
    colorsRef.current.head = parseColor(root, settingsRef.current.color);
    colorsRef.current.tail = parseColor(root, settingsRef.current.trailColor || settingsRef.current.color);

    const mediaQuery = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    let reduce = mediaQuery?.matches ?? false;

    const point: Point = { x: 0, y: 0, nx: 0, ny: -1 };
    const state = {
      width: 0,
      height: 0,
      dpr: 1,
      phase: 0,
      phaseInitialized: false,
      velocity: 0,
      motion: 0,
      lap: -1,
      time: 0,
      reveal: 1,
      boost: 0,
      flash: 0,
      hovered: false,
      focused: false,
      visible: true,
    };
    const pulses: Pulse[] = [];
    let raf = 0;
    let last = performance.now();
    let resizePending = false;
    let disposed = false;

    const shapeFor = () => {
      const s = settingsRef.current;
      return outline(
        Math.max(1, state.width - s.thickness),
        Math.max(1, state.height - s.thickness),
        s.radius - s.thickness / 2
      );
    };

    const cornerDistance = (shape: Shape) => {
      const seg = shape.segments;
      if (settingsRef.current.startCorner === 'bottom-left') {
        return seg[0].length + seg[1].length + seg[2].length + seg[3].length + seg[4].length + seg[5].length * 0.5;
      }
      return seg[0].length + seg[1].length * 0.5;
    };

    const applyMeasure = () => {
      state.width = root.offsetWidth;
      state.height = root.offsetHeight;
      state.dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round((state.width + BLEED * 2) * state.dpr));
      canvas.height = Math.max(1, Math.round((state.height + BLEED * 2) * state.dpr));
      if (!state.phaseInitialized && state.width > 1 && state.height > 1) {
        const s = settingsRef.current;
        const shape = shapeFor();
        state.phase = cornerDistance(shape);
        state.velocity = (s.direction * shape.total) / s.duration;
        state.motion = state.velocity;
        state.phaseInitialized = true;
      }
    };

    const local = (event: PointerEvent): [number, number] => {
      const rect = root.getBoundingClientRect();
      const scaleX = rect.width ? state.width / rect.width : 1;
      const scaleY = rect.height ? state.height / rect.height : 1;
      return [(event.clientX - rect.left) * scaleX, (event.clientY - rect.top) * scaleY];
    };

    const stroke = (x1: number, y1: number, x2: number, y2: number, width: number, strokeStyle: string) => {
      ctx.lineWidth = width;
      ctx.strokeStyle = strokeStyle;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    };

    const drawTrail = (shape: Shape, head: number, length: number, sign: number, intensity: number, tip = true) => {
      if (length < 0.5 || intensity <= 0) return;
      const s = settingsRef.current;
      const colors = colorsRef.current;
      const steps = clamp(Math.ceil(length / 2), 2, 90);
      pointAt(shape, head, point);
      let px = point.x;
      let py = point.y;
      for (let i = 1; i <= steps; i++) {
        pointAt(shape, head - sign * length * (i / steps), point);
        const u = 1 - (i - 0.5) / steps;
        const fade = u * u * intensity;
        let tone = mix(colors.tail, colors.head, u);
        if (!s.light) tone = mix(tone, WHITE, u ** 6 * 0.65);
        ctx.lineCap = tip && i === 1 ? 'round' : 'butt';
        stroke(px, py, point.x, point.y, 2 + 6 * s.glow, rgba(tone, fade * (s.light ? 0.14 : 0.2) * s.glow));
        stroke(px, py, point.x, point.y, s.thickness, rgba(tone, fade));
        px = point.x;
        py = point.y;
      }
    };

    const drawHead = (x: number, y: number, intensity: number) => {
      if (intensity <= 0) return;
      const s = settingsRef.current;
      const tone = colorsRef.current.head;
      const reach = (12 + 40 * s.glow) * (s.light ? 0.7 : 1);
      const bloom = ctx.createRadialGradient(x, y, 0, x, y, reach);
      const strength = (s.light ? 0.22 : 0.4) * s.glow * intensity;
      bloom.addColorStop(0, rgba(tone, strength));
      bloom.addColorStop(0.2, rgba(tone, strength * 0.4));
      bloom.addColorStop(0.5, rgba(tone, strength * 0.1));
      bloom.addColorStop(1, rgba(tone, 0));
      ctx.fillStyle = bloom;
      ctx.fillRect(x - reach, y - reach, reach * 2, reach * 2);
    };

    const draw = (shape: Shape) => {
      const s = settingsRef.current;
      const colors = colorsRef.current;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      if (state.width < 2 || state.height < 2) return;
      const offset = (BLEED + s.thickness / 2) * state.dpr;
      ctx.setTransform(state.dpr, 0, 0, state.dpr, offset, offset);
      ctx.globalCompositeOperation = s.light ? 'source-over' : 'lighter';
      ctx.lineCap = 'butt';
      const total = shape.total;
      const spacing = total / s.stars;
      const speed = Math.abs(state.motion);
      const sign = state.motion >= 0 ? 1 : -1;
      const span = s.trailLength * s.duration;
      const length = Math.min(speed * span, spacing * 0.92, total * 0.6);
      const intensity = state.reveal * (1 + 0.4 * state.boost + 0.6 * state.flash);
      const ring = state.flash * 0.32 + state.boost * state.reveal * 0.12;
      if (ring > 0.005) {
        ctx.lineWidth = s.thickness + 2 * s.glow;
        ctx.strokeStyle = rgba(colors.head, ring);
        ctx.beginPath();
        ctx.roundRect(
          0,
          0,
          Math.max(1, state.width - s.thickness),
          Math.max(1, state.height - s.thickness),
          Math.max(0, shape.r)
        );
        ctx.stroke();
      }
      for (let i = 0; i < s.stars; i++) {
        const head = state.phase + i * spacing;
        drawTrail(shape, head, length, sign, Math.min(1, intensity));
      }
      pulses.forEach((pulse) => {
        const progress = pulse.age / 0.65;
        const fade = (1 - progress) ** 2;
        const travel = (total / 2) * (1 - (1 - Math.min(1, pulse.age / 0.5)) ** 2);
        const tail = Math.min(travel, total * 0.16);
        [1, -1].forEach((way) => {
          const front = pulse.origin + way * travel;
          drawTrail(shape, front, tail, way, fade);
          pointAt(shape, front, point);
          drawHead(point.x, point.y, fade * 0.8);
        });
      });
      for (let i = 0; i < s.stars; i++) {
        pointAt(shape, state.phase + i * spacing, point);
        drawHead(point.x, point.y, Math.min(1.3, intensity));
      }
    };

    const wake = () => {
      if (disposed || raf || !state.visible) return;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    };

    const frame = (now: number) => {
      raf = 0;
      if (disposed) return;
      if (resizePending) {
        resizePending = false;
        applyMeasure();
      }
      const s = settingsRef.current;
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      state.time += dt;
      const shape = shapeFor();
      const total = shape.total;
      const cruise = reduce ? 0 : (s.direction * total) / s.duration;
      state.flash *= Math.exp(-dt / 0.22);
      state.velocity += (cruise - state.velocity) * (1 - Math.exp(-dt / 0.45));
      let extra = 0;
      if (state.lap >= 0) {
        const before = ease(Math.min(1, state.lap / LAP));
        state.lap += dt;
        extra = (ease(Math.min(1, state.lap / LAP)) - before) * total * s.direction;
        if (state.lap >= LAP) state.lap = -1;
      }
      state.motion = state.velocity + extra / dt;
      if (!reduce) {
        state.phase = wrap(state.phase + state.velocity * dt + extra, total);
      } else {
        state.motion = (s.direction * total) / s.duration;
      }
      for (let i = pulses.length - 1; i >= 0; i--) {
        pulses[i].age += dt;
        if (pulses[i].age >= 0.65) pulses.splice(i, 1);
      }
      draw(shape);
      if (state.visible && (!reduce || pulses.length > 0 || state.flash > 0.01)) {
        raf = requestAnimationFrame(frame);
      }
    };

    const triggerPulse = (origin: number) => {
      if (!settingsRef.current.clickPulse) return;
      pulses.push({ origin, age: 0 });
      if (pulses.length > 4) pulses.shift();
      state.flash = 1;
      wake();
    };

    const onPointerEnter = () => {
      state.hovered = true;
      if (settingsRef.current.hover === 'lap' && state.lap < 0 && !reduce) state.lap = 0;
      wake();
    };
    const onPointerLeave = () => {
      state.hovered = false;
      wake();
    };
    const onPointerDown = (event: Event) => {
      const pe = event as PointerEvent;
      if (pe.button !== 0 && pe.pointerType === 'mouse') return;
      const [x, y] = local(pe);
      triggerPulse(project(shapeFor(), x - settingsRef.current.thickness / 2, y - settingsRef.current.thickness / 2));
    };
    const onClick = (event: Event) => {
      const me = event as MouseEvent;
      if (me.detail === 0) triggerPulse(state.phase);
    };
    const onFocus = () => {
      state.focused = root.matches(':focus-visible');
      if (state.focused && settingsRef.current.hover === 'lap' && state.lap < 0 && !reduce) state.lap = 0;
      wake();
    };
    const onBlur = () => {
      state.focused = false;
      wake();
    };
    const onReduceChange = (e: MediaQueryListEvent) => {
      reduce = e.matches;
      draw(shapeFor());
      wake();
    };

    root.addEventListener('pointerenter', onPointerEnter);
    root.addEventListener('pointerleave', onPointerLeave);
    root.addEventListener('pointerdown', onPointerDown);
    root.addEventListener('click', onClick);
    root.addEventListener('focus', onFocus);
    root.addEventListener('blur', onBlur);
    mediaQuery?.addEventListener('change', onReduceChange);

    const resizeObserver = new ResizeObserver(() => {
      resizePending = true;
      wake();
    });
    resizeObserver.observe(root);

    const intersectionObserver = new IntersectionObserver((entries) => {
      state.visible = entries.some((entry) => entry.isIntersecting);
      if (state.visible) wake();
    });
    intersectionObserver.observe(root);

    redrawRef.current = () => {
      draw(shapeFor());
      wake();
    };

    applyMeasure();
    draw(shapeFor());
    wake();

    return () => {
      disposed = true;
      redrawRef.current = null;
      if (raf) cancelAnimationFrame(raf);
      root.removeEventListener('pointerenter', onPointerEnter);
      root.removeEventListener('pointerleave', onPointerLeave);
      root.removeEventListener('pointerdown', onPointerDown);
      root.removeEventListener('click', onClick);
      root.removeEventListener('focus', onFocus);
      root.removeEventListener('blur', onBlur);
      mediaQuery?.removeEventListener('change', onReduceChange);
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
    };
  }, []);

  const sharedClassName = `relative isolate cursor-pointer ${className}`.trim();
  const canvasElement = (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="star-border-canvas pointer-events-none absolute -top-12 -left-12 -z-10"
      style={{ width: 'calc(100% + 96px)', height: 'calc(100% + 96px)' }}
    />
  );

  if (href) {
    if (/^https?:\/\//i.test(href)) {
      return (
        <a
          ref={(node) => {
            rootRef.current = node;
          }}
          id={id}
          href={href}
          onClick={onClick}
          aria-disabled={disabled || undefined}
          className={sharedClassName}
          style={style}
          {...dataProps}
        >
          {canvasElement}
          {children}
        </a>
      );
    }
    return (
      <Link
        ref={(node) => {
          rootRef.current = node;
        }}
        id={id}
        href={href}
        onClick={onClick}
        className={sharedClassName}
        style={style}
        {...dataProps}
      >
        {canvasElement}
        {children}
      </Link>
    );
  }

  return (
    <button
      ref={(node) => {
        rootRef.current = node;
      }}
      id={id}
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={sharedClassName}
      style={style}
      {...dataProps}
    >
      {canvasElement}
      {children}
    </button>
  );
}
