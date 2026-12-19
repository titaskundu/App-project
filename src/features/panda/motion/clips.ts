import type { PandaMood, PandaStyle } from '../look';
import type { Channel, Pose } from '../rig/skeleton';
import type { Clip, Key } from './sample';

/**
 * The panda's animations (Phase 6c). Offsets from the rest pose, times in ms; see `sample.ts`.
 * Expression channels: `eyes` 1 happy ^ ^, 2 closed, 3 squeeze > <; `mouth` 1 grin, 2 "o", 3 talk,
 * 4 closed (see `EYE_SHAPES` / `MOUTH_SHAPES`), always with 'step' keys.
 *
 * Cartoon rules used throughout: a small move the other way first, squash and stretch, ears and
 * tail arriving a beat after the head and body, eased arcs, overshoot and settle.
 */

/** The same clip on the other side: left ↔ right, and sideways moves flipped. */
function otherSide(clip: Clip, name: string): Clip {
  const swap: Partial<Record<Channel, Channel>> = {
    earL: 'earR', earR: 'earL', browL: 'browR', browR: 'browL', legL: 'legR', legR: 'legL', liftL: 'liftR', liftR: 'liftL',
    armLsh: 'armRsh', armRsh: 'armLsh', armLel: 'armRel', armRel: 'armLel', armLlen: 'armRlen', armRlen: 'armLlen',
  };
  const flip = new Set<Channel>(['eyeX', 'headRot', 'headX', 'bodyRot', 'rootX']);
  const tracks: Clip['tracks'] = {};
  for (const [ch, keys] of Object.entries(clip.tracks) as [Channel, Key[]][]) {
    tracks[swap[ch] ?? ch] = flip.has(ch) ? keys.map(([t, v, e]): Key => [t, -v, e]) : keys;
  }
  return { ...clip, name, tracks };
}

// ---- idle (proud) --------------------------------------------------------------------------

/**
 * Proud idle, looping (7 s = two breaths): the body stretches a little from the hips (carrying the
 * arms), the head follows a beat later, and the tail sways with the ripple running to the tip.
 * The arms themselves stay still here: a moving arm is redrawn every frame, so idles avoid it.
 */
export const IDLE_PROUD: Clip = {
  name: 'idle',
  ms: 7000,
  loop: true,
  tracks: {
    bodySY: [[0, 0, 'sine'], [1750, 0.022, 'sine'], [3500, 0, 'sine'], [5250, 0.022, 'sine']],
    headY: [[350, 0, 'sine'], [2100, -1.6, 'sine'], [3850, 0, 'sine'], [5600, -1.6, 'sine']],
    tailA: [[1750, 3, 'sine'], [5250, -3, 'sine']],
    tailB: [[2250, 5, 'sine'], [5750, -5, 'sine']],
    tailC: [[2750, 7, 'sine'], [6250, -7, 'sine']],
    earL: [[500, 0, 'sine'], [2300, 1.5, 'sine'], [4000, 0, 'sine'], [5800, 1.5, 'sine']],
    earR: [[500, 0, 'sine'], [2300, 1.5, 'sine'], [4000, 0, 'sine'], [5800, 1.5, 'sine']],
  },
};

// ---- small things that happen now and then --------------------------------------------------

export const BLINK: Clip = {
  name: 'blink',
  ms: 170,
  tracks: {
    eyeOpen: [[0, 0], [60, -1, 'in'], [90, -1], [170, 0, 'out']],
    browL: [[0, 0], [60, 1.5], [170, 0]],
    browR: [[0, 0], [60, 1.5], [170, 0]],
  },
};

export const DOUBLE_BLINK: Clip = {
  name: 'double blink',
  ms: 400,
  tracks: { eyeOpen: [[0, 0], [55, -1, 'in'], [80, -1], [150, 0, 'out'], [235, -1, 'in'], [260, -1], [400, 0, 'out']] },
};

