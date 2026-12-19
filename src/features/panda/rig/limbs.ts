import { cubicAt, n1, rotatePt, type Pt } from './geometry';

/**
 * Arms and tail (Phase 6c): bendy parts recomputed from their joint angles every frame on the UI
 * thread, so they stay one smooth shape (no seams at the elbow) however they bend. Pure worklets.
 */

/** Left arm at rest (approved sketch): shoulder → elbow → paw, drawn as one rounded stroke. */
const SHOULDER: Pt = [196, 318];
const ELBOW: Pt = [172, 346];
const PAW: Pt = [178, 378];
export const ARM_WIDTH = 34;

const UPPER = Math.hypot(ELBOW[0] - SHOULDER[0], ELBOW[1] - SHOULDER[1]);
const FORE = Math.hypot(PAW[0] - ELBOW[0], PAW[1] - ELBOW[1]);
const UPPER_DEG = (Math.atan2(ELBOW[1] - SHOULDER[1], ELBOW[0] - SHOULDER[0]) * 180) / Math.PI;
const FORE_DEG = (Math.atan2(PAW[1] - ELBOW[1], PAW[0] - ELBOW[0]) * 180) / Math.PI;

export type ArmGeom = { shoulder: Pt; elbow: Pt; paw: Pt };

/**
 * Where an arm's joints are. `side` -1 = the panda's left arm (screen left), 1 = right (mirrored).
 * `sh` turns the whole arm at the shoulder, `el` the forearm at the elbow; + = up / outward.
 * `len` stretches it (1 = as drawn).
 */
export function armGeom(side: -1 | 1, sh: number, el: number, len = 1): ArmGeom {
  'worklet';
  // never longer than 2× (the arm's drawing box covers up to that), e.g. a wave from zen's long reach
  len = Math.min(Math.max(len, 1), 2);
  const mirror = side === 1;
  const upper = UPPER_DEG + sh;
  const fore = FORE_DEG + sh + el;
  const a1 = ((mirror ? 180 - upper : upper) * Math.PI) / 180;
  const a2 = ((mirror ? 180 - fore : fore) * Math.PI) / 180;
  const shoulder: Pt = mirror ? [512 - SHOULDER[0], SHOULDER[1]] : [SHOULDER[0], SHOULDER[1]];
  const elbow: Pt = [shoulder[0] + Math.cos(a1) * UPPER * len, shoulder[1] + Math.sin(a1) * UPPER * len];
  const paw: Pt = [elbow[0] + Math.cos(a2) * FORE * len, elbow[1] + Math.sin(a2) * FORE * len];
  return { shoulder, elbow, paw };
}

/** The arm as one curve: from the shoulder, bending through the elbow, to the paw. */
export function armPath(side: -1 | 1, sh: number, el: number, len = 1): string {
  'worklet';
  const { shoulder: s, elbow: e, paw: p } = armGeom(side, sh, el, len);
  return `M${n1(s[0])},${n1(s[1])} Q${n1(e[0])},${n1(e[1])} ${n1(p[0])},${n1(p[1])}`;
}

/*
 * Tail: the approved sketch's tapered shape, bent like a chain of three joints (base, middle,
 * tip). Every point of the outline and the stripes has weights for how much the middle and the
 * tip joints move it (from how far along the tail it sits), so the shape bends smoothly instead
 * of hinging. The stripes are cut to the tail's edges once at load, so nothing needs clipping.
 */

/** Outline at rest: start point, then 5 cubic curves (3 points each), closed. */
const TAIL_REST: Pt[] = [
  [232, 452],
  [150, 474], [66, 430], [64, 346],
  [62, 296], [84, 258], [118, 248],
  [146, 240], [166, 262], [152, 288],
  [136, 318], [134, 360], [152, 388],
  [172, 414], [206, 420], [232, 404],
];
/** Centre line at rest (two cubics, base → middle → tip) and the three joints. */
const CENTRE: [Pt, Pt, Pt, Pt][] = [
  [[228, 430], [160, 452], [96, 420], [94, 350]],
  [[94, 350], [92, 306], [108, 276], [130, 266]],
];
const BASE: Pt = [228, 430];
const MIDDLE: Pt = [94, 350];
const TIP: Pt = [96, 296];
export const STRIPE_WIDTH = 18;
/** Where the cream stripes sit: [centre curve, position along it]. */
const STRIPES: [number, number][] = [[0, 0.3], [0, 0.62], [0, 0.93], [1, 0.45]];

function cubicPts(seg: [Pt, Pt, Pt, Pt], steps: number): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i <= steps; i++) out.push(cubicAt(seg[0], seg[1], seg[2], seg[3], i / steps).p);
  return out;
}

