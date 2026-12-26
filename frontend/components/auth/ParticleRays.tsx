'use client';

import { useEffect, useRef } from 'react';
import { useTheme } from '@/context/ThemeContext';

const MAX_WAVES = 6;

const FIELD_SHADER = `#version 300 es
precision highp float;
uniform vec2 resolution;
uniform vec2 source;
uniform vec2 scale;
uniform mat2 rotation;
uniform float time;
uniform float reveal;
uniform float rays;
uniform float intensity;
uniform vec3 tint;
uniform bool light;
uniform vec4 waves[${MAX_WAVES}];
uniform int waveCount;
float bell(float x) { return exp(-x*x); }
float hash(float n) {
  vec3 v = fract(vec3(n) * vec3(.1031, .11369, .13787));
  v += dot(v, v.yzx + 19.19);
  return fract((v.x + v.y) * v.z);
}
float aperture(vec2 p) {
  float x = p.x * rays / (.52 * max(.45, 1. + 2.15 * p.y));
  x += .19 * sin(1.72 * x + 3.8) + .08 * sin(3.1 * x + .24 * time) - .16;
  float slit = floor(x + .5);
  float seed = hash(slit + 24.);
  float shift = .09 * sin(slit * 4.1 + time * .24) + .065 * sin(time * .51 + seed * 31.);
  float d = x - slit - shift;
  float shaft = bell(d / (.14 + .2 * seed)) + .29 * bell((d - .14) * 7.);
  float flutter = .7 + .30 * sin(time * .46 + seed * 47.);
  float edge = 1. - smoothstep(.3, .50, abs(x) / rays);
  float fringes = 1. - smoothstep(.31, .49, abs(x - slit));
  return shaft * flutter * (.58 + seed) * edge * fringes;
}
float illumination(vec2 p, float shafts) {
  float y = max(p.y, 0.);
  float a = bell(p.x / (.127 + .035 * y));
  float b = bell(p.x / (.249 + .105 * y));
  float c = bell(p.x / (.65 + .06 * y));
  float column = .71 * a * bell(y * 3.88) + .30 * b * bell(y * 1.83) + .088 * c * bell(y * 1.79);
  float plume = .24 * bell(p.x / (.056 + .108 * y)) * bell((y - .36) * 3.47);
  plume += .066 * bell(p.x / .19) * bell((y - .69) * 6.2);
  plume += .043 * bell(p.x / .08) * bell((y - .46) * 12.);
  float fan = bell(p.x / (.208 + .34 * y));
  float contrast = .33 - .17 * bell(p.x / (.060 + .14 * y));
  float streaks = (shafts - .19) * contrast * bell(y * 4.65) * fan;
  return max(0., column + plume + streaks) * smoothstep(-.2, .0, p.y) * (1. - smoothstep(.83, 1.1, y));
}
float opening(float y) {
  float delay = max(y, 0.) * .395;
  float elapsed = reveal * 1.6;
  float front = smoothstep(-.065, .57, elapsed - delay);
  float ignition = .21 * bell((elapsed - .12) / .12) * bell(y / .067);
  return mix(front + ignition, 1., smoothstep(.4, .625, elapsed)) * smoothstep(0., .075, reveal);
}
`;

const SCREEN_VERTEX = `#version 300 es
void main() {
  vec2 p = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.);
  gl_Position = vec4(p, 0., 1.);
}`;