/** Eyes look to the panda's left (screen left) and back, the head turning a touch with them. */
export const GLANCE_L: Clip = {
  name: 'glance',
  ms: 1500,
  tracks: {
    eyeX: [[0, 0], [140, -9, 'out'], [1150, -9], [1350, 0, 'inOut'], [1500, 0]],
    eyeY: [[0, 0], [140, 1.5, 'out'], [1150, 1.5], [1350, 0], [1500, 0]],
    headRot: [[0, 0], [300, -2.5], [1150, -2.5], [1500, 0]],
    headX: [[0, 0], [300, -2], [1150, -2], [1500, 0]],
  },
};
export const GLANCE_R = otherSide(GLANCE_L, 'glance right');

// ---- fidgets (one now and then, at random) ---------------------------------------------------

/** One ear flicks twice. */
export const EAR_TWITCH_R: Clip = {
  name: 'ear twitch',
  ms: 700,
  tracks: { earR: [[0, 0], [70, 11, 'out'], [160, -3], [240, 10, 'out'], [360, -2], [520, 0.5], [700, 0]] },
};
export const EAR_TWITCH_L = otherSide(EAR_TWITCH_R, 'ear twitch left');

/** Curious head tilt: one brow up, a little "o", eyes up; the ears follow a beat later. */
export const HEAD_TILT: Clip = {
  name: 'head tilt',
  ms: 2000,
  tracks: {
    headRot: [[0, 0], [120, 1.5], [450, -11, 'back'], [1500, -10], [1900, 0], [2000, 0]],
    bodyRot: [[0, 0], [450, -1.5], [1500, -1.5], [1900, 0], [2000, 0]],
    browR: [[0, 0], [350, -8, 'out'], [1500, -8], [1800, 0], [2000, 0]],
    eyeY: [[0, 0], [400, -3, 'out'], [1500, -3], [1800, 0], [2000, 0]],
    eyeX: [[0, 0], [400, 3, 'out'], [1500, 3], [1800, 0], [2000, 0]],
    mouth: [[0, 0], [420, 2, 'step'], [1450, 0, 'step'], [2000, 0]],
    earL: [[0, 0], [550, 7, 'out'], [750, -2], [950, 0], [1600, 0], [1950, -3], [2000, 0]],
    earR: [[0, 0], [550, -4, 'out'], [750, 1], [950, 0], [2000, 0]],
  },
};

/** The left paw scratches beside the head, eyes happily shut, head leaning into it. */
export const SCRATCH: Clip = {
  name: 'scratch',
  ms: 2100,
  tracks: {
    armLsh: [[0, 0], [150, -6], [450, 72, 'back'], [1500, 70], [1700, -5, 'in'], [1850, 2, 'out'], [2100, 0]],
    armLel: [
      [0, 0], [450, 112, 'back'], [560, 96], [660, 120], [760, 96], [860, 120], [960, 96], [1060, 120], [1160, 96],
      [1260, 120], [1500, 110], [1700, -8, 'in'], [1850, 3, 'out'], [2100, 0],
    ],
    armLlen: [[0, 0], [450, 0.85, 'back'], [1500, 0.85], [1700, 0, 'in'], [2100, 0]],
    headRot: [[0, 0], [500, -9], [1450, -9], [1800, 0], [2100, 0]],
    bodyRot: [[0, 0], [500, -2], [1450, -2], [1800, 0], [2100, 0]],
    eyes: [[0, 0], [550, 1, 'step'], [1450, 0, 'step'], [2100, 0]],
    mouth: [[0, 0], [550, 4, 'step'], [1450, 0, 'step'], [2100, 0]],
    earL: [[0, 0], [560, 3], [660, 8], [760, 3], [860, 8], [960, 3], [1060, 8], [1160, 3], [1260, 8], [1500, 0], [2100, 0]],
  },
};

/** A big swish: the ripple runs down the tail from base to tip. */
export const TAIL_SWISH: Clip = {
  name: 'tail swish',
  ms: 1500,
  tracks: {
    tailA: [[0, 0], [250, -9], [600, 8], [950, -4], [1250, 1.5], [1500, 0]],
    tailB: [[0, 0], [350, -14], [720, 13], [1080, -6], [1350, 2], [1500, 0]],
    tailC: [[0, 0], [450, -20], [840, 18], [1200, -8], [1420, 2], [1500, 0]],
    bodyRot: [[0, 0], [300, 1], [700, -1], [1100, 0], [1500, 0]],
  },
};

