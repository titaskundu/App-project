import { pandaColors as C } from '../../../theme/tokens';
import { ellipsePath, mirrorX, n1 } from './geometry';
import { circle, clip, outline, path, type Shape } from './shapes';

/**
 * The 12 shop outfits (Phase 6c step 4), drawn for the code panda. Pure data, no React.
 *
 * Each sits in the part it belongs to, so it moves with it in every animation:
 * - hats and glasses are drawn in the head, after the face. The ears stay behind the head and poke
 *   out beside the hat. Glasses are not in the eye part, so they don't squash when it blinks, and
 *   their lenses are see-through, so blinks show.
 * - neck items are drawn on the body under the chin (the head overlaps their top), behind the held
 *   item and grumpy's crossed arms.
 *
 * Ids match the shop (`OUTFITS` in `shop/catalog.ts`); a test checks every shop outfit has a drawing.
 */

export type OutfitSlot = 'head' | 'face' | 'neck';
export type Outfits = Partial<Record<OutfitSlot, string | null>>;

const thin = { stroke: C.line, strokeWidth: 4, strokeLinejoin: 'round' } as const;
const band = (d: string, color: string, width: number): Shape =>
  path(d, { fill: 'none', stroke: color, strokeWidth: width, strokeLinecap: 'round', strokeLinejoin: 'round' });
/** A frame line (glasses): colored, with the dark outline either side. */
const rim = (d: string, color: string, width = 7): Shape[] => [band(d, C.line, width + 6), band(d, color, width)];

const EYES: [number, number][] = [
  [210, 210],
  [302, 210],
];

/** A star outline around (cx, cy). */
function star(cx: number, cy: number, R: number, r: number): string {
  const pts = Array.from({ length: 10 }, (_, i) => {
    const a = ((-90 + i * 36) * Math.PI) / 180;
    const rad = i % 2 === 0 ? R : r;
    return `${n1(cx + rad * Math.cos(a))},${n1(cy + rad * Math.sin(a))}`;
  });
  return `M${pts.join(' L')} Z`;
}

/** A heart outline around (cx, cy), `s` = half its width. */
function heart(cx: number, cy: number, s: number): string {
  const p = (x: number, y: number) => `${n1(cx + x * s)},${n1(cy + y * s)}`;
  return (
    `M${p(0, 0.95)} C${p(-0.25, 0.7)} ${p(-1.08, 0.2)} ${p(-1, -0.3)} C${p(-0.94, -0.92)} ${p(-0.2, -1)} ${p(0, -0.5)} ` +
    `C${p(0.2, -1)} ${p(0.94, -0.92)} ${p(1, -0.3)} C${p(1.08, 0.2)} ${p(0.25, 0.7)} ${p(0, 0.95)} Z`
  );
}

/** Two lenses joined by a bridge, with arms back toward the ears. */
function glasses(lens: (x: number, y: number) => string, color: string, tint: string, tintOpacity: number, reach: number): Shape[] {
  return [
    band(`M${210 - reach},204 L139,194`, C.line, 9),
    band(`M${302 + reach},204 L373,194`, C.line, 9),
    band(`M${210 - reach},204 L139,194`, color, 4),
    band(`M${302 + reach},204 L373,194`, color, 4),
    ...EYES.map(([x, y]) => path(lens(x, y), { fill: tint, opacity: tintOpacity })),
    // a shine across each lens
    ...EYES.map(([x, y]) => band(`M${x - 16},${y - 8} Q${x - 12},${y - 18} ${x - 2},${y - 20}`, C.white, 4)).map((s) => ({ ...s, opacity: 0.8 })),
    ...rim(`M${210 + reach - 2},206 Q256,192 ${302 - reach + 2},206`, color, 6),
    ...EYES.flatMap(([x, y]) => rim(lens(x, y), color)),
  ];
}

