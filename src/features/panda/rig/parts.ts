import { pandaColors as C } from '../../../theme/tokens';
import type { PandaMood, PandaStyle } from '../look';
import { shoeShapes, STYLES } from './costume';
import { ellipsePath, mirrorX, rotatePath } from './geometry';
import { armGeom, armPath, tailGeom } from './limbs';
import { boundsOf, circle, outline, outlinedStroke, path, unionBox, type Box, type Shape } from './shapes';

/**
 * The panda's parts as shapes (Phase 6c), from the sketch the user approved on 2026-12-17.
 * Each function returns what one rig part draws, in canvas units (512 × 512).
 */

/**
 * Eye shapes an animation can switch to. Index = the pose's `eyes` channel; 0 = the mood's own
 * eyes (`MOOD_FACE`), 4 = wide open whatever the mood (waking up with a start), 5 = none here: the
 * star eyes are drawn instead (`effects.ts`).
 */
export const EYE_SHAPES = ['open', 'happy', 'closed', 'squeeze', 'wide', 'star'] as const;
export type EyeShape = (typeof EYE_SHAPES)[number] | 'sleepy' | 'grumpy';
/** Mouth shapes an animation can switch to. Index = the pose's `mouth` channel (0 = the mood's own). */
export const MOUTH_SHAPES = ['smile', 'grin', 'o', 'talk', 'closed', 'yawn', 'puff', 'pout'] as const;
export type MouthShape = (typeof MOUTH_SHAPES)[number];
export type Expression = { eyes: EyeShape; mouth: MouthShape };
export const DEFAULT_EXPRESSION: Expression = { eyes: 'open', mouth: 'smile' };

/** Each mood's own face. */
export const MOOD_FACE: Record<PandaMood, Expression> = {
  proud: { eyes: 'open', mouth: 'smile' },
  full: { eyes: 'sleepy', mouth: 'closed' },
  grumpy: { eyes: 'grumpy', mouth: 'pout' },
};

const LEG = 'M204,410 L248,410 L248,462 Q248,476 234,476 L218,476 Q204,476 204,462 Z';
const EAR = 'M150,166 Q150,86 164,70 Q175,60 188,72 Q222,100 242,116 Z';
const EAR_IN = 'M168,148 Q168,102 175,90 Q181,84 188,92 Q210,110 224,122 Z';
const EAR_TILT = -14;
const HEAD =
  'M256,106 C326,106 372,148 374,200 C375,222 372,236 380,248 L394,256 L378,262 L390,272 L372,277 ' +
  'C358,291 330,301 300,305 C276,308 236,308 212,305 C182,301 154,291 140,277 L122,272 L134,262 ' +
  'L118,256 L132,248 C140,236 137,222 138,200 C140,148 186,106 256,106 Z';
const CHEEK =
  'M152,232 C174,222 206,230 216,254 C224,276 212,296 198,304 C178,300 154,291 140,277 L122,272 ' +
  'L134,262 L118,256 L132,248 C138,240 144,235 152,232 Z';
const NOSE = 'M241,237 Q256,228 271,237 Q267,250 256,252 Q245,250 241,237 Z';

export function shadowShapes(): Shape[] {
  return [path(ellipsePath(256, 486, 112, 14), { fill: C.shadow, opacity: 0.08 })];
}

export function legShapes(side: -1 | 1, style: PandaStyle = 'zen'): Shape[] {
  return [path(side === -1 ? LEG : mirrorX(LEG), { fill: C.brown, ...outline }), ...shoeShapes(side, style)];
}

export function earShapes(side: -1 | 1): Shape[] {
  const tilt = (d: string) => rotatePath(d, EAR_TILT, [200, 140]);
  const pick = (d: string) => (side === -1 ? tilt(d) : mirrorX(tilt(d)));
  return [path(pick(EAR), { fill: C.cream, ...outline }), path(pick(EAR_IN), { fill: C.brown })];
}

