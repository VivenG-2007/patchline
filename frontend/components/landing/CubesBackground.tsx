'use client';

import { useEffect, useRef } from 'react';
import { useTheme } from '@/context/ThemeContext';

const VERTEX_SHADER = `#version 300 es
in vec3 aPosition;
in vec3 aNormal;
in vec2 aUv;
in vec2 aCenter;
in vec4 aRotation;
in vec2 aState;
uniform mat4 uProjection;
uniform float uSize;
out vec3 vNormal;
out vec2 vUv;
out float vFlash;
vec3 turn(vec4 q, vec3 v) {
  return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v);
}
void main() {
  vec3 local = turn(aRotation, aPosition * uSize * aState.y);
  vNormal = turn(aRotation, aNormal);
  vUv = aUv;
  vFlash = aState.x;
  gl_Position = uProjection * vec4(vec3(aCenter, 0.0) + local, 1.0);
}`;

const FRAGMENT_SHADER = `#version 300 es
precision highp float;
in vec3 vNormal;
in vec2 vUv;
in float vFlash;
uniform vec3 uFace;
uniform vec3 uEdge;
uniform vec3 uRipple;
uniform vec3 uLight;
uniform float uShading;
uniform float uEdgeWidth;
uniform float uOpacity;
uniform float uIsLight;
out vec4 outColor;
void main() {
  vec2 span = max(fwidth(vUv), vec2(0.00001));
  vec2 border = min(vUv, 1.0 - vUv) / span;
  float distance = min(border.x, border.y);
  float halfWidth = uEdgeWidth * 0.5;
  float cover = 1.0 - smoothstep(halfWidth - 0.5, halfWidth + 0.5, distance);
  vec3 normal = normalize(vNormal);
  cover *= smoothstep(0.06, 0.28, abs(normal.z));
  float side = clamp(1.0 - normal.z, 0.0, 1.0);
  float toward = clamp(0.6 + 0.6 * dot(normalize(normal.xy + vec2(0.00001)), normalize(uLight.xy)), 0.0, 1.0);

  vec3 darkFace = mix(uFace, uEdge, side * mix(0.14, 0.44, toward) * uShading);
  darkFace = mix(darkFace, uRipple, vFlash * 0.16);
  float darkEdgeIntensity = clamp(0.30 + side * 0.45 + vFlash * 0.70, 0.0, 1.0);

  vec3 sideTint = mix(vec3(0.80, 0.86, 0.99), vec3(0.95, 0.97, 1.0), toward);
  vec3 lightFace = mix(uFace, sideTint, side * uShading);
  lightFace = mix(lightFace, mix(uFace, uRipple, 0.14), vFlash * 0.45);
  float lightEdgeIntensity = clamp(0.18 + side * 0.22 + vFlash * 0.35, 0.0, 0.75);

  vec3 face = mix(darkFace, lightFace, uIsLight);
  float edgeIntensity = mix(darkEdgeIntensity, lightEdgeIntensity, uIsLight);
  vec3 edge = mix(uFace, mix(uEdge, uRipple, vFlash), edgeIntensity);
  vec3 color = mix(face, edge, cover);
  float alpha = mix(uOpacity, 1.0, cover * edgeIntensity);
  outColor = vec4(color * alpha, alpha);
}`;

const FACES: number[][] = [
  [0, 0, 1, 1, 0, 0, 0, 1, 0],
  [0, 0, -1, -1, 0, 0, 0, 1, 0],
  [1, 0, 0, 0, 0, -1, 0, 1, 0],
  [-1, 0, 0, 0, 0, 1, 0, 1, 0],
  [0, 1, 0, 1, 0, 0, 0, 0, -1],
  [0, -1, 0, 1, 0, 0, 0, 0, 1],
];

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

function toRotation(rx: number, ry: number, out: Float32Array, offset: number) {
  const angle = Math.hypot(rx, ry);
  if (angle < 0.000001) {
    out[offset] = 0;
    out[offset + 1] = 0;
    out[offset + 2] = 0;
    out[offset + 3] = 1;
    return;
  }
  const s = Math.sin(angle / 2) / angle;
  out[offset] = rx * s;
  out[offset + 1] = ry * s;
  out[offset + 2] = 0;
  out[offset + 3] = Math.cos(angle / 2);
}

function createProjection(width: number, height: number, scale: number, perspective: number): Float32Array {
  const halfWidth = width / 2 / scale;
  const halfHeight = height / 2 / scale;
  const depth = Math.max(halfWidth, halfHeight) * 4 + 4;
  const fov = ((8 + perspective * 52) * Math.PI) / 180;
  const distance = halfHeight / Math.tan(fov / 2);
  const near = Math.max(0.1, distance - depth);
  const far = distance + depth;
  const f = 1 / Math.tan(fov / 2);
  const aspect = halfWidth / halfHeight;
  return new Float32Array([
    f / aspect, 0, 0, 0,
    0, f, 0, 0,
    0, 0, (far + near) / (near - far), -1,
    0, 0, (2 * far * near) / (near - far) - ((far + near) / (near - far)) * distance, distance,
  ]);
}

