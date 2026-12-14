# Panda images: Gemini prompts (Phase 6a)

30 images in total: 1 master, 10 style images, 1 grumpy, 7 blink copies, 12 outfit pieces (the master isn't used in the app; it's the reference for the rest). Make them in **one Gemini chat** so it remembers the character.

## How to work
1. Paste the **master prompt**. Regenerate until you like the panda. Send it to me (save it as `master.png`) and we agree on it before you make the rest.
2. For every other image: in the same chat, **attach `master.png`** and paste that image's prompt. Attaching it every time keeps the face, colors and proportions the same.
3. Download each result at full size and save it with the file name shown, into `assets/panda/raw/`. It must be a **PNG** (Gemini's "Download full size" gives PNG).
4. Tell me when a batch is in; I run `npm run panda`, which removes the green and adds them to the app.
5. If one comes out off-model (different face, extra fingers, wrong colors, green on the panda, text in the image), regenerate it. Small differences in pose are fine.

**Rules for every image** (they're already inside the prompts):
- flat, pure green background (#00FF00), no floor, no shadow, no gradient. A script removes the green, so **nothing on the panda may be green**;
- square image, the whole character visible with a little space around it;
- no text, letters or logos.

---

## 1. Master (`master.png`)

```
A cute, original 3D-rendered red panda mascot for a mobile app. Chubby rounded body, big round head, large glossy dark-brown eyes with a white highlight, small dark nose, soft smile. Rust-orange fur, cream-white cheeks, muzzle and ear edges, dark reddish-brown legs and belly, thick tail with cream rings. Soft matte vinyl-toy / clay look, gentle studio lighting, subtle soft shading, no outlines. Friendly, chunky, bouncy feel.

Full body, sitting on the ground facing the viewer at a slight three-quarter angle, both arms visible, tail curled beside the body. Centered, the character fills about 75% of the image height. Square 1:1 image.

Background: flat solid pure green (#00FF00), no floor, no cast shadow, no gradient. Nothing green on the character. No text, no letters, no logo. No clothes or accessories.
```

## 2. Style images

Paste with `master.png` attached. Each keeps the **head, face and neck bare** (outfits go there later), only the body, pose, prop and **expression** change. Every image has its own expression so the panda never looks copy-pasted.

**Shared ending for every prompt in sections 2–3** (paste it after the line):
```
Same character as the attached image: same face, colors, proportions and 3D vinyl-toy style. Full body, centered, same size and camera angle as the attached image, square 1:1. Nothing on the head, face or neck: no hat, no glasses, no scarf, no necklace. Flat solid pure green (#00FF00) background, no floor, no cast shadow. Nothing green on the character. No text.
```

### Proud (happy, under all limits)
| File | Prompt (then the shared ending) |
|---|---|
| `proud_sage.png` | The red panda meditating calmly, sitting cross-legged and floating slightly above a round indigo cushion, hands resting on knees, wearing a simple cream and indigo monk-style robe on the body. Expression: wise, calm half-closed eyes and a soft knowing smile. |
| `proud_brainy.png` | The red panda proudly holding an open hardcover book with a coral cover, a cozy indigo cardigan on the body. Expression: bright wide curious eyes, eyebrows raised, an open-mouthed "aha!" grin. |
| `proud_zen.png` | The red panda sitting in a balanced lotus pose, one paw raised in a relaxed wave, a small round cream-and-dark-brown yin-yang cushion under it. Expression: eyes peacefully closed (curved lines), serene happy smile. |
| `proud_sporty.png` | The red panda in a coral hoodie and small white sneakers, cheerful thumbs-up, a gold water bottle beside it. Expression: big toothy grin, determined eyebrows, sparkling eyes. |
| `proud_muscular.png` | The red panda with strong rounded arms flexing both biceps proudly, wearing a coral tank top, holding a small gold dumbbell in one paw, chest puffed out. Expression: proud smirk with one eyebrow raised. |

### Full (fed today, sleepy)
| File | Prompt (then the shared ending) |
|---|---|
| `full_sage.png` | The same monk-style robe and indigo cushion as the sage panda, but the panda is sitting on the cushion slouched and sleepy, round full belly. Expression: eyes closed, blissful content smile, rosy cheeks. |
| `full_brainy.png` | The same indigo cardigan, the panda dozing with the coral book open on its round full belly. Expression: drowsy half-closed eyes, dreamy little smile. |
| `full_zen.png` | The panda sitting on the yin-yang cushion, slumped and drowsy, round full belly, one paw on its tummy. Expression: eyes closed, tiny satisfied smile, cheeks puffed as if after a big meal. |
| `full_sporty.png` | The same coral hoodie and white sneakers, the panda sitting back lazily, round full belly, stretching one arm up. Expression: a big yawn, eyes squeezed shut. |
| `full_muscular.png` | The same coral tank top, the panda sitting back relaxed, dumbbell resting on the ground, round full belly, patting its tummy. Expression: lazy half-closed eyes, satisfied lopsided grin. |

### Grumpy (too much extra time today; same for every style)
| File | Prompt (then the shared ending) |
|---|---|
| `grumpy.png` | The red panda with no clothes or props, sitting with arms crossed. Expression: puffed-out cheeks, a pouting frown, eyebrows lowered, looking a little annoyed but still cute. |

## 2b. Blink copies (for blinking in the app)

The app makes the panda breathe, wiggle now and then and **blink**. A blink shows an eyes-closed copy of the pose for a split second. Only poses whose eyes are open need one (7 files):
`proud_sage`, `proud_brainy`, `proud_sporty`, `proud_muscular`, `full_brainy`, `full_muscular`, `grumpy`.

Right after making a pose, edit **that pose image** (not the master) with:
```
Exactly the same image, only close the eyes in a natural blink (curved closed eyelids). Change nothing else: same pose, expression, size, position, colors and background.
```
Save it as `blink_<pose>.png` (e.g. `blink_proud_brainy.png`). The script lines it up with the pose and copies only the eyes, so small changes elsewhere don't matter. If it says "big change, check it", look at the result.

## 3. Outfit pieces

These are **just the item, no panda**, seen from the same slight three-quarter front angle the panda is drawn at, so they sit naturally on its head/face/neck. Attach `master.png` so the size and style match.

**Shared ending for outfit prompts:**
```
Only the item by itself, no character, no head, no mannequin. Same 3D vinyl-toy style and lighting as the attached image, sized to fit that red panda's head. Seen from a slight three-quarter front angle, centered, filling about 70% of the image. Square 1:1. Flat solid pure green (#00FF00) background, no cast shadow. Nothing green on the item. No text.
```

| File | Slot | Prompt (then the shared ending) |
|---|---|---|
| `outfit_head_beanie.png` | head | A cozy knitted indigo beanie with a cream pom-pom. |
| `outfit_head_cap.png` | head | A coral baseball cap, worn facing forward. |
| `outfit_head_crown.png` | head | A small shiny gold crown with three rounded points and tiny violet gems. |
| `outfit_head_wizard.png` | head | A tall violet wizard hat with gold stars, slightly bent tip. |
| `outfit_face_round.png` | face | Round dark-brown glasses with thin frames, the clear lenses transparent-looking. |
| `outfit_face_star.png` | face | Fun star-shaped sunglasses with gold frames and dark lenses. |
| `outfit_face_heart.png` | face | Heart-shaped sunglasses with coral frames and dark pink lenses. |
| `outfit_face_monocle.png` | face | A single gold monocle with a thin gold chain. |
| `outfit_neck_scarf.png` | neck | A short knitted coral scarf wrapped once, ends hanging down. |
| `outfit_neck_bowtie.png` | neck | An indigo bow tie with small cream polka dots. |
| `outfit_neck_bandana.png` | neck | A triangular gold bandana tied around the neck. |
| `outfit_neck_medal.png` | neck | A gold medal on a violet ribbon. |

## Checklist
```
assets/panda/raw/
  master.png
  proud_sage.png  proud_brainy.png  proud_zen.png  proud_sporty.png  proud_muscular.png
  full_sage.png   full_brainy.png   full_zen.png   full_sporty.png   full_muscular.png
  grumpy.png
  blink_proud_sage.png  blink_proud_brainy.png  blink_proud_sporty.png  blink_proud_muscular.png
  blink_full_brainy.png  blink_full_muscular.png  blink_grumpy.png
  outfit_head_beanie.png  outfit_head_cap.png  outfit_head_crown.png  outfit_head_wizard.png
  outfit_face_round.png   outfit_face_star.png outfit_face_heart.png  outfit_face_monocle.png
  outfit_neck_scarf.png   outfit_neck_bowtie.png outfit_neck_bandana.png outfit_neck_medal.png
```
