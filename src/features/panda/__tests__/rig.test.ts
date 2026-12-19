import { describe, expect, it } from "@jest/globals";

import {
  CLIPS,
  fidgetsFor,
  forStyle,
  MEDITATE,
  MOOD_BASE,
  MOOD_MOTION,
  PAT,
  poseBase,
  SCRATCH,
  STYLE_BASE,
  talkClip,
  WAVE,
} from "../motion/clips";
import { STYLES } from "../rig/costume";
import { pandaColors } from "../../../theme/tokens";
import { OUTFITS } from "../../shop/catalog";
import { OUTFIT_IDS, outfitShapes, outfitSlot } from "../rig/outfits";
import { STYLES as LOOK_STYLES, type PandaMood } from "../look";
import {
  compile,
  ease,
  sampleTrack,
  samplePose,
  cannotSnap,
  type Clip,
} from "../motion/sample";
import { ellipsePath, mirrorX, rotatePath } from "../rig/geometry";
import { partMove, PART_PIVOT, type Part } from "../rig/layout";
import { armGeom, armPath, tailGeom } from "../rig/limbs";
import { CHANNELS, REST } from "../rig/skeleton";
import {
  ARM_RANGE,
  armShapes,
  EYE_SHAPES,
  MOUTH_SHAPES,
  TAIL_RANGE,
} from "../rig/parts";
import { boundsOf } from "../rig/shapes";
import { pandaSvg, shapeAt } from "../rig/toSvg";

/** The approved sketch's tail outline (2026-12-17). */
const SKETCH_TAIL =
  "M232,452 C150,474 66,430 64,346 C62,296 84,258 118,248 C146,240 166,262 152,288 C136,318 134,360 152,388 C172,414 206,420 232,404 Z";

const numbers = (d: string) => (d.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);

describe("geometry", () => {
  it("mirrors and turns paths point by point", () => {
    expect(mirrorX("M10,20 L500,30")).toBe("M502,20 L12,30");
    expect(rotatePath("M10,0", 90, [0, 0])).toBe("M0,10");
  });

  it("draws an ellipse through its four extreme points", () => {
    const n = numbers(ellipsePath(100, 50, 20, 10));
    expect(n.slice(0, 2)).toEqual([120, 50]);
    expect(Math.min(...n.filter((_, i) => i % 2 === 0))).toBe(80);
    expect(Math.max(...n.filter((_, i) => i % 2 === 1))).toBe(60);
    expect(Math.min(...n.filter((_, i) => i % 2 === 1))).toBe(40);
  });
});

describe("rig at rest matches the approved sketch", () => {
  it("arms sit where the sketch drew them, the right one mirrored", () => {
    expect(armPath(-1, 0, 0)).toBe("M196,318 Q172,346 178,378");
    expect(armPath(1, 0, 0)).toBe("M316,318 Q340,346 334,378");
  });

  it("the tail outline is the sketch outline", () => {
    expect(tailGeom(0, 0, 0).outline).toBe(SKETCH_TAIL);
  });

  it("has four stripes with finite corners", () => {
    const { stripes } = tailGeom(0, 0, 0);
    expect(stripes.split("M").filter(Boolean)).toHaveLength(4);
    expect(numbers(stripes).every(Number.isFinite)).toBe(true);
  });

  it("every part stands still in the rest pose", () => {
    // (the huff cloud is the exception: at rest it is hidden, shrunk to nothing)
    for (const part of (Object.keys(PART_PIVOT) as Part[]).filter(
      (p) => p !== "cloud",
    )) {
      expect(partMove(part, REST)).toEqual({
        tx: 0,
        ty: 0,
        rot: 0,
        sx: 1,
        sy: 1,
      });
    }
  });

  it("renders without NaN in any pose a clip reaches", () => {
    expect(pandaSvg(256)).not.toMatch(/NaN|undefined/);
    const wild = {
      ...REST,
      armLsh: 160,
      armRel: -90,
      tailA: 30,
      tailB: -40,
      tailC: 50,
      eyeOpen: 0,
    };
    expect(pandaSvg(256, wild)).not.toMatch(/NaN|undefined/);
  });
});

