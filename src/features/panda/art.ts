import { BLINK_ART, OUTFIT_ART, PANDA_ART, WORN_ART } from './art.generated';
import type { PandaImageKey } from './look';

/**
 * The panda's images (Phase 6a).
 *
 * Panda images are square (all made at the same size and camera angle, see docs/panda-prompts.md).
 * Outfits exist twice: `outfits` is the item on its own (shop tiles), `worn` is the item fitted onto
 * the panda by `npm run panda` (behind the ears, chin and hands, with its shadow; scripts/panda/wear.mjs).
 */

export type ArtImage = { src: number; w: number; h: number };
/** A fitted outfit layer: where its box goes, as pixels of the panda image. */
export type WornImage = ArtImage & { x: number; y: number };
export type PandaArt = {
  panda: Partial<Record<PandaImageKey, ArtImage>>;
  /** Eyes-closed copy of a panda image, same size and position (for blinking). */
  blink: Partial<Record<PandaImageKey, ArtImage>>;
  outfits: Partial<Record<string, ArtImage>>;
  /** Per item and pose (`any` = every pose without its own version). */
  worn: Partial<Record<string, Partial<Record<PandaImageKey | 'any', WornImage>>>>;
};

/** The face-only crop (Toll screen): a circle's center and its diameter. */
export type FaceCrop = { x: number; y: number; d: number };

/** Every pose but proud_sage was made from the same master, so the head is in the same place. */
const FACE_CROP: FaceCrop = { x: 0.49, y: 0.33, d: 0.46 };
/** proud_sage floats: its head is higher and a little smaller. */
const SAGE_FACE_CROP: FaceCrop = { x: 0.5, y: 0.275, d: 0.42 };

export function faceCrop(key: PandaImageKey): FaceCrop {
  return key === 'proud_sage' ? SAGE_FACE_CROP : FACE_CROP;
}

export function pandaImage(key: PandaImageKey): ArtImage | undefined {
  return PANDA_ART[key];
}

export function blinkImage(key: PandaImageKey): ArtImage | undefined {
  return BLINK_ART[key];
}

export function outfitImage(id: string): ArtImage | undefined {
  return OUTFIT_ART[id];
}

/** The outfit as worn on this pose. */
export function wornImage(id: string, key: PandaImageKey): WornImage | undefined {
  const poses = WORN_ART[id];
  return poses?.[key] ?? poses?.any;
}

/** True once any panda image is in (until then the app shows the emoji stand-in). */
export function hasPandaArt(): boolean {
  return Object.keys(PANDA_ART).length > 0;
}
