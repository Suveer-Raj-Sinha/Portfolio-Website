import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useDeviceCapability } from '../hooks/useDeviceCapability';

gsap.registerPlugin(ScrollTrigger);

const TEX = 96;
const COUNT = TEX * TEX; // 9,216

const CAM_KEYS = [
  { p: 0.0, dist: 7.4, el: 48, az: 0, fov: 46, speed: 0.35, glow: 0.95, lens: 0.08 },
  { p: 0.25, dist: 6.3, el: 39, az: 22, fov: 47, speed: 0.48, glow: 1.2, lens: 0.26 },
  { p: 0.55, dist: 6.1, el: 42, az: 18, fov: 47, speed: 0.42, glow: 1.18, lens: 0.2 },
  { p: 0.8, dist: 5.2, el: 28, az: 52, fov: 50, speed: 0.48, glow: 1.2, lens: 0.34 },
  { p: 1.0, dist: 2.15, el: 17, az: 88, fov: 51, speed: 0.52, glow: 1.28, lens: 0.38 },
];

const ANCHOR_KEYS = [
  { p: 0.0, x: 0.7, y: 0.57 },
  { p: 0.25, x: 0.78, y: 0.16 },
  { p: 0.55, x: 0.56, y: 0.2 },
  { p: 0.8, x: 0.88, y: 0.16 },
  { p: 1.0, x: 0.51, y: 0.5 },
];

const RECT_KEYS = [
  {
    p: 0.0,
    r: [0.08, 0.2, 0.5, 0.95, 0.08, 0.2, 0.5, 0.95, 0.08, 0.2, 0.5, 0.95, 0.08, 0.2, 0.5, 0.95],
  },
  {
    p: 0.25,
    r: [0.11, 0.21, 0.56, 0.84, 0.58, 0.21, 0.94, 0.84, 0.11, 0.08, 0.68, 0.2, 0.11, 0.85, 0.94, 0.95],
  },
  {
    p: 0.55,
    r: [0.1, 0.25, 0.49, 0.85, 0.62, 0.22, 0.95, 0.85, 0.1, 0.85, 0.95, 0.96, 0.0, 0.0, 0.0, 0.0],
  },
  {
    p: 0.8,
    r: [0.05, 0.08, 0.5, 0.32, 0.05, 0.32, 0.49, 0.82, 0.51, 0.32, 0.95, 0.84, 0.05, 0.32, 0.49, 0.82],
  },
  {
    p: 1.0,
    r: [0.09, 0.18, 0.54, 0.92, 0.55, 0.17, 0.95, 0.86, 0.09, 0.18, 0.54, 0.92, 0.55, 0.17, 0.95, 0.86],
  },
];
const RECT_DIM = 0.52;

const QUAD_VS = `#version 300 es
out vec2 vUv;
out vec2 vNdc;
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  vUv = p;
  vNdc = p * 2.0 - 1.0;
  gl_Position = vec4(vNdc, 0.0, 1.0);
}`;

const SIM_FS = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;

uniform sampler2D uPos;
uniform sampler2D uVel;
uniform float uDt;
uniform float uTime;
uniform float uInit;
uniform float uSurge;

in vec2 vUv;
layout(location = 0) out vec4 oPos;
layout(location = 1) out vec4 oVel;

const float PI = 3.14159265;
const float V0 = 0.98;
const float R0 = 0.34;
const float RMAX = 3.65;

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float gauss(float a, float b) {
  return sqrt(-2.0 * log(max(a, 1e-4))) * cos(6.2831853 * b);
}

float circV(float r) {
  return V0 * r / sqrt(r * r + R0 * R0);
}