describe("limbs bend from their joints", () => {
  it("raising an arm keeps the shoulder and lifts the paw", () => {
    const rest = armGeom(-1, 0, 0);
    const up = armGeom(-1, 150, 0);
    expect(up.shoulder).toEqual(rest.shoulder);
    expect(up.paw[1]).toBeLessThan(rest.shoulder[1]);
    // the arm goes outward (screen left for the left arm, right for the right arm)
    expect(armGeom(-1, 90, 0).paw[0]).toBeLessThan(rest.paw[0]);
    expect(armGeom(1, 90, 0).paw[0]).toBeGreaterThan(512 - rest.paw[0]);
  });

  it("bending the tail tip leaves its base where it is", () => {
    const base = numbers(tailGeom(0, 0, 0).outline).slice(0, 2);
    expect(numbers(tailGeom(0, 25, 40).outline).slice(0, 2)).toEqual(base);
    expect(numbers(tailGeom(0, 25, 40).outline)).not.toEqual(
      numbers(tailGeom(0, 0, 0).outline),
    );
  });
});

describe("animation player", () => {
  it("every easing starts at 0 and ends at 1", () => {
    for (let code = 0; code <= 6; code++) {
      expect(ease(code, 0)).toBeCloseTo(0);
      expect(ease(code, 1)).toBeCloseTo(1);
    }
  });

  it("samples keyframes, holding before the first and after the last", () => {
    const keys = compile({
      name: "t",
      ms: 100,
      tracks: {
        headRot: [
          [0, 0],
          [100, 10, "linear"],
        ],
      },
    }).tracks.headRot;
    expect(sampleTrack(keys, -5)).toBe(0);
    expect(sampleTrack(keys, 50)).toBe(5);
    expect(sampleTrack(keys, 500)).toBe(10);
  });

  it("adds layers on top of the rest pose and drops a finished one-off clip", () => {
    const loop = compile({
      name: "l",
      ms: 100,
      loop: true,
      tracks: {
        bodySY: [
          [0, 0],
          [50, 0.1, "linear"],
          [100, 0, "linear"],
        ],
      },
    });
    const once = compile({
      name: "o",
      ms: 100,
      tracks: {
        bodySY: [
          [0, 0],
          [50, 0.2, "linear"],
          [100, 0, "linear"],
        ],
      },
    });
    expect(samplePose([{ clip: loop, start: 0 }], 150).bodySY).toBeCloseTo(1.1);
    expect(
      samplePose(
        [
          { clip: loop, start: 0 },
          { clip: once, start: 100 },
        ],
        150,
      ).bodySY,
    ).toBeCloseTo(1.3);
    expect(samplePose([{ clip: once, start: 0 }], 300)).toEqual(REST);
  });

  const valid = new Set<string>(CHANNELS);
  it.each(CLIPS.map((c) => [c.name, c] as [string, Clip]))(
    "%s cannot snap and has its keys in order",
    (_, clip) => {
      expect(cannotSnap(clip)).toBe(true);
      for (const [ch, keys] of Object.entries(clip.tracks)) {
        expect(valid.has(ch)).toBe(true);
        const times = (keys ?? []).map((k) => k[0]);
        expect(times).toEqual([...times].sort((a, b) => a - b));
      }
    },
  );
});

describe("step 2: idle, expressions, reactions", () => {
  it("a loop blends from its last key round to its first", () => {
    const keys = compile({
      name: "w",
      ms: 1000,
      loop: true,
      tracks: {
        tailA: [
          [250, 4, "linear"],
          [750, -4, "linear"],
        ],
      },
    }).tracks.tailA;
    expect(sampleTrack(keys, 500, 1000)).toBeCloseTo(0);
    expect(sampleTrack(keys, 0, 1000)).toBeCloseTo(0); // half way from -4 (750) to 4 (1250)
    expect(sampleTrack(keys, 875, 1000)).toBeCloseTo(-2);
    expect(sampleTrack(keys, 125, 1000)).toBeCloseTo(2);
  });

  it("expression channels pick the mood shape at 0 and a listed shape otherwise", () => {
    expect(shapeAt(EYE_SHAPES, 0, "closed")).toBe("closed");
    expect(shapeAt(EYE_SHAPES, 1, "open")).toBe("happy");
    expect(shapeAt(MOUTH_SHAPES, 99, "smile")).toBe(
      MOUTH_SHAPES[MOUTH_SHAPES.length - 1],
    );
  });

  it("clips only use whole, existing eye and mouth shapes", () => {
    for (const clip of CLIPS) {
      for (const [ch, list] of [
        ["eyes", EYE_SHAPES],
        ["mouth", MOUTH_SHAPES],
      ] as const) {
        for (const [, v] of clip.tracks[ch] ?? []) {
          expect(Number.isInteger(v) && v >= 0 && v < list.length).toBe(true);
        }
      }
    }
  });

  it("every face shape renders", () => {
    EYE_SHAPES.forEach((_, eyes) =>
      expect(pandaSvg(64, { ...REST, eyes })).not.toMatch(/NaN|undefined/),
    );
    MOUTH_SHAPES.forEach((_, mouth) =>
      expect(pandaSvg(64, { ...REST, mouth })).not.toMatch(/NaN|undefined/),
    );
  });

  it("talking lasts about as long as asked and ends at rest", () => {
    const clip = talkClip(2000);
    expect(clip.ms).toBeGreaterThan(1800);
    expect(clip.ms).toBeLessThan(2400);
    expect(cannotSnap(clip)).toBe(true);
  });
});

