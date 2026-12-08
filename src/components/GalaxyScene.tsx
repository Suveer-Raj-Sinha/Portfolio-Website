import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useDeviceCapability } from '../hooks/useDeviceCapability';

gsap.registerPlugin(ScrollTrigger);

/**
 * GalaxyScene — one persistent, GPU-powered spiral galaxy behind About → Journey → Contact.
 *
 * - Raw WebGL2 GPGPU: position + velocity state textures (128x128 = 16,384 particles),
 *   ping-pong framebuffers (MRT), one instanced point draw, one render loop (gsap.ticker).
 * - The simulation is never restarted; the camera is driven by scroll position (ScrollTrigger,
 *   scrubbed), so it is smooth and fully reversible.
 * - The loop only runs while the three sections are near the viewport.
 * - Falls back to a static CSS galaxy on phones, weak devices, or if WebGL2 float rendering fails.
 *
 * TUNING: CAM_KEYS (camera per scroll position), ANCHOR_KEYS (where the core sits on screen),
 * RECT_KEYS (quiet zones that keep text readable), RECT_DIM (how dark those zones get).
 */

// ── Fixed particle budget ────────────────────────────────────────────────────
const TEX = 128;
const COUNT = TEX * TEX; // 16,384

// ── Scroll → camera (p = 0 About snapped, 0.5 Journey snapped, 1 Contact snapped) ──
const CAM_KEYS = [
  { p: 0.0, dist: 7.5, el: 48, az: 0, fov: 46, speed: 0.6, glow: 0.95, lens: 0.0 }, // Skills (pre-roll)
  { p: 0.33, dist: 7.0, el: 44, az: 14, fov: 47, speed: 0.7, glow: 1.0, lens: 0.1 }, // About
  { p: 0.66, dist: 5.6, el: 30, az: 48, fov: 50, speed: 0.9, glow: 1.15, lens: 0.3 }, // Journey
  { p: 1.0, dist: 2.2, el: 18, az: 85, fov: 50, speed: 0.9, glow: 1.2, lens: 0.25 }, // Contact: big and close
];

// Where the bright core sits on screen (0–1, y down)
const ANCHOR_KEYS = [
  { p: 0.0, x: 0.7, y: 0.57 }, // Skills: lined up with the CORE STACK node
  { p: 0.33, x: 0.54, y: 0.55 }, // About: the gap between the two text columns
  { p: 0.66, x: 0.9, y: 0.15 }, // Journey: top right, where the ship lands
  { p: 1.0, x: 0.51, y: 0.5 }, // Contact: the gap between headline and console
];

// Upright screens: About = the empty top-right corner (right of the headline);
// Projects = the gap between the project strip and the spec panel.
const ANCHOR_KEYS_PORTRAIT = [
  { p: 0.0, x: 0.5, y: 0.45 }, // Skills: replaced by the measured CORE STACK position
  { p: 0.165, x: 0.74, y: 0.665 }, // Projects
  { p: 0.33, x: 0.8, y: 0.21 }, // About
  { p: 0.66, x: 0.9, y: 0.15 }, // Journey
  { p: 1.0, x: 0.51, y: 0.5 }, // Contact
];

// Skills quiet zones when the screen is upright (phones / tablets in portrait):
// the header band at the top and the two info blocks at the bottom, the orbit stays clear.
const SKILLS_RECTS_PORTRAIT = [
  0.05, 0.08, 0.95, 0.22, 0.05, 0.64, 0.95, 0.98, 0.05, 0.08, 0.95, 0.22, 0.05, 0.64, 0.95, 0.98,
];