void spawn(vec2 uv, float seed, float type, bool outer, out vec3 p, out vec3 v) {
  vec2 s = uv * 437.0 + seed * vec2(13.1, 7.7);
  float a = hash12(s + 1.1);
  float b = hash12(s + 2.2);
  float c = hash12(s + 3.3);
  float d = hash12(s + 4.4);
  float e = hash12(s + 5.5);
  float f = hash12(s + 6.6);
  float g = hash12(s + 7.7);
  float h = hash12(s + 8.8);
  int t = int(type + 0.5);

  if (t == 1) {
    float r = abs(gauss(a, b)) * 0.44 + 0.06;
    float z = 2.0 * c - 1.0;
    float ph = 2.0 * PI * d;
    vec3 dir = vec3(sqrt(1.0 - z * z) * cos(ph), z, sqrt(1.0 - z * z) * sin(ph));
    p = dir * r * vec3(1.0, 0.65, 1.0);
    float rx = max(length(p.xz), 0.05);
    vec3 tang = vec3(-p.z / rx, 0.0, p.x / rx);
    v = tang * circV(rx) * 0.85 + vec3(gauss(e, f), gauss(f, g), gauss(g, e)) * 0.07;
  } else if (t == 2) {
    float r = 1.15 + 2.85 * pow(a, 0.8);
    float z = 2.0 * b - 1.0;
    float ph = 2.0 * PI * c;
    vec3 dir = vec3(sqrt(1.0 - z * z) * cos(ph), z, sqrt(1.0 - z * z) * sin(ph));
    p = dir * r;
    vec3 axis = normalize(vec3(d - 0.5, e - 0.5, f - 0.5) + 1e-3);
    v = normalize(cross(dir, axis) + 1e-3) * circV(r) * 0.58;
  } else {
    bool useOuter = outer || t == 3;
    float rn = useOuter
      ? mix(2.25, RMAX * 0.96, pow(a, 0.6))
      : mix(0.28, RMAX, pow(a, 1.65));
    float armAng = b < 0.36 ? 0.0 : (b < 0.72 ? PI : (b < 0.86 ? 0.5 * PI : 1.5 * PI));
    float th = armAng + log(rn / 0.38) / 0.25;
    float sig = 0.17 + 0.22 * (1.0 - rn / RMAX);
    th += gauss(c, d) * sig;
    float y = gauss(e, f) * (0.025 + 0.065 * (1.0 - rn / RMAX));
    p = vec3(rn * cos(th), y, rn * sin(th));
    vec3 tang = vec3(-sin(th), 0.0, cos(th));
    v = tang * circV(rn) * (0.98 + 0.06 * g) + vec3(gauss(g, h), 0.0, gauss(h, g)) * 0.02;
  }
}

