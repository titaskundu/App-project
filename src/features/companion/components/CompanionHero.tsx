import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Panda } from '@/features/panda/components/Panda';
import { colors, radius, space } from '@/theme/tokens';

/** Size of the mascot's box. Its feet and floor shadow sit just above the bottom edge. */
export const MASCOT_SIZE = 200;

type Props = {
  /** What the companion says (state-driven, see Home's useCompanionLine). */
  text: string;
  /** Bubble outline color: brand for normal, warn/danger when an app is near/over its limit. */
  color: string;
  /** Wave hello when the screen opens (Welcome; only for the default panda). */
  greet?: boolean;
  /**
   * The mascot itself. Defaults to a plain, happy zen panda (signed-out and setup screens); Home
   * passes the user's own panda (look from feeding, outfits, tap reactions).
   */
  mascot?: ReactNode;
};

/**
 * Home's hero: the companion on a spotlight "stage" and a speech bubble underneath. The panda brings
 * its own floor shadow, breathing and talking. Flat shapes only (no blurry shadows), per the design rules.
 */
export function CompanionHero({ text, color, greet = false, mascot }: Props) {
  return (
    <View style={styles.wrap}>
      <View style={styles.stage}>
        <View style={styles.spotlight} />
        {mascot ?? (
          <Panda
            size={MASCOT_SIZE}
            look={DEFAULT_LOOK}
            worn={NO_OUTFITS}
            cue={greet ? HELLO : null}
            say={{ text, id: text }}
          />
        )}
      </View>

      <View style={styles.bubbleWrap}>
        <View style={[styles.tail, { borderBottomColor: color }]} />
        <View style={[styles.bubble, { borderColor: color }]}>
          <AppText variant="bodyLg" center>
            {text}
          </AppText>
        </View>
      </View>
    </View>
  );
}

const DEFAULT_LOOK = { style: 'zen', mood: 'proud' } as const;
const NO_OUTFITS = { head: null, face: null, neck: null };
const HELLO = { act: 'wave', id: 'hello' } as const;

const STAGE = MASCOT_SIZE + 8;

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: 0 },
  stage: { width: '100%', height: STAGE, alignItems: 'center', justifyContent: 'flex-end' },
  // A soft disc behind the mascot, like a spotlight.
  spotlight: {
    position: 'absolute',
    top: 0,
    width: STAGE,
    height: STAGE,
    borderRadius: STAGE / 2,
    backgroundColor: colors.primarySoft,
  },
  bubbleWrap: { alignSelf: 'stretch', alignItems: 'center' },
  // Little triangle pointing up at the mascot.
  tail: {
    width: 0,
    height: 0,
    borderLeftWidth: 10,
    borderRightWidth: 10,
    borderBottomWidth: 12,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
  },
  bubble: {
    alignSelf: 'stretch',
    // Room for two lines, so the page doesn't jump when the line changes (e.g. after a tap).
    minHeight: 2 * 26 + 2 * space.md + 7,
    justifyContent: 'center',
    paddingVertical: space.md,
    paddingHorizontal: space.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 2,
    borderBottomWidth: 5,
  },
});
