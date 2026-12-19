/**
 * Panda preview on the computer (Phase 6c): writes an HTML sheet of the code-drawn panda in a few
 * poses, so a look can be checked without the phone. Open the file in a browser, or screenshot it
 * with headless Chrome.
 *
 *   npm run panda -- [out.html]
 *
 * Node runs the TypeScript directly; the hook below lets it find the app's extensionless imports.
 */
import { registerHooks } from 'node:module';
import { writeFileSync } from 'node:fs';
import { resolve as resolvePath } from 'node:path';

registerHooks({
  resolve(specifier, context, next) {
    try {
      return next(specifier, context);
    } catch (err) {
      if (specifier.startsWith('.') && !/\.[cm]?[jt]sx?$/.test(specifier)) {
        return next(`${specifier}.ts`, context);
      }
      throw err;
    }
  },
});

const { pandaSvg, shapeSvg } = await import('../../src/features/panda/rig/toSvg.ts');
const { FACE_BOX } = await import('../../src/features/panda/rig/geometry.ts');
const { boundsOf } = await import('../../src/features/panda/rig/shapes.ts');
const { REST } = await import('../../src/features/panda/rig/skeleton.ts');
const { OUTFIT_IDS, outfitById, outfitSlot } = await import('../../src/features/panda/rig/outfits.ts');
const { CLIPS, MOOD_MOTION, forStyle, poseBase } = await import('../../src/features/panda/motion/clips.ts');
const MOODS = ['proud', 'full', 'grumpy'] as const;
const STYLES = ['zen', 'sage', 'brainy', 'sporty', 'muscular'] as const;
const { compile, samplePose } = await import('../../src/features/panda/motion/sample.ts');
type Pose = typeof REST;

const poses: [string, Partial<Pose>][] = [
  ['rest', {}],
  ['wave', { armRsh: 66, armRel: 100, armRlen: 0.8, headRot: 7, bodyRot: -3, tailA: -6 }],
  ['cheer', { armLsh: 100, armRsh: 100, armLel: 20, armRel: 20, armLlen: 0.7, armRlen: 0.7, rootY: -40, liftL: 14, liftR: 14, legL: 12, legR: 12, eyeOpen: 1 }],
  ['blink + tilt', { eyeOpen: 0.1, headRot: -8, earL: 12, earR: -6, tailA: 8, tailB: 10, tailC: 12 }],
  ['squash', { rootSX: 1.12, rootSY: 0.88, bodySY: 0.95 }],
];

const out = resolvePath(process.argv[2] ?? 'panda-preview.html');
const cell = (label: string, svg: string) =>
  `<figure style="margin:0;flex:none;text-align:center">${svg}<figcaption>${label}</figcaption></figure>`;
const badge = (mood: (typeof MOODS)[number], outfits: Record<string, string>) => {
  const { x, y, d } = FACE_BOX;
  const svg = pandaSvg(84, samplePose([], 0, poseBase(mood, 'zen')), { mood, style: 'zen', outfits, headOnly: true }, `${x} ${y} ${d} ${d}`);
  return `<div style="width:84px;height:84px;border-radius:50%;overflow:hidden;background:#fff;margin:auto">${svg}</div>`;
};
const tile = (id: string) => {
  const [x0, y0, x1, y1] = boundsOf(outfitById(id));
  return `<svg width="84" height="84" viewBox="${x0} ${y0} ${x1 - x0} ${y1 - y0}">${outfitById(id).map(shapeSvg).join('')}</svg>`;
};
const html =
  `<!doctype html><meta charset="utf-8"><body style="margin:16px;background:#FAF7F2;font:14px sans-serif;color:#1F2340">` +
  MOODS.map(
    (mood) =>
      `<div style="display:flex;gap:8px;align-items:center"><b style="width:70px">${mood}</b>` +
      STYLES.map((style) => cell(style, pandaSvg(220, samplePose([], 0, poseBase(mood, style)), { mood, style }))).join('') +
      `</div>`,
  ).join('') +
  `<div style="display:flex;gap:12px;flex-wrap:wrap">` +
  poses.map(([label, p]) => cell(label, pandaSvg(256, { ...REST, ...p }))).join('') +
  `</div><div style="display:flex;gap:12px;align-items:end;margin-top:12px">` +
  cell('168', pandaSvg(168)) +
  cell('56', pandaSvg(56)) +
  `</div>` +
  // round face badges (Toll screen), one per mood and per hat / glasses, and the items on their own (shop tiles)
  `<div style="display:flex;gap:8px;flex-wrap:wrap;margin:12px 0">` +
  MOODS.map((mood) => cell(mood, badge(mood, {}))).join('') +
  OUTFIT_IDS.filter((id) => outfitSlot(id) !== 'neck').map((id) => cell(id, badge('proud', { [outfitSlot(id)!]: id }))).join('') +
  `</div><div style="display:flex;gap:12px;flex-wrap:wrap">` +
  OUTFIT_IDS.map((id) => cell(id, tile(id))).join('') +
  `</div>` +
  // every outfit on every mood × style
  OUTFIT_IDS.map(
    (id) =>
      `<div style="display:flex;gap:2px;align-items:center"><b style="width:110px">${id}</b>` +
      MOODS.flatMap((mood) => STYLES.map((style) => pandaSvg(72, samplePose([], 0, poseBase(mood, style)), { mood, style, outfits: { [outfitSlot(id)!]: id } }))).join('') +
      `</div>`,
  ).join('') +
  CLIPS.map((clip) => {
    // a mood's own clips are drawn in that mood (brainy, so the clothes show), on its resting pose
    const mood = MOODS.find((m) => m !== 'proud' && [MOOD_MOTION[m].idle, MOOD_MOTION[m].pat, ...MOOD_MOTION[m].fidgets].includes(clip)) ?? 'proud';
    const look = { mood, style: mood === 'proud' ? 'zen' : 'brainy' } as const;
    const c = compile(forStyle(clip, look.style));
    const frames = Array.from({ length: 13 }, (_, i) => Math.round((clip.ms * i) / 12));
    return (
      `<div style="display:flex;gap:4px;align-items:center"><b style="width:90px">${clip.name}</b>` +
      frames.map((ms) => cell(`${ms}`, pandaSvg(96, samplePose([{ clip: c, start: 0 }], ms, poseBase(mood, look.style)), look))).join('') +
      `</div>`
    );
  }).join('') +
  `</body>`;
writeFileSync(out, html);
console.log(`wrote ${out}`);