void main() {
  vec4 P = texture(uPos, vUv);
  vec4 V = texture(uVel, vUv);
  float type = V.w;
  vec3 p = P.xyz;
  vec3 v = V.xyz;
  float age = P.w;

  if (uInit > 0.5) {
    float tr = hash12(vUv * 91.7 + 3.1);
    type = tr < 0.75 ? 0.0 : (tr < 0.82 ? 3.0 : (tr < 0.93 ? 1.0 : 2.0));
    spawn(vUv, 0.123, type, false, p, v);
    oPos = vec4(p, 10.0);
    oVel = vec4(v, type);
    return;
  }

  float r2 = dot(p, p);
  float r = sqrt(max(r2, 1e-5));
  float diffBoost = 1.0 + 0.22 * exp(-r * 0.65) + uSurge * 0.25;
  vec3 acc = -(V0 * V0 * diffBoost) * p / (r2 + R0 * R0);
  int t = int(type + 0.5);

  float radialLen = max(length(p.xz), 0.05);
  vec2 radialDir = p.xz / radialLen;
  float wavePhase = radialLen * 1.9 - uTime * 0.65;
  float waveAmp = (0.09 + uSurge * 0.1) * smoothstep(0.2, 1.1, radialLen);

  if (t == 0 || t == 3) {
    acc.y += -4.4 * p.y + sin(wavePhase + p.x * 0.55) * waveAmp * 1.8;
    v.y *= 1.0 - 0.26 * uDt;
  }
  if (t == 3) {
    acc.xz += -(0.12 + uSurge * 0.08) * radialDir;
  }

  acc.xz += radialDir * (cos(wavePhase) * waveAmp * 0.6);

  v += acc * uDt;
  p += v * uDt;
  age += uDt;

  if (r < 0.10 || r > 7.0 || any(isnan(p))) {
    spawn(vUv, uTime * 0.15 + 17.0, type, true, p, v);
    age = 0.0;
  }

  oPos = vec4(p, age);
  oVel = vec4(v, type);
}`;

const POINTS_VS = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;

uniform sampler2D uPos;
uniform sampler2D uVel;
uniform mat4 uVP;
uniform float uCamDist;
uniform float uTime;
uniform float uGlow;
uniform float uLens;
uniform float uDpr;
uniform float uRefDist;
uniform float uRectK;
uniform vec2 uCoreNdc;
uniform vec3 uAccent;
uniform vec4 uRects[4];

out vec3 vColor;
out float vAlpha;
out float vHero;

float hash11(float x) {
  x = fract(x * 0.1031);
  x *= x + 33.33;
  x *= x + x;
  return fract(x);
}

void main() {
  int id = gl_VertexID;
  int row = id / 96;
  ivec2 tc = ivec2(id - row * 96, row);
  vec4 P = texelFetch(uPos, tc, 0);
  vec4 V = texelFetch(uVel, tc, 0);
  vec3 p = P.xyz;
  int t = int(V.w + 0.5);
  float rid = hash11(float(id) + 0.5);
  float rLen = length(p);
  float rn = clamp(rLen / 3.65, 0.0, 1.0);
  float hero = rid > 0.94 ? 1.0 : 0.0;
  vHero = hero;

  vec4 clip = uVP * vec4(p, 1.0);
  vec2 ndc = clip.xy / max(clip.w, 1e-4);

  vec2 dd = ndc - uCoreNdc;
  float rr = dot(dd, dd);
  ndc += dd * (uLens * 0.022 / (rr + 0.018));
  gl_Position = vec4(ndc * clip.w, clip.z, clip.w);

  float behindCore = step(uCamDist, clip.w) * exp(-rr * 18.0);
  float depthWeight = mix(1.0, 0.55, behindCore * clamp(uLens * 2.2, 0.0, 1.0));

  vec3 hotCore = vec3(1.0, 0.96, 0.88);
  vec3 midArm = mix(uAccent, vec3(1.0, 0.82, 0.52), 0.25);
  vec3 ember = uAccent * 0.28;
  vec3 col = mix(hotCore, midArm, smoothstep(0.0, 0.32, rn));
  col = mix(col, ember, smoothstep(0.32, 1.0, rn));
  if (rid < 0.045) col = vec3(0.84, 0.92, 1.0) * 0.92;
  if (hero > 0.5) col = mix(col, hotCore, 0.45);

  float bright = (0.68 + 0.95 * hash11(float(id) * 1.7 + 3.0)) * mix(1.0, 1.7, hero);
  if (t == 3) bright *= 1.45;
  float ang = atan(p.z, p.x);

  float waveCrest = 0.5 + 0.5 * sin(rLen * 1.9 - uTime * 0.65 + ang * 2.0);
  bright *= 0.82 + 0.42 * waveCrest;

  float fadeIn = smoothstep(0.0, 1.5, P.w);
  float fadeCore = smoothstep(0.10, 0.32, rLen);
  float dist = clip.w;
  float distFade = clamp(1.4 - dist / 16.0, 0.4, 1.05);

  vec2 u = vec2(ndc.x * 0.5 + 0.5, 0.5 - ndc.y * 0.5);
  float mask = 1.0;
  for (int i = 0; i < 4; i++) {
    vec4 rc = uRects[i];
    float f = 0.055;
    float ix = smoothstep(rc.x - f, rc.x + f, u.x) * (1.0 - smoothstep(rc.z - f, rc.z + f, u.x));
    float iy = smoothstep(rc.y - f, rc.y + f, u.y) * (1.0 - smoothstep(rc.w - f, rc.w + f, u.y));
    mask = min(mask, mix(1.0, uRectK, ix * iy));
  }

  vAlpha = bright * uGlow * 0.98 * fadeIn * fadeCore * distFade * mask * depthWeight;
  vColor = col;

  float baseSize = (0.64 + 0.84 * hash11(float(id) * 2.3 + 7.0)) * mix(1.0, 1.5, hero);
  float waveSize = 0.88 + 0.24 * waveCrest;
  float size = baseSize * waveSize * uDpr * clamp(uRefDist / max(dist, 0.25), 0.55, 1.5);
  if (t == 3) size *= 1.1;
  gl_PointSize = size;
}`;

const POINTS_FS = `#version 300 es
precision highp float;
in vec3 vColor;
in float vAlpha;
in float vHero;
out vec4 o;
void main() {
  vec2 centered = (gl_PointCoord - 0.5) * 2.0;
  float d2 = dot(centered, centered);
  if (d2 > 1.0) discard;
  float falloff = 1.0 - sqrt(d2);
  float a = mix(falloff * falloff, falloff * 1.3, vHero);
  o = vec4(vColor * a * vAlpha, 0.0);
}`;

