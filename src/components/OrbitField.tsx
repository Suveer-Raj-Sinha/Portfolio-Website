import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { useDeviceCapability } from '../hooks/useDeviceCapability';

/**
 * OrbitField — a close-up of Saturn-style rings (dense, fine banded arcs like the
 * Cassini photo) sitting behind the Journey and Contact sections only.
 *
 * It is ONE continuous ring system on a fixed layer, so it links the two sections:
 * it fades in as Journey arrives, then glides/rotates slightly into its Contact pose.
 *
 * The texture is generated once on a canvas (thousands of fine ringlets with
 * Saturn's broad structure: C ring, bright B ring, Cassini Division, A ring with
 * the Encke gap, thin F ring) and tinted with your theme's accent color.
 *
 * TUNING: STRENGTH (visibility), CENTER (where the planet sits, in texture px),
 * TILT (flatter = smaller), POSES (movement between sections).
 */

// ── Tuning knobs ────────────────────────────────────────────────────────────
const STRENGTH = 0.4; // overall visibility. 0.25 = whisper, 0.6 = bold

const TEX_W = 2400;
const TEX_H = 1500;
const CENTER = { x: 1750, y: 1150 }; // planet center inside the texture (lower right)
const R_INNER = 420;                 // inner edge of the ring system, px
const R_OUTER = 1900;                // outer edge, px
const TILT = 0.62;                   // ellipse flattening
const BASE_ROT = -0.35;              // baked-in tilt of the ring plane, radians

type Stage = 'journey' | 'contact';

const POSES: Record<Stage, { tx: number; ty: number; rot: number; s: number }> = {
  // tx/ty are % of the texture size, rot in degrees, s = scale
  journey: { tx: 0, ty: 0, rot: -6, s: 1 },
  contact: { tx: -3, ty: -7, rot: 7, s: 1.12 },
};

// ── Texture generation ──────────────────────────────────────────────────────
function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeNoise(seed: number, size = 4096) {
  const rand = mulberry32(seed);
  const v = new Float32Array(size + 1);
  for (let i = 0; i <= size; i++) v[i] = rand();
  return (x: number) => {
    const i = Math.floor(x);
    const f = x - i;
    const a = v[i % size];
    const b = v[(i + 1) % size];
    const t = f * f * (3 - 2 * f);
    return a + (b - a) * t;
  };
}

const ss = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

const box = (a: number, b: number, w: number, x: number) =>
  ss(a - w, a + w, x) * (1 - ss(b - w, b + w, x));

/** Saturn's broad brightness structure along the radius (rn = 0 inner … 1 outer). */
function profile(rn: number) {
  const C = 0.22 * box(0.03, 0.22, 0.01, rn);                 // faint C ring
  const B = 0.85 * box(0.22, 0.58, 0.006, rn);                // bright, dense B ring
  const cassini = 0.06 * box(0.58, 0.63, 0.004, rn);          // Cassini Division (dark)
  const A =
    0.6 * box(0.63, 0.86, 0.006, rn) * (1 - 0.85 * box(0.795, 0.805, 0.002, rn)); // A ring + Encke gap
  const gap = 0.08 * box(0.86, 0.89, 0.004, rn);
  const F = 0.9 * box(0.897, 0.903, 0.002, rn);               // thin bright F ring
  const tail = 0.15 * box(0.9, 1, 0.05, rn);
  return Math.max(C, B, cassini, A, gap, F, tail) * (1 - ss(0.86, 1, rn) * 0.8);
}

function readAccent(): [number, number, number] {
  const fallback: [number, number, number] = [217, 142, 63];
  try {
    let v = getComputedStyle(document.documentElement)
      .getPropertyValue('--color-accent')
      .trim();
    if (!v.startsWith('#')) return fallback;
    v = v.slice(1);
    if (v.length === 3) v = v.split('').map((c) => c + c).join('');
    if (v.length < 6) return fallback;
    const n = parseInt(v.slice(0, 6), 16);
    if (Number.isNaN(n)) return fallback;
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  } catch {
    return fallback;
  }
}

