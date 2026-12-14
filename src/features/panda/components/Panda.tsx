import { Image } from 'expo-image';
import * as Haptics from 'expo-haptics';
import { useEffect, useState } from 'react';
import { AppState, Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { AppText } from '@/components/ui/AppText';
import { useEconomy } from '@/features/economy/store';
import { useWorn } from '@/features/shop/actions';
import { OUTFIT_SLOTS, type Equipped, type OutfitSlot } from '@/features/shop/catalog';

import { blinkImage, faceCrop, pandaImage, wornImage } from '../art';
import { imageKey, lookOf, type PandaLook } from '../look';

type Worn = Pick<Equipped, OutfitSlot>;

const LABEL: Record<PandaLook['mood'], string> = {
  proud: 'Your red panda, looking proud',
  full: 'Your red panda, full and sleepy',
  grumpy: 'Your red panda, looking grumpy',
};

/** Today's look and outfits (and the time used). Re-checks every minute and when the app comes back. */
export function usePanda(): { look: PandaLook; worn: Worn; now: number } {
  const fedDays = useEconomy((s) => s.fedDays);
  const worn = useWorn();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    const sub = AppState.addEventListener('change', (st) => st === 'active' && setNow(Date.now()));
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, []);
  return { look: lookOf(fedDays, now), worn: { head: worn.head, face: worn.face, neck: worn.neck }, now };
}

/** `full`: breathing, a little wiggle now and then and blinking. `blink`: blinking only. */
export type PandaMotion = 'full' | 'blink' | 'none';

const BREATH_MS = 1800; // one breath in (and the same out)
const blinkAfter = () => 2500 + Math.random() * 3500;
const wiggleAfter = () => 8000 + Math.random() * 6000;

/** Eyes closed for `ms`, optionally twice. */
const blinkSeq = (ms: number, twice: boolean) =>
  twice
    ? withSequence(
        withTiming(1, { duration: 0 }),
        withDelay(ms, withTiming(0, { duration: 0 })),
        withDelay(140, withTiming(1, { duration: 0 })),
        withDelay(ms, withTiming(0, { duration: 0 })),
      )
    : withSequence(withTiming(1, { duration: 0 }), withDelay(ms, withTiming(0, { duration: 0 })));

/** A small tilt there and back, in degrees (pivot at the bottom). */
const wiggleSeq = () =>
  withSequence(
    withTiming(1.8, { duration: 220, easing: Easing.out(Easing.quad) }),
    withTiming(-1.4, { duration: 260, easing: Easing.inOut(Easing.quad) }),
    withTiming(0.6, { duration: 200, easing: Easing.inOut(Easing.quad) }),
    withTiming(0, { duration: 220, easing: Easing.in(Easing.quad) }),
  );

/**
 * The idle animation: the whole image (outfits included) breathes by stretching a little from the
 * bottom, tilts now and then, and blinks by showing the eyes-closed copy for a split second.
 * Reduced motion keeps only the blinks. `poke` changing = a happy squint and a wiggle (a pat).
 */
function usePandaMotion(motion: PandaMotion, canBlink: boolean, poke: number) {
  const reduceMotion = useReducedMotion();
  const breath = useSharedValue(0);
  const tilt = useSharedValue(0);
  const eyes = useSharedValue(0);
  const moving = motion === 'full' && !reduceMotion;
  const blinking = motion !== 'none' && canBlink;

  useEffect(() => {
    if (!moving) return;
    breath.set(withRepeat(withTiming(1, { duration: BREATH_MS, easing: Easing.inOut(Easing.sin) }), -1, true));
    let timer: ReturnType<typeof setTimeout>;
    const wiggle = () => {
      timer = setTimeout(() => {
        tilt.set(wiggleSeq());
        wiggle();
      }, wiggleAfter());
    };
    wiggle();
    return () => {
      clearTimeout(timer);
      cancelAnimation(breath);
      cancelAnimation(tilt);
      breath.set(0);
      tilt.set(0);
    };
  }, [moving, breath, tilt]);

  useEffect(() => {
    if (!blinking) return;
    let timer: ReturnType<typeof setTimeout>;
    const blink = () => {
      timer = setTimeout(() => {
        eyes.set(blinkSeq(110, Math.random() < 0.2));
        blink();
      }, blinkAfter());
    };
    blink();
    return () => {
      clearTimeout(timer);
      cancelAnimation(eyes);
      eyes.set(0);
    };
  }, [blinking, eyes]);

  useEffect(() => {
    if (!poke) return;
    if (blinking) eyes.set(blinkSeq(380, false));
    if (moving) tilt.set(wiggleSeq());
  }, [poke, blinking, moving, eyes, tilt]);

  const body = useAnimatedStyle(() => {
    const b = breath.get();
    return { transform: [{ rotate: `${tilt.get()}deg` }, { scaleX: 1 - 0.008 * b }, { scaleY: 1 + 0.018 * b }] };
  });
  const closed = useAnimatedStyle(() => ({ opacity: eyes.get() }));
  return { body, closed };
}

