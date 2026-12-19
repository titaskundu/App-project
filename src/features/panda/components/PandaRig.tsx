import { useCallback, useEffect, useMemo, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedProps,
  useAnimatedStyle,
  useDerivedValue,
  useFrameCallback,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Circle, ClipPath, Defs, G, Line, Path } from 'react-native-svg';

import { pandaColors as PC } from '@/theme/tokens';

import { compile, FADE_MS, mixBase, samplePose, type Clip, type Layer } from '../motion/sample';
import type { PandaMood, PandaStyle } from '../look';
import { crossedArmShapes, crossedLegShapes, cushionShapes, STYLES, torsoShapes } from '../rig/costume';
import { SPARKLE_BOX, sparklePath, STAR_EYES_BOX, starEyesPath } from '../rig/effects';
import { eyeIndex, partMove, PART_PIVOT, type Part } from '../rig/layout';
import { armGeom, armPath, tailGeom } from '../rig/limbs';
import {
  ARM_BOX_L,
  ARM_BOX_R,
  browShapes,
  cloudShapes,
  earShapes,
  EYE_SHAPES,
  eyeShapes,
  faceShapes,
  legShapes,
  MOOD_FACE,
  MOUTH_SHAPES,
  mouthShapes,
  shadowShapes,
  TAIL_BOX,
} from '../rig/parts';
import { outfitShapes, type Outfits } from '../rig/outfits';
import { cloudOpacity, SPARKLE_PAINT, STAR_PAINT } from '../rig/toSvg';
import { boundsOf, clipId, LINE, type Box, type Shape } from '../rig/shapes';
import { REST, type Channel, type Pose } from '../rig/skeleton';

/**
 * The code-drawn panda (Phase 6c). A puppet: every joint is an `Animated.View` filling the whole
 * box and turning around its joint (`transformOrigin`), nested like the skeleton in
 * `rig/skeleton.ts`. Arms and tail are reshaped every frame on the UI thread, and eye / mouth
 * shapes are all drawn once and swapped by the pose. Nothing re-renders in React while it moves.
 */

const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

function ShapeEl({ s }: { s: Shape }) {
  if (s.k === 'clip') {
    const id = clipId(s.d);
    return (
      <>
        <Defs>
          <ClipPath id={id}>
            <Path d={s.d} />
          </ClipPath>
        </Defs>
        <G clipPath={`url(#${id})`}>{drawAll(s.shapes)}</G>
      </>
    );
  }
  const { k, ...p } = s;
  if (k === 'circle') return <Circle {...(p as Omit<Extract<Shape, { k: 'circle' }>, 'k'>)} />;
  if (k === 'line') return <Line {...(p as Omit<Extract<Shape, { k: 'line' }>, 'k'>)} />;
  return <Path {...(p as Omit<Extract<Shape, { k: 'path' }>, 'k'>)} />;
}

function drawAll(shapes: Shape[]): ReactNode {
  return shapes.map((s, i) => <ShapeEl key={i} s={s} />);
}

/**
 * One drawing, only as big as its box (in canvas units), placed where the box sits. Small pictures
 * matter: Android keeps each one as a bitmap, and full-size ones for every part ran out of room.
 */
function Canvas({ size, box, children }: { size: number; box: Box; children: ReactNode }) {
  const k = size / 512;
  const [x0, y0, x1, y1] = box;
  return (
    <Svg
      width={(x1 - x0) * k}
      height={(y1 - y0) * k}
      viewBox={`${x0} ${y0} ${x1 - x0} ${y1 - y0}`}
      style={{ position: 'absolute', left: x0 * k, top: y0 * k }}>
      {children}
    </Svg>
  );
}

function Static({ size, shapes }: { size: number; shapes: Shape[] }) {
  const box = useMemo(() => boundsOf(shapes), [shapes]);
  return (
    <Canvas size={size} box={box}>
      {drawAll(shapes)}
    </Canvas>
  );
}

/** One rig part: a full-size layer that moves around its joint with the pose. */
function Joint({ part, pose, size, children }: { part: Part; pose: SharedValue<Pose>; size: number; children: ReactNode }) {
  const k = size / 512;
  const [px, py] = PART_PIVOT[part];
  const style = useAnimatedStyle(() => {
    const m = partMove(part, pose.get());
    return {
      transform: [
        { translateX: m.tx * k },
        { translateY: m.ty * k },
        { rotate: `${m.rot}deg` },
        { scaleX: m.sx },
        { scaleY: m.sy },
      ],
    };
  });
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { transformOrigin: [px * k, py * k, 0] }, style]}>
      {children}
    </Animated.View>
  );
}