const RING_FS = `#version 300 es
precision highp float;
uniform vec2 uCoreNdc;
uniform float uAspect;
uniform float uRingR;
uniform float uGlow;
uniform float uTime;
uniform vec3 uAccent;
in vec2 vNdc;
out vec4 o;
void main() {
  vec2 delta = (vNdc - uCoreNdc) * vec2(uAspect, 1.0);
  float l = length(delta) / max(uRingR, 1e-4);
  float ang = atan(delta.y, delta.x);
  float waveHalo = 1.0 + 0.12 * sin(l * 3.2 - uTime * 0.7 + ang * 2.0);
  float e = (l - 1.0) * 5.0;
  float ring = exp(-e * e);
  float halo = exp(-max(l - 1.0, 0.0) * 0.9) * 0.13 * waveHalo * step(1.0, l);
  vec3 c = mix(vec3(1.0, 0.945, 0.84), uAccent, 0.35);
  o = vec4(c * (ring * 0.55 + halo) * uGlow, 0.0);
}`;

function perspective(out: Float32Array, fovDeg: number, aspect: number, near: number, far: number, ox: number, oy: number) {
  const f = 1 / Math.tan((fovDeg * Math.PI) / 360);
  out.fill(0);
  out[0] = f / aspect;
  out[5] = f;
  out[8] = -ox;
  out[9] = -oy;
  out[10] = (far + near) / (near - far);
  out[11] = -1;
  out[14] = (2 * far * near) / (near - far);
}

function lookAtOrigin(out: Float32Array, ex: number, ey: number, ez: number) {
  let zx = ex, zy = ey, zz = ez;
  const zl = Math.hypot(zx, zy, zz) || 1;
  zx /= zl; zy /= zl; zz /= zl;
  let xx = zz, xy = 0, xz = -zx;
  const xl = Math.hypot(xx, xy, xz) || 1;
  xx /= xl; xy /= xl; xz /= xl;
  const yx = zy * xz - zz * xy;
  const yy = zz * xx - zx * xz;
  const yz = zx * xy - zy * xx;
  out[0] = xx; out[1] = yx; out[2] = zx; out[3] = 0;
  out[4] = xy; out[5] = yy; out[6] = zy; out[7] = 0;
  out[8] = xz; out[9] = yz; out[10] = zz; out[11] = 0;
  out[12] = -(xx * ex + xy * ey + xz * ez);
  out[13] = -(yx * ex + yy * ey + yz * ez);
  out[14] = -(zx * ex + zy * ey + zz * ez);
  out[15] = 1;
}

function mul(out: Float32Array, a: Float32Array, b: Float32Array) {
  for (let c = 0; c < 4; c++) {
    for (let r = 0; r < 4; r++) {
      out[c * 4 + r] =
        a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    }
  }
}

const smoother = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

function lerpKey<K extends { p: number }>(keys: readonly K[], p: number): K {
  const first = keys[0];
  const last = keys[keys.length - 1];
  if (p <= first.p) return first;
  if (p >= last.p) return last;
  let i = 0;
  while (i < keys.length - 2 && p > keys[i + 1].p) i++;
  const a = keys[i];
  const b = keys[i + 1];
  const t = smoother((p - a.p) / (b.p - a.p));
  const out: Record<string, number> = { p };
  (Object.keys(a) as (keyof K & string)[]).forEach((k) => {
    if (k === 'p') return;
    const av = a[k] as unknown as number;
    const bv = b[k] as unknown as number;
    out[k] = av + (bv - av) * t;
  });
  return out as unknown as K;
}

function lerpRects(p: number, out: Float32Array) {
  const first = RECT_KEYS[0];
  const last = RECT_KEYS[RECT_KEYS.length - 1];
  if (p <= first.p) { out.set(first.r); return; }
  if (p >= last.p) { out.set(last.r); return; }
  let i = 0;
  while (i < RECT_KEYS.length - 2 && p > RECT_KEYS[i + 1].p) i++;
  const a = RECT_KEYS[i];
  const b = RECT_KEYS[i + 1];
  const t = smoother((p - a.p) / (b.p - a.p));
  for (let k = 0; k < 16; k++) out[k] = a.r[k] + (b.r[k] - a.r[k]) * t;
}