const BEAM_FRAGMENT =
  FIELD_SHADER +
  `
out vec4 fragColor;
void main() {
  vec2 point = vec2(gl_FragCoord.x, resolution.y - gl_FragCoord.y) / resolution.y;
  vec2 bend = vec2(0.);
  float pulse = 0.;
  for (int i = 0; i < waveCount; i++) {
    vec2 delta = point - waves[i].xy;
    float r = length(delta);
    float t = waves[i].z - r / 1.38;
    if (t < -.25 || t > .45) continue;
    float attenuation = exp(-1.75 * r);
    float strength = waves[i].w * attenuation;
    float phase = (t - .032) * 11.8;
    float bow = (1. - 1.18 * phase) * bell(phase) * smoothstep(0., .045, waves[i].z);
    bend += delta * (.0188 * strength * bow / max(r, .03));
    pulse += strength * attenuation * bell((t - .08) * 8.) * smoothstep(-.06,.04,t);
  }
  vec2 p = ((point - source - bend) * rotation) / scale;
  float beam = illumination(p, aperture(p));
  float energy = beam * opening(p.y) * intensity * (1. + .39 * pulse);
  float grain = fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(.06711056,.00583715)))) - .5;
  float y = max(0., p.y);
  float hot = bell(p.x / (.079 + .08 * y)) * (.147 + .30 * smoothstep(.79, 1.58, energy));
  float scatter = .056 * smoothstep(.025, .48, y) * bell(p.x / (.18 + .09 * y));
  vec3 chroma = tint * mix(tint, vec3(1.), .40 + .5 * smoothstep(.0, .75, energy));
  vec3 rgb = energy * mix(chroma, vec3(1.), .78 * hot + scatter);
  rgb.b += energy * .025 * (1. - tint.b) * (1. - smoothstep(.2, 1., energy));
  rgb = max(vec3(0.), rgb + grain * min(energy, .004));
  float alpha = max(max(rgb.r,rgb.g),rgb.b);
  if (light) {
    alpha = min(.94, energy * .83);
    rgb = mix(tint, vec3(1.), hot * .68) * alpha;
  }
  fragColor = vec4(rgb, alpha);
}`;

