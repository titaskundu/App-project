# The red panda (Phase 6c)

How Mind-Muscle Sync's mascot looks and moves, and how to change it. It is drawn and animated in code (`react-native-svg` + Reanimated): no image files, no Rive. The drawing lives in `src/features/panda/`.

## 1. The character

- **Who:** an original, cute red panda. Standing, big round head, large shiny brown eyes, slanted cream eyebrow spots, cream muzzle with a "w" smile, fluffy cream cheeks, dark-brown limbs and belly, striped tail. Based on the user's inspiration sheet; the look was approved on 2026-12-17.
- **Feel:** chunky, bouncy, friendly. Cheeky but kind, never mean.
- **Style:** flat 2D. Simple shapes, flat fills, thin dark-brown outlines, one darker flat tone for shade. No gradients, no soft shadows, no 3D.
- **Must not look like** Duolingo's owl or any of their characters, and never their green. The method (simple shapes, expressive eyes, snappy moves) is fine; the characters aren't.
- Colors come from `pandaColors` in `src/theme/tokens.ts`, nowhere else.

## 2. What decides the look

Worked out in `look.ts` from the Bamboo fed; the drawing only shows it.

**Style** (last 30 days, Brain against Muscle) shows on the body only, so the head, face and neck stay free for outfits:

| Style | When | Clothes and prop |
|---|---|---|
| `sage` | almost only Brain | cream and indigo robe with a sash, a scroll |
| `brainy` | mostly Brain | indigo cardigan, a teal book |
| `zen` | balanced, also the start look | no clothes; meditates on a cream cushion, paws on its knees |
| `sporty` | mostly Muscle | coral hoodie, white sneakers, a gold bottle |
| `muscular` | almost only Muscle | coral tank top, thicker arms, a gold dumbbell |

**Mood** (today):

| Mood | When | Body language |
|---|---|---|
| `proud` | no extra time today | upright, bright eyes, open smile |
| `full` | some extra time | heavy eyelids, blush, rounder belly, head low |
| `grumpy` | 30 Bamboo or more (about 3 tolls) | arms crossed, pout, angled brows; **keeps its clothes**, puts the prop away |

Toe beans show on the soles only, not on the hands (user's choice, 2026-12-18).

**Outfits:** 12 shop items in three slots (`head_…`, `face_…`, `neck_…`), one per slot. Hats and glasses are drawn in the head, after the face, and the ears poke out beside the hat. Lenses are see-through, so blinks show. Neck items sit under the chin, behind a held prop and grumpy's crossed arms (which cover most of the medal; that's fine). Every item must work on all 15 looks.

## 3. How it's built

- `rig/`: pure data, no React.
  - `skeleton.ts`: the joints and the `Pose`, the list of numbers (channels) that pose the panda. `REST` is the approved sketch.
  - `parts.ts` (head, face, legs), `costume.ts` (styles, cushion, crossed arms), `outfits.ts`, `effects.ts` (star eyes, sparkles): shapes per part on a 512 × 512 canvas. `limbs.ts`: arms and tail, reshaped every frame.
  - `layout.ts`: how a pose moves each part. `toSvg.ts`: the same drawing as an SVG string, for the preview and tests.
- `motion/`: `clips.ts` holds every animation as keyframes `[ms, value, ease]` per channel; `sample.ts` plays them. Clips add to the resting pose (`poseBase(mood, style)`) and end where they started.
- `components/`: `PandaRig` draws (each joint is a Reanimated view, so React never re-renders while it moves), `usePandaMotion` decides what plays, and `Panda.tsx` is what screens use.

Each part's picture is only as big as the part. Full-canvas pictures overflowed Android's bitmap cache and dropped the gallery to 5 fps.

## 4. Movement

| What | When |
|---|---|
| Idle | always, one loop per mood |
| Blink | every 3–6 s |
| Glance, fidgets | every 6–15 s, from the mood's own set (proud: ear twitch, scratch, tail swish…; full: dozes, yawns; grumpy: foot tap, huff, looks away) |
| Pat | a tap on Home |
| Talk | when a new line appears in its speech bubble |
| Wave | first time Home shows each day, and on Welcome |
| Cheer jump | a toll is paid or a practice set earns Bamboo |
| Star eyes | the Gem streak card is on Home |
| Mood change | acted out about 1.5 s after the screen shows, never cut |

Rules:

- Anticipation, squash and stretch, follow-through and overshoot. Nothing moves at a constant speed.
- Every look is right on its very first frame. Never make the panda visible through an animation: Samsung pauses animations in the background.
- Grumpy doesn't wave or celebrate. A celebration screen shows the proud look (`CheeringPanda` does).
- It pauses when its screen isn't visible. Reduced motion keeps only blinks and changes of face. The share picture uses `motion="none"`.

## 5. Changing it

1. Edit the shapes or clips.
2. `npm run panda -- sheet.html` writes a sheet with every look, outfit, badge, shop tile and animation. Open it in a browser.
3. `npx jest` checks that every clip fits its length, uses real joints and returns to rest, and that every shop outfit has a drawing.
4. On a debug build, open `mindmusclesync://panda-gallery`: every animation on a button, ¼ speed, moods, styles and outfits.

**A new outfit** needs a drawing in `rig/outfits.ts`, an entry in `OUTFITS` (`src/features/shop/catalog.ts`), and for Gem items a price in `shop_gem_items`.