/** One option of a shape swap: shown only while the pose's channel picks it. */
function Option({
  pose,
  channel,
  index,
  last,
  children,
}: {
  pose: SharedValue<Pose>;
  channel: Channel;
  index: number;
  last: number;
  children: ReactNode;
}) {
  const style = useAnimatedStyle(() => {
    const p = pose.get();
    const n = Math.min(Math.max(channel === 'eyes' ? eyeIndex(p) : Math.round(p[channel]), 0), last);
    return { opacity: n === index ? 1 : 0 };
  });
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, style]}>
      {children}
    </Animated.View>
  );
}

/** Every shape of a swap set drawn once as its own small picture, shown one at a time (0 = the mood's own). */
function Swap<T extends string>({
  pose,
  size,
  channel,
  list,
  own,
  shapes,
}: {
  pose: SharedValue<Pose>;
  size: number;
  channel: Channel;
  list: readonly T[];
  own: T;
  shapes: (s: T) => Shape[];
}) {
  const options = useMemo(() => [own, ...list.slice(1)].map(shapes), [own, list, shapes]);
  return options.map((opt, i) => (
    <Option key={i} pose={pose} channel={channel} index={i} last={options.length - 1}>
      {opt.length > 0 && <Static size={size} shapes={opt} />}
    </Option>
  ));
}

function Tail({ pose, size }: { pose: SharedValue<Pose>; size: number }) {
  const geom = useDerivedValue(() => {
    const p = pose.get();
    return tailGeom(p.tailA, p.tailB, p.tailC);
  });
  const outlineProps = useAnimatedProps(() => ({ d: geom.get().outline }));
  const stripeProps = useAnimatedProps(() => ({ d: geom.get().stripes }));
  return (
    <Canvas size={size} box={TAIL_BOX}>
      <AnimatedPath animatedProps={outlineProps} fill={PC.fur} />
      <AnimatedPath animatedProps={stripeProps} fill={PC.cream} />
      <AnimatedPath animatedProps={outlineProps} fill="none" stroke={PC.line} strokeWidth={LINE} strokeLinejoin="round" />
    </Canvas>
  );
}

/** Both arms in the style's sleeves, each ending in a paw; reshaped every frame. */
function Arms({ pose, size, style }: { pose: SharedValue<Pose>; size: number; style: PandaStyle }) {
  const { sleeve, armWidth: w } = STYLES[style];
  const left = useAnimatedProps(() => {
    const p = pose.get();
    return { d: armPath(-1, p.armLsh, p.armLel, p.armLlen) };
  });
  const right = useAnimatedProps(() => {
    const p = pose.get();
    return { d: armPath(1, p.armRsh, p.armRel, p.armRlen) };
  });
  const leftPaw = useAnimatedProps(() => {
    const p = pose.get();
    const g = armGeom(-1, p.armLsh, p.armLel, p.armLlen);
    return { cx: g.paw[0], cy: g.paw[1] };
  });
  const rightPaw = useAnimatedProps(() => {
    const p = pose.get();
    const g = armGeom(1, p.armRsh, p.armRel, p.armRlen);
    return { cx: g.paw[0], cy: g.paw[1] };
  });
  const arm = (d: typeof left, paw: typeof leftPaw) => (
    <>
      <AnimatedPath animatedProps={d} fill="none" stroke={PC.line} strokeWidth={w + LINE * 2} strokeLinecap="round" />
      <AnimatedPath animatedProps={d} fill="none" stroke={sleeve ?? PC.brown} strokeWidth={w} strokeLinecap="round" />
      <AnimatedCircle animatedProps={paw} r={w / 2} fill={PC.brown} />
    </>
  );
  return (
    <>
      <Canvas size={size} box={ARM_BOX_L}>
        {arm(left, leftPaw)}
      </Canvas>
      <Canvas size={size} box={ARM_BOX_R}>
        {arm(right, rightPaw)}
      </Canvas>
    </>
  );
}

/** The huff's little cloud: grows, drifts up and fades with the `cloud` channel. */
function Cloud({ pose, size }: { pose: SharedValue<Pose>; size: number }) {
  const fade = useAnimatedStyle(() => ({ opacity: cloudOpacity(pose.get().cloud) }));
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, fade]}>
      <Joint part="cloud" pose={pose} size={size}>
        <Static size={size} shapes={CLOUD} />
      </Joint>
    </Animated.View>
  );
}

/** The gold star eyes, spinning and growing with the `star` channels (nothing while `star` is 0). */
function StarEyes({ pose, size }: { pose: SharedValue<Pose>; size: number }) {
  const props = useAnimatedProps(() => {
    const p = pose.get();
    return { d: starEyesPath(p.star, p.starRot) };
  });
  return (
    <Canvas size={size} box={STAR_EYES_BOX}>
      <AnimatedPath animatedProps={props} {...STAR_PAINT} />
    </Canvas>
  );
}