const DUST_VERTEX =
  FIELD_SHADER +
  `
uniform vec3 dustColor;
uniform float size;
uniform vec4 pointer;
uniform float clock;
out vec2 uv;
out vec4 ink;
out float focus;
void main() {
  float id = float(gl_InstanceID) + 1.;
  float phase = hash(id + 50231.) * 6.2831853;
  float depth = hash(id + 981.) * 2. - 1.;
  float z = depth * depth;
  float y = fract(hash(id * 1.21) + time * (.0019 + .0013 * depth)) * 1.24 - .12;
  float radius = sqrt(-2. * log(max(.00001, hash(id + 7777.))));
  float x = radius * cos(phase) * (.155 + .01 * y + .11 * z);
  x *= 1. - .37 * bell((y - .40) * 5.) * (1. - z);
  vec2 p = vec2(x,y);
  p.x += .018 * sin(16. * y + 6. * depth + .4 * time) * cos(39. * x + depth);
  p.y += .011 * cos(24. * x + .31 * time) * sin(43. * y + 7. * depth);
  vec2 drift = vec2(sin(time * .39 + y * 18. + phase), cos(time * .26 + x * 25. + phase));
  p += (.01 + .018 * z) * drift;
  vec2 point = source + rotation * (p * scale);
  float seed = hash(id + 2488.);
  float twinkle = .5 + .5 * sin(time * (1.2 + 2.1 * seed) + phase * 7.);
  vec2 offset = point - pointer.xy;
  float hover = .68 * pointer.w * (1. - smoothstep(.0, pointer.z, length(offset)));
  float flicker = .5 + .5 * sin(clock * (14. + seed * 22.) + phase);
  point += hover * (.038 * offset + .003 * vec2(sin(clock * 10. + phase), cos(clock * 7. + phase)));
  vec2 trail = vec2(.00048, .00041) * vec2(drift.x, sin(phase * 11.));
  vec2 velocity = vec2(0.);
  float flash = 0.;
  vec2 displacement = vec2(0.);
  for (int i = 0; i < waveCount; i++) {
    vec2 delta = point - waves[i].xy;
    float r = max(length(delta), .00001);
    float t = (waves[i].z - r / (1.38 + .26 * depth)) / .24;
    if (t <= 0. || t > 4.5) continue;
    vec2 dir = delta / r;
    float strength = waves[i].w * exp(-3.1 * r) * (.94 + .38 * depth + .2 * drift.y);
    float envelope = strength * exp(1. - t) * (1. - smoothstep(2.2, 4.5, t));
    displacement += dir * (.101 * t * envelope);
    velocity += dir * (.0046 * (1. - t) * envelope * smoothstep(.0, .08, t));
    flash += max(0., envelope * (1. - t)) * smoothstep(.0, .08, t);
  }
  point += displacement;
  trail += velocity;
  float shafts = aperture(p);
  float beam = illumination(p, shafts);
  float lit = (.34 + .66 * bell(p.x / (.17 + .25 * max(0.,p.y)))) * (1. - smoothstep(.53, 1.03, p.y));
  float power = (.16 + 1.05 * beam + .64 * lit + shafts * .58) * smoothstep(-.095, .03, p.y)
              * (1. - smoothstep(.78, 1.03, p.y)) * bell((p.y - .36) * 1.6);
  power *= smoothstep(.0, .13, reveal * 1.6 - .43 * max(p.y, 0.) - .15 * seed);
  power *= (.09 + .41 * seed * seed + .52 * pow(seed, 16.)) * (.54 + .46 * twinkle);
  power *= .22 + .44 * smoothstep(.02, .24, p.y) + .49 * smoothstep(.5,.8,p.y);
  power *= .855 + .82 * shafts - .40 * bell(p.x / (.035 + .07 * p.y)) * bell(p.y * 3.);
  power *= 1. + .43 * bell((p.y - .21) * 6.) * bell((abs(p.x) - .13) * 12.);
  power *= intensity * (1. + 3.2 * hover * pow(flicker, 3.) + .12 * flash);
  float motion = smoothstep(.0008, .005, length(velocity));
  if (motion > 0.) {
    vec2 shifted = p + (displacement * rotation) / scale;
    float glint = illumination(shifted, aperture(shifted));
    power *= mix(1., .16 + .80 * smoothstep(.025, .73, glint), motion);
  }
  float blur = pow(z, 5.);
  float sharp = .00043 + .00079 * hash(id + 521.) + .0001 * seed;
  float width = size * (sharp + .0064 * blur);
  float sigma = max(.60 / resolution.y, width);
  float streak = length(trail);
  float major = sigma + streak;
  focus = 1. - blur;
  power *= (.88 / (1. + 6. * blur)) * min(1., width / sigma) * pow(sigma / major, .91);
  vec3 color = mix(tint, dustColor, .60 + .40 * seed);
  color = mix(color, vec3(1.), .49 * bell(p.x / .067) * smoothstep(.09, .32, p.y));
  color = mix(color, vec3(1.), min(.86, .32 * power + .35 * hover * flicker));
  if (light) {
    color = mix(dustColor, vec3(1.), min(1., smoothstep(.26, .63, beam) + .35 * flicker * hover));
    power *= 1.38;
  }
  ink = vec4(color, power);
  vec2 along = streak > .0000001 ? trail / streak : vec2(1., 0.);
  vec2 across = vec2(-along.y, along.x);
  float extent = min(5., 3.4 + 6. * power);
  uv = (vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.) * extent;
  point += along * (uv.x * major) + across * (uv.y * sigma);
  gl_Position = vec4(point * vec2(2. * resolution.y / resolution.x, -2.) + vec2(-1.,1.), 0., 1.);
}`;

const DUST_FRAGMENT = `#version 300 es
precision highp float;
in vec2 uv;
in vec4 ink;
in float focus;
uniform bool light;
out vec4 fragColor;
void main() {
  float d = dot(uv, uv);
  float soft = .54 * (1. - smoothstep(.36, 1.7, d));
  float spot = mix(soft, exp(-.72 * d), focus);
  float energy = ink.a * (spot + .155 * exp(-.14 * d));
  vec3 color = light ? ink.rgb : mix(ink.rgb * ink.rgb, ink.rgb, spot);
  fragColor = vec4(color * min(1.,energy), min(1., energy));
}`;

type Vec3 = [number, number, number];