/** The rest outline as a closed polyline (for cutting the stripes to its edges). */
const OUTLINE_POLY: Pt[] = (() => {
  const pts: Pt[] = [];
  for (let i = 0; i < 5; i++) {
    const seg = TAIL_REST.slice(i * 3, i * 3 + 4) as [Pt, Pt, Pt, Pt];
    pts.push(...cubicPts(seg, 40).slice(i === 0 ? 0 : 1));
  }
  pts.push(TAIL_REST[0]);
  return pts;
})();

/** Distance along a ray (p + u·dir) to the nearest outline crossing in that direction. */
function rayToOutline(p: Pt, dir: Pt): number {
  let best = Infinity;
  for (let i = 0; i < OUTLINE_POLY.length - 1; i++) {
    const a = OUTLINE_POLY[i];
    const b = OUTLINE_POLY[i + 1];
    const ex = b[0] - a[0];
    const ey = b[1] - a[1];
    const den = dir[0] * ey - dir[1] * ex;
    if (Math.abs(den) < 1e-9) continue;
    const u = ((a[0] - p[0]) * ey - (a[1] - p[1]) * ex) / den;
    const v = ((a[0] - p[0]) * dir[1] - (a[1] - p[1]) * dir[0]) / den;
    if (u > 0 && v >= 0 && v <= 1 && u < best) best = u;
  }
  return best;
}

/** Stripe corners at rest: 4 points per stripe, reaching 2 units into the outline line. */
const STRIPES_REST: Pt[] = STRIPES.flatMap(([seg, t]) => {
  const { p, tan } = cubicAt(...CENTRE[seg], t);
  const nrm: Pt = [-tan[1], tan[0]];
  const out = rayToOutline(p, nrm) + 2;
  const inn = rayToOutline(p, [-nrm[0], -nrm[1]]) + 2;
  const hw = STRIPE_WIDTH / 2;
  const at = (s: number, u: number): Pt => [p[0] + tan[0] * s + nrm[0] * u, p[1] + tan[1] * s + nrm[1] * u];
  return [at(-hw, out), at(hw, out), at(hw, -inn), at(-hw, -inn)];
});

/** 0 → 1 position along the centre line of the nearest centre point. */
const CENTRE_SAMPLES: { p: Pt; s: number }[] = [
  ...cubicPts(CENTRE[0], 50).map((p, i) => ({ p, s: (i / 50) * 0.5 })),
  ...cubicPts(CENTRE[1], 50).map((p, i) => ({ p, s: 0.5 + (i / 50) * 0.5 })),
];
function alongTail(q: Pt): number {
  let best = Infinity;
  let s = 0;
  for (const c of CENTRE_SAMPLES) {
    const d = Math.hypot(c.p[0] - q[0], c.p[1] - q[1]);
    if (d < best) [best, s] = [d, c.s];
  }
  return s;
}
const smooth = (lo: number, hi: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - lo) / (hi - lo)));
  return t * t * (3 - 2 * t);
};
/** Per point: [x, y, middle-joint weight, tip-joint weight], outline points then stripe corners. */
const TAIL_POINTS: number[] = [...TAIL_REST, ...STRIPES_REST].flatMap((q) => {
  const s = alongTail(q);
  return [q[0], q[1], smooth(0.3, 0.6, s), smooth(0.62, 0.9, s)];
});
const OUTLINE_COUNT = TAIL_REST.length;

export type TailGeom = { outline: string; stripes: string };

/** The tail bent by a (whole tail at its base), b (from the middle) and c (the tip), degrees. */
export function tailGeom(a: number, b: number, c: number): TailGeom {
  'worklet';
  const pts: string[] = [];
  for (let i = 0; i < TAIL_POINTS.length; i += 4) {
    let q: Pt = [TAIL_POINTS[i], TAIL_POINTS[i + 1]];
    if (c !== 0) q = rotatePt(q, c * TAIL_POINTS[i + 3], TIP);
    if (b !== 0) q = rotatePt(q, b * TAIL_POINTS[i + 2], MIDDLE);
    if (a !== 0) q = rotatePt(q, a, BASE);
    pts.push(`${n1(q[0])},${n1(q[1])}`);
  }
  let outline = `M${pts[0]}`;
  for (let i = 1; i < OUTLINE_COUNT; i += 3) outline += ` C${pts[i]} ${pts[i + 1]} ${pts[i + 2]}`;
  outline += ' Z';
  let stripes = '';
  for (let i = OUTLINE_COUNT; i < pts.length; i += 4) {
    stripes += `M${pts[i]} L${pts[i + 1]} L${pts[i + 2]} L${pts[i + 3]} Z `;
  }
  return { outline, stripes: stripes.trim() };
}