/** The sparkles of a celebration, behind the panda. */
function Sparkles({ pose, size }: { pose: SharedValue<Pose>; size: number }) {
  const props = useAnimatedProps(() => ({ d: sparklePath(pose.get().sparkle) }));
  return (
    <Canvas size={size} box={SPARKLE_BOX}>
      <AnimatedPath animatedProps={props} {...SPARKLE_PAINT} />
    </Canvas>
  );
}

type RigProps = {
  size: number;
  pose: SharedValue<Pose>;
  mood?: PandaMood;
  style?: PandaStyle;
  /** Worn outfits by slot (shop ids). */
  outfits?: Outfits;
  /** Draw the sparkles of celebrations (a panda-sized picture, so only where it celebrates). */
  sparkles?: boolean;
  /** Only the head with its hat and glasses (round face badges). */
  headOnly?: boolean;
};

/** Draws the panda in the pose held by `pose` (see `usePosePlayer` / `usePandaMotion`). */
export function PandaRig({ size, pose, mood = 'proud', style = 'zen', outfits, sparkles = false, headOnly = false }: RigProps) {
  const hat = outfitShapes(outfits, 'head');
  const glasses = outfitShapes(outfits, 'face');
  const neck = outfitShapes(outfits, 'neck');
  const face = MOOD_FACE[mood];
  const grumpy = mood === 'grumpy';
  const { seated, item } = STYLES[style];
  const torso = useMemo(() => torsoShapes(mood, style), [mood, style]);
  const legL = useMemo(() => legShapes(-1, style), [style]);
  const legR = useMemo(() => legShapes(1, style), [style]);
  const browL = useMemo(() => browShapes(-1, mood), [mood]);
  const browR = useMemo(() => browShapes(1, mood), [mood]);
  const crossed = useMemo(() => crossedArmShapes(style), [style]);
  const head = (
    <Joint part="head" pose={pose} size={size}>
      <Joint part="earL" pose={pose} size={size}>
        <Static size={size} shapes={EAR_L} />
      </Joint>
      <Joint part="earR" pose={pose} size={size}>
        <Static size={size} shapes={EAR_R} />
      </Joint>
      <Static size={size} shapes={FACE} />
      <Joint part="browL" pose={pose} size={size}>
        <Static size={size} shapes={browL} />
      </Joint>
      <Joint part="browR" pose={pose} size={size}>
        <Static size={size} shapes={browR} />
      </Joint>
      <Swap pose={pose} size={size} channel="mouth" list={MOUTH_SHAPES} own={face.mouth} shapes={mouthShapes} />
      <Joint part="eyes" pose={pose} size={size}>
        <Swap pose={pose} size={size} channel="eyes" list={EYE_SHAPES} own={face.eyes} shapes={eyeShapes} />
      </Joint>
      {glasses.length > 0 && <Static size={size} shapes={glasses} />}
      {!headOnly && <StarEyes pose={pose} size={size} />}
      {hat.length > 0 && <Static size={size} shapes={hat} />}
      {!headOnly && <Cloud pose={pose} size={size} />}
    </Joint>
  );
  if (headOnly) {
    return (
      <View style={{ width: size, height: size }} pointerEvents="none">
        {head}
      </View>
    );
  }
  return (
    <View style={{ width: size, height: size }} pointerEvents="none">
      <Joint part="shadow" pose={pose} size={size}>
        <Static size={size} shapes={SHADOW} />
      </Joint>
      {seated && <Static size={size} shapes={CUSHION} />}
      {sparkles && <Sparkles pose={pose} size={size} />}
      <Joint part="root" pose={pose} size={size}>
        <Joint part="tail" pose={pose} size={size}>
          <Tail pose={pose} size={size} />
        </Joint>
        {!seated && (
          <>
            <Joint part="legL" pose={pose} size={size}>
              <Static size={size} shapes={legL} />
            </Joint>
            <Joint part="legR" pose={pose} size={size}>
              <Static size={size} shapes={legR} />
            </Joint>
          </>
        )}
        <Joint part="body" pose={pose} size={size}>
          <Static size={size} shapes={torso} />
          {neck.length > 0 && <Static size={size} shapes={neck} />}
          {seated && <Static size={size} shapes={LAP} />}
          {grumpy ? (
            <Static size={size} shapes={crossed} />
          ) : (
            <>
              <Arms pose={pose} size={size} style={style} />
              {item.length > 0 && (
                <Joint part="item" pose={pose} size={size}>
                  <Static size={size} shapes={item} />
                </Joint>
              )}
            </>
          )}
          {head}
        </Joint>
      </Joint>
    </View>
  );
}