/** Head shape, cheeks, muzzle and nose (eyes, brows and mouth are their own parts). */
export function faceShapes(): Shape[] {
  return [
    path(HEAD, { fill: C.fur }),
    path(CHEEK, { fill: C.cream }),
    path(mirrorX(CHEEK), { fill: C.cream }),
    path(ellipsePath(256, 258, 41, 36), { fill: C.cream }),
    path(HEAD, { fill: 'none', ...outline }),
    path(NOSE, { fill: C.eye }),
    path(ellipsePath(250, 237, 4, 2.5), { fill: C.white, opacity: 0.55 }),
  ];
}

/** An eyebrow spot (the cream patches above the eyes). Grumpy's slope down toward the nose. */
export function browShapes(side: -1 | 1, mood: PandaMood = 'proud'): Shape[] {
  const left = mood === 'grumpy' ? ellipsePath(212, 168, 21, 9, 20) : ellipsePath(208, 160, 20, 10, -14);
  return [path(side === -1 ? left : mirrorX(left), { fill: C.cream })];
}

const lipLine = (d: string): Shape =>
  path(d, { fill: 'none', stroke: C.eye, strokeWidth: 3.5, strokeLinecap: 'round', strokeLinejoin: 'round' });
/** The "w" under the nose: philtrum, then two little curves. */
const W = 'M256,252 L256,262 M236,262 Q246,272 256,262 Q266,272 276,262';

export function mouthShapes(mouth: MouthShape): Shape[] {
  switch (mouth) {
    case 'grin': // big happy open mouth
      return [
        path('M230,263 Q256,310 282,263 Z', { fill: C.mouth }),
        path(ellipsePath(256, 291, 13, 8), { fill: C.tongue }),
        lipLine('M256,252 L256,262 M232,261 Q244,273 256,262 Q268,273 280,261'),
      ];
    case 'o': // small round "oh"
      return [path(ellipsePath(256, 279, 9, 11), { fill: C.mouth }), path(ellipsePath(256, 285, 5, 3.5), { fill: C.tongue }), lipLine('M256,252 L256,264')];
    case 'talk': // half open, between words
      return [
        path('M241,265 Q256,284 271,265 Z', { fill: C.mouth }),
        path(ellipsePath(256, 276, 7, 3.5), { fill: C.tongue }),
        lipLine(W),
      ];
    case 'closed': // just the "w", a content smile
      return [lipLine(W)];
    case 'yawn': // wide open
      return [
        path(ellipsePath(256, 286, 17, 23), { fill: C.mouth }),
        path(ellipsePath(256, 300, 10, 6), { fill: C.tongue }),
        lipLine('M256,252 L256,262'),
      ];
    case 'puff': // holding a huff in: lips pressed, cheeks flushed
      return [
        path(ellipsePath(176, 262, 22, 13), { fill: C.tongue, opacity: 0.45 }),
        path(ellipsePath(336, 262, 22, 13), { fill: C.tongue, opacity: 0.45 }),
        lipLine('M256,252 L256,264 M247,272 Q256,276 265,272'),
      ];
    case 'pout': // grumpy: the corners turn down
      return [lipLine('M256,252 L256,262 M240,274 Q248,264 256,266 Q264,264 272,274')];
    default: // smile (the approved sketch)
      return [path('M238,266 Q256,296 274,266 Z', { fill: C.mouth }), path(ellipsePath(256, 283, 10, 6), { fill: C.tongue }), lipLine(W)];
  }
}

const EYE_X = [210, 302];
const arcLine = (d: string): Shape => path(d, { fill: 'none', stroke: C.eye, strokeWidth: 9, strokeLinecap: 'round', strokeLinejoin: 'round' });

