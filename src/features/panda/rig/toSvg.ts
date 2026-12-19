import { pandaColors as C } from '../../../theme/tokens';
import { sparklePath, starEyesPath } from './effects';
import { eyeIndex, partMove, PART_PIVOT, type Part } from './layout';
import type { PandaMood, PandaStyle } from '../look';
import { crossedArmShapes, crossedLegShapes, cushionShapes, STYLES, torsoShapes } from './costume';
import {
  armShapes,
  browShapes,
  cloudShapes,
  EYE_SHAPES,
  MOOD_FACE,
  MOUTH_SHAPES,
  mouthShapes,
  earShapes,
  eyeShapes,
  faceShapes,
  legShapes,
  shadowShapes,
  tailShapes,
  type EyeShape,
} from './parts';
import { outfitShapes, type Outfits } from './outfits';
import { clipId, path, type Shape } from './shapes';
import { REST, type Pose } from './skeleton';

/**
 * The panda as an SVG string (Phase 6c), for the computer preview and tests. Same parts, joints and
 * draw order as the app's `PandaRig`.
 */

const ATTR: Record<string, string> = {
  strokeWidth: 'stroke-width',
  strokeLinecap: 'stroke-linecap',
  strokeLinejoin: 'stroke-linejoin',
};

export function shapeSvg(s: Shape): string {
  if (s.k === 'clip') {
    const id = clipId(s.d);
    return `<defs><clipPath id="${id}"><path d="${s.d}"/></clipPath></defs><g clip-path="url(#${id})">${s.shapes.map(shapeSvg).join('')}</g>`;
  }
  const { k, ...rest } = s;
  const attrs = Object.entries(rest)
    .map(([key, v]) => `${ATTR[key] ?? key}="${v}"`)
    .join(' ');
  return `<${k} ${attrs}/>`;
}

function group(part: Part, pose: Pose, inner: string): string {
  const m = partMove(part, pose);
  const [px, py] = PART_PIVOT[part];
  return (
    `<g transform="translate(${m.tx} ${m.ty}) translate(${px} ${py}) rotate(${m.rot}) ` +
    `scale(${m.sx} ${m.sy}) translate(${-px} ${-py})">${inner}</g>`
  );
}

const draw = (shapes: Shape[]) => shapes.map(shapeSvg).join('');

/** Which shape an expression channel shows: 0 = the mood's own, n = list[n]. */
export function shapeAt<T>(list: readonly T[], channel: number, own: T): T {
  'worklet';
  const n = Math.round(channel);
  return n <= 0 ? own : list[Math.min(n, list.length - 1)];
}

/** Star eyes (in front of any glasses) and the sparkles around the panda. */
export const STAR_PAINT = { fill: C.gold, stroke: C.line, strokeWidth: 5, strokeLinejoin: 'round' } as const;
export const SPARKLE_PAINT = { fill: C.gold, stroke: C.goldDark, strokeWidth: 4, strokeLinejoin: 'round' } as const;

export type Look = { mood: PandaMood; style: PandaStyle; outfits?: Outfits; headOnly?: boolean };
export const DEFAULT_LOOK: Look = { mood: 'proud', style: 'zen' };

/** How visible the huff cloud is (fades out at the end of its drift). */
export function cloudOpacity(cloud: number): number {
  'worklet';
  if (cloud <= 0) return 0;
  return cloud < 0.6 ? 1 : Math.max(0, (1 - cloud) / 0.4);
}

/** The inside of the panda's `<svg>` for a pose and look. */
export function pandaSvgBody(pose: Pose = REST, look: Look = DEFAULT_LOOK): string {
  const { mood, style, outfits } = look;
  const seated = STYLES[style].seated === true;
  const face = MOOD_FACE[mood];
  const grumpy = mood === 'grumpy';
  const head =
    group('earL', pose, draw(earShapes(-1))) +
    group('earR', pose, draw(earShapes(1))) +
    draw(faceShapes()) +
    group('browL', pose, draw(browShapes(-1, mood))) +
    group('browR', pose, draw(browShapes(1, mood))) +
    draw(mouthShapes(shapeAt(MOUTH_SHAPES, pose.mouth, face.mouth))) +
    group('eyes', pose, draw(eyeShapes(shapeAt<EyeShape>(EYE_SHAPES, eyeIndex(pose), face.eyes)))) +
    draw(outfitShapes(outfits, 'face')) +
    (pose.star > 0 ? draw([path(starEyesPath(pose.star, pose.starRot), STAR_PAINT)]) : '') +
    draw(outfitShapes(outfits, 'head')) +
    (pose.cloud > 0 ? `<g opacity="${cloudOpacity(pose.cloud)}">${group('cloud', pose, draw(cloudShapes()))}</g>` : '');
  if (look.headOnly) return group('head', pose, head);
  const arms = grumpy
    ? draw(crossedArmShapes(style))
    : draw(armShapes(-1, pose.armLsh, pose.armLel, pose.armLlen, style)) +
      draw(armShapes(1, pose.armRsh, pose.armRel, pose.armRlen, style)) +
      group('item', pose, draw(STYLES[style].item));
  const body =
    draw(torsoShapes(mood, style)) +
    draw(outfitShapes(outfits, 'neck')) +
    (seated ? draw(crossedLegShapes()) : '') +
    arms +
    group('head', pose, head);
  const root =
    group('tail', pose, draw(tailShapes(pose.tailA, pose.tailB, pose.tailC))) +
    (seated ? '' : group('legL', pose, draw(legShapes(-1, style))) + group('legR', pose, draw(legShapes(1, style)))) +
    group('body', pose, body);
  return (
    group('shadow', pose, draw(shadowShapes())) +
    (seated ? draw(cushionShapes()) : '') +
    (pose.sparkle > 0 ? draw([path(sparklePath(pose.sparkle), SPARKLE_PAINT)]) : '') +
    group('root', pose, root)
  );
}

export function pandaSvg(size: number, pose: Pose = REST, look: Look = DEFAULT_LOOK, viewBox = '0 0 512 512'): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="${viewBox}">${pandaSvgBody(pose, look)}</svg>`;
}