/** Weight shifts onto one foot, then the other, lifting the free foot a little. */
export const WEIGHT_SHIFT: Clip = {
  name: 'weight shift',
  ms: 2400,
  tracks: {
    rootX: [[0, 0], [500, -6], [1100, -6], [1700, 5], [2100, 5], [2400, 0]],
    bodyRot: [[0, 0], [500, 2.5], [1100, 2.5], [1700, -2.5], [2100, -2.5], [2400, 0]],
    headRot: [[0, 0], [650, -2], [1250, -2], [1850, 2], [2200, 2], [2400, 0]],
    liftR: [[0, 0], [250, 7, 'out'], [500, 0, 'in'], [2400, 0]],
    liftL: [[0, 0], [1100, 0], [1400, 7, 'out'], [1700, 0, 'in'], [2400, 0]],
    tailA: [[0, 0], [600, -3], [1300, -3], [1900, 3], [2400, 0]],
  },
};

export const FIDGETS = [EAR_TWITCH_R, EAR_TWITCH_L, HEAD_TILT, SCRATCH, TAIL_SWISH, WEIGHT_SHIFT];

// ---- reactions --------------------------------------------------------------------------------

/**
 * Pat (~0.85 s): squash on the tap with eyes squeezed, then stretch up with arms lifting, ^ ^ eyes
 * and a grin; ears flop out and spring back; it settles with a small overshoot.
 */
export const PAT: Clip = {
  name: 'pat',
  ms: 850,
  tracks: {
    rootSY: [[0, 0], [90, -0.12, 'out'], [260, 0.08, 'out'], [420, -0.03], [580, 0.012], [850, 0]],
    rootSX: [[0, 0], [90, 0.1, 'out'], [260, -0.05, 'out'], [420, 0.02], [580, 0], [850, 0]],
    headY: [[0, 0], [90, 5], [260, -5, 'out'], [450, 1], [850, 0]],
    armLsh: [[0, 0], [90, -6], [280, 38, 'out'], [520, 22], [850, 0]],
    armRsh: [[0, 0], [90, -6], [280, 38, 'out'], [520, 22], [850, 0]],
    armLel: [[0, 0], [280, 35, 'out'], [520, 20], [850, 0]],
    armRel: [[0, 0], [280, 35, 'out'], [520, 20], [850, 0]],
    eyes: [[0, 0], [10, 3, 'step'], [140, 1, 'step'], [720, 0, 'step'], [850, 0]],
    mouth: [[0, 0], [140, 1, 'step'], [720, 0, 'step'], [850, 0]],
    earL: [[0, 0], [140, 20, 'out'], [320, -7, 'out'], [470, 3], [620, 0], [850, 0]],
    earR: [[0, 0], [140, 20, 'out'], [320, -7, 'out'], [470, 3], [620, 0], [850, 0]],
    browL: [[0, 0], [90, 3], [280, -5], [600, 0], [850, 0]],
    browR: [[0, 0], [90, 3], [280, -5], [600, 0], [850, 0]],
    tailA: [[0, 0], [180, -6], [380, 6], [580, -2], [850, 0]],
    tailB: [[0, 0], [260, -9], [470, 8], [680, -2], [850, 0]],
    tailC: [[0, 0], [330, -12], [550, 10], [760, -2], [850, 0]],
  },
};

/** Mouth shapes for talking, cycled (talk, closed, "o", talk, closed, grin…). */
const SYLLABLES = [3, 4, 2, 3, 4, 3, 1, 4, 3, 2, 4, 3];