export default function CubesBackground() {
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
      premultipliedAlpha: true,
      antialias: true,
      depth: true,
      stencil: false,
    });
    if (!gl) return;

    const compile = (type: number, source: string): WebGLShader | null => {
      const shader = gl.createShader(type);
      if (!shader) return null;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
      gl.deleteShader(shader);
      return null;
    };

    const link = () => {
      const vs = compile(gl.VERTEX_SHADER, VERTEX_SHADER);
      const fs = compile(gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
      const program = gl.createProgram();
      if (!vs || !fs || !program) {
        if (vs) gl.deleteShader(vs);
        if (fs) gl.deleteShader(fs);
        if (program) gl.deleteProgram(program);
        return null;
      }
      gl.attachShader(program, vs);
      gl.attachShader(program, fs);
      ['aPosition', 'aNormal', 'aUv', 'aCenter', 'aRotation', 'aState'].forEach((name, idx) => {
        gl.bindAttribLocation(program, idx, name);
      });
      gl.linkProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        gl.deleteProgram(program);
        return null;
      }
      const uniforms: Record<string, WebGLUniformLocation | null> = {};
      const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < count; i++) {
        const info = gl.getActiveUniform(program, i);
        if (info) uniforms[info.name] = gl.getUniformLocation(program, info.name);
      }
      return { program, uniforms };
    };

    const shader = link();
    if (!shader) return;

    const vertices: number[] = [];
    const indices: number[] = [];
    FACES.forEach(([nx, ny, nz, ux, uy, uz, vx, vy, vz], face) => {
      [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ].forEach(([u, v]) => {
        vertices.push(
          nx * 0.5 + (u - 0.5) * ux + (v - 0.5) * vx,
          ny * 0.5 + (u - 0.5) * uy + (v - 0.5) * vy,
          nz * 0.5 + (u - 0.5) * uz + (v - 0.5) * vz,
          nx,
          ny,
          nz,
          u,
          v
        );
      });
      const base = face * 4;
      indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    });

    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);

    const vertexBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vertices), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 32, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 32, 12);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 32, 24);

    const indexBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);

    const instanceBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, instanceBuffer);
    [
      [3, 2, 0],
      [4, 4, 8],
      [5, 2, 24],
    ].forEach(([loc, size, offset]) => {
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 32, offset);
      gl.vertexAttribDivisor(loc, 1);
    });

    const parseCssRgb = createCssRgbParser();
    const palette: { face: Vec3; edge: Vec3; ripple: Vec3; isLight: number } = {
      face: [10 / 255, 19 / 255, 48 / 255],
      edge: [47 / 255, 91 / 255, 255 / 255],
      ripple: [108 / 255, 140 / 255, 255 / 255],
      isLight: themeRef.current === 'light' ? 1 : 0,
    };

    const readPalette = () => {
      const isLight = themeRef.current === 'light';
      palette.isLight = isLight ? 1 : 0;
      palette.face = parseCssRgb(
        container,
        '--landing-cubes-face',
        isLight ? [232 / 255, 238 / 255, 255 / 255] : [10 / 255, 19 / 255, 48 / 255]
      );
      palette.edge = parseCssRgb(container, '--landing-cubes-edge', [47 / 255, 91 / 255, 255 / 255]);
      palette.ripple = parseCssRgb(
        container,
        '--landing-cubes-ripple',
        isLight ? [47 / 255, 91 / 255, 255 / 255] : [108 / 255, 140 / 255, 255 / 255]
      );
    };

    const mediaQuery = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    let reduce = mediaQuery?.matches ?? false;
    let inView = true;
    let disposed = false;

    const view = { width: 1, height: 1, ratio: 1, scale: 1 };
    const pointer = { x: 0, y: 0, inside: false, moved: 0 };
    const cursor = { x: 0.35, y: 1.75, vx: 0, vy: 0, weight: 1 };
    const grid = { size: 0, count: 0 };
    let rx = new Float32Array(0);
    let ry = new Float32Array(0);
    let wx = new Float32Array(0);
    let wy = new Float32Array(0);
    let glow = new Float32Array(0);
    let instances = new Float32Array(0);
    const rings: Array<{ x: number; y: number; born: number }> = [{ x: 0.35, y: 1.75, born: -0.45 }];
    let clock = 0;
    let raf = 0;
    let last = 0;

    const GAP = 0.15;
    const RADIUS = 3.0;
    const MAX_ANGLE = (42 * Math.PI) / 180;
    const SPEED = 1.0;
    const BOUNCE = 0.4;
    const BRUSH = 1.0;
    const RIPPLE_SPEED = 1.0;

    const allocate = (size: number) => {
      if (grid.size === size) return;
      grid.size = size;
      grid.count = size * size;
      rx = new Float32Array(grid.count);
      ry = new Float32Array(grid.count);
      wx = new Float32Array(grid.count);
      wy = new Float32Array(grid.count);
      glow = new Float32Array(grid.count);
      instances = new Float32Array(grid.count * 8);
    };

    const cellOf = (i: number): [number, number] => {
      const size = grid.size;
      const center = (size - 1) / 2;
      return [(i % size) - center, center - Math.floor(i / size)];
    };

    const toWorld = (x: number, y: number): [number, number] => [
      (x - view.width / 2) / view.scale,
      (view.height / 2 - y) / view.scale,
    ];

    const step = (dt: number) => {
      const size = view.width < 640 ? 8 : 14;
      allocate(size);
      clock += dt;

      const live = !reduce && (!pointer.inside || clock - pointer.moved > 3);
      let goalX = cursor.x;
      let goalY = cursor.y;
      let engaged = false;

      if (pointer.inside && clock - pointer.moved <= 3) {
        [goalX, goalY] = toWorld(pointer.x, pointer.y);
        engaged = true;
      } else if (live) {
        const reach = grid.size * 0.34;
        goalX = Math.sin(clock * 0.55) * reach * Math.cos(clock * 0.19);
        goalY = Math.sin(clock * 0.72 + 1.1) * reach * 0.7 + 0.8;
        engaged = true;
      }

      const follow = 1 - Math.exp(-dt * 14);
      const prevX = cursor.x;
      const prevY = cursor.y;
      cursor.x += (goalX - cursor.x) * follow;
      cursor.y += (goalY - cursor.y) * follow;

      const blend = 1 - Math.exp(-dt * 10);
      cursor.vx += ((cursor.x - prevX) / Math.max(dt, 0.001) - cursor.vx) * blend;
      cursor.vy += ((cursor.y - prevY) / Math.max(dt, 0.001) - cursor.vy) * blend;
      cursor.weight += ((engaged ? 1 : 0) - cursor.weight) * (1 - Math.exp(-dt * 6));

      const stiffness = 160 * SPEED * SPEED;
      const damping = 2 * (1 - 0.82 * BOUNCE) * Math.sqrt(stiffness);
      const lift = 0.8;
      const travel = 8 * RIPPLE_SPEED;
      const fade = Math.exp(-dt * 3.0);
      const reachLimit = grid.size * 1.5 + 2;

      for (let k = rings.length - 1; k >= 0; k--) {
        if ((clock - rings[k].born) * travel > reachLimit) rings.splice(k, 1);
      }

      const speedNow = Math.hypot(cursor.vx, cursor.vy);
      const sweepX = speedNow > 0.0001 ? -cursor.vy / speedNow : 0;
      const sweepY = speedNow > 0.0001 ? cursor.vx / speedNow : 0;
      const sweep = reduce ? 0 : Math.min(speedNow, 40) * BRUSH * 1.4;

      for (let i = 0; i < grid.count; i++) {
        const [cx, cy] = cellOf(i);
        const dx = cx - cursor.x;
        const dy = cy - cursor.y;
        const distance = Math.hypot(dx, dy);
        const t = distance / RADIUS;
        const falloff = t < 1 ? (1 - t * t) * (1 - t * t) * cursor.weight : 0;

        let targetX = 0;
        let targetY = 0;
        if (falloff > 0 && distance > 0.0001) {
          const tilt = MAX_ANGLE * falloff * (distance / Math.hypot(distance, lift));
          targetX = (dy / distance) * tilt;
          targetY = (-dx / distance) * tilt;
        }

        if (falloff > 0 && sweep > 0) {
          wx[i] += sweepX * sweep * falloff * dt * 4;
          wy[i] += sweepY * sweep * falloff * dt * 4;
        }

        glow[i] *= fade;
        for (let k = 0; k < rings.length; k++) {
          const ring = rings[k];
          const ox = cx - ring.x;
          const oy = cy - ring.y;
          const reach = Math.hypot(ox, oy);
          const now = (clock - ring.born) * travel;
          if (reach > now || reach <= now - travel * dt || reach < 0.0001) continue;
          const strength = Math.exp(-reach / (grid.size * 0.8));
          wx[i] -= (oy / reach) * 13 * strength;
          wy[i] += (ox / reach) * 13 * strength;
          glow[i] = Math.max(glow[i], strength);
        }

        if (reduce) {
          rx[i] = targetX;
          ry[i] = targetY;
        } else {
          wx[i] += (stiffness * (targetX - rx[i]) - damping * wx[i]) * dt;
          wy[i] += (stiffness * (targetY - ry[i]) - damping * wy[i]) * dt;
          rx[i] += wx[i] * dt;
          ry[i] += wy[i] * dt;
        }

        const base = i * 8;
        instances[base] = cx;
        instances[base + 1] = cy;
        toRotation(rx[i], ry[i], instances, base + 2);
        instances[base + 6] = glow[i];
        instances[base + 7] = 1.0;
      }
    };

    const render = () => {
      if (disposed || !grid.count) return;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.useProgram(shader.program);
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, instanceBuffer);
      gl.bufferData(gl.ARRAY_BUFFER, instances, gl.DYNAMIC_DRAW);

      const u = shader.uniforms;
      gl.uniformMatrix4fv(u.uProjection, false, createProjection(view.width, view.height, view.scale, 0.18));
      gl.uniform1f(u.uSize, 1 - GAP);
      gl.uniform3f(u.uFace, palette.face[0], palette.face[1], palette.face[2]);
      gl.uniform3f(u.uEdge, palette.edge[0], palette.edge[1], palette.edge[2]);
      gl.uniform3f(u.uRipple, palette.ripple[0], palette.ripple[1], palette.ripple[2]);
      const lightVec: Vec3 = [-0.42, 0.55, 0.72];
      const len = Math.hypot(...lightVec);
      gl.uniform3f(u.uLight, lightVec[0] / len, lightVec[1] / len, lightVec[2] / len);
      gl.uniform1f(u.uShading, 0.75);
      gl.uniform1f(u.uEdgeWidth, 1.0 * view.ratio);
      gl.uniform1f(u.uOpacity, 0.96);
      gl.uniform1f(u.uIsLight, palette.isLight);

      gl.enable(gl.DEPTH_TEST);
      gl.enable(gl.CULL_FACE);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(true);
      gl.cullFace(gl.BACK);
      gl.drawElementsInstanced(gl.TRIANGLES, 36, gl.UNSIGNED_SHORT, 0, grid.count);
    };

    const wake = () => {
      if (disposed || raf || document.hidden || !inView || reduce) return;
      raf = requestAnimationFrame(frame);
    };

    const frame = (now: number) => {
      raf = 0;
      if (disposed || document.hidden || !inView) return;
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
      last = now;
      step(dt);
      render();
      if (!reduce) raf = requestAnimationFrame(frame);
    };

    const resize = () => {
      const width = Math.max(1, container.clientWidth);
      const height = Math.max(1, container.clientHeight);
      view.ratio = Math.min(window.devicePixelRatio || 1, 2);
      view.width = width;
      view.height = height;
      const size = width < 640 ? 8 : 14;
      view.scale = Math.max(width, height) / (size + 0.4);
      canvas.width = Math.max(1, Math.round(width * view.ratio));
      canvas.height = Math.max(1, Math.round(height * view.ratio));
      allocate(size);
      step(0);
      render();
      wake();
    };

    const onPointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      pointer.x = e.clientX - rect.left;
      pointer.y = e.clientY - rect.top;
      pointer.inside = pointer.x >= 0 && pointer.y >= 0 && pointer.x <= rect.width && pointer.y <= rect.height;
      if (pointer.inside) pointer.moved = clock;
      wake();
    };

    const onPointerDown = (e: PointerEvent) => {
      if (reduce) return;
      const rect = container.getBoundingClientRect();
      const [ox, oy] = toWorld(e.clientX - rect.left, e.clientY - rect.top);
      rings.push({ x: ox, y: oy, born: clock });
      if (rings.length > 6) rings.shift();
      wake();
    };

    const onVisibilityChange = () => {
      last = 0;
      wake();
    };

    const onReduceChange = (e: MediaQueryListEvent) => {
      reduce = e.matches;
      last = 0;
      render();
      wake();
    };

    const intersectionObserver = new IntersectionObserver((entries) => {
      inView = entries.some((entry) => entry.isIntersecting);
      if (inView) {
        last = 0;
        wake();
      } else if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    });
    intersectionObserver.observe(container);

    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(container);

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('resize', resize, { passive: true });
    container.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('visibilitychange', onVisibilityChange);
    mediaQuery?.addEventListener('change', onReduceChange);

    syncThemeRef.current = () => {
      readPalette();
      render();
    };

    readPalette();
    resize();

    return () => {
      disposed = true;
      syncThemeRef.current = null;
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('resize', resize);
      container.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      mediaQuery?.removeEventListener('change', onReduceChange);
      intersectionObserver.disconnect();
      resizeObserver.disconnect();
      gl.deleteBuffer(vertexBuffer);
      gl.deleteBuffer(indexBuffer);
      gl.deleteBuffer(instanceBuffer);
      gl.deleteVertexArray(vao);
      gl.deleteProgram(shader.program);
    };
  }, []);

  return <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none absolute inset-0 w-full h-full z-0" />;
}
