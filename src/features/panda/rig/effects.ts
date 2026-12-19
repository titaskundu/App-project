import { n1 } from './geometry';
import type { Box } from './shapes';

/**
 * Celebration effects (Phase 6c step 5): the gold star eyes and the sparkles around the panda.
 * Like the arms, each is one shape recomputed from the pose every frame. Pure worklets.
 */

const STAR_EYE_X = [210, 302];
const STAR_EYE_Y = 208;
const STAR_R = 35;
/** The `star` channel never goes past this (the pop's overshoot). */
export const STAR_MAX = 1.3;

/** Both star eyes: `size` 0 → 1 (a little more while popping in), turned by `rot` degrees. */
export function starEyesPath(size: number, rot: number): string {
  'worklet';
  if (size <= 0) return 'M0,0';
  const k = Math.min(size, STAR_MAX);
  let d = '';
  for (let e = 0; e < 2; e++) {
    for (let i = 0; i < 10; i++) {
      const r = (i % 2 === 0 ? STAR_R : STAR_R * 0.52) * k;
      // the two stars turn opposite ways, so the face stays symmetric
      const a = ((-90 + i * 36 + (e === 0 ? rot : -rot)) * Math.PI) / 180;
      d += `${i === 0 ? 'M' : 'L'}${n1(STAR_EYE_X[e] + Math.cos(a) * r)},${n1(STAR_EYE_Y + Math.sin(a) * r)} `;
    }
    d += 'Z ';
  }
  return d.trim();
}

export const STAR_EYES_BOX: Box = (() => {
  const r = Math.ceil(STAR_R * STAR_MAX + 5);
  return [STAR_EYE_X[0] - r, STAR_EYE_Y - r, STAR_EYE_X[1] + r, STAR_EYE_Y + r];
})();

/** Each sparkle: x, y, size, and when it starts (0 → 0.4 of the burst). Beside and above the panda. */
const SPARKLES: [number, number, number, number][] = [
  [62, 128, 24, 0],
  [450, 128, 24, 0.06],
  [104, 40, 18, 0.14],
  [408, 40, 18, 0.2],
  [30, 222, 15, 0.26],
  [482, 222, 15, 0.32],
  [256, 2, 20, 0.1],
  [56, 318, 13, 0.4],
  [456, 318, 13, 0.36],
];

/** The sparkles at `t` (0 = none, 0 → 1 = one burst: each pops in, drifts outward and shrinks away). */
export function sparklePath(t: number): string {
  'worklet';
  if (t <= 0 || t >= 1) return 'M0,0';
  let d = '';
  for (let i = 0; i < SPARKLES.length; i++) {
    const [x0, y0, size, from] = SPARKLES[i];
    const p = (t - from) / 0.6;
    if (p <= 0 || p >= 1) continue;
    const s = size * Math.sin(Math.PI * Math.sqrt(p));
    const out = 0.9 + p * 0.12;
    const x = 256 + (x0 - 256) * out;
    const y = 220 + (y0 - 220) * out;
    const q = s * 0.16;
    d +=
      `M${n1(x)},${n1(y - s)} Q${n1(x + q)},${n1(y - q)} ${n1(x + s)},${n1(y)} ` +
      `Q${n1(x + q)},${n1(y + q)} ${n1(x)},${n1(y + s)} Q${n1(x - q)},${n1(y + q)} ${n1(x - s)},${n1(y)} ` +
      `Q${n1(x - q)},${n1(y - q)} ${n1(x)},${n1(y - s)} Z `;
  }
  return d === '' ? 'M0,0' : d.trim();
}

/** Everything the sparkles reach (a test checks this). */
export const SPARKLE_BOX: Box = [-10, -30, 522, 350];