/** Talking for about `ms` (rounded to whole syllables): the mouth flaps and the head bobs. */
export function talkClip(ms: number): Clip {
  const step = 115;
  const count = Math.max(4, Math.round(ms / step));
  const total = count * step + 120;
  const mouth: Key[] = [[0, 0]];
  for (let i = 0; i < count; i++) mouth.push([i * step + 1, SYLLABLES[i % SYLLABLES.length], 'step']);
  mouth.push([count * step, 0, 'step'], [total, 0]);
  const headY: Key[] = [[0, 0]];
  const headRot: Key[] = [[0, 0]];
  for (let t = 300, i = 0; t < total - 200; t += 300, i++) {
    headY.push([t, i % 2 === 0 ? -2.5 : 0, 'sine']);
    headRot.push([t, i % 2 === 0 ? 1.5 : -1, 'sine']);
  }
  headY.push([total, 0, 'sine']);
  headRot.push([total, 0, 'sine']);
  return { name: 'talk', ms: total, tracks: { mouth, headY, headRot } };
}
export const TALK = talkClip(1600);

/**
 * Wave hello (~1.8 s): a small lean away, then toward the wave; the right arm stretches up beside
 * the cheek and the forearm waves 3×; head tilts toward it with a grin, tail wags; then the arm
 * drops quickly and dangles to rest.
 */
export const WAVE: Clip = {
  name: 'wave',
  ms: 1800,
  tracks: {
    armRsh: [[0, 0], [380, 70, 'back'], [1450, 66], [1600, -6, 'in'], [1700, 3, 'out'], [1800, 0]],
    armRel: [
      [0, 0], [380, 100, 'back'], [560, 75], [740, 120], [920, 75], [1100, 120], [1280, 80], [1450, 100],
      [1600, -10, 'in'], [1700, 5, 'out'], [1800, 0],
    ],
    armRlen: [[0, 0], [380, 0.8, 'back'], [1450, 0.8], [1600, 0, 'in'], [1800, 0]],
    bodyRot: [[0, 0], [150, -1.5], [450, 3, 'back'], [1450, 3], [1700, 0], [1800, 0]],
    headRot: [[0, 0], [150, -1], [500, 7], [1450, 7], [1800, 0]],
    mouth: [[0, 0], [300, 1, 'step'], [1500, 0, 'step'], [1800, 0]],
    browL: [[0, 0], [350, -4], [1450, -4], [1700, 0], [1800, 0]],
    browR: [[0, 0], [350, -4], [1450, -4], [1700, 0], [1800, 0]],
    earR: [[0, 0], [300, 0], [450, 8, 'out'], [700, 0], [1800, 0]],
    tailA: [[0, 0], [500, -6, 'sine'], [1000, 4, 'sine'], [1500, -3, 'sine'], [1800, 0, 'sine']],
    tailB: [[0, 0], [600, -10, 'sine'], [1100, 8, 'sine'], [1600, -4, 'sine'], [1800, 0, 'sine']],
    tailC: [[0, 0], [700, -12, 'sine'], [1200, 10, 'sine'], [1700, -3, 'sine'], [1800, 0, 'sine']],
  },
};

/** Reduced motion: a pat only changes the face for a moment. */
export const PAT_FACE: Clip = {
  name: 'pat (reduced motion)',
  ms: 700,
  tracks: {
    eyes: [[0, 0], [1, 1, 'step'], [650, 0, 'step'], [700, 0]],
    mouth: [[0, 0], [1, 1, 'step'], [650, 0, 'step'], [700, 0]],
  },
};

// ---- moods ------------------------------------------------------------------------------------

/** Each mood's resting pose, as offsets that stay on underneath everything (even with reduced motion). */
export const MOOD_BASE: Record<PandaMood, Partial<Pose>> = {
  proud: {},
  // slouched, head low, ears drooping
  full: { headY: 6, headRot: -2, earL: 8, earR: 8, browL: 3, browR: 3, bodySY: -0.02, tailA: 4 },
  // ears flattened, head turned a touch away
  grumpy: { headY: 2, headRot: 3, earL: 12, earR: 12, eyeY: 1, tailA: -4 },
};

/** Each style's resting pose. Zen sits with its arms spread and its paws resting on its knees (the arms reach 2×). */
export const STYLE_BASE: Record<PandaStyle, Partial<Pose>> = {
  zen: { armLsh: 13, armLel: -20, armLlen: 1, armRsh: 13, armRel: -20, armRlen: 1 },
  sage: {},
  brainy: {},
  sporty: {},
  muscular: {},
};