function readAccent(): [number, number, number] {
  const fallback: [number, number, number] = [217 / 255, 142 / 255, 63 / 255];
  try {
    let v = getComputedStyle(document.documentElement).getPropertyValue('--color-accent').trim();
    if (!v.startsWith('#')) return fallback;
    v = v.slice(1);
    if (v.length === 3) v = v.split('').map((c) => c + c).join('');
    if (v.length < 6) return fallback;
    const n = parseInt(v.slice(0, 6), 16);
    if (Number.isNaN(n)) return fallback;
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  } catch {
    return fallback;
  }
}

function shouldUseFallback() {
  if (typeof window === 'undefined') return true;
  const nav = navigator as Navigator & { deviceMemory?: number };
  if (nav.deviceMemory !== undefined && nav.deviceMemory <= 2) return true;
  if (nav.hardwareConcurrency !== undefined && nav.hardwareConcurrency <= 2) return true;
  return false;
}

interface Frame {
  time: number;
  dtSim: number;
  step: boolean;
  surge: number;
  dist: number;
  el: number;
  az: number;
  fov: number;
  speed: number;
  glow: number;
  lens: number;
  ax: number;
  ay: number;
  rects: Float32Array;
  accent: [number, number, number];
  dpr: number;
}

interface Controller {
  frame: (f: Frame) => void;
  destroy: () => void;
}

function createController(canvas: HTMLCanvasElement): Controller | null {
  const gl = canvas.getContext('webgl2', {
    alpha: true,
    antialias: false,
    depth: false,
    stencil: false,
    premultipliedAlpha: true,
    powerPreference: 'high-performance',
  });
  if (!gl) return null;
  if (!gl.getExtension('EXT_color_buffer_float')) return null;
  const loseExt = gl.getExtension('WEBGL_lose_context');

  const compile = (type: number, src: string) => {
    const sh = gl.createShader(type);
    if (!sh) return null;
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      gl.deleteShader(sh);
      return null;
    }
    return sh;
  };

  const makeProgram = (vsSrc: string, fsSrc: string) => {
    const vs = compile(gl.VERTEX_SHADER, vsSrc);
    const fs = compile(gl.FRAGMENT_SHADER, fsSrc);
    if (!vs || !fs) return null;
    const prog = gl.createProgram();
    if (!prog) return null;
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      gl.deleteProgram(prog);
      return null;
    }
    return prog;
  };

  const simProg = makeProgram(QUAD_VS, SIM_FS);
  const ptsProg = makeProgram(POINTS_VS, POINTS_FS);
  const ringProg = makeProgram(QUAD_VS, RING_FS);
  if (!simProg || !ptsProg || !ringProg) return null;

  const locFor = (prog: WebGLProgram) => {
    const cache = new Map<string, WebGLUniformLocation | null>();
    return (name: string) => {
      if (!cache.has(name)) cache.set(name, gl.getUniformLocation(prog, name));
      return cache.get(name) ?? null;
    };
  };
  const su = locFor(simProg);
  const pu = locFor(ptsProg);
  const ru = locFor(ringProg);

  const makePair = () => {
    const mk = () => {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, TEX, TEX, 0, gl.RGBA, gl.FLOAT, null);
      return t;
    };
    const pos = mk();
    const vel = mk();
    const fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, pos, 0);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, vel, 0);
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
    const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    return { pos, vel, fbo, ok };
  };

  const pairA = makePair();
  const pairB = makePair();
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  if (!pairA.ok || !pairB.ok) return null;

  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);

  let read = pairA;
  let write = pairB;

  const runSim = (dt: number, time: number, init: boolean, surge: number) => {
    gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, write.fbo);
    gl.viewport(0, 0, TEX, TEX);
    gl.useProgram(simProg);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, read.pos);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, read.vel);
    gl.uniform1i(su('uPos'), 0);
    gl.uniform1i(su('uVel'), 1);
    gl.uniform1f(su('uDt'), dt);
    gl.uniform1f(su('uTime'), time);
    gl.uniform1f(su('uInit'), init ? 1 : 0);
    gl.uniform1f(su('uSurge'), surge);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    const tmp = read;
    read = write;
    write = tmp;
  };

  runSim(0, 0, true, 0);

  const proj = new Float32Array(16);
  const view = new Float32Array(16);
  const vp = new Float32Array(16);

  const frame = (f: Frame) => {
    if (gl.isContextLost()) return;
    if (f.step) runSim(f.dtSim, f.time, false, f.surge);

    const w = canvas.width;
    const h = canvas.height;
    const aspect = w / Math.max(h, 1);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE);

    const el = (f.el * Math.PI) / 180;
    const az = (f.az * Math.PI) / 180;
    const ex = f.dist * Math.cos(el) * Math.sin(az);
    const ey = f.dist * Math.sin(el);
    const ez = f.dist * Math.cos(el) * Math.cos(az);

    const cx = f.ax * 2 - 1;
    const cy = 1 - f.ay * 2;
    perspective(proj, f.fov, aspect, 0.05, 60, cx, cy);
    lookAtOrigin(view, ex, ey, ez);
    mul(vp, proj, view);

    gl.useProgram(ringProg);
    gl.uniform2f(ru('uCoreNdc'), cx, cy);
    gl.uniform1f(ru('uAspect'), aspect);
    gl.uniform1f(ru('uRingR'), 0.14 / (f.dist * Math.tan((f.fov * Math.PI) / 360)));
    gl.uniform1f(ru('uGlow'), f.glow);
    gl.uniform1f(ru('uTime'), f.time);
    gl.uniform3f(ru('uAccent'), f.accent[0], f.accent[1], f.accent[2]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.useProgram(ptsProg);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, read.pos);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, read.vel);
    gl.uniform1i(pu('uPos'), 0);
    gl.uniform1i(pu('uVel'), 1);
    gl.uniformMatrix4fv(pu('uVP'), false, vp);
    gl.uniform1f(pu('uCamDist'), f.dist);
    gl.uniform1f(pu('uTime'), f.time);
    gl.uniform1f(pu('uGlow'), f.glow);
    gl.uniform1f(pu('uLens'), f.lens);
    gl.uniform1f(pu('uDpr'), f.dpr);
    gl.uniform1f(pu('uRefDist'), 6.0);
    gl.uniform1f(pu('uRectK'), RECT_DIM);
    gl.uniform2f(pu('uCoreNdc'), cx, cy);
    gl.uniform3f(pu('uAccent'), f.accent[0], f.accent[1], f.accent[2]);
    gl.uniform4fv(pu('uRects'), f.rects);
    gl.drawArrays(gl.POINTS, 0, COUNT);
  };

  const destroy = () => {
    [pairA, pairB].forEach((p) => {
      gl.deleteTexture(p.pos);
      gl.deleteTexture(p.vel);
      gl.deleteFramebuffer(p.fbo);
    });
    gl.deleteVertexArray(vao);
    gl.deleteProgram(simProg);
    gl.deleteProgram(ptsProg);
    gl.deleteProgram(ringProg);
    window.setTimeout(() => {
      if (!canvas.isConnected) loseExt?.loseContext();
    }, 0);
  };

  return { frame, destroy };
}