export function eyeShapes(eyes: EyeShape = 'open'): Shape[] {
  switch (eyes) {
    case 'happy': // ^ ^
      return EYE_X.map((x) => arcLine(`M${x - 20},216 Q${x},188 ${x + 20},216`));
    case 'closed': // gently shut, curving down
      return EYE_X.map((x) => arcLine(`M${x - 21},206 Q${x},226 ${x + 21},206`));
    case 'squeeze': // > <
      return [arcLine('M194,196 L222,210 L194,224'), arcLine('M318,196 L290,210 L318,224')];
    case 'star': // drawn by `starEyesPath`, so they can spin and grow
      return [];
    case 'sleepy': // heavy, content lids: only the bottom of each eye shows; a soft blush
      return [
        ...EYE_X.map((x) => path(ellipsePath(x < 256 ? x - 18 : x + 18, 248, 15, 8), { fill: C.tongue, opacity: 0.4 })),
        ...openEyes(),
        ...EYE_X.flatMap((x) => [
          path(`M${x - 32},176 L${x + 32},176 L${x + 32},212 Q${x},230 ${x - 32},212 Z`, { fill: C.fur }),
          lidLine(`M${x - 28},212 Q${x},229 ${x + 28},212`),
        ]),
      ];
    case 'grumpy': // lids slope down toward the nose
      return [
        ...openEyes(),
        path('M176,176 L244,176 L244,206 L176,190 Z', { fill: C.fur }),
        lidLine('M182,191 L238,204'),
        path('M268,176 L336,176 L336,190 L268,206 Z', { fill: C.fur }),
        lidLine('M274,204 L330,191'),
      ];
    default: // open / wide: shiny (the approved sketch)
      return openEyes();
  }
}

function openEyes(): Shape[] {
  return EYE_X.flatMap((x) => [
    circle(x, 210, 27, { fill: C.eye }),
    circle(x, 212, 21, { fill: C.iris }),
    circle(x, 213, 13, { fill: C.eye }),
    circle(x - 9, 200, 8.5, { fill: C.white }),
    circle(x + 9, 221, 4, { fill: C.white }),
  ]);
}
const lidLine = (d: string): Shape => path(d, { fill: 'none', stroke: C.eye, strokeWidth: 5, strokeLinecap: 'round' });

/** The little cloud a huff puffs out (drawn by the right cheek; the `cloud` channel moves it). */
export function cloudShapes(): Shape[] {
  const puff = { fill: C.white, stroke: C.line, strokeWidth: 4 } as const;
  return [circle(300, 276, 11, puff), circle(314, 268, 13, puff), circle(326, 278, 10, puff), path(ellipsePath(313, 279, 15, 7), { fill: C.white })];
}

/** An arm in the style's sleeve, ending in a brown paw. */
export function armShapes(side: -1 | 1, sh: number, el: number, len = 1, style: PandaStyle = 'zen'): Shape[] {
  const { sleeve, armWidth } = STYLES[style];
  const paw = armGeom(side, sh, el, len).paw;
  return [...outlinedStroke(armPath(side, sh, el, len), armWidth, sleeve ?? C.brown), circle(paw[0], paw[1], armWidth / 2, { fill: C.brown })];
}

export function tailShapes(a: number, b: number, c: number): Shape[] {
  const { outline: d, stripes } = tailGeom(a, b, c);
  return [path(d, { fill: C.fur }), path(stripes, { fill: C.cream }), path(d, { fill: 'none', ...outline })];
}

/*
 * Fixed boxes for the bendy parts: everything the tail and each arm can reach within the angle
 * ranges below (a test checks that every animation stays inside). Small boxes keep the phone's
 * drawing cheap: each part is a picture only as big as it needs to be.
 */
export const TAIL_RANGE = { a: [-30, 30], b: [-45, 45], c: [-60, 60] } as const;
export const ARM_RANGE = { sh: [-60, 180], el: [-90, 150], len: [1, 2] } as const;

const steps = ([lo, hi]: readonly [number, number], n: number) => Array.from({ length: n + 1 }, (_, i) => lo + ((hi - lo) * i) / n);

export const TAIL_BOX: Box = (() => {
  const boxes: Box[] = [];
  for (const a of steps(TAIL_RANGE.a, 4))
    for (const b of steps(TAIL_RANGE.b, 4))
      for (const c of steps(TAIL_RANGE.c, 4)) boxes.push(boundsOf(tailShapes(a, b, c)));
  return unionBox(boxes);
})();

function armBox(side: -1 | 1): Box {
  const boxes: Box[] = [];
  for (const sh of steps(ARM_RANGE.sh, 14))
    for (const el of steps(ARM_RANGE.el, 12))
      for (const len of steps(ARM_RANGE.len, 3)) boxes.push(boundsOf(armShapes(side, sh, el, len, 'muscular')));
  return unionBox(boxes);
}
export const ARM_BOX_L = armBox(-1);
export const ARM_BOX_R = armBox(1);