/** Mood + style resting pose. */
export function poseBase(mood: PandaMood, style: PandaStyle): Partial<Pose> {
  const out: Partial<Pose> = { ...MOOD_BASE[mood] };
  for (const [k, v] of Object.entries(STYLE_BASE[style]) as [keyof Pose, number][]) out[k] = (out[k] ?? 0) + v;
  return out;
}

/** Zen: eyes closed, one slow deep breath in and out. */
export const MEDITATE: Clip = {
  name: 'meditate',
  ms: 6000,
  onStyleBase: true,
  tracks: {
    eyes: [[0, 0], [300, 2, 'step'], [5500, 0, 'step'], [6000, 0]],
    mouth: [[0, 0], [300, 4, 'step'], [5500, 0, 'step'], [6000, 0]],
    bodySY: [[0, 0], [600, 0, 'sine'], [2600, 0.045, 'sine'], [3400, 0.045, 'sine'], [5400, 0, 'sine'], [6000, 0]],
    headY: [[0, 0], [600, 0, 'sine'], [2600, -4, 'sine'], [3400, -4, 'sine'], [5400, 0, 'sine'], [6000, 0]],
    armLsh: [[0, 0], [600, 0, 'sine'], [2600, 3, 'sine'], [3400, 3, 'sine'], [5400, 0, 'sine'], [6000, 0]],
    armRsh: [[0, 0], [600, 0, 'sine'], [2600, 3, 'sine'], [3400, 3, 'sine'], [5400, 0, 'sine'], [6000, 0]],
    earL: [[0, 0], [2600, -4, 'sine'], [5400, 0, 'sine'], [6000, 0]],
    earR: [[0, 0], [2600, -4, 'sine'], [5400, 0, 'sine'], [6000, 0]],
  },
};

const adapted = new Map<string, Clip>();

/**
 * A clip as a style plays it. Moves are written for a standing panda, as offsets from its rest
 * pose. Zen's paws rest on its knees, so for each channel zen's resting pose changes (the arms),
 * the clip's keys in between are shifted to reach the same place the standing panda reaches,
 * while its first and last keys stay on the knee: the arm goes from the knee to the wave and back.
 */
export function forStyle(clip: Clip, style: PandaStyle): Clip {
  const base = STYLE_BASE[style];
  if (clip.onStyleBase || clip.loop) return clip;
  // a limb is converted as a whole: if the clip moves any part of an arm, all of it leaves the knee
  const limbs = LIMBS.filter((limb) => limb.some((ch) => clip.tracks[ch]) && limb.some((ch) => base[ch]));
  if (limbs.length === 0) return clip;
  const key = `${style}/${clip.name}`;
  const hit = adapted.get(key);
  if (hit) return hit;
  const tracks = { ...clip.tracks };
  for (const limb of limbs) {
    const timing = limb.map((ch) => clip.tracks[ch]).find(Boolean)!;
    for (const ch of limb) {
      const b = base[ch] ?? 0;
      if (b === 0) continue;
      const keys = tracks[ch] ?? timing.map(([ms, , e]): Key => [ms, 0, e]);
      tracks[ch] = keys.map(([ms, v, e], i): Key => (i === 0 || i === keys.length - 1 ? [ms, v, e] : [ms, v - b, e]));
    }
  }
  const out = { ...clip, tracks };
  adapted.set(key, out);
  return out;
}

const LIMBS: Channel[][] = [
  ['armLsh', 'armLel', 'armLlen'],
  ['armRsh', 'armRel', 'armRlen'],
];

/** The fidgets for a mood and style (a proud zen panda also stops to meditate). */
export function fidgetsFor(mood: PandaMood, style: PandaStyle): Clip[] {
  const own = MOOD_MOTION[mood].fidgets;
  return mood === 'proud' && style === 'zen' ? [...own, MEDITATE, MEDITATE] : own;
}