// Quiet zones (x0, y0, x1, y1 in 0–1 screen space), four per section.
const RECT_KEYS = [
  {
    p: 0.0, // Skills (left text column)
    r: [0.08, 0.2, 0.5, 0.95, 0.08, 0.2, 0.5, 0.95, 0.08, 0.2, 0.5, 0.95, 0.08, 0.2, 0.5, 0.95],
  },
  {
    p: 0.33, // About
    r: [0.1, 0.18, 0.5, 0.88, 0.6, 0.2, 0.95, 0.85, 0.1, 0.18, 0.5, 0.88, 0.6, 0.2, 0.95, 0.85],
  },
  {
    p: 0.66, // Journey
    r: [0.05, 0.08, 0.5, 0.32, 0.05, 0.32, 0.49, 0.82, 0.51, 0.32, 0.95, 0.84, 0.05, 0.32, 0.49, 0.82],
  },
  {
    p: 1.0, // Contact
    r: [0.09, 0.18, 0.54, 0.92, 0.55, 0.17, 0.95, 0.86, 0.09, 0.18, 0.54, 0.92, 0.55, 0.17, 0.95, 0.86],
  },
];

// Upright screens (phones / tablets in portrait): the layouts stack vertically, so the quiet zones
// and the core position are different from the desktop ones. Projects gets its own key (p ≈ 0.165).
const RECT_KEYS_PORTRAIT = [
  { p: 0.0, r: SKILLS_RECTS_PORTRAIT }, // Skills: title band + the two info blocks, orbit stays clear
  {
    p: 0.165, // Projects: header band + spec panel (the screenshot above it needs no dimming)
    r: [0.05, 0.08, 0.95, 0.2, 0.05, 0.68, 0.95, 0.97, 0.05, 0.08, 0.95, 0.2, 0.05, 0.68, 0.95, 0.97],
  },
  {
    p: 0.33, // About: headline (left), paragraphs, personal panels. Top-right stays clear for the core
    r: [0.05, 0.12, 0.52, 0.34, 0.05, 0.35, 0.85, 0.58, 0.05, 0.62, 0.95, 0.97, 0.05, 0.62, 0.95, 0.97],
  },
  RECT_KEYS[2],
  RECT_KEYS[3],
];
const RECT_DIM = 0.3; // particle brightness inside quiet zones (1 = no dimming)

// ── Shaders ──────────────────────────────────────────────────────────────────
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

in vec2 vUv;
layout(location = 0) out vec4 oPos;
layout(location = 1) out vec4 oVel;

const float PI = 3.14159265;
const float V0 = 0.95;
const float R0 = 0.35;
const float RMAX = 3.6;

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