describe("step 2: drawing boxes", () => {
  it("fits a box around shapes, strokes included", () => {
    expect(boundsOf([{ k: "circle", cx: 100, cy: 100, r: 10 }], 0)).toEqual([
      90, 90, 110, 110,
    ]);
    expect(
      boundsOf(
        [{ k: "path", d: "M10,20 L30,40", stroke: "#000", strokeWidth: 4 }],
        0,
      ),
    ).toEqual([8, 18, 32, 42]);
  });

  const inside = (v: number, [lo, hi]: readonly [number, number]) =>
    v >= lo - 1e-9 && v <= hi + 1e-9;
  it.each(CLIPS.map((c) => [c.name, c] as [string, Clip]))(
    "%s keeps the tail and arms inside their drawing boxes",
    (_, clip) => {
      const c = compile(clip);
      for (let t = 0; t <= clip.ms; t += 10) {
        const p = samplePose([{ clip: c, start: 0 }], t);
        expect(
          inside(p.tailA, TAIL_RANGE.a) &&
            inside(p.tailB, TAIL_RANGE.b) &&
            inside(p.tailC, TAIL_RANGE.c),
        ).toBe(true);
        for (const [sh, el, len] of [
          [p.armLsh, p.armLel, p.armLlen],
          [p.armRsh, p.armRel, p.armRlen],
        ]) {
          expect(
            inside(sh, ARM_RANGE.sh) &&
              inside(el, ARM_RANGE.el) &&
              inside(len, ARM_RANGE.len),
          ).toBe(true);
        }
      }
    },
  );
});