/** Full idle, looping (10 s = two slow breaths). */
export const IDLE_FULL: Clip = {
  name: 'idle full',
  ms: 10000,
  loop: true,
  tracks: {
    bodySY: [[0, 0, 'sine'], [2500, 0.03, 'sine'], [5000, 0, 'sine'], [7500, 0.03, 'sine']],
    headY: [[700, 0, 'sine'], [3200, 1.8, 'sine'], [5700, 0, 'sine'], [8200, 1.8, 'sine']],
    tailA: [[2500, 2, 'sine'], [7500, -2, 'sine']],
    tailB: [[3200, 3, 'sine'], [8200, -3, 'sine']],
    tailC: [[3900, 4, 'sine'], [8900, -4, 'sine']],
  },
};

/** Grumpy idle, looping (6 s): short, stiff breaths; the tail barely moves. */
export const IDLE_GRUMPY: Clip = {
  name: 'idle grumpy',
  ms: 6000,
  loop: true,
  tracks: {
    bodySY: [[0, 0, 'sine'], [1500, 0.016, 'sine'], [3000, 0, 'sine'], [4500, 0.016, 'sine']],
    headY: [[300, 0, 'sine'], [1800, -1, 'sine'], [3300, 0, 'sine'], [4800, -1, 'sine']],
    tailA: [[1500, 1.5, 'sine'], [4500, -1.5, 'sine']],
  },
};

/**
 * Full: dozing off. The head sinks slowly as the eyes close (a little "o" of a snore), then it
 * jerks awake: wide eyes, ears and brows pop up, a quick blink, and it settles.
 */
export const DOZE: Clip = {
  name: 'doze',
  ms: 3200,
  tracks: {
    headY: [[0, 0], [1700, 12, 'inOut'], [2150, 14], [2280, -4, 'out'], [2500, 1], [2800, 0], [3200, 0]],
    headRot: [[0, 0], [1700, -5], [2150, -6], [2280, 1, 'out'], [2600, 0], [3200, 0]],
    eyeOpen: [[0, 0], [1300, -0.4], [1800, -1, 'in'], [2220, -1], [2230, 0, 'step'], [2650, 0], [2710, -1, 'in'], [2740, -1], [2820, 0, 'out'], [3200, 0]],
    eyes: [[0, 0], [2230, 4, 'step'], [2650, 0, 'step'], [3200, 0]],
    mouth: [[0, 0], [1500, 2, 'step'], [2230, 0, 'step'], [3200, 0]],
    earL: [[0, 0], [1700, 6], [2200, 8], [2290, -12, 'out'], [2450, 3], [2650, 0], [3200, 0]],
    earR: [[0, 0], [1700, 6], [2200, 8], [2300, -12, 'out'], [2470, 3], [2670, 0], [3200, 0]],
    browL: [[0, 0], [2230, 0], [2290, -7, 'out'], [2700, -2], [3200, 0]],
    browR: [[0, 0], [2230, 0], [2290, -7, 'out'], [2700, -2], [3200, 0]],
    bodySY: [[0, 0], [1700, -0.02], [2280, 0.02, 'out'], [2600, 0], [3200, 0]],
  },
};

/**
 * Full: a big yawn. Mouth wide, eyes squeezed, both arms stretch up; then the arms come down and
 * the right paw pats the belly twice.
 */
export const YAWN: Clip = {
  name: 'yawn',
  ms: 2800,
  tracks: {
    headY: [[0, 0], [250, 3], [700, -6], [1500, -6], [1900, 2], [2400, 0], [2800, 0]],
    headRot: [[0, 0], [700, -4], [1500, -4], [1900, 0], [2800, 0]],
    mouth: [[0, 0], [450, 2, 'step'], [600, 5, 'step'], [1550, 4, 'step'], [1900, 0, 'step'], [2800, 0]],
    eyes: [[0, 0], [550, 3, 'step'], [1550, 0, 'step'], [2800, 0]],
    armLsh: [[0, 0], [300, -8], [800, 112, 'out'], [1400, 118], [1800, 0, 'inOut'], [2800, 0]],
    armLel: [[0, 0], [300, 30], [800, -14, 'out'], [1400, -18], [1800, 0], [2800, 0]],
    armLlen: [[0, 0], [300, 0], [800, 0.95, 'out'], [1400, 1], [1800, 0], [2800, 0]],
    armRsh: [[0, 0], [300, -8], [800, 112, 'out'], [1400, 118], [1800, -40, 'inOut'], [2500, -40], [2800, 0]],
    armRel: [[0, 0], [300, 30], [800, -14, 'out'], [1400, -18], [1800, 6], [1950, 22], [2100, 6], [2250, 22], [2400, 6], [2800, 0]],
    armRlen: [[0, 0], [300, 0], [800, 0.95, 'out'], [1400, 1], [1800, 0], [2800, 0]],
    bodySY: [[0, 0], [300, -0.03], [800, 0.06, 'out'], [1400, 0.06], [1800, -0.01], [2200, 0], [2800, 0]],
    earL: [[0, 0], [800, -10], [1400, -10], [1800, 0], [2800, 0]],
    earR: [[0, 0], [800, -10], [1400, -10], [1800, 0], [2800, 0]],
    tailA: [[0, 0], [900, -6], [1500, -6], [2000, 2], [2800, 0]],
  },
};