/** Hats go over glasses, glasses over scarves. */
const DRAW_ORDER: OutfitSlot[] = ['neck', 'face', 'head'];

type Props = {
  size: number;
  look: PandaLook;
  worn: Worn;
  /** Which outfit slots to draw (all by default). */
  slots?: OutfitSlot[];
  /** How alive it looks (default `full`). */
  motion?: PandaMotion;
  /** Change this number to make the panda react (a pat). */
  poke?: number;
};

/** The panda image for a look, with outfits on top. Falls back to the emoji until the art exists. */
export function Panda({ size, look, worn, slots = OUTFIT_SLOTS, motion = 'full', poke = 0 }: Props) {
  const key = imageKey(look);
  const artKey = pandaImage(key) ? key : 'proud_zen';
  const art = pandaImage(artKey);
  const blink = blinkImage(artKey);
  const anim = usePandaMotion(art ? motion : 'none', !!blink, poke);
  if (!art) {
    return (
      <View style={[styles.center, { width: size, height: size }]} accessible accessibilityLabel={LABEL[look.mood]}>
        <AppText style={{ fontSize: size * 0.62, lineHeight: size * 0.8 }}>🐼</AppText>
      </View>
    );
  }
  const scale = size / art.w;
  return (
    <Animated.View
      style={[{ width: size, height: size, transformOrigin: 'bottom' }, anim.body]}
      accessible
      accessibilityLabel={LABEL[look.mood]}
    >
      <Image source={art.src} style={{ width: size, height: size }} contentFit="contain" />
      {blink && (
        <Animated.View style={[StyleSheet.absoluteFill, anim.closed]} pointerEvents="none">
          <Image source={blink.src} style={{ width: size, height: size }} contentFit="contain" />
        </Animated.View>
      )}
      {DRAW_ORDER.filter((slot) => slots.includes(slot)).map((slot) => {
        const id = worn[slot];
        const img = id ? wornImage(id, artKey) : undefined;
        if (!img) return null;
        return (
          <Image
            key={slot}
            source={img.src}
            contentFit="fill"
            style={{ position: 'absolute', left: img.x * scale, top: img.y * scale, width: img.w * scale, height: img.h * scale }}
          />
        );
      })}
    </Animated.View>
  );
}

/** Just the panda's face in a circle (Toll screen): the same image zoomed in, head and face outfits on. */
export function PandaFace({ size, look, worn }: { size: number; look: PandaLook; worn: Worn }) {
  const key = imageKey(look);
  const hasArt = !!(pandaImage(key) ?? pandaImage('proud_zen'));
  if (!hasArt) {
    return (
      <View style={[styles.center, { width: size, height: size }]} accessible accessibilityLabel={LABEL[look.mood]}>
        <AppText style={{ fontSize: size * 0.55, lineHeight: size * 0.75 }}>🐼</AppText>
      </View>
    );
  }
  const crop = faceCrop(pandaImage(key) ? key : 'proud_zen');
  const full = size / crop.d;
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, overflow: 'hidden' }}>
      <View style={{ position: 'absolute', left: size / 2 - crop.x * full, top: size / 2 - crop.y * full }}>
        <Panda size={full} look={look} worn={worn} slots={['head', 'face']} motion="blink" />
      </View>
    </View>
  );
}

/** The panda as a button: a squishy bounce and a light tap on the phone when touched. */
export function TappablePanda({ size, look, worn, onPress }: { size: number; look: PandaLook; worn: Worn; onPress?: () => void }) {
  const reduceMotion = useReducedMotion();
  const scale = useSharedValue(1);
  const [poke, setPoke] = useState(0);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  const tap = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    if (!reduceMotion) {
      scale.set(withSequence(withTiming(0.9, { duration: 90 }), withSpring(1, { damping: 6, stiffness: 260 })));
    }
    setPoke((n) => n + 1);
    onPress?.();
  };
  return (
    <Pressable onPress={tap} accessibilityRole="button" accessibilityHint="Pat your panda">
      <Animated.View style={style}>
        <Panda size={size} look={look} worn={worn} poke={poke} />
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
});