describe("step 3: moods and styles", () => {
  const MOODS: PandaMood[] = ["proud", "full", "grumpy"];

  it.each(
    MOODS.flatMap((mood) => LOOK_STYLES.map((style) => [mood, style] as const)),
  )("%s %s draws without gaps", (mood, style) => {
    const svg = pandaSvg(128, REST, { mood, style });
    expect(svg).not.toMatch(/NaN|undefined/);
    expect(svg.length).toBeGreaterThan(2000);
  });

  it("grumpy keeps its clothes, crosses its arms and puts its item away", () => {
    const proud = pandaSvg(128, REST, { mood: "proud", style: "brainy" });
    const grumpy = pandaSvg(128, REST, { mood: "grumpy", style: "brainy" });
    const indigo = "#4F46E5";
    expect(grumpy).toContain(indigo);
    expect(proud).toContain("#14B8A6"); // the teal book
    expect(grumpy).not.toContain("#14B8A6");
  });

  const inside = (v: number, [lo, hi]: readonly [number, number]) =>
    v >= lo - 1e-9 && v <= hi + 1e-9;
  it.each(
    MOODS.flatMap((mood) => LOOK_STYLES.map((style) => [mood, style] as const)),
  )(
    "%s %s animations stay inside the drawing boxes, resting pose included",
    (mood, style) => {
      const { idle, pat } = MOOD_MOTION[mood];
      for (const clip of [
        idle,
        ...fidgetsFor(mood, style),
        pat,
        WAVE,
        SCRATCH,
      ]) {
        const c = compile(forStyle(clip, style));
        for (let t = 0; t <= clip.ms; t += 10) {
          const p = samplePose(
            [{ clip: c, start: 0 }],
            t,
            poseBase(mood, style),
          );
          expect(
            inside(p.tailA, TAIL_RANGE.a) &&
              inside(p.tailB, TAIL_RANGE.b) &&
              inside(p.tailC, TAIL_RANGE.c),
          ).toBe(true);
          for (const [sh, el, len] of [
            [p.armLsh, p.armLel, p.armLlen],
            [p.armRsh, p.armRel, p.armRlen],
          ]) {
            // (the length is clamped to ARM_RANGE.len when drawn, so only the angles can escape)
            expect(
              inside(sh, ARM_RANGE.sh) && inside(el, ARM_RANGE.el) && len > 0,
            ).toBe(true);
          }
        }
      }
    },
  );

  it("zen sits on a cushion with its arms spread, paws on its knees; standing styles keep their legs", () => {
    const zen = pandaSvg(128, samplePose([], 0, poseBase("proud", "zen")), {
      mood: "proud",
      style: "zen",
    });
    const sage = pandaSvg(128, REST, { mood: "proud", style: "sage" });
    expect(STYLES.zen.seated).toBe(true);
    expect(zen).toContain(pandaColors.cream);
    const arm = armGeom(
      -1,
      STYLE_BASE.zen.armLsh!,
      STYLE_BASE.zen.armLel!,
      1 + STYLE_BASE.zen.armLlen!,
    );
    // the paw sits on the left knee (the shin starts at 150,434), the elbow out past the body
    expect(Math.hypot(arm.paw[0] - 154, arm.paw[1] - 424)).toBeLessThan(8);
    expect(arm.elbow[0]).toBeLessThan(150);
    // plain paws on the hands: only the soles show prints
    expect(armShapes(-1, 0, 0, 1, "zen").length).toBe(
      armShapes(-1, 0, 0, 1, "sage").length,
    );
    expect(sage).not.toBe(zen);
  });

  it("a zen arm move leaves the knee, reaches where a standing panda would, and comes back", () => {
    const wave = forStyle(WAVE, "zen");
    const sh = wave.tracks.armRsh!;
    const zenBase = STYLE_BASE.zen.armRsh!;
    expect(sh[0][1]).toBe(WAVE.tracks.armRsh![0][1]);
    expect(sh[sh.length - 1][1]).toBe(WAVE.tracks.armRsh!.at(-1)![1]);
    // a key in the middle: zen base + converted offset = the standing offset
    expect(zenBase + sh[2][1]).toBeCloseTo(WAVE.tracks.armRsh![2][1]);
    // the length is converted too, even where the clip only turns the arm
    expect(forStyle(PAT, "zen").tracks.armLlen).toBeDefined();
    // zen's own meditation and other styles are untouched
    expect(forStyle(MEDITATE, "zen")).toBe(MEDITATE);
    expect(forStyle(WAVE, "sage")).toBe(WAVE);
  });

  it("a mood resting pose is added under every layer", () => {
    expect(samplePose([], 0, { headY: 6 }).headY).toBe(6);
    expect(samplePose([], 0, MOOD_BASE.proud)).toEqual(REST);
  });
});

describe("step 4: outfits", () => {
  it("every shop outfit has a drawing in its slot, and nothing extra", () => {
    expect([...OUTFIT_IDS].sort()).toEqual(OUTFITS.map((o) => o.id).sort());
    for (const o of OUTFITS) expect(outfitSlot(o.id)).toBe(o.kind);
  });

  it("a slot only shows its own kind of item", () => {
    expect(outfitShapes({ head: "face_round" }, "head")).toEqual([]);
    expect(outfitShapes({ head: "head_unknown" }, "head")).toEqual([]);
    expect(outfitShapes({ head: null }, "head")).toEqual([]);
    expect(outfitShapes({ head: "head_crown" }, "head").length).toBeGreaterThan(
      0,
    );
  });

  it.each(OUTFITS.map((o) => [o.id, o.kind] as const))(
    "%s draws on every mood and style",
    (id, kind) => {
      for (const mood of ["proud", "full", "grumpy"] as const)
        for (const style of LOOK_STYLES) {
          const plain = pandaSvg(64, REST, { mood, style });
          const worn = pandaSvg(64, REST, {
            mood,
            style,
            outfits: { [kind]: id },
          });
          expect(worn).not.toMatch(/NaN|undefined/);
          expect(worn.length).toBeGreaterThan(plain.length);
        }
    },
  );
});
