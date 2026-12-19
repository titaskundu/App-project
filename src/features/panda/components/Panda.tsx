import * as Haptics from 'expo-haptics';
import { useEffect, useState } from 'react';
import { AppState, Pressable, StyleSheet, View } from 'react-native';

import { useEconomy } from '@/features/economy/store';
import { useWorn } from '@/features/shop/actions';
import type { Equipped, OutfitSlot } from '@/features/shop/catalog';

import { lookOf, type PandaLook } from '../look';
import { CANVAS, FACE_BOX } from '../rig/geometry';
import { PandaRig } from './PandaRig';
import { usePandaMotion, type PandaCue, type PandaMotion, type PandaSpeech } from './usePandaMotion';

/** The panda as every screen uses it (Phase 6c): the code-drawn rig, its movement and its outfits. */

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

type Props = {
  size: number;
  look: PandaLook;
  worn: Worn;
  /** How alive it looks (default `full`; `none` for pictures). */
  motion?: PandaMotion;
  /** A wave or celebration to play once when the screen shows. */
  cue?: PandaCue | null;
  /** The speech bubble next to it: its mouth moves when a new line appears. */
  say?: PandaSpeech | null;
  /** Makes it a button: a tap pats the panda (with a light tap of the phone) and calls this. */
  onPat?: () => void;
};

/** The whole panda in a look, wearing its outfits. Changes of mood are acted out, not cut. */
export function Panda({ size, look, worn, motion = 'full', cue, say, onPat }: Props) {
  const panda = usePandaMotion({ motion, mood: look.mood, style: look.style, cue, say });
  const celebrates = cue?.act === 'cheer' || cue?.act === 'starEyes';
  const rig = <PandaRig size={size} pose={panda.pose} mood={panda.mood} style={look.style} outfits={worn} sparkles={celebrates} />;
  if (!onPat) {
    return (
      <View accessible accessibilityLabel={LABEL[look.mood]}>
        {rig}
      </View>
    );
  }
  const tap = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    panda.pat();
    onPat();
  };
  return (
    <Pressable onPress={tap} accessibilityRole="button" accessibilityLabel={LABEL[look.mood]} accessibilityHint="Pat your panda">
      {rig}
    </Pressable>
  );
}

/** Just the panda's head in a circle (Toll screen badge, coach lines), with its hat and glasses; only blinks. */
export function PandaFace({ size, look, worn }: { size: number; look: PandaLook; worn: Worn }) {
  const panda = usePandaMotion({ motion: 'blink', mood: look.mood, style: look.style });
  const k = size / FACE_BOX.d;
  return (
    <View
      style={[styles.face, { width: size, height: size, borderRadius: size / 2 }]}
      accessible
      accessibilityLabel={LABEL[look.mood]}>
      <View style={{ position: 'absolute', left: -FACE_BOX.x * k, top: -FACE_BOX.y * k }}>
        <PandaRig size={CANVAS * k} pose={panda.pose} mood={panda.mood} style={look.style} outfits={worn} headOnly />
      </View>
    </View>
  );
}

/**
 * Your panda celebrating (a toll or practice set just finished): a cheer jump on a soft disc. It
 * looks proud whatever today's mood, because a grumpy panda keeps its arms crossed.
 */
export function CheeringPanda({ id, color }: { id: string; color: string }) {
  const { look, worn } = usePanda();
  return (
    <View style={styles.stage}>
      <View style={[styles.disc, { backgroundColor: color }]} />
      <Panda size={CHEER_SIZE} look={{ style: look.style, mood: 'proud' }} worn={worn} cue={{ act: 'cheer', id }} />
    </View>
  );
}

const CHEER_SIZE = 190;

const styles = StyleSheet.create({
  face: { overflow: 'hidden' },
  // Room above the disc, so the jump stays clear of whatever is over it.
  stage: { width: CHEER_SIZE, height: CHEER_SIZE + 24, alignItems: 'center', justifyContent: 'flex-end' },
  disc: { position: 'absolute', bottom: 0, width: CHEER_SIZE, height: CHEER_SIZE, borderRadius: CHEER_SIZE / 2 },
});