/** Grumpy: one foot taps three times. */
export const FOOT_TAP: Clip = {
  name: 'foot tap',
  ms: 1300,
  tracks: {
    liftR: [[0, 0], [120, 7, 'out'], [240, 0, 'in'], [400, 7, 'out'], [520, 0, 'in'], [680, 7, 'out'], [800, 0, 'in'], [1300, 0]],
    legR: [[0, 0], [120, 4], [240, 0], [400, 4], [520, 0], [680, 4], [800, 0], [1300, 0]],
    headRot: [[0, 0], [120, 1], [240, 0], [400, 1], [520, 0], [680, 1], [800, 0], [1300, 0]],
    bodyRot: [[0, 0], [200, -1], [800, -1], [1100, 0], [1300, 0]],
  },
};

/** Grumpy: a huff. Breathes in with cheeks puffed, then blows it out in a little cloud. */
export const HUFF: Clip = {
  name: 'huff',
  ms: 1700,
  tracks: {
    bodySY: [[0, 0], [350, 0.05, 'out'], [700, 0.05], [850, -0.03, 'out'], [1100, 0], [1700, 0]],
    headY: [[0, 0], [350, -3], [700, -3], [850, 2], [1100, 0], [1700, 0]],
    mouth: [[0, 0], [300, 6, 'step'], [800, 2, 'step'], [1100, 0, 'step'], [1700, 0]],
    eyes: [[0, 0], [820, 3, 'step'], [1100, 0, 'step'], [1700, 0]],
    cloud: [[0, 0], [800, 0], [810, 0.05, 'step'], [1600, 1, 'out'], [1700, 0, 'step']],
    earL: [[0, 0], [350, -4], [700, -4], [850, 6], [1100, 0], [1700, 0]],
    earR: [[0, 0], [350, -4], [700, -4], [850, 6], [1100, 0], [1700, 0]],
    browL: [[0, 0], [300, 3], [800, 3], [1100, 0], [1700, 0]],
    browR: [[0, 0], [300, 3], [800, 3], [1100, 0], [1700, 0]],
  },
};

/** Grumpy: looks away, glances back sideways, looks away again, then faces front. */
export const LOOK_AWAY: Clip = {
  name: 'look away',
  ms: 2800,
  tracks: {
    headRot: [[0, 0], [200, -2], [500, 12, 'back'], [2200, 12], [2600, 0], [2800, 0]],
    headX: [[0, 0], [500, 6], [2200, 6], [2600, 0], [2800, 0]],
    eyeX: [[0, 0], [450, 9, 'out'], [1300, 9], [1450, -9, 'out'], [1900, -9], [2050, 9], [2200, 9], [2500, 0], [2800, 0]],
    bodyRot: [[0, 0], [500, 2], [2200, 2], [2600, 0], [2800, 0]],
    tailA: [[0, 0], [500, -5], [2200, -5], [2600, 0], [2800, 0]],
  },
};