function drawRings(canvas: HTMLCanvasElement, accent: [number, number, number]) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const n1 = makeNoise(11);
  const n2 = makeNoise(23);
  const n3 = makeNoise(37);
  const cream: [number, number, number] = [240, 230, 210];
  const len = R_OUTER - R_INNER;

  ctx.lineWidth = 1.5;

  for (let d = 0; d < len; d += 0.7) {
    const rn = d / len;
    const base = profile(rn);
    if (base < 0.01) continue;

    // Fine ringlet structure: several octaves of noise along the radius
    const detail =
      (0.45 * n1(rn * 14) +
        0.3 * n1(rn * 55) +
        0.2 * n1(rn * 220) +
        0.15 * n1(rn * 900) +
        0.1 * n1(rn * 3000)) /
      1.2;

    let b = base * (0.25 + 0.9 * detail);
    if (n3(rn * 700) > 0.93) b *= 0.2; // occasional thin dark gaps
    b = Math.min(1, b);

    const a = b * 0.9;
    if (a < 0.01) continue;

    // Colour drifts between cream and the theme accent, like the beige/grey bands in the photo
    const t = 0.6 + 0.35 * n2(rn * 6);
    const r = Math.round(cream[0] + (accent[0] - cream[0]) * t);
    const g = Math.round(cream[1] + (accent[1] - cream[1]) * t);
    const bl = Math.round(cream[2] + (accent[2] - cream[2]) * t);

    ctx.strokeStyle = `rgba(${r},${g},${bl},${a.toFixed(3)})`;
    ctx.beginPath();
    const rad = R_INNER + d;
    ctx.ellipse(CENTER.x, CENTER.y, rad, rad * TILT, BASE_ROT, 0, Math.PI * 2);
    ctx.stroke();
  }
}

// ── Which section is active ─────────────────────────────────────────────────
function useStage() {
  const [state, setState] = useState<{ on: boolean; stage: Stage }>({
    on: false,
    stage: 'journey',
  });

  useEffect(() => {
    const flags = { journey: false, contact: false };
    let io: IntersectionObserver | null = null;
    let retry: number | undefined;
    let tries = 0;

    const apply = () => {
      if (flags.contact) setState({ on: true, stage: 'contact' });
      else if (flags.journey) setState({ on: true, stage: 'journey' });
      else setState((prev) => (prev.on ? { ...prev, on: false } : prev));
    };

    const attach = () => {
      const journey = document.getElementById('journey');
      const contact = document.getElementById('contact');

      if (!journey || !contact) {
        if (tries++ < 20) retry = window.setTimeout(attach, 300);
        return;
      }

      io = new IntersectionObserver(
        (entries) => {
          entries.forEach((e) => {
            if (e.target === journey) flags.journey = e.isIntersecting;
            if (e.target === contact) flags.contact = e.isIntersecting;
          });
          apply();
        },
        { rootMargin: '-50% 0px -50% 0px', threshold: 0 },
      );

      io.observe(journey);
      io.observe(contact);
    };

    attach();

    return () => {
      io?.disconnect();
      if (retry) window.clearTimeout(retry);
    };
  }, []);

  return state;
}

// ── Component ───────────────────────────────────────────────────────────────
export function OrbitField() {
  const { prefersReducedMotion } = useDeviceCapability();
  const { on, stage } = useStage();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pose = POSES[stage];

  // Draw once, and again whenever the theme changes (so the tint follows the accent).
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || window.innerWidth < 768) return;

    let timer: number | undefined;
    const paint = () => drawRings(canvas, readAccent());

    const first = window.setTimeout(paint, 0);

    const mo = new MutationObserver(() => {
      window.clearTimeout(timer);
      timer = window.setTimeout(paint, 120);
    });
    mo.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme', 'style', 'class'],
    });

    return () => {
      window.clearTimeout(first);
      window.clearTimeout(timer);
      mo.disconnect();
    };
  }, []);

  const origin = `${(CENTER.x / TEX_W) * 100}% ${(CENTER.y / TEX_H) * 100}%`;

  const poseStyle: CSSProperties = {
    transformOrigin: origin,
    transform: `translate(-50%, -50%) translate(${pose.tx}%, ${pose.ty}%) rotate(${pose.rot}deg) scale(${pose.s})`,
  };

  return (
    <div
      className={`orbit-field ${on ? 'is-on' : ''}`}
      style={{ '--orbit-strength': STRENGTH } as CSSProperties}
      aria-hidden="true"
    >
      <div className="orbit-pose" style={poseStyle}>
        <canvas
          ref={canvasRef}
          width={TEX_W}
          height={TEX_H}
          className={`orbit-canvas ${prefersReducedMotion ? '' : 'orbit-canvas--drift'}`}
          style={{ transformOrigin: origin }}
        />
      </div>
    </div>
  );
}