// types: 0 disc, 1 bulge, 2 halo, 3 inflow stream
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
    // bulge: dense flattened ellipsoid around the core
    float r = abs(gauss(a, b)) * 0.45 + 0.06;
    float z = 2.0 * c - 1.0;
    float ph = 2.0 * PI * d;
    vec3 dir = vec3(sqrt(1.0 - z * z) * cos(ph), z, sqrt(1.0 - z * z) * sin(ph));
    p = dir * r * vec3(1.0, 0.7, 1.0);
    float rx = max(length(p.xz), 0.05);
    vec3 tang = vec3(-p.z / rx, 0.0, p.x / rx);
    v = tang * circV(rx) * 0.8 + vec3(gauss(e, f), gauss(f, g), gauss(g, e)) * 0.08;
  } else if (t == 2) {
    // halo: sparse sphere on slow tilted orbits
    float r = 1.2 + 2.8 * pow(a, 0.8);
    float z = 2.0 * b - 1.0;
    float ph = 2.0 * PI * c;
    vec3 dir = vec3(sqrt(1.0 - z * z) * cos(ph), z, sqrt(1.0 - z * z) * sin(ph));
    p = dir * r;
    vec3 axis = normalize(vec3(d - 0.5, e - 0.5, f - 0.5) + 1e-3);
    v = normalize(cross(dir, axis) + 1e-3) * circV(r) * 0.55;
  } else {
    // disc / inflow: two major + two minor logarithmic spiral arms
    bool useOuter = outer || t == 3;
    float rn = useOuter
      ? mix(2.3, RMAX * 0.96, pow(a, 0.6))
      : mix(0.3, RMAX, pow(a, 1.7));
    float armAng = b < 0.35 ? 0.0 : (b < 0.70 ? PI : (b < 0.85 ? 0.5 * PI : 1.5 * PI));
    float th = armAng + log(rn / 0.4) / 0.26;
    float sig = 0.20 + 0.25 * (1.0 - rn / RMAX);
    th += gauss(c, d) * sig;
    float y = gauss(e, f) * (0.03 + 0.07 * (1.0 - rn / RMAX));
    p = vec3(rn * cos(th), y, rn * sin(th));
    vec3 tang = vec3(-sin(th), 0.0, cos(th));
    v = tang * circV(rn) * (0.97 + 0.06 * g) + vec3(gauss(g, h), 0.0, gauss(h, g)) * 0.02;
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
    type = tr < 0.74 ? 0.0 : (tr < 0.80 ? 3.0 : (tr < 0.92 ? 1.0 : 2.0));
    spawn(vUv, 0.123, type, false, p, v);
    oPos = vec4(p, 10.0);
    oVel = vec4(v, type);
    return;
  }

  // Logarithmic potential: flat rotation curve
  float r2 = dot(p, p);
  vec3 acc = -V0 * V0 * p / (r2 + R0 * R0);
  int t = int(type + 0.5);

  if (t == 0 || t == 3) {
    acc.y -= 4.0 * p.y;            // keep the disc thin
    v.y *= 1.0 - 0.25 * uDt;
  }
  if (t == 3) {
    vec2 q = p.xz;
    float rl = max(length(q), 0.05);
    acc.xz += -0.16 * q / rl;      // inflow streams spiral toward the core
  }

  // Gentle turbulence so orbits never look mechanical
  acc += 0.05 * vec3(
    sin(p.y * 2.1 + uTime * 0.30),
    sin(p.z * 1.7 - uTime * 0.25),
    sin(p.x * 2.3 + uTime * 0.20)
  );

  v += acc * uDt;
  p += v * uDt;
  age += uDt;

  float r = length(p);
  bool bad = r < 0.10 || r > 7.0 || any(isnan(p));
  if (bad) {
    spawn(vUv, uTime * 0.37 + 17.0, type, true, p, v);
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

float hash11(float x) {
  x = fract(x * 0.1031);
  x *= x + 33.33;
  x *= x + x;
  return fract(x);
}

void main() {
  int id = gl_VertexID;
  ivec2 tc = ivec2(id & 127, id >> 7);
  vec4 P = texelFetch(uPos, tc, 0);
  vec4 V = texelFetch(uVel, tc, 0);
  vec3 p = P.xyz;
  int t = int(V.w + 0.5);
  float rid = hash11(float(id) + 0.5);
  float rn = clamp(length(p) / 3.6, 0.0, 1.0);

  vec4 clip = uVP * vec4(p, 1.0);
  vec2 ndc = clip.xy / clip.w;

  // Cheap gravitational lensing: push images outward from the core
  vec2 dd = ndc - uCoreNdc;
  float rr = dot(dd, dd);
  ndc += dd * (uLens * 0.012 / (rr + 0.02));
  gl_Position = vec4(ndc * clip.w, clip.z, clip.w);

  // Colour: white-hot core -> accent -> ember, a few cool stars
  vec3 core = vec3(1.0, 0.945, 0.84);
  vec3 ember = uAccent * 0.35;
  vec3 col = mix(core, uAccent, smoothstep(0.0, 0.35, rn));
  col = mix(col, ember, smoothstep(0.35, 1.0, rn));
  if (rid < 0.04) col = vec3(0.82, 0.9, 1.0) * 0.85;

  float bright = 0.55 + 0.9 * hash11(float(id) * 1.7 + 3.0);
  if (t == 3) bright *= 1.5;
  if (t == 0 || t == 3) {
    // bright knots travelling along the arms
    float ang = atan(p.z, p.x);
    float knot = pow(max(0.0, sin(ang * 3.0 + rn * 9.0 - uTime * 0.5)), 12.0);
    bright *= 1.0 + 1.1 * knot;
  }

  float fadeIn = smoothstep(0.0, 1.5, P.w);
  float fadeCore = smoothstep(0.10, 0.32, length(p));
  float dist = clip.w;
  float distFade = clamp(1.35 - dist / 16.0, 0.35, 1.0);

  // Screen-space quiet zones keep text readable
  vec2 u = vec2(ndc.x * 0.5 + 0.5, 0.5 - ndc.y * 0.5);
  float mask = 1.0;
  for (int i = 0; i < 4; i++) {
    vec4 rc = uRects[i];
    float f = 0.05;
    float ix = smoothstep(rc.x - f, rc.x + f, u.x) * (1.0 - smoothstep(rc.z - f, rc.z + f, u.x));
    float iy = smoothstep(rc.y - f, rc.y + f, u.y) * (1.0 - smoothstep(rc.w - f, rc.w + f, u.y));
    mask = min(mask, mix(1.0, uRectK, ix * iy));
  }

  vAlpha = bright * uGlow * 0.8 * fadeIn * fadeCore * distFade * mask;
  vColor = col;

  float size = (1.1 + 1.5 * hash11(float(id) * 2.3 + 7.0)) * uDpr * clamp(uRefDist / dist, 0.6, 1.7);
  if (t == 3) size *= 1.2;
  gl_PointSize = size;
}`;

const POINTS_FS = `#version 300 es
precision highp float;
in vec3 vColor;
in float vAlpha;
out vec4 o;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  if (d > 1.0) discard;
  float a = 1.0 - d;
  a *= a;
  o = vec4(vColor * a * vAlpha, 0.0);
}`;

const RING_FS = `#version 300 es
precision highp float;
uniform vec2 uCoreNdc;
uniform float uAspect;
uniform float uRingR;
uniform float uGlow;
uniform vec3 uAccent;
in vec2 vNdc;
out vec4 o;
void main() {
  vec2 q = (vNdc - uCoreNdc) * vec2(uAspect, 1.0) / uRingR;
  float l = length(q);
  float e = (l - 1.0) * 5.0;
  float ring = exp(-e * e);
  float halo = exp(-max(l - 1.0, 0.0) * 0.9) * 0.12 * step(1.0, l);
  vec3 c = mix(vec3(1.0, 0.945, 0.84), uAccent, 0.35);
  o = vec4(c * (ring * 0.55 + halo) * uGlow, 0.0);
}`;

// ── Small math helpers ───────────────────────────────────────────────────────
function perspective(out: Float32Array, fovDeg: number, aspect: number, near: number, far: number, ox: number, oy: number) {
  const f = 1 / Math.tan((fovDeg * Math.PI) / 360);
  out.fill(0);
  out[0] = f / aspect;
  out[5] = f;
  out[8] = -ox; // shifts the projected centre so the core lands on the anchor
  out[9] = -oy;
  out[10] = (far + near) / (near - far);
  out[11] = -1;
  out[14] = (2 * far * near) / (near - far);
}

function lookAtOrigin(out: Float32Array, ex: number, ey: number, ez: number) {
  let zx = ex, zy = ey, zz = ez;
  const zl = Math.hypot(zx, zy, zz) || 1;
  zx /= zl; zy /= zl; zz /= zl;
  // x = up(0,1,0) x z
  let xx = zz, xy = 0, xz = -zx;
  const xl = Math.hypot(xx, xy, xz) || 1;
  xx /= xl; xy /= xl; xz /= xl;
  // y = z x x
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

function lerpRects(
  p: number,
  out: Float32Array,
  keys: readonly { p: number; r: readonly number[] }[] = RECT_KEYS,
) {
  const first = keys[0];
  const last = keys[keys.length - 1];
  if (p <= first.p) { out.set(first.r); return; }
  if (p >= last.p) { out.set(last.r); return; }
  let i = 0;
  while (i < keys.length - 2 && p > keys[i + 1].p) i++;
  const a = keys[i];
  const b = keys[i + 1];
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
  // Phones are allowed now: the scene lowers its own resolution/quality when frames are slow.
  if (nav.deviceMemory !== undefined && nav.deviceMemory <= 2) return true;
  if (nav.hardwareConcurrency !== undefined && nav.hardwareConcurrency <= 2) return true;
  return false;
}

// ── WebGL controller ─────────────────────────────────────────────────────────
interface Frame {
  time: number;
  dtSim: number;
  step: boolean;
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
      console.warn('[GalaxyScene] shader error:', gl.getShaderInfoLog(sh));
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
      console.warn('[GalaxyScene] link error:', gl.getProgramInfoLog(prog));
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

  const runSim = (dt: number, time: number, init: boolean) => {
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
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    const tmp = read;
    read = write;
    write = tmp;
  };

  // Seed the galaxy once. It is never re-seeded afterwards.
  runSim(0, 0, true);

  const proj = new Float32Array(16);
  const view = new Float32Array(16);
  const vp = new Float32Array(16);

  const frame = (f: Frame) => {
    if (gl.isContextLost()) return;

    if (f.step) runSim(f.dtSim, f.time, false);

    const w = canvas.width;
    const h = canvas.height;
    const aspect = w / Math.max(h, 1);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE); // additive, alpha stays 0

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

    // Core ring (full-screen triangle, trivial fragment cost)
    gl.useProgram(ringProg);
    gl.uniform2f(ru('uCoreNdc'), cx, cy);
    gl.uniform1f(ru('uAspect'), aspect);
    gl.uniform1f(ru('uRingR'), 0.14 / (f.dist * Math.tan((f.fov * Math.PI) / 360)));
    gl.uniform1f(ru('uGlow'), f.glow);
    gl.uniform3f(ru('uAccent'), f.accent[0], f.accent[1], f.accent[2]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // Particles
    gl.useProgram(ptsProg);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, read.pos);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, read.vel);
    gl.uniform1i(pu('uPos'), 0);
    gl.uniform1i(pu('uVel'), 1);
    gl.uniformMatrix4fv(pu('uVP'), false, vp);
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
    // Release the context only when the canvas is really gone (safe with React StrictMode).
    window.setTimeout(() => {
      if (!canvas.isConnected) loseExt?.loseContext();
    }, 0);
  };

  return { frame, destroy };
}

// ── React component ──────────────────────────────────────────────────────────
export function GalaxyScene() {
  const { prefersReducedMotion, ready } = useDeviceCapability();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [fallback, setFallback] = useState<boolean>(() => shouldUseFallback());

  useEffect(() => {
    if (!ready) return;
    const root = rootRef.current;
    if (!root) return;
    const firstSel = document.querySelector('#skills') ? '#skills' : '#about';
    if (
      !document.querySelector('#about') ||
      !document.querySelector('#journey') ||
      !document.querySelector('#contact')
    ) {
      return;
    }

    const canvas = canvasRef.current;
    let ctrl: Controller | null = null;

    if (!fallback) {
      ctrl = canvas ? createController(canvas) : null;
      if (!ctrl) {
        setFallback(true); // effect re-runs in fallback mode
        return;
      }
    }

    const prog = { p: 0 };
    // Per-project nudge of the core (Projects section dispatches 'galaxy:nudge')
    const nudge = { x: 0, y: 0, tx: 0, ty: 0 };
    const onNudge = (e: Event) => {
      const d = (e as CustomEvent<{ x: number; y: number }>).detail;
      if (d) {
        nudge.tx = d.x;
        nudge.ty = d.y;
      }
    };
    window.addEventListener('galaxy:nudge', onNudge);
    const rects = new Float32Array(16);
    let accent = readAccent();
    let elapsed = 0;
    let stepCount = 0;
    let simEvery = 1;
    let lensOn = true;
    let dpr = window.innerWidth < 768 ? 1 : Math.min(window.devicePixelRatio || 1, 1.5);
    let running = false;
    let poseIdx = -1;
    let probeFrames = 0;
    let probeSum = 0;
    let probeCount = 0;
    let degradeLevel = 0;

    const applySize = () => {
      if (!canvas) return;
      const w = Math.max(1, Math.round(window.innerWidth * dpr));
      const h = Math.max(1, Math.round(window.innerHeight * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
    };

    // The Skills anchor is measured from the real CORE STACK node, so the galaxy core lines up
    // with it on every screen shape (phone, tablet, desktop). Other anchors stay as tuned.
    const anchorKeys = ANCHOR_KEYS.map((k) => ({ ...k }));
    const anchorKeysPortrait = ANCHOR_KEYS_PORTRAIT.map((k) => ({ ...k }));
    let anchorTick = 0;
    const measureSkillsAnchor = () => {
      const sun = document.querySelector('.skill-astrolabe-sun') as HTMLElement | null;
      const sec = document.querySelector('#skills') as HTMLElement | null;
      if (!sun || !sec) return;
      const a = sun.getBoundingClientRect();
      const b = sec.getBoundingClientRect();
      if (!a.width || !a.height) return;
      const x = (a.left + a.width / 2 - b.left) / window.innerWidth;
      const y = (a.top + a.height / 2 - b.top) / window.innerHeight;
      if (x > 0.02 && x < 0.98 && y > 0.02 && y < 0.98) {
        anchorKeys[0].x = x;
        anchorKeys[0].y = y;
        anchorKeysPortrait[0].x = x;
        anchorKeysPortrait[0].y = y;
      }
    };

    const build = (p: number, time: number, step: boolean): Frame => {
      const cam = lerpKey(CAM_KEYS, p);
      if (p < 0.2 && anchorTick++ % 20 === 0) measureSkillsAnchor();
      const portrait = window.innerWidth < window.innerHeight * 0.9;
      const anc = lerpKey(portrait ? anchorKeysPortrait : anchorKeys, p);
      lerpRects(p, rects, portrait ? RECT_KEYS_PORTRAIT : RECT_KEYS);
      return {
        time,
        dtSim: 0,
        step,
        dist: cam.dist,
        el: cam.el,
        az: cam.az + (prefersReducedMotion ? 0 : time * 0.6),
        fov: cam.fov,
        speed: cam.speed,
        glow: cam.glow,
        lens: lensOn ? cam.lens : 0,
        // nudge only applies in the Projects zone (between Skills and About), fading at both ends
        ax: anc.x + nudge.x * Math.sin(Math.PI * Math.min(1, Math.max(0, p / 0.33))),
        ay: anc.y + nudge.y * Math.sin(Math.PI * Math.min(1, Math.max(0, p / 0.33))),
        rects,
        accent,
        dpr,
      };
    };

    const renderStatic = () => {
      if (!ctrl) return;
      applySize();
      const poses = [0.33, 0.66, 1];
      const idx = prog.p < 0.5 ? 0 : prog.p < 0.83 ? 1 : 2;
      poseIdx = idx;
      ctrl.frame(build(poses[idx], 0, false));
    };

    const degrade = () => {
      degradeLevel += 1;
      if (degradeLevel === 1) lensOn = false;
      else if (degradeLevel === 2) {
        dpr = 1;
        applySize();
      } else if (degradeLevel === 3) simEvery = 2;
      else {
        stopLoop();
        setFallback(true);
      }
    };

    const tick = (_time: number, deltaMs: number) => {
      if (!ctrl) return;
      const dt = Math.min(deltaMs / 1000, 1 / 30);
      elapsed += dt;
      nudge.x += (nudge.tx - nudge.x) * 0.06;
      nudge.y += (nudge.ty - nudge.y) * 0.06;
      stepCount += 1;
      const step = stepCount % simEvery === 0;
      const f = build(prog.p, elapsed, step);
      f.dtSim = dt * f.speed * simEvery;
      ctrl.frame(f);

      // Frame-time probe: quality steps down (never the particle count)
      probeFrames += 1;
      if (probeFrames > 30) {
        probeSum += deltaMs;
        probeCount += 1;
        if (probeCount === 120) {
          const avg = probeSum / probeCount;
          probeSum = 0;
          probeCount = 0;
          if (avg > 26) degrade();
        }
      }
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

    const onResize = () => {
      applySize();
      if (prefersReducedMotion) renderStatic();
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
    };
    const onRestored = () => {
      if (!canvas) return;
      ctrl = createController(canvas);
      if (!ctrl) {
        setFallback(true);
        return;
      }
      if (prefersReducedMotion) renderStatic();
      else if (visActive) startLoop();
    };
    canvas?.addEventListener('webglcontextlost', onLost);
    canvas?.addEventListener('webglcontextrestored', onRestored);

    let visActive = false;

    const ctx = gsap.context(() => {
      // Fade in over the end of the previous section: no seam
      gsap.fromTo(
        root,
        { autoAlpha: 0 },
        {
          autoAlpha: 1,
          ease: 'none',
          scrollTrigger: {
            trigger: firstSel,
            start: 'top bottom',
            end: 'top 40%',
            scrub: true,
          },
        },
      );

      if (fallback) return;

      // Progress from real section positions: Skills = 0, About = 0.33, Journey = 0.66, Contact = 1.
      // Section tops are measured live, so it stays correct with any section heights.
      const stops = [firstSel, '#about', '#journey', '#contact'];
      const stopP = [0, 0.33, 0.66, 1];
      const progressFromScroll = () => {
        const y = window.scrollY;
        const tops = stops.map((sel) => {
          const el = document.querySelector(sel);
          return el ? el.getBoundingClientRect().top + y : 0;
        });
        if (y <= tops[0]) return 0;
        for (let k = 0; k < tops.length - 1; k++) {
          if (y < tops[k + 1]) {
            const span = Math.max(1, tops[k + 1] - tops[k]);
            return stopP[k] + ((y - tops[k]) / span) * (stopP[k + 1] - stopP[k]);
          }
        }
        return 1;
      };
      const syncProgress = () => {
        const target = progressFromScroll();
        if (prefersReducedMotion) {
          prog.p = target;
          const idx = target < 0.5 ? 0 : target < 0.83 ? 1 : 2;
          if (idx !== poseIdx) renderStatic();
        } else {
          gsap.to(prog, { p: target, duration: 1.0, ease: 'power2.out', overwrite: true });
        }
      };
      ScrollTrigger.create({
        trigger: firstSel,
        endTrigger: '#contact',
        start: 'top bottom',
        end: 'bottom bottom',
        onUpdate: syncProgress,
        onRefresh: () => {
          prog.p = progressFromScroll();
        },
      });
      prog.p = progressFromScroll();

      // Only run while the three sections are near the viewport
      const visTrigger = ScrollTrigger.create({
        trigger: firstSel,
        endTrigger: '#contact',
        start: 'top bottom',
        end: 'bottom top',
        onToggle: (self) => {
          visActive = self.isActive;
          if (self.isActive) startLoop();
          else stopLoop();
        },
      });
      visActive = visTrigger.isActive;
    }, root);

    applySize();
    if (prefersReducedMotion) renderStatic();
    else if (visActive) startLoop();

    const raf = window.requestAnimationFrame(() => ScrollTrigger.refresh());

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