/** Grumpy: a sharp flick of the tail. */
export const TAIL_FLICK: Clip = {
  name: 'tail flick',
  ms: 800,
  tracks: {
    tailA: [[0, 0], [90, -4], [200, 3], [400, 0], [800, 0]],
    tailB: [[0, 0], [90, -16, 'out'], [200, 14, 'out'], [330, -8], [480, 3], [800, 0]],
    tailC: [[0, 0], [130, -24, 'out'], [250, 20, 'out'], [380, -10], [540, 4], [800, 0]],
  },
};

/** Full: a pat startles it awake for a moment (wide eyes, ears up), then a happy face. */
export const PAT_FULL: Clip = {
  name: 'pat full',
  ms: 900,
  tracks: {
    rootSY: [[0, 0], [90, -0.1, 'out'], [260, 0.05, 'out'], [420, -0.02], [900, 0]],
    rootSX: [[0, 0], [90, 0.08, 'out'], [260, -0.03], [420, 0], [900, 0]],
    headY: [[0, 0], [90, 4], [260, -4], [450, 0], [900, 0]],
    eyes: [[0, 0], [10, 3, 'step'], [150, 4, 'step'], [650, 1, 'step'], [850, 0, 'step'], [900, 0]],
    mouth: [[0, 0], [150, 2, 'step'], [650, 1, 'step'], [850, 0, 'step'], [900, 0]],
    earL: [[0, 0], [150, -14, 'out'], [350, 4], [550, 0], [900, 0]],
    earR: [[0, 0], [150, -14, 'out'], [350, 4], [550, 0], [900, 0]],
    tailA: [[0, 0], [200, -5], [450, 4], [700, 0], [900, 0]],
  },
};

/** Grumpy: a pat gets a huffy shake of the head, puffed cheeks and flatter ears. */
export const PAT_GRUMPY: Clip = {
  name: 'pat grumpy',
  ms: 900,
  tracks: {
    rootSY: [[0, 0], [90, -0.1, 'out'], [260, 0.04], [420, 0], [900, 0]],
    rootSX: [[0, 0], [90, 0.08, 'out'], [260, -0.02], [420, 0], [900, 0]],
    mouth: [[0, 0], [120, 6, 'step'], [750, 0, 'step'], [900, 0]],
    eyes: [[0, 0], [10, 3, 'step'], [200, 0, 'step'], [900, 0]],
    earL: [[0, 0], [150, 10, 'out'], [600, 10], [850, 0], [900, 0]],
    earR: [[0, 0], [150, 10, 'out'], [600, 10], [850, 0], [900, 0]],
    headRot: [[0, 0], [250, -4], [400, 4], [550, -3], [700, 0], [900, 0]],
    browL: [[0, 0], [150, 3], [700, 3], [900, 0]],
    browR: [[0, 0], [150, 3], [700, 3], [900, 0]],
  },
};

/** What each mood does: its idle, fidgets (and how often), pat, and whether it glances and waves. */
export const MOOD_MOTION: Record<
  PandaMood,
  { idle: Clip; fidgets: Clip[]; every: [number, number]; pat: Clip; glances: boolean; waves: boolean }
> = {
  proud: { idle: IDLE_PROUD, fidgets: FIDGETS, every: [8000, 14000], pat: PAT, glances: true, waves: true },
  full: { idle: IDLE_FULL, fidgets: [DOZE, DOZE, YAWN, EAR_TWITCH_R], every: [10000, 15000], pat: PAT_FULL, glances: false, waves: true },
  grumpy: { idle: IDLE_GRUMPY, fidgets: [FOOT_TAP, HUFF, LOOK_AWAY, TAIL_FLICK], every: [6000, 10000], pat: PAT_GRUMPY, glances: false, waves: false },
};

/** Every clip, for the gallery and tests. */
export const CLIPS: Clip[] = [
  IDLE_PROUD,
  IDLE_FULL,
  IDLE_GRUMPY,
  MEDITATE,
  BLINK,
  DOUBLE_BLINK,
  GLANCE_L,
  GLANCE_R,
  ...FIDGETS,
  DOZE,
  YAWN,
  FOOT_TAP,
  HUFF,
  LOOK_AWAY,
  TAIL_FLICK,
  PAT,
  PAT_FULL,
  PAT_GRUMPY,
  PAT_FACE,
  TALK,
  WAVE,
];