export function GalaxyScene() {
  const { prefersReducedMotion, ready } = useDeviceCapability();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [fallback, setFallback] = useState<boolean>(() => shouldUseFallback());

  useEffect(() => {
    if (!ready) return;
    const root = rootRef.current;
    if (!root) return;

    const heroEl = document.querySelector('#hero');
    const skillsEl = document.querySelector('#skills');
    const projectsEl = document.querySelector('#projects');
    const aboutEl = document.querySelector('#about');
    const journeyEl = document.querySelector('#journey');
    const contactEl = document.querySelector('#contact');

    const firstSel = skillsEl ? '#skills' : projectsEl ? '#projects' : aboutEl ? '#about' : null;
    const canvas = canvasRef.current;
    let ctrl: Controller | null = null;

    if (!fallback) {
      ctrl = canvas ? createController(canvas) : null;
      if (!ctrl) {
        setFallback(true);
        return;
      }
    }

    let curP = 0;
    let targetP = 0;
    let isVisible = false;

    const nudge = { x: 0, y: 0, tx: 0, ty: 0, surge: 0 };
    const onNudge = (e: Event) => {
      const d = (e as CustomEvent<{ x?: number; y?: number; surge?: number }>).detail;
      if (!d) return;
      if (typeof d.x === 'number') nudge.tx = d.x * 1.1;
      if (typeof d.y === 'number') nudge.ty = d.y * 1.1;
      nudge.surge = typeof d.surge === 'number' ? Math.max(0.2, d.surge * 0.75) : 0.75;
    };
    window.addEventListener('galaxy:nudge', onNudge);

    const rects = new Float32Array(16);
    let accent = readAccent();
    let elapsed = 0;
    let stepCount = 0;
    const simEvery = 2;
    const isMobile = window.innerWidth < 768;
    const dpr = isMobile ? 1.0 : Math.min(window.devicePixelRatio || 1, 1.25);
    let running = false;
    let poseIdx = -1;

    const setRootAlpha = (alpha: number) => {
      const nextVis = alpha > 0.01;
      if (nextVis !== isVisible) {
        isVisible = nextVis;
        root.style.opacity = String(alpha);
        root.style.visibility = nextVis ? 'visible' : 'hidden';
      } else if (nextVis) {
        root.style.opacity = String(alpha);
      }
    };

    const isInHero = () => {
      const vh = window.innerHeight || 1;
      if (window.scrollY < 80) return true;
      if (heroEl) {
        const r = heroEl.getBoundingClientRect();
        if (r.top <= 0 && r.bottom > vh * 0.35) return true;
      }
      return false;
    };

    const syncHeroVisibility = () => {
      if (fallback) {
        setRootAlpha(isInHero() ? 0.45 : 0.85);
        return false;
      }
      if (isInHero()) {
        setRootAlpha(0);
        return true;
      }
      setRootAlpha(1);
      return false;
    };

    const applySize = () => {
      if (!canvas) return;
      const w = Math.max(1, Math.round(window.innerWidth * dpr));
      const h = Math.max(1, Math.round(window.innerHeight * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
    };

    const build = (p: number, time: number, step: boolean): Frame => {
      const cam = lerpKey(CAM_KEYS, p);
      const anc = lerpKey(ANCHOR_KEYS, p);
      lerpRects(p, rects);
      const nudgeEnv = 1.0 - Math.max(0, (p - 0.62) / 0.38);
      return {
        time,
        dtSim: 0,
        step,
        surge: nudge.surge,
        dist: cam.dist - nudge.surge * 0.18,
        el: cam.el,
        az: cam.az + (prefersReducedMotion ? 0 : time * 0.22),
        fov: cam.fov,
        speed: cam.speed + nudge.surge * 0.15,
        glow: cam.glow + nudge.surge * 0.12,
        lens: cam.lens,
        ax: anc.x + nudge.x * nudgeEnv,
        ay: anc.y + nudge.y * nudgeEnv,
        rects,
        accent,
        dpr,
      };
    };

    const renderStatic = () => {
      if (!ctrl || syncHeroVisibility()) return;
      applySize();
      const poses = [0.25, 0.55, 0.8, 1];
      const idx = curP < 0.4 ? 0 : curP < 0.68 ? 1 : curP < 0.9 ? 2 : 3;
      poseIdx = idx;
      ctrl.frame(build(poses[idx], 0, false));
    };

    const tick = (_time: number, deltaMs: number) => {
      if (!ctrl || document.hidden) return;
      if (syncHeroVisibility()) return;

      const dt = Math.min(deltaMs / 1000, 1 / 30);
      elapsed += dt;

      curP += (targetP - curP) * Math.min(1, dt * 4.2);
      nudge.x += (nudge.tx - nudge.x) * Math.min(1, dt * 3.0);
      nudge.y += (nudge.ty - nudge.y) * Math.min(1, dt * 3.0);
      nudge.surge = Math.max(0, nudge.surge - dt * 0.45);

      stepCount += 1;
      const step = stepCount % simEvery === 0;
      const f = build(curP, elapsed, step);
      f.dtSim = dt * f.speed * simEvery;
      ctrl.frame(f);
    };

    function startLoop() {
      if (running || !ctrl || prefersReducedMotion) return;
      running = true;
      applySize();
      gsap.ticker.add(tick);
    }

    function stopLoop() {
      if (!running) return;
      running = false;
      gsap.ticker.remove(tick);
    }

    const stopEls: Element[] = [];
    const stopP: number[] = [];
    if (skillsEl) {
      stopEls.push(skillsEl);
      stopP.push(0.0);
    }
    if (projectsEl) {
      stopEls.push(projectsEl);
      stopP.push(stopEls.length === 0 ? 0.0 : 0.25);
    }
    if (aboutEl) {
      stopEls.push(aboutEl);
      stopP.push(0.55);
    }
    if (journeyEl) {
      stopEls.push(journeyEl);
      stopP.push(0.8);
    }
    if (contactEl) {
      stopEls.push(contactEl);
      stopP.push(1.0);
    }

    let cachedTops: number[] = [];
    const refreshTops = () => {
      const y = window.scrollY;
      cachedTops = stopEls.map((el) => el.getBoundingClientRect().top + y);
    };

    const progressFromScroll = () => {
      if (cachedTops.length === 0) return 0;
      const y = window.scrollY;
      if (y <= cachedTops[0]) return stopP[0];
      for (let k = 0; k < cachedTops.length - 1; k++) {
        if (y < cachedTops[k + 1]) {
          const span = Math.max(1, cachedTops[k + 1] - cachedTops[k]);
          return stopP[k] + ((y - cachedTops[k]) / span) * (stopP[k + 1] - stopP[k]);
        }
      }
      return stopP[stopP.length - 1] ?? 1;
    };

    const onResize = () => {
      applySize();
      refreshTops();
      targetP = progressFromScroll();
      syncHeroVisibility();
      if (prefersReducedMotion) {
        curP = targetP;
        renderStatic();
      }
    };
    window.addEventListener('resize', onResize);

    const mo = new MutationObserver(() => {
      accent = readAccent();
      if (prefersReducedMotion) renderStatic();
    });
    mo.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme', 'style', 'class'],
    });

    const onLost = (e: Event) => {
      e.preventDefault();
      stopLoop();
      ctrl = null;
      setFallback(true);
    };
    const onRestored = () => {
      if (!canvas) return;
      ctrl = createController(canvas);
      if (!ctrl) {
        setFallback(true);
        return;
      }
      setFallback(false);
      if (prefersReducedMotion) renderStatic();
      else if (visActive) startLoop();
    };
    canvas?.addEventListener('webglcontextlost', onLost);
    canvas?.addEventListener('webglcontextrestored', onRestored);

    let visActive = false;

    const ctx = gsap.context(() => {
      syncHeroVisibility();
      if (fallback || !firstSel) return;

      const syncProgress = () => {
        syncHeroVisibility();
        targetP = progressFromScroll();
        if (prefersReducedMotion) {
          curP = targetP;
          const idx = curP < 0.4 ? 0 : curP < 0.68 ? 1 : curP < 0.9 ? 2 : 3;
          if (idx !== poseIdx) renderStatic();
        }
      };

      const endSel = contactEl ? '#contact' : undefined;

      ScrollTrigger.create({
        trigger: firstSel,
        ...(endSel ? { endTrigger: endSel, end: 'bottom bottom' } : { end: 'max' }),
        start: 'top bottom',
        onUpdate: syncProgress,
        onRefresh: () => {
          refreshTops();
          targetP = progressFromScroll();
          curP = targetP;
          syncHeroVisibility();
        },
      });

      const visTrigger = ScrollTrigger.create({
        trigger: firstSel,
        ...(endSel ? { endTrigger: endSel, end: 'bottom top' } : { end: 'max' }),
        start: 'top bottom',
        onToggle: (self) => {
          visActive = self.isActive;
          if (self.isActive) startLoop();
          else stopLoop();
        },
      });
      visActive = visTrigger.isActive;
    }, root);

    applySize();
    refreshTops();
    targetP = progressFromScroll();
    curP = targetP;
    syncHeroVisibility();
    if (!fallback) {
      if (prefersReducedMotion) renderStatic();
      else if (visActive) startLoop();
    }

    const raf = window.requestAnimationFrame(() => {
      refreshTops();
      ScrollTrigger.refresh();
      targetP = progressFromScroll();
      curP = targetP;
      syncHeroVisibility();
    });

    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('galaxy:nudge', onNudge);
      stopLoop();
      ctx.revert();
      mo.disconnect();
      window.removeEventListener('resize', onResize);
      canvas?.removeEventListener('webglcontextlost', onLost);
      canvas?.removeEventListener('webglcontextrestored', onRestored);
      ctrl?.destroy();
      ctrl = null;
    };
  }, [ready, prefersReducedMotion, fallback]);

  return (
    <div ref={rootRef} className="galaxy-root" aria-hidden="true">
      {fallback ? (
        <div className="galaxy-fallback" />
      ) : (
        <canvas ref={canvasRef} className="galaxy-canvas" />
      )}
    </div>
  );
}