function createCssRgbParser() {
  let ctx: CanvasRenderingContext2D | null = null;
  return (element: HTMLElement, varName: string, fallback: Vec3): Vec3 => {
    const raw = getComputedStyle(element).getPropertyValue(varName).trim();
    if (!raw) return fallback;
    if (!ctx) ctx = document.createElement('canvas').getContext('2d');
    if (!ctx) return fallback;
    ctx.fillStyle = 'rgb(0, 0, 0)';
    ctx.fillStyle = raw;
    const value = String(ctx.fillStyle);
    if (value.startsWith('#')) {
      const hex = parseInt(value.slice(1, 7), 16);
      return [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255];
    }
    const parts = value.match(/[\d.]+/g)?.map(Number);
    if (!parts || parts.length < 3) return fallback;
    return [parts[0] / 255, parts[1] / 255, parts[2] / 255];
  };
}

function readCssFloat(element: HTMLElement, varName: string, fallback: number): number {
  const raw = getComputedStyle(element).getPropertyValue(varName).trim();
  const parsed = parseFloat(raw);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export interface ParticleRaysProps {
  interactive?: boolean;
}

export default function ParticleRays({ interactive = true }: ParticleRaysProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const { resolvedTheme } = useTheme();
  const themeRef = useRef<'dark' | 'light'>(resolvedTheme);
  const syncThemeRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    themeRef.current = resolvedTheme;
    syncThemeRef.current?.();
    const rafId = requestAnimationFrame(() => {
      syncThemeRef.current?.();
    });
    return () => cancelAnimationFrame(rafId);
  }, [resolvedTheme]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const container = canvas.parentElement;
    if (!container) return;

    const gl = canvas.getContext('webgl2', {
      alpha: true,
      antialias: false,
      depth: false,
      stencil: false,
    });
    if (!gl) return;

    const createProgram = (vertex: string, fragment: string) => {
      const program = gl.createProgram();
      if (!program) return null;
      const pairs: Array<[number, string]> = [
        [gl.VERTEX_SHADER, vertex],
        [gl.FRAGMENT_SHADER, fragment],
      ];
      for (let i = 0; i < pairs.length; i++) {
        const shader = gl.createShader(pairs[i][0]);
        if (!shader) {
          gl.deleteProgram(program);
          return null;
        }
        gl.shaderSource(shader, pairs[i][1]);
        gl.compileShader(shader);
        gl.attachShader(program, shader);
        gl.deleteShader(shader);
      }
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        gl.deleteProgram(program);
        return null;
      }
      const u: Record<string, WebGLUniformLocation | null> = {};
      const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
      for (let j = 0; j < count; j++) {
        const info = gl.getActiveUniform(program, j);
        if (info) {
          u[info.name.replace('[0]', '')] = gl.getUniformLocation(program, info.name);
        }
      }
      return { program, u };
    };

    const beam = createProgram(SCREEN_VERTEX, BEAM_FRAGMENT);
    const dust = createProgram(DUST_VERTEX, DUST_FRAGMENT);
    if (!beam || !dust) {
      if (beam) gl.deleteProgram(beam.program);
      if (dust) gl.deleteProgram(dust.program);
      return;
    }

    const parseCssRgb = createCssRgbParser();
    const s = {
      color: [47 / 255, 91 / 255, 255 / 255] as Vec3,
      particleColor: [169 / 255, 189 / 255, 255 / 255] as Vec3,
      intensity: 1,
      spread: 1,
      length: 1,
      originX: 0.5,
      angle: 0,
      rayCount: 12,
      particleCount: window.innerWidth < 768 ? 5000 : 9000,
      particleSize: 1,
      speed: 1,
      sparkle: 1,
      hoverRadius: 0.16,
      rippleStrength: 1,
      rippleSpeed: 1,
      lightMode: themeRef.current === 'light',
    };

    const syncSettingsFromTheme = () => {
      const isLight = themeRef.current === 'light';
      s.lightMode = isLight;
      s.color = parseCssRgb(container, '--auth-rays-color', [47 / 255, 91 / 255, 255 / 255]);
      s.particleColor = parseCssRgb(
        container,
        '--auth-rays-particle',
        isLight ? [39 / 255, 72 / 255, 216 / 255] : [169 / 255, 189 / 255, 255 / 255]
      );
      s.intensity = readCssFloat(container, '--auth-rays-intensity', isLight ? 0.62 : 1);
      s.length = readCssFloat(container, '--auth-rays-length', isLight ? 0.92 : 1);
    };

    const motion = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    let reduced = motion?.matches ?? false;
    let inView = true;
    let disposed = false;

    const pointer = { x: 0, y: 0, targetX: 0, targetY: 0, active: false, strength: 0 };
    const rotation = new Float32Array(4);
    const waves = new Float32Array(MAX_WAVES * 4);
    let waveCount = 0;
    let resizePending = true;
    let raf = 0;
    let last = 0;
    let time = 0;
    let clock = 0;
    const reveal = 1;

    const ripple = (x: number, y: number, strength: number) => {
      if (strength <= 0 || reduced) return;
      if (waveCount === MAX_WAVES) {
        waves.copyWithin(0, 4);
        waveCount--;
      }
      waves.set([x, y, 0, strength], waveCount++ * 4);
    };

    const bind = (prog: { program: WebGLProgram; u: Record<string, WebGLUniformLocation | null> }, aspect: number, width: number, height: number) => {
      const u = prog.u;
      gl.useProgram(prog.program);
      gl.uniform2f(u.resolution, canvas.width, canvas.height);
      gl.uniform2f(u.source, s.originX * aspect, 0);
      gl.uniformMatrix2fv(u.rotation, false, rotation);
      gl.uniform2f(u.scale, width, height);
      gl.uniform1f(u.time, time);
      gl.uniform1f(u.reveal, reveal);
      gl.uniform1f(u.rays, Math.max(1, s.rayCount));
      gl.uniform1f(u.intensity, Math.max(0, s.intensity));
      gl.uniform3fv(u.tint, s.color);
      gl.uniform1i(u.light, Number(s.lightMode));
      gl.uniform1i(u.waveCount, waveCount);
      if (waveCount) gl.uniform4fv(u.waves, waves);
    };

    const drawFrame = (now: number) => {
      raf = 0;
      if (disposed || document.hidden || !inView) return;
      if (resizePending) {
        const w = canvas.clientWidth;
        const h = canvas.clientHeight;
        if (!w || !h) return;
        const ratio = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(3200000 / (w * h)));
        canvas.width = Math.max(1, Math.round(w * ratio));
        canvas.height = Math.max(1, Math.round(h * ratio));
        gl.viewport(0, 0, canvas.width, canvas.height);
        s.particleCount = window.innerWidth < 768 ? 5000 : 9000;
        resizePending = false;
      }

      const aspect = canvas.width / canvas.height;
      const width = Math.max(0.01, s.spread) * Math.min(1, Math.max(0.46, aspect));
      const height = Math.max(0.01, s.length);
      const sn = Math.sin(s.angle);
      const cs = Math.cos(s.angle);
      rotation[0] = rotation[3] = cs;
      rotation[1] = -sn;
      rotation[2] = sn;

      const dt = last ? Math.min(0.05, Math.max(0, (now - last) / 1000)) : 0;
      last = now;
      const hovering = pointer.active && s.sparkle > 0 && s.hoverRadius > 0;
      if (reduced) {
        waveCount = 0;
        pointer.strength = 0;
      } else {
        clock += dt;
        time += dt * Math.max(s.speed, 0);
        const follow = 1 - Math.exp(-dt * 22);
        pointer.x += (pointer.targetX - pointer.x) * follow;
        pointer.y += (pointer.targetY - pointer.y) * follow;
        const target = hovering ? s.sparkle : 0;
        pointer.strength += (target - pointer.strength) * (1 - Math.exp(-dt * (target ? 18 : 10)));
        for (let i = 0; i < waveCount; i++) waves[i * 4 + 2] += dt * Math.max(0.01, s.rippleSpeed);
        while (waveCount && waves[2] > 2.2) {
          waves.copyWithin(0, 4);
          waveCount--;
        }
      }

      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.disable(gl.BLEND);
      bind(beam, aspect, width, height);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      if (s.particleCount > 0 && s.particleSize > 0) {
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, s.lightMode ? gl.ONE_MINUS_SRC_ALPHA : gl.ONE);
        bind(dust, aspect, width, height);
        gl.uniform3fv(dust.u.dustColor, s.particleColor);
        gl.uniform1f(dust.u.size, s.particleSize);
        gl.uniform1f(dust.u.clock, clock);
        gl.uniform4f(
          dust.u.pointer,
          pointer.x * aspect,
          pointer.y,
          Math.max(0.0001, s.hoverRadius * Math.min(1, aspect)),
          pointer.strength
        );
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Math.min(100000, Math.floor(s.particleCount)));
      }

      if (!reduced && (s.speed > 0 || waveCount || hovering || pointer.strength > 0.001)) {
        raf = requestAnimationFrame(drawFrame);
      }
    };

    const wake = () => {
      if (disposed || raf || document.hidden || !inView) return;
      last = performance.now();
      raf = requestAnimationFrame(drawFrame);
    };

    const onResize = () => {
      resizePending = true;
      if (reduced) {
        drawFrame(performance.now());
      } else {
        wake();
      }
    };

    const onPointerMove = (event: PointerEvent) => {
      if (reduced) return;
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const x = (event.clientX - rect.left) / rect.width;
      const y = (event.clientY - rect.top) / rect.height;
      if (!(x >= 0 && x <= 1 && y >= 0 && y <= 1)) {
        pointer.active = false;
        return;
      }
      if (!pointer.active) {
        pointer.x = x;
        pointer.y = y;
      }
      pointer.targetX = x;
      pointer.targetY = y;
      pointer.active = true;
      wake();
    };

    const onPointerDown = (event: PointerEvent) => {
      if (reduced || event.button !== 0) return;
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const x = (event.clientX - rect.left) / rect.width;
      const y = (event.clientY - rect.top) / rect.height;
      if (x >= 0 && x <= 1 && y >= 0 && y <= 1) {
        ripple((x * rect.width) / rect.height, y, s.rippleStrength);
        wake();
      }
    };

    const onVisibilityChange = () => {
      if (document.hidden && raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      } else {
        wake();
      }
    };

    const onMotionChange = (event: MediaQueryListEvent) => {
      reduced = event.matches;
      last = 0;
      drawFrame(performance.now());
      if (!reduced) wake();
    };

    const resizeObserver = new ResizeObserver(onResize);
    resizeObserver.observe(canvas);

    const intersectionObserver = new IntersectionObserver((entries) => {
      inView = entries.some((entry) => entry.isIntersecting);
      if (inView) {
        last = 0;
        if (reduced) {
          drawFrame(performance.now());
        } else {
          wake();
        }
      } else if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    });
    intersectionObserver.observe(canvas);

    window.addEventListener('resize', onResize, { passive: true });
    if (interactive) {
      window.addEventListener('pointermove', onPointerMove, { passive: true });
      window.addEventListener('pointerdown', onPointerDown, { passive: true });
    }
    document.addEventListener('visibilitychange', onVisibilityChange, { passive: true });
    motion?.addEventListener('change', onMotionChange);

    syncThemeRef.current = () => {
      syncSettingsFromTheme();
      drawFrame(performance.now());
    };

    syncSettingsFromTheme();
    drawFrame(performance.now());

    return () => {
      disposed = true;
      syncThemeRef.current = null;
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      if (interactive) {
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerdown', onPointerDown);
      }
      document.removeEventListener('visibilitychange', onVisibilityChange);
      motion?.removeEventListener('change', onMotionChange);
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      gl.deleteProgram(beam.program);
      gl.deleteProgram(dust.program);
    };
  }, [interactive]);

  return <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none absolute inset-0 w-full h-full z-0" />;
}
