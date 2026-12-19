import { pandaColors as C } from '../../../theme/tokens';
import type { PandaMood, PandaStyle } from '../look';
import { ellipsePath, mirrorX } from './geometry';
import { circle, clip, outline, path, type Shape } from './shapes';

/**
 * The panda's moods and style costumes (Phase 6c), as shapes. Pure data, no React.
 *
 * Clothes are cut to the body's outline, so they always fit, and sit in the part they belong to:
 * shirts on the body, sleeves on the arms, shoes on the feet, and each style's item in the left
 * paw (it moves with the paw). Grumpy keeps the clothes but crosses its arms, so it puts the item
 * away.
 */

export type Body = { cx: number; cy: number; rx: number; ry: number };

/** The body per mood: full has eaten, so it's rounder. */
export function bodyOf(mood: PandaMood): { body: Body; belly: Body } {
  return mood === 'full'
    ? { body: { cx: 256, cy: 371, rx: 94, ry: 88 }, belly: { cx: 256, cy: 390, rx: 62, ry: 68 } }
    : { body: { cx: 256, cy: 372, rx: 84, ry: 84 }, belly: { cx: 256, cy: 388, rx: 54, ry: 64 } };
}

const oval = (b: Body) => ellipsePath(b.cx, b.cy, b.rx, b.ry);
const rect = (x0: number, y0: number, x1: number, y1: number) => `M${x0},${y0} L${x1},${y0} L${x1},${y1} L${x0},${y1} Z`;
const thin = { stroke: C.line, strokeWidth: 4, strokeLinejoin: 'round' } as const;
const band = (d: string, color: string, width: number): Shape =>
  path(d, { fill: 'none', stroke: color, strokeWidth: width, strokeLinecap: 'round', strokeLinejoin: 'round' });

export type StyleSpec = {
  /** Sleeve color; undefined = bare arms. */
  sleeve?: string;
  armWidth: number;
  /** Clothes on the body (drawn over the plain body; `belly` false = the belly is covered). */
  clothes: (b: Body) => Shape[];
  belly: boolean;
  /** Extra shapes on the body drawn on top of everything (hood collar, strings, sash knot). */
  extras?: (b: Body) => Shape[];
  /** Shoes over the left foot (mirrored for the right). */
  shoe?: Shape[];
  /** The item held in the left paw, drawn around the paw's rest point (178, 378). */
  item: Shape[];
  /** Sits cross-legged on a cushion (meditating) instead of standing. */
  seated?: boolean;
};

/** A paw curling round the held item (drawn on top of it). */
const grip = (x: number, y: number): Shape => circle(x, y, 10, { fill: C.brown, ...thin });