/** One drawing on its own, filling a square as big as it can (shop tiles for outfits). */
export function Picture({ shapes, size }: { shapes: Shape[]; size: number }) {
  const [x0, y0, x1, y1] = useMemo(() => boundsOf(shapes), [shapes]);
  return (
    <Svg width={size} height={size} viewBox={`${x0} ${y0} ${x1 - x0} ${y1 - y0}`}>
      {drawAll(shapes)}
    </Svg>
  );
}

const SHADOW = shadowShapes();
const EAR_L = earShapes(-1);
const EAR_R = earShapes(1);
const FACE = faceShapes();
const CLOUD = cloudShapes();
const CUSHION = cushionShapes();
const LAP = crossedLegShapes();

/** Frame time while only the idle loop plays (about 30 frames a second). */
const IDLE_FRAME_MS = 32;
/** How long one mood's resting pose takes to glide into the next. */
const BASE_MS = 350;

/**
 * Plays clips on the panda. `idle` loops underneath; `play` adds a one-off clip on top (`replace`
 * first blends the other one-offs out). A new `idle` or `base` blends in. `speed` slows everything down (the gallery's ¼ speed);
 * `running: false` freezes it where it is (screen not visible). Returns the pose for `PandaRig`.
 */
export function usePosePlayer({
  idle,
  base,
  speed = 1,
  running = true,
}: { idle?: Clip; base?: Partial<Pose>; speed?: number; running?: boolean } = {}) {
  const layers = useSharedValue<Layer[]>([]);
  const baseFrom = useSharedValue<Partial<Pose>>(base ?? {});
  const baseTo = useSharedValue<Partial<Pose>>(base ?? {});
  const baseMix = useSharedValue(1);
  useEffect(() => {
    baseFrom.set(mixBase(baseFrom.get(), baseTo.get(), baseMix.get()));
    baseTo.set(base ?? {});
    baseMix.set(0);
    baseMix.set(withTiming(1, { duration: BASE_MS }));
  }, [baseFrom, baseTo, baseMix, base]);
  const clock = useSharedValue(0);
  const rate = useSharedValue(speed);
  useEffect(() => rate.set(speed), [rate, speed]);

  useEffect(() => {
    const now = clock.get();
    const others = layers.get().filter((l) => !l.clip.loop);
    const old = layers.get().filter((l) => l.clip.loop);
    layers.set(
      idle
        ? [{ clip: compile(idle), start: now, fadeIn: now }, ...old.map((l) => ({ ...l, fadeOut: l.fadeOut ?? now })), ...others]
        : others,
    );
  }, [idle, layers, clock]);

  const pending = useSharedValue(0);
  const frames = useFrameCallback((frame) => {
    const ls = layers.get();
    if (ls.length === 0) return; // nothing playing: leave the pose alone (no work per frame)
    // Plain loops only in here: the React Compiler moves inline callbacks out of worklets.
    let onlyLoops = true;
    for (let i = 0; i < ls.length; i++) if (!ls[i].clip.loop) onlyLoops = false;
    const dt = pending.get() + (frame.timeSincePreviousFrame ?? 0) * rate.get();
    // Only the slow idle playing: 30 frames a second is plenty and halves the work.
    if (onlyLoops && dt < IDLE_FRAME_MS * rate.get()) {
      pending.set(dt);
      return;
    }
    pending.set(0);
    const now = clock.get() + dt;
    clock.set(now);
    // Drop one-off clips that have finished, and anything that has blended out.
    const live: Layer[] = [];
    for (let i = 0; i < ls.length; i++) {
      const l = ls[i];
      const gone = l.fadeOut !== undefined && now - l.fadeOut >= FADE_MS;
      if (!gone && (l.clip.loop || now - l.start <= l.clip.ms)) live.push(l);
    }
    if (live.length !== ls.length) layers.set(live);
  }, false);
  useEffect(() => frames.setActive(running), [frames, running]);

  const pose = useDerivedValue(() => samplePose(layers.get(), clock.get(), mixBase(baseFrom.get(), baseTo.get(), baseMix.get())));

  const play = useCallback(
    (clip: Clip, opts: { replace?: boolean } = {}) => {
      const now = clock.get();
      const keep = opts.replace
        ? layers.get().map((l) => (l.clip.loop ? l : { ...l, fadeOut: l.fadeOut ?? now }))
        : layers.get();
      layers.set([...keep, { clip: compile(clip), start: now }]);
    },
    [layers, clock],
  );

  return { pose, play };
}

/** A still panda (no clock running). */
export function useStillPose(p: Pose = REST) {
  return useSharedValue(p);
}
