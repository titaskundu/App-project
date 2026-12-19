import { Redirect } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { ChunkyButton } from '@/components/ui/ChunkyButton';
import { PandaRig, useStillPose } from '@/features/panda/components/PandaRig';
import { usePandaMotion, type PandaMotion } from '@/features/panda/components/usePandaMotion';
import { CLIPS, MOOD_CHANGE, poseBase } from '@/features/panda/motion/clips';
import { samplePose } from '@/features/panda/motion/sample';
import { STYLES, type PandaMood, type PandaStyle } from '@/features/panda/look';
import { OUTFIT_IDS, outfitSlot, type OutfitSlot } from '@/features/panda/rig/outfits';
import { EYE_SHAPES, MOUTH_SHAPES } from '@/features/panda/rig/parts';
import { REST } from '@/features/panda/rig/skeleton';
import { colors, space } from '@/theme/tokens';

/**
 * Debug-only panda gallery (Phase 6c): the code-drawn panda alive (idle, blinks, glances, fidgets),
 * every animation on a button (tap Mood to see a mood change), a ¼ speed switch, the motion levels, and every face shape.
 * Open with `mindmusclesync://panda-gallery`. Tap the big panda to pat it.
 */
export default function PandaGalleryScreen() {
  if (!__DEV__) return <Redirect href="/" />;
  return <Gallery />;
}

const LEVELS: PandaMotion[] = ['full', 'blink', 'none'];
const MOODS: PandaMood[] = ['proud', 'full', 'grumpy'];
const next = <T,>(list: T[], v: T) => list[(list.indexOf(v) + 1) % list.length];
/** Clips with their own button, or only played by tapping Mood. */
const NOT_LISTED = ['pat', 'wave', 'talk', 'cheer', 'star eyes', ...MOODS.map((m) => MOOD_CHANGE[m].clip.name)];
const SLOTS: OutfitSlot[] = ['head', 'face', 'neck'];
const SLOT_LABEL: Record<OutfitSlot, string> = { head: 'Hat', face: 'Glasses', neck: 'Neck' };
/** Per slot: none, then each item. */
const CHOICES = Object.fromEntries(
  SLOTS.map((slot) => [slot, [null, ...OUTFIT_IDS.filter((id) => outfitSlot(id) === slot)]]),
) as Record<OutfitSlot, (string | null)[]>;

/** A still panda in one mood and style. */
function Look({ mood, style }: { mood: PandaMood; style: PandaStyle }) {
  const still = useStillPose(samplePose([], 0, poseBase(mood, style)));
  return <PandaRig size={66} pose={still} mood={mood} style={style} />;
}

/** The face badge: the panda drawn twice as big and cropped to its head (sketch's 128 66 256 256). */
function FaceCrop({ size }: { size: number }) {
  const still = useStillPose();
  const big = size * 2;
  return (
    <View style={[styles.face, { width: size, height: size, borderRadius: size / 2 }]}>
      <View style={{ position: 'absolute', left: (-128 * big) / 512, top: (-66 * big) / 512 }}>
        <PandaRig size={big} pose={still} />
      </View>
    </View>
  );
}

/** A head-crop still with one eye / mouth shape picked. */
function FaceShape({ eyes, mouth, label }: { eyes: number; mouth: number; label: string }) {
  const still = useStillPose({ ...REST, eyes, mouth, star: EYE_SHAPES[eyes] === 'star' ? 1 : 0 });
  const size = 64;
  const big = size * 2;
  return (
    <View style={styles.shape}>
      <View style={[styles.face, { width: size, height: size, borderRadius: size / 2 }]}>
        <View style={{ position: 'absolute', left: (-128 * big) / 512, top: (-66 * big) / 512 }}>
          <PandaRig size={big} pose={still} />
        </View>
      </View>
      <AppText variant="caption">{label}</AppText>
    </View>
  );
}