export const STYLES: Record<PandaStyle, StyleSpec> = {
  /** Plain panda, meditating cross-legged on a cushion, paws on its knees. */
  zen: {
    armWidth: 34,
    belly: true,
    clothes: () => [],
    item: [],
    seated: true,
  },
  /** A cream robe with indigo trim and sash, and a scroll. */
  sage: {
    sleeve: C.robe,
    armWidth: 34,
    belly: false,
    clothes: (b) => {
      const top = b.cy - b.ry;
      const bottom = b.cy + b.ry;
      return [
        clip(oval(b), [
          path(rect(b.cx - b.rx, top, b.cx + b.rx, bottom), { fill: C.robe }),
          path(`M${b.cx - 46},${top - 10} L${b.cx},${b.cy + 16} L${b.cx + 46},${top - 10} Z`, { fill: C.brown }),
          band(`M${b.cx - 50},${top - 6} L${b.cx},${b.cy + 22} L${b.cx + 50},${top - 6}`, C.indigo, 10),
          path(rect(b.cx - b.rx, b.cy + 26, b.cx + b.rx, b.cy + 44), { fill: C.indigo }),
          path(rect(b.cx - b.rx, bottom - 14, b.cx + b.rx, bottom), { fill: C.indigo }),
        ]),
      ];
    },
    extras: (b) => [
      band(`M${b.cx + 44},${b.cy + 38} L${b.cx + 38},${b.cy + 70}`, C.indigoDark, 8),
      band(`M${b.cx + 48},${b.cy + 38} L${b.cx + 58},${b.cy + 66}`, C.indigoDark, 8),
      circle(b.cx + 44, b.cy + 35, 10, { fill: C.indigo, ...thin }),
    ],
    item: [
      path(rect(166, 346, 192, 414), { fill: C.robe, ...thin }),
      path(ellipsePath(179, 346, 15, 6), { fill: C.goldDark, ...thin }),
      path(ellipsePath(179, 414, 15, 6), { fill: C.goldDark, ...thin }),
      path(rect(166, 376, 192, 386), { fill: C.indigo }),
      grip(186, 382),
    ],
  },
  /** An indigo cardigan, open at the front, and a teal book. */
  brainy: {
    sleeve: C.indigo,
    armWidth: 34,
    belly: false,
    clothes: (b) => {
      const top = b.cy - b.ry;
      const bottom = b.cy + b.ry;
      return [
        clip(oval(b), [
          path(rect(b.cx - b.rx, top, b.cx + b.rx, bottom), { fill: C.indigo }),
          path(rect(b.cx - 24, top, b.cx + 24, bottom), { fill: C.brown }),
          band(`M${b.cx - 24},${top} L${b.cx - 24},${bottom}`, C.indigoDark, 5),
          band(`M${b.cx + 24},${top} L${b.cx + 24},${bottom}`, C.indigoDark, 5),
          path(rect(b.cx - b.rx, bottom - 14, b.cx + b.rx, bottom), { fill: C.indigoDark }),
          path(`M${b.cx - 66},${b.cy + 18} L${b.cx - 36},${b.cy + 18} L${b.cx - 36},${b.cy + 44} L${b.cx - 66},${b.cy + 44} Z`, {
            fill: C.indigoDark,
          }),
          circle(b.cx + 34, b.cy - 16, 5, { fill: C.gold }),
          circle(b.cx + 34, b.cy + 10, 5, { fill: C.gold }),
          circle(b.cx + 34, b.cy + 36, 5, { fill: C.gold }),
        ]),
      ];
    },
    item: [
      path(rect(154, 354, 206, 414), { fill: C.teal, ...thin }),
      path(rect(154, 354, 164, 414), { fill: C.tealDark }),
      path(rect(200, 358, 206, 410), { fill: C.robe }),
      band('M190,414 L192,430', C.gold, 5),
      path(rect(154, 354, 206, 414), { fill: 'none', ...thin }),
      grip(190, 384),
    ],
  },
  /** A coral hoodie with a pocket and strings, white sneakers, and a gold water bottle. */
  sporty: {
    sleeve: C.coral,
    armWidth: 34,
    belly: false,
    clothes: (b) => {
      const top = b.cy - b.ry;
      const bottom = b.cy + b.ry;
      return [
        clip(oval(b), [
          path(rect(b.cx - b.rx, top, b.cx + b.rx, bottom), { fill: C.coral }),
          path(`M${b.cx - 46},${b.cy + 20} L${b.cx + 46},${b.cy + 20} L${b.cx + 58},${b.cy + 66} L${b.cx - 58},${b.cy + 66} Z`, {
            fill: C.coralDark,
          }),
          path(rect(b.cx - b.rx, bottom - 14, b.cx + b.rx, bottom), { fill: C.coralDark }),
        ]),
      ];
    },
    extras: () => [
      path(ellipsePath(256, 304, 68, 22), { fill: C.coralDark, ...outline }),
      band('M244,318 L240,352', C.white, 5),
      band('M268,318 L272,352', C.white, 5),
      circle(240, 354, 5, { fill: C.white }),
      circle(272, 354, 5, { fill: C.white }),
    ],
    shoe: [
      path('M198,452 Q198,444 206,444 L246,444 Q256,444 256,456 L256,472 Q256,482 246,482 L208,482 Q198,482 198,474 Z', {
        fill: C.white,
        ...outline,
      }),
      band('M206,462 L248,462', C.coral, 5),
    ],
    item: [
      path('M166,358 Q166,350 174,350 L186,350 Q194,350 194,358 L194,410 Q194,418 186,418 L174,418 Q166,418 166,410 Z', {
        fill: C.gold,
        ...thin,
      }),
      path(rect(170, 340, 190, 350), { fill: C.goldDark, ...thin }),
      path(rect(166, 372, 194, 388), { fill: C.white }),
      grip(188, 382),
    ],
  },
  /** A coral tank top, bigger arms, and a small gold dumbbell. */
  muscular: {
    armWidth: 42,
    belly: false,
    clothes: (b) => {
      const top = b.cy - b.ry;
      const bottom = b.cy + b.ry;
      return [
        clip(oval(b), [
          path(rect(b.cx - b.rx, top, b.cx + b.rx, bottom), { fill: C.coral }),
          path(ellipsePath(b.cx, top + 6, 36, 32), { fill: C.fur }),
          path(ellipsePath(b.cx - b.rx + 4, top + 44, 22, 38), { fill: C.fur }),
          path(ellipsePath(b.cx + b.rx - 4, top + 44, 22, 38), { fill: C.fur }),
          path(rect(b.cx - b.rx, bottom - 26, b.cx + b.rx, bottom - 16), { fill: C.white }),
        ]),
      ];
    },
    item: [
      band('M150,381 L206,381', C.goldDark, 7),
      path('M140,366 Q140,360 146,360 L154,360 Q160,360 160,366 L160,396 Q160,402 154,402 L146,402 Q140,402 140,396 Z', {
        fill: C.gold,
        ...thin,
      }),
      path('M196,366 Q196,360 202,360 L210,360 Q216,360 216,366 L216,396 Q216,402 210,402 L202,402 Q196,402 196,396 Z', {
        fill: C.gold,
        ...thin,
      }),
      grip(180, 382),
    ],
  },
};

