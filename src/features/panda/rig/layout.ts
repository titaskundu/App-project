import type { Pt } from './geometry';
import { armGeom } from './limbs';
import { PIVOTS, type Pose } from './skeleton';

/**
 * How each rig part is moved for a pose (Phase 6c): one move, turn and stretch around the part's
 * joint. The app (Reanimated views with `transformOrigin`) and the computer preview (SVG groups)
 * both use this, so they always agree. Pure worklets.
 */

export type Part =
  | 'shadow'
  | 'root'
  | 'tail'
  | 'legL'
  | 'legR'
  | 'body'
  | 'head'
  | 'earL'
  | 'earR'
  | 'browL'
  | 'browR'
  | 'eyes'
  | 'item'
  | 'cloud';

export type Move = { tx: number; ty: number; rot: number; sx: number; sy: number };

export const PART_PIVOT: Record<Part, Pt> = {
  shadow: [256, 486],
  root: PIVOTS.root,
  tail: PIVOTS.body,
  legL: PIVOTS.legL,
  legR: PIVOTS.legR,
  body: PIVOTS.body,
  head: PIVOTS.head,
  earL: PIVOTS.earL,
  earR: PIVOTS.earR,
  browL: PIVOTS.browL,
  browR: PIVOTS.browR,
  eyes: PIVOTS.eyes,
  item: [178, 378],
  cloud: [300, 276],
};

const REST_ARM = armGeom(-1, 0, 0, 1);
const foreDeg = (e: Pt, p: Pt) => {
  'worklet';
  return (Math.atan2(p[1] - e[1], p[0] - e[0]) * 180) / Math.PI;
};
const REST_FORE = foreDeg(REST_ARM.elbow, REST_ARM.paw);

/** Below this the eyes show their closed shape instead of being squashed flat (a blink). */
export const EYES_SHUT = 0.3;
/** Closed-eyes index in `EYE_SHAPES`. */
const CLOSED = 2;

/** Which eye shape shows: the `eyes` channel, or closed while a blink has them nearly shut. */
export function eyeIndex(p: Pose): number {
  'worklet';
  const n = Math.round(p.eyes);
  return n <= 0 && p.eyeOpen < EYES_SHUT ? CLOSED : n;
}

export function partMove(part: Part, p: Pose): Move {
  'worklet';
  switch (part) {
    case 'shadow': {
      // The floor shadow stays on the floor and shrinks while the panda is in the air.
      const s = Math.max(0.55, Math.min(1, 1 + p.rootY / 260));
      return { tx: p.rootX, ty: 0, rot: 0, sx: s * p.rootSX, sy: s };
    }
    case 'root':
      return { tx: p.rootX, ty: p.rootY, rot: 0, sx: p.rootSX, sy: p.rootSY };
    case 'tail':
      return { tx: 0, ty: 0, rot: p.bodyRot, sx: 1, sy: 1 };
    case 'legL':
      return { tx: 0, ty: 0 - p.liftL, rot: p.legL, sx: 1, sy: 1 };
    case 'legR':
      return { tx: 0, ty: 0 - p.liftR, rot: 0 - p.legR, sx: 1, sy: 1 };
    case 'body':
      // Stretching up makes the body a little thinner, like a cartoon keeping its volume.
      return { tx: 0, ty: 0, rot: p.bodyRot, sx: 1 - (p.bodySY - 1) * 0.6, sy: p.bodySY };
    case 'head':
      return { tx: p.headX, ty: p.headY, rot: p.headRot, sx: 1, sy: 1 };
    case 'earL':
      return { tx: 0, ty: 0, rot: 0 - p.earL, sx: 1, sy: 1 };
    case 'earR':
      return { tx: 0, ty: 0, rot: p.earR, sx: 1, sy: 1 };
    case 'browL':
      return { tx: 0, ty: p.browL, rot: 0, sx: 1, sy: 1 };
    case 'browR':
      return { tx: 0, ty: p.browR, rot: 0, sx: 1, sy: 1 };
    case 'item': {
      // The held item follows the left paw and turns with the forearm.
      const g = armGeom(-1, p.armLsh, p.armLel, p.armLlen);
      return { tx: g.paw[0] - 178, ty: g.paw[1] - 378, rot: foreDeg(g.elbow, g.paw) - REST_FORE, sx: 1, sy: 1 };
    }
    case 'cloud': {
      const c = Math.min(1, Math.max(0, p.cloud));
      const s = c === 0 ? 0.01 : 0.45 + c * 0.75;
      return { tx: c * 34, ty: c * -30, rot: c * 12, sx: s, sy: s };
    }
    case 'eyes':
      return { tx: p.eyeX, ty: p.eyeY, rot: 0, sx: 1, sy: p.eyeOpen < EYES_SHUT ? 1 : p.eyeOpen };
  }
}
