import type { Pt } from './geometry';

/**
 * The panda's rig (Phase 6c): which parts move, around which joint, and the numbers that pose it.
 *
 * Nesting (each part moves with its parent):
 *   root (whole panda, pivot between the feet)
 *   ├─ legL, legR (pivot at the hips)
 *   └─ body (pivot at the hips: lean, breathing)
 *      ├─ tail (3 bends computed every frame)
 *      ├─ torso + arms (arms computed every frame from shoulder and elbow angles)
 *      └─ head (pivot at the neck)
 *         ├─ earL, earR (pivot at the ear base)
 *         ├─ face (head shape, cheeks, muzzle, nose) and mouth (shape swaps)
 *         ├─ browL, browR (raise / lower)
 *         ├─ eyes (look around, blink, shape swaps)
 *         └─ cloud (a huff)
 * The style's item rides on the left paw (computed from the left arm).
 *
 * Signs: angles in degrees. For paired parts a positive value means the same thing on both sides
 * (outward / upward), the renderer mirrors the right side.
 */

export const PIVOTS = {
  root: [256, 478],
  body: [256, 420],
  head: [256, 300],
  earL: [200, 140],
  earR: [312, 140],
  eyes: [256, 210],
  browL: [208, 160],
  browR: [304, 160],
  legL: [226, 414],
  legR: [286, 414],
} as const satisfies Record<string, Pt>;

export type Pose = {
  /** Whole panda: move (canvas units) and squash/stretch from the feet. */
  rootX: number;
  rootY: number;
  rootSX: number;
  rootSY: number;
  /** Upper body: lean (deg, + = clockwise) and stretch from the hips (breathing). */
  bodyRot: number;
  bodySY: number;
  /** Head: tilt (deg) and nudge (units). */
  headRot: number;
  headX: number;
  headY: number;
  /** Ears: + = flop outward. */
  earL: number;
  earR: number;
  /** Eyes: look offset (units) and how open they are (1 open → 0 shut). */
  eyeX: number;
  eyeY: number;
  eyeOpen: number;
  /**
   * Expression swaps (whole numbers, set with 'step' keys): 0 = the mood's own eyes / mouth,
   * otherwise an index into `EYE_SHAPES` / `MOUTH_SHAPES` in `parts.ts`.
   */
  eyes: number;
  mouth: number;
  /** Eyebrow spots: move up (−) or down (+), units. */
  browL: number;
  browR: number;
  /** Arms: shoulder and elbow (deg, + = up / outward). */
  armLsh: number;
  armLel: number;
  armRsh: number;
  armRel: number;
  /** Arm length (1 = as drawn): cartoon arms stretch to reach past the big head. */
  armLlen: number;
  armRlen: number;
  /** Legs: + = kick outward; lift raises the foot (units). */
  legL: number;
  legR: number;
  liftL: number;
  liftR: number;
  /** Tail: whole tail from its base, then the outer half, then the tip (deg, + = clockwise). */
  tailA: number;
  tailB: number;
  tailC: number;
  /** A huff's little cloud: 0 = none, 0 → 1 = puffs out, drifts up and fades. */
  cloud: number;
  /** Star eyes (with `eyes` on 'star'): size (0 = none, 1 = full) and turn (deg). */
  star: number;
  starRot: number;
  /** Celebration sparkles: 0 = none, 0 → 1 = one burst. */
  sparkle: number;
};

export type Channel = keyof Pose;

export const REST: Pose = {
  rootX: 0,
  rootY: 0,
  rootSX: 1,
  rootSY: 1,
  bodyRot: 0,
  bodySY: 1,
  headRot: 0,
  headX: 0,
  headY: 0,
  earL: 0,
  earR: 0,
  eyeX: 0,
  eyeY: 0,
  eyeOpen: 1,
  eyes: 0,
  mouth: 0,
  browL: 0,
  browR: 0,
  armLsh: 0,
  armLel: 0,
  armRsh: 0,
  armRel: 0,
  armLlen: 1,
  armRlen: 1,
  legL: 0,
  legR: 0,
  liftL: 0,
  liftR: 0,
  tailA: 0,
  tailB: 0,
  tailC: 0,
  cloud: 0,
  star: 0,
  starRot: 0,
  sparkle: 0,
};

export const CHANNELS = Object.keys(REST) as Channel[];