function Gallery() {
  const [slow, setSlow] = useState(false);
  const [level, setLevel] = useState<PandaMotion>('full');
  const [mood, setMood] = useState<PandaMood>('proud');
  const [style, setStyle] = useState<PandaStyle>('zen');
  const [outfits, setOutfits] = useState<Record<OutfitSlot, string | null>>({ head: null, face: null, neck: null });
  // the 15-look grid is ~300 extra views: only built on request, so the screen opens fast
  const [allLooks, setAllLooks] = useState(false);
  const panda = usePandaMotion({ motion: level, mood, style, speed: slow ? 0.25 : 1, moodDelay: 0 });
  const still = useStillPose();
  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <AppText variant="title">Panda gallery</AppText>
      <Pressable onPress={panda.pat} accessibilityLabel="Pat the panda">
        <PandaRig size={300} pose={panda.pose} mood={panda.mood} style={style} outfits={outfits} sparkles />
      </Pressable>
      <View style={styles.buttons}>
        <ChunkyButton size="sm" tone="neutral" label={slow ? '¼ speed' : 'Full speed'} onPress={() => setSlow((s) => !s)} />
        <ChunkyButton
          size="sm"
          tone="neutral"
          label={`Motion: ${level}`}
          onPress={() => setLevel((l) => next(LEVELS, l))}
        />
        <ChunkyButton size="sm" tone="neutral" label={`Mood: ${mood}`} onPress={() => setMood((m) => next(MOODS, m))} />
        <ChunkyButton size="sm" tone="neutral" label={`Style: ${style}`} onPress={() => setStyle((v) => next(STYLES, v))} />
        {SLOTS.map((slot) => (
          <ChunkyButton
            key={slot}
            size="sm"
            tone="neutral"
            label={`${SLOT_LABEL[slot]}: ${outfits[slot]?.split('_')[1] ?? 'none'}`}
            onPress={() => setOutfits((o) => ({ ...o, [slot]: next(CHOICES[slot], o[slot]) }))}
          />
        ))}
      </View>
      <View style={styles.buttons}>
        <ChunkyButton size="sm" label="cheer" onPress={panda.cheer} />
        <ChunkyButton size="sm" label="star eyes" onPress={panda.starEyes} />
        <ChunkyButton size="sm" label="pat" onPress={panda.pat} />
        <ChunkyButton size="sm" label="wave" onPress={panda.wave} />
        <ChunkyButton size="sm" label="talk 2s" onPress={() => panda.talk(2000)} />
        {CLIPS.filter((c) => !c.loop && !NOT_LISTED.includes(c.name)).map((c) => (
          <ChunkyButton key={c.name} size="sm" tone="neutral" label={c.name} onPress={() => panda.play(c)} />
        ))}
      </View>
      <View style={styles.buttons}>
        {EYE_SHAPES.map((e, i) => (
          <FaceShape key={e} eyes={i} mouth={0} label={`eyes ${e}`} />
        ))}
        {MOUTH_SHAPES.slice(1).map((m, i) => (
          <FaceShape key={m} eyes={0} mouth={i + 1} label={`mouth ${m}`} />
        ))}
      </View>
      {allLooks ? (
        MOODS.map((m) => (
          <View key={m} style={styles.looks}>
            {STYLES.map((st) => (
              <Look key={st} mood={m} style={st} />
            ))}
          </View>
        ))
      ) : (
        <ChunkyButton size="sm" tone="neutral" label="Show all 15 looks" onPress={() => setAllLooks(true)} />
      )}
      <View style={styles.row}>
        <View style={[styles.tile, { backgroundColor: colors.primarySoft }]}>
          <PandaRig size={168} pose={still} />
        </View>
        <View style={styles.faces}>
          <FaceCrop size={56} />
          <PandaRig size={56} pose={still} />
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.background },
  content: { padding: space.lg, gap: space.lg, alignItems: 'center', paddingTop: 60 },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, justifyContent: 'center' },
  row: { flexDirection: 'row', gap: space.lg, alignItems: 'center' },
  tile: { borderRadius: 24, padding: space.sm },
  faces: { gap: space.md },
  face: { overflow: 'hidden', backgroundColor: colors.surface },
  shape: { alignItems: 'center', gap: 4, width: 84 },
  looks: { flexDirection: 'row', justifyContent: 'center' },
});
