# Rive panda spec (Phase 6c)

This is the brief for making Mind-Muscle Sync's red panda in [Rive](https://rive.app). It replaces the Gemini images from Phase 6a (`docs/panda-prompts.md`). Whoever builds it in the Rive editor (you or an artist) delivers **one `.riv` file**. The app then sets the panda's style, mood and outfits through the values listed below.

The names in this document are a contract with the app's code. **Spell every name exactly as written**, including lower case and underscores. If a name is different, the app can't find it and the panda just won't react.

---

## 1. The character

- **Who:** an original, cute red panda mascot. Chubby rounded body, big round head, large glossy dark-brown eyes with a highlight, small dark nose, soft smile. Rust-orange fur, cream cheeks, muzzle and ear edges, dark reddish-brown legs and belly, a thick tail with cream rings.
- **Feel:** chunky, bouncy, friendly. It's an app about winning time back from your phone, so the panda is cheeky but kind, never mean.
- **Must not look like:** Duolingo's owl, its green palette, or any existing mascot. This character has to be ours.
- **Pose:** sitting, facing the viewer at a slight three-quarter angle, both arms visible, tail curled beside the body (same as today's panda).
- **Look (decided 2026-12-15): flat 2D, redrawn from scratch in Rive.** No 3D renders and no imported images.
- **Style inspiration: the *drawing style* of Duolingo's character cast.** Take the method, not the characters:
  - Built from a few simple geometric shapes: circles, rounded rectangles, capsules. Few details, readable as a silhouette.
  - Bold flat color fills with thin dark-brown outlines (like the user's inspiration sheet, approved 2026-12-17). Shading is one darker flat tone of the same color, never gradients or soft shadows.
  - Big expressive eyes and eyebrows that carry the emotion; a simple mouth.
  - Chunky proportions: big head, small body, short thick limbs.
  - Animation with squash and stretch, overshoot and a little bounce. Simple, short, snappy moves.

  **Not allowed:** copying any Duolingo character (their owl or any of their people), Duolingo's green, or its exact proportions. The panda must be clearly our own character.

### Colors
Use the app's palette for clothes and props. Outlines are thin and dark brown. Each color gets one darker flat shade for shadows. Eyes and nose are dark brown, never pure black.

| Name | Hex | Used for |
|---|---|---|
| Indigo | `#4F46E5` | main app color, cushions, cardigan |
| Teal | `#14B8A6` | Brain things (books, glasses) |
| Coral | `#FF6B57` | Muscle things (hoodie, tank top, dumbbell) |
| Gold | `#F5B700` | rewards, crown, medal |
| Bamboo green | `#6BBF59` | only for bamboo itself (a leaf or stalk prop is fine) |
| Violet | `#8B5CF6` | Gems, wizard hat |
| Cream | `#FAF7F2` | the app background, so make sure the panda stands out against it |
| Navy ink | `#1F2340` | outlines, eyes, darkest shadows |

---

## 2. Artboards

Make two artboards, both with **no background fill** (transparent). The app sits the panda on its own backgrounds.

| Artboard name | Size | What's on it | Where the app shows it |
|---|---|---|---|
| `Panda` | 512 × 512, square | The whole panda: sitting, centered, bottom of the body or cushion at about 92% of the height. The body fills about 70% of the height, leaving room above for the tallest hat (the wizard hat). | Home hero (168 px), Shop (120 px), shop try-on (180 px), share picture (190 px) |
| `Face` | 256 × 256, square | Only the head, centered, filling about 85%, with the **head and face** outfits (no neck items). It must read clearly at 56 px. | Round badge on the Toll screen and Stats coach line (56 px), Interests (60 px) |

Both artboards use the same View Model (section 3), so one set of values drives both. The `Face` head can be a copy or a nested component of the `Panda` head.

---

## 3. View Model: the values the app sets

Create one View Model called **`Panda`** and bind it to both artboards. These are its properties:

| Property | Type | Values | Meaning |
|---|---|---|---|
| `style` | Enum | `sage`, `brainy`, `zen`, `sporty`, `muscular` | What the panda has been fed lately (section 4). Start: `zen`. |
| `mood` | Enum | `proud`, `full`, `grumpy` | How much extra time the user bought today (section 4). Start: `proud`. |
| `head` | Enum | `none`, `head_beanie`, `head_cap`, `head_wizard`, `head_crown` | Hat slot. Start: `none`. |
| `face` | Enum | `none`, `face_round`, `face_monocle`, `face_star`, `face_heart` | Glasses slot. Start: `none`. |
| `neck` | Enum | `none`, `neck_scarf`, `neck_bowtie`, `neck_bandana`, `neck_medal` | Neck slot. Start: `none`. |
| `pat` | Trigger | | The user tapped the panda. |
| `calm` | Boolean | | The phone's "reduce motion" setting is on: stop body movement, keep blinking. Start: false. |
| `still` | Boolean | | Freeze on a nice, eyes-open frame with no movement at all. Used for the share picture. Start: false. |

Optional, for the polish phase (sounds and vibration will be timed to these):

| Property | Type | Meaning |
|---|---|---|
| `cheer` | Trigger | A short happy jump or fist pump: a toll or practice set was just finished. |
| `react` | Trigger | A quick curious head tilt: the user picked something during setup. |

**The 12 outfits** (the ids are fixed; they're already in the shop and people own them):

| Slot | Id | Name | Main color |
|---|---|---|---|
| head | `head_beanie` | Cozy Beanie | indigo |
| head | `head_cap` | Coral Cap | coral |
| head | `head_wizard` | Wizard Hat | violet |
| head | `head_crown` | Gold Crown | gold |
| face | `face_round` | Round Glasses | brown frames |
| face | `face_monocle` | Monocle | gold |
| face | `face_star` | Star Shades | gold |
| face | `face_heart` | Heart Shades | coral |
| neck | `neck_scarf` | Coral Scarf | coral |
| neck | `neck_bowtie` | Polka Bow Tie | indigo |
| neck | `neck_bandana` | Gold Bandana | gold |
| neck | `neck_medal` | Gold Medal | gold on violet ribbon |

---

## 4. Styles and moods

The app works these out from the user's history; the file only has to show them.

**Style** = what the user has mostly fed the panda over the last 30 days (Brain questions vs Muscle exercise). It changes slowly. It shows through clothes and a prop on the **body**; the head, face and neck stay free for outfits.

| `style` | Meaning | Costume and prop (today's panda, change if you have better ideas) |
|---|---|---|
| `sage` | Almost only Brain | Cream and indigo monk-style robe, floats calmly above an indigo cushion |
| `brainy` | Mostly Brain | Indigo cardigan, a book with a coral cover |
| `zen` | Balanced (also the start look) | Lotus pose on a round cream-and-brown cushion |
| `sporty` | Mostly Muscle | Coral hoodie, small white sneakers, a gold water bottle |
| `muscular` | Almost only Muscle | Coral tank top, strong arms, a small gold dumbbell |

**Mood** = how much extra screen time the user bought today.

| `mood` | When | Body language |
|---|---|---|
| `proud` | Nothing bought today | Upright, bright eyes, happy. The style's own expression (wise, curious, serene, grinning, smug). |
| `full` | Some extra time | Slouched, round full belly, sleepy. Slow breathing, a yawn or a nod now and then. |
| `grumpy` | A lot of extra time (3 tolls or more) | Arms crossed, puffed cheeks, pouting, annoyed but still cute. A huff and a tail flick now and then. **Keeps its style's clothes and prop** (decided 2026-12-15; the old images had one grumpy panda for every style). |

That's 5 × 3 = 15 combinations, plus any mix of outfits. Outfits must look right in **all** of them.

---

## 5. Animations

| What | How | Notes |
|---|---|---|
| Idle | A gentle loop for each mood: breathing (body stretches slightly from the bottom), a small bob | Plays all the time on Home, so keep it light and subtle. |
| Blink | Every 3–6 seconds, at random | Keep blinking when `calm` is true. If the editor can't do a random wait, tell me and the app will fire a `blink` trigger on its own timer instead. |
| Fidget | Every 8–14 seconds: an ear twitch, tail swish or small wiggle | Stops when `calm` is true. |
| `pat` | About 0.6 s: a happy squint and a wiggle, then back to idle | The app adds the vibration and the speech bubble; the file only animates. Don't add tap listeners inside the file: the app sends `pat`, otherwise a tap would count twice. |
| Mood or style change | A short transition (about 0.3–0.5 s), not a hard cut | It happens when the user comes back from a toll. |
| `still` | Hold a neutral, eyes-open frame | Used for the share picture. |
| `cheer`, `react` (optional) | About 1 s, then back to idle | For the polish phase. |

**Keep it simple:** a few short, snappy moves with squash and stretch beat many long ones. Each move should read in under a second at 56 px.

**Never hide the panda behind an animation.** Samsung phones pause animations for apps in the background. The app's old blocker popup once faded in from transparent and stayed invisible. Every state must look right on its very first frame.

---

## 6. Outfits: how they should sit

This is the reason for Rive: in the old images, hats and glasses looked pasted on. In Rive, each outfit is **attached to the bone it belongs to**, so it moves with the head or neck in every animation and pose.

- **Hats** follow the head bone. Draw order: back of the hat → head → ears → front brim, or let the ears poke out of the hat, whichever looks natural per hat. No hair or fur poking through the crown.
- **Glasses** follow the head bone and sit on the muzzle at eye height. Lenses are see-through or tinted so the eyes still show (blinks must still be visible through round glasses). The arms go back towards the ears.
- **Neck items** follow the neck or chest and sit under the chin. Props held in front of the chest (the book, the dumbbell, crossed arms when grumpy) are drawn **in front of** neck items.
- Each slot shows exactly one item, or nothing for `none`. Switching should be instant, with no animation needed.
- Check all 12 items against all 15 combinations. The `Face` artboard shows only `head` and `face` items.

---

## 7. Delivery

- **Export** a `.riv` runtime file from a current Rive editor and name it `panda.riv`. Rive's own documentation example from an older editor didn't play at all in our app's Rive player, so it must come from the current editor.
- **Size:** aim for under 1 MB. Avoid big embedded images, and don't embed any fonts or text (there's no text on the panda).
- **Keep the source:** keep the Rive project in your Rive account and also download a backup copy. Put the export at `assets/panda/panda.riv` and tell me.
- **Rights:** if an artist makes it, the contract must give you full rights to the character and file for commercial use in the app and on Google Play. Don't use marketplace or community files unless their licence explicitly allows that.

---

## 8. What I do once the file arrives

1. Load it on the phone's Rive test screen and check every value in section 3. If a name doesn't match, I'll tell you which.
2. Swap the panda in behind the app's existing panda components, so Home, Shop, try-on, Toll, Stats, Interests and the share picture all use it with no other screen changes. Then:
   - map the user's `style`, `mood` and worn outfits to the View Model
   - send `pat` on a tap
   - set `calm` from the phone's reduce-motion setting
   - set `still` for the share picture
3. Check the share picture: it photographs the screen, and Rive draws in its own layer, so this needs a test.
4. Keep the current images as a fallback until the Rive panda has been tested on a release build.
5. Remove the old Gemini art and its scripts only after you approve.
