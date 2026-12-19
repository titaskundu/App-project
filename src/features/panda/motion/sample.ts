import { REST, type Channel, type Pose } from '../rig/skeleton';

/**
 * Animations as data (Phase 6c). A clip moves some of the rig's channels with keyframes; the
 * player samples it on the UI thread every frame. Pure worklets, unit-tested.
 *
 * Values are **offsets from the rest pose** (0 = rest; for stretch channels 0.05 = 5% taller;
 * eyeOpen -1 = shut). That lets clips stack: the idle breathes while a blink and a glance play on
 * top. Every one-off clip starts and ends at 0, so it never snaps (Jest checks this).
 */

/** `step` holds the previous value and jumps at the key (for expression swaps). */
export const EASE = { linear: 0, inOut: 1, out: 2, in: 3, back: 4, sine: 5, step: 6 } as const;
export type Ease = keyof typeof EASE;

/** One keyframe: time in ms from the clip's start, the offset, and the easing into it. */
export type Key = [ms: number, value: number, ease?: Ease];

export type Clip = {
  name: string;
  ms: number;
  loop?: boolean;
  /** Its offsets are meant on top of the style's resting pose (zen's own moves); see `forStyle`. */
  onStyleBase?: boolean;
  tracks: Partial<Record<Channel, Key[]>>;
};

/** A clip prepared for the UI thread: channel → flat [ms, value, ease, ms, value, ease, ...]. */
export type Compiled = { ms: number; loop: boolean; tracks: Record<string, number[]> };

export function compile(clip: Clip): Compiled {
  const tracks: Record<string, number[]> = {};
  for (const ch of Object.keys(clip.tracks) as Channel[]) {
    const keys = clip.tracks[ch] ?? [];
    tracks[ch] = keys.flatMap(([ms, v, e]) => [ms, v, EASE[e ?? 'inOut']]);
  }
  return { ms: clip.ms, loop: clip.loop ?? false, tracks };
}

export function ease(code: number, t: number): number {
  'worklet';
  switch (code) {
    case 1:
      return t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
    case 2:
      return 1 - (1 - t) * (1 - t);
    case 3:
      return t * t;
    case 4: {
      // overshoots a little, then settles (bouncy landings, pops)
      const c = 1.70158;
      return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2;
    }
    case 5:
      return -(Math.cos(Math.PI * t) - 1) / 2;
    case 6:
      return t < 1 ? 0 : 1;
    default:
      return t;
  }
}

/**
 * A track's value at `ms`. One-off clips hold flat before the first key and after the last;
 * looping clips (`loopMs` > 0) blend from the last key round to the first, so a loop's keys can sit
 * anywhere (e.g. only at a wave's peaks) and it still runs smoothly through the seam.
 */
export function sampleTrack(keys: number[], ms: number, loopMs = 0): number {
  'worklet';
  const n = keys.length;
  if (n === 0) return 0;
  if (loopMs > 0 && n > 3 && (ms < keys[0] || ms > keys[n - 3])) {
    const t0 = keys[n - 3];
    const span = keys[0] + loopMs - t0;
    const at = ms < keys[0] ? ms + loopMs : ms;
    const t = span > 0 ? (at - t0) / span : 1;
    const v0 = keys[n - 2];
    return v0 + (keys[1] - v0) * ease(keys[2], t);
  }
  if (ms <= keys[0]) return keys[1];
  for (let i = 3; i < n; i += 3) {
    if (ms <= keys[i]) {
      const t0 = keys[i - 3];
      const span = keys[i] - t0;
      const t = span > 0 ? (ms - t0) / span : 1;
      const v0 = keys[i - 2];
      return v0 + (keys[i + 1] - v0) * ease(keys[i + 2], t);
    }
  }
  return keys[n - 2];
}

/**
 * A playing clip: what it is and when it started (ms on the player's clock). `fadeIn` / `fadeOut`
 * = the clock time it began blending in or out, so swapping idles or cutting a clip short never snaps.
 */
export type Layer = { clip: Compiled; start: number; speed?: number; fadeIn?: number; fadeOut?: number };

/** How long a blend takes. */
export const FADE_MS = 220;

/** How much of a layer counts right now (1 = all of it). */
export function layerWeight(layer: Layer, now: number): number {
  'worklet';
  let w = 1;
  if (layer.fadeIn !== undefined) w = Math.min(w, (now - layer.fadeIn) / FADE_MS);
  if (layer.fadeOut !== undefined) w = Math.min(w, 1 - (now - layer.fadeOut) / FADE_MS);
  return Math.max(0, w);
}

/** Channels that can't be half on (shape swaps and effects): a layer fading out drops them at once. */
const ALL_OR_NOTHING = ['eyes', 'mouth', 'cloud', 'star', 'starRot', 'sparkle'];

/** The resting offsets part way (`t` 0 → 1) from one mood's to another's. */
export function mixBase(from: Partial<Pose>, to: Partial<Pose>, t: number): Partial<Pose> {
  'worklet';
  if (t >= 1) return to;
  const out: Partial<Pose> = {};
  for (const ch in from) out[ch as Channel] = (from[ch as Channel] ?? 0) * (1 - t);
  for (const ch in to) out[ch as Channel] = (out[ch as Channel] ?? 0) + (to[ch as Channel] ?? 0) * t;
  return out;
}

/**
 * The pose at clock time `now`: the rest pose, plus the mood's `base` offsets, plus every playing
 * layer's offsets.
 */
export function samplePose(layers: Layer[], now: number, base?: Partial<Pose>): Pose {
  'worklet';
  const pose: Pose = { ...REST };
  if (base) {
    for (const ch in base) pose[ch as Channel] += base[ch as Channel] ?? 0;
  }
  for (const layer of layers) {
    let t = (now - layer.start) * (layer.speed ?? 1);
    if (t < 0) continue;
    const loopMs = layer.clip.loop ? layer.clip.ms : 0;
    if (loopMs > 0) t %= loopMs;
    else if (t > layer.clip.ms) continue;
    const w = layerWeight(layer, now);
    if (w <= 0) continue;
    const tracks = layer.clip.tracks;
    for (const ch in tracks) {
      const whole = ALL_OR_NOTHING.includes(ch);
      if (whole && layer.fadeOut !== undefined) continue;
      pose[ch as Channel] += sampleTrack(tracks[ch], t, loopMs) * (whole ? 1 : w);
    }
  }
  return pose;
}

/**
 * True when a clip can never snap: a one-off begins and ends at rest on every track; a loop keeps
 * its keys inside its length (it wraps from the last key round to the first).
 */
export function cannotSnap(clip: Clip): boolean {
  return Object.values(clip.tracks).every((keys) => {
    if (!keys || keys.length === 0) return true;
    const first = keys[0];
    const last = keys[keys.length - 1];
    if (clip.loop) return first[0] >= 0 && last[0] < clip.ms;
    return first[0] === 0 && first[1] === 0 && last[0] === clip.ms && last[1] === 0;
  });
}