/** The body with its clothes (and the belly when it shows). */
export function torsoShapes(mood: PandaMood, style: PandaStyle): Shape[] {
  const { body, belly } = bodyOf(mood);
  const spec = STYLES[style];
  return [
    path(oval(body), { fill: C.fur }),
    ...(spec.belly ? [path(oval(belly), { fill: C.brown })] : spec.clothes(body)),
    path(oval(body), { fill: 'none', ...outline }),
    ...(spec.extras?.(body) ?? []),
  ];
}

/**
 * Lotus legs for sitting: knees out wider than the body, shins crossing in front (right on top),
 * both feet resting soles-up. Drawn on the body (in front of the tummy, behind the paws), not on
 * the leg joints, so leg animations don't pull them apart.
 */
export function crossedLegShapes(): Shape[] {
  const shin = (d: string): Shape[] => [band(d, C.line, 44 + 12), band(d, C.brown, 44)];
  const sole = (x: number, y: number, tilt: number): Shape[] => [
    path(ellipsePath(x, y, 24, 18, tilt), { fill: C.brown, ...outline }),
    path(ellipsePath(x, y + 3, 11, 8, tilt), { fill: C.cream }),
    ...[-12, 0, 12].map((dx) => circle(x + dx, y - 10 + Math.abs(dx) * 0.25, 4, { fill: C.cream })),
  ];
  return [
    ...shin('M150,434 Q206,470 290,456'),
    ...shin('M362,434 Q306,470 222,456'),
    ...sole(296, 446, 14),
    ...sole(216, 446, -14),
  ];
}

/** The round meditation cushion under a seated panda (stays on the floor): cream with brown piping. */
export function cushionShapes(): Shape[] {
  return [
    path('M116,470 Q116,446 256,446 Q396,446 396,470 L396,480 Q396,506 256,506 Q116,506 116,480 Z', { fill: C.cream, ...outline }),
    band('M120,476 Q256,494 392,476', C.brown, 5),
    ...[150, 200, 256, 312, 362].map((x) => circle(x, 476 + 16 * (1 - ((x - 256) / 136) ** 2), 3, { fill: C.cream })),
  ];
}

export function shoeShapes(side: -1 | 1, style: PandaStyle): Shape[] {
  const shoe = STYLES[style].shoe;
  if (!shoe) return [];
  return side === -1 ? shoe : shoe.map((s) => (s.k === 'path' ? { ...s, d: mirrorX(s.d) } : s));
}

/**
 * Grumpy's crossed arms: each arm hangs at the side and its forearm folds across the belly, the
 * right one on top. In the style's sleeves.
 */
export function crossedArmShapes(style: PandaStyle): Shape[] {
  const { sleeve, armWidth: w } = STYLES[style];
  const arm = (d: string, paw: [number, number]): Shape[] => [
    band(d, C.line, w + 12),
    band(d, sleeve ?? C.brown, w),
    circle(paw[0], paw[1], w / 2, { fill: C.brown }),
  ];
  return [
    ...arm('M196,318 C174,338 170,374 198,376 L292,372', [292, 372]),
    ...arm('M316,318 C338,338 342,368 314,368 L220,362', [220, 362]),
  ];
}