const SCARF_END = 'M286,334 L320,328 L330,404 L296,410 Z';
const SCARF_WRAP = 'M180,300 Q256,330 332,300 L338,334 Q256,370 174,334 Z';
/** A filled shape with stripes cut to it, then its outline. */
const striped = (d: string, stripes: Shape[]): Shape[] => [path(d, { fill: C.coral }), clip(d, stripes), path(d, { fill: 'none', ...outline })];
const BOW = 'M256,332 L212,308 Q198,334 212,358 Z';

const OUTFIT_SHAPES: Record<string, { slot: OutfitSlot; shapes: Shape[] }> = {
  // ---- hats (head) ----
  head_beanie: {
    slot: 'head',
    shapes: [
      path('M154,128 C150,58 362,58 358,128 Z', { fill: C.indigo, ...outline }),
      band('M206,84 Q200,104 200,124', C.indigoDark, 4),
      band('M306,84 Q312,104 312,124', C.indigoDark, 4),
      band('M256,74 L256,120', C.indigoDark, 4),
      path('M144,126 Q256,100 368,126 L370,150 Q256,126 142,150 Z', { fill: C.indigoDark, ...outline }),
      ...[170, 198, 228, 256, 284, 314, 342].map((x) => {
        const top = 126 - 26 * (1 - ((x - 256) / 112) ** 2) + 6;
        return band(`M${x},${n1(top)} L${x},${n1(top + 14)}`, C.indigo, 4);
      }),
      circle(256, 68, 20, { fill: C.cream, ...outline }),
    ],
  },
  head_cap: {
    slot: 'head',
    shapes: [
      path('M298,126 Q358,112 404,128 Q404,146 360,146 Q326,146 298,142 Z', { fill: C.coralDark, ...outline }),
      path('M158,136 C156,62 356,62 354,136 Z', { fill: C.coral, ...outline }),
      band('M256,82 L256,132', C.coralDark, 4),
      band('M204,92 Q196,112 196,134', C.coralDark, 4),
      band('M308,92 Q316,112 316,134', C.coralDark, 4),
      path('M156,130 Q256,112 356,130 L356,142 Q256,124 156,142 Z', { fill: C.white, ...thin }),
      circle(256, 80, 8, { fill: C.coralDark, ...thin }),
    ],
  },
  head_wizard: {
    slot: 'head',
    shapes: [
      path(ellipsePath(256, 126, 122, 18), { fill: C.violetDark, ...outline }),
      path('M178,126 C204,84 236,44 304,16 C300,30 304,40 314,52 C318,76 326,100 334,126 Z', { fill: C.violet, ...outline }),
      path('M304,16 Q330,10 344,34 Q328,34 314,52 Q304,40 304,16 Z', { fill: C.violet, ...outline }),
      path('M188,112 Q256,98 330,112 L334,126 Q256,112 180,126 Z', { fill: C.gold, ...thin }),
      path(star(240, 84, 12, 5), { fill: C.gold, strokeLinejoin: 'round' }),
      path(star(286, 54, 8, 3.5), { fill: C.gold }),
      path(star(298, 94, 7, 3), { fill: C.gold }),
      circle(346, 36, 7, { fill: C.gold, ...thin }),
    ],
  },
  head_crown: {
    slot: 'head',
    shapes: [
      path('M194,128 L188,74 L224,100 L256,58 L288,100 L324,74 L318,128 Z', { fill: C.gold, ...outline }),
      path('M196,112 L316,112 L318,128 L194,128 Z', { fill: C.goldDark }),
      path('M194,128 L188,74 L224,100 L256,58 L288,100 L324,74 L318,128 Z', { fill: 'none', ...outline }),
      circle(188, 72, 7, { fill: C.gold, ...thin }),
      circle(256, 56, 8, { fill: C.gold, ...thin }),
      circle(324, 72, 7, { fill: C.gold, ...thin }),
      circle(256, 100, 8, { fill: C.violet, ...thin }),
      circle(222, 120, 5, { fill: C.coral }),
      circle(290, 120, 5, { fill: C.teal }),
    ],
  },
  // ---- glasses (face) ----
  face_round: {
    slot: 'face',
    shapes: glasses((x, y) => ellipsePath(x, y, 34, 34), C.frame, C.white, 0.18, 34),
  },
  face_monocle: {
    slot: 'face',
    shapes: [
      band('M326,234 Q350,264 332,300', C.goldDark, 3),
      circle(332, 302, 4, { fill: C.goldDark }),
      path(ellipsePath(302, 210, 34, 34), { fill: C.white, opacity: 0.18 }),
      band('M286,202 Q290,192 300,190', C.white, 4),
      ...rim(ellipsePath(302, 210, 34, 34), C.gold),
    ],
  },
  face_star: {
    slot: 'face',
    shapes: glasses((x, y) => star(x, y - 2, 46, 29), C.gold, C.shade, 0.4, 34),
  },
  face_heart: {
    slot: 'face',
    shapes: glasses((x, y) => heart(x, y + 4, 42), C.coral, C.tongue, 0.45, 40),
  },
  // ---- neck ----
  neck_scarf: {
    slot: 'neck',
    shapes: [
      // cream stripes, so it reads on the coral hoodie and tank top too
      ...[300, 311, 322].map((x) => band(`M${x},${411 - (x - 300) * 0.18} L${x + 1},${423 - (x - 300) * 0.18}`, C.coral, 5)),
      ...striped(SCARF_END, [band('M280,352 L336,344', C.cream, 9), band('M282,384 L338,376', C.cream, 9)]),
      ...striped(SCARF_WRAP, [200, 240, 280, 320].map((x) => band(`M${x},290 L${x - 14},370`, C.cream, 10))),
    ],
  },
  neck_bowtie: {
    slot: 'neck',
    shapes: [
      path(BOW, { fill: C.indigo, ...outline }),
      path(mirrorX(BOW), { fill: C.indigo, ...outline }),
      ...[
        [220, 322],
        [230, 342],
        [214, 340],
        [238, 328],
      ].flatMap(([x, y]) => [circle(x, y, 4, { fill: C.white }), circle(512 - x, y, 4, { fill: C.white })]),
      path('M244,320 Q256,315 268,320 L268,344 Q256,349 244,344 Z', { fill: C.indigoDark, ...outline }),
    ],
  },
  neck_bandana: {
    slot: 'neck',
    shapes: [
      path('M184,300 Q256,334 328,300 Q310,352 256,388 Q202,352 184,300 Z', { fill: C.gold, ...outline }),
      ...[
        [228, 334],
        [256, 348],
        [284, 334],
        [256, 370],
        [242, 324],
        [270, 324],
        [242, 354],
        [270, 354],
      ].map(([x, y]) => circle(x, y, 3.5, { fill: C.goldDark })),
    ],
  },
  neck_medal: {
    slot: 'neck',
    shapes: [
      path('M210,298 L242,348 L270,348 L302,298 L282,298 L256,338 L230,298 Z', { fill: C.violet, ...outline }),
      circle(256, 354, 22, { fill: C.gold, ...outline }),
      path(star(256, 354, 13, 6), { fill: C.goldDark }),
    ],
  },
};

/** Ids of every drawn outfit. */
export const OUTFIT_IDS = Object.keys(OUTFIT_SHAPES);

export function outfitSlot(id: string): OutfitSlot | undefined {
  return OUTFIT_SHAPES[id]?.slot;
}

const NONE: Shape[] = [];

/** The shapes worn in a slot (nothing for none or an unknown id). Same array every call. */
export function outfitShapes(outfits: Outfits | undefined, slot: OutfitSlot): Shape[] {
  const id = outfits?.[slot];
  const o = id ? OUTFIT_SHAPES[id] : undefined;
  return o && o.slot === slot ? o.shapes : NONE;
}

/** One outfit on its own (shop tiles). */
export function outfitById(id: string): Shape[] {
  return OUTFIT_SHAPES[id]?.shapes ?? [];
}
