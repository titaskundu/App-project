import { useIsFocused } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AppState } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import type { PandaMood, PandaStyle } from '../look';
import { BLINK, DOUBLE_BLINK, fidgetsFor, forStyle, GLANCE_L, GLANCE_R, MOOD_MOTION, PAT_FACE, poseBase, talkClip, WAVE } from '../motion/clips';
import type { Clip } from '../motion/sample';
import { usePosePlayer } from './PandaRig';

/** `full` = idle + fidgets + reactions; `blink` = only blinks (and face-only reactions); `none` = still. */
export type PandaMotion = 'full' | 'blink' | 'none';

const between = (min: number, max: number) => min + Math.random() * (max - min);
const pick = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)];

/** True while this screen is focused and the app is in front (the panda pauses otherwise). */
function useVisible() {
  const focused = useIsFocused();
  const [active, setActive] = useState(AppState.currentState === 'active');
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => setActive(s === 'active'));
    return () => sub.remove();
  }, []);
  return focused && active;
}

/**
 * Brings the panda to life (Phase 6c), per mood (`MOOD_MOTION`): the mood's resting pose and idle
 * loop, blinks every 3–6 s (sometimes double), glances every 6–10 s (proud), and a random fidget
 * from the mood's set, plus `pat`, `talk` and `wave` reactions (grumpy won't wave).
 * Reduced motion keeps only the blinks, and a pat just changes the face for a moment.
 * Everything pauses while the screen isn't visible. `speed` < 1 slows it all (gallery).
 */
export function usePandaMotion({
  motion = 'full',
  mood = 'proud',
  style = 'zen',
  speed = 1,
}: { motion?: PandaMotion; mood?: PandaMood; style?: PandaStyle; speed?: number } = {}) {
  const reduceMotion = useReducedMotion();
  const visible = useVisible();
  const level: PandaMotion = motion === 'full' && reduceMotion ? 'blink' : motion;
  const moves = MOOD_MOTION[mood];
  const fidgets = useMemo(() => fidgetsFor(mood, style), [mood, style]);
  const base = useMemo(() => poseBase(mood, style), [mood, style]);
  const { pose, play: playRaw } = usePosePlayer({
    idle: level === 'full' ? moves.idle : undefined,
    base,
    speed,
    running: visible && level !== 'none',
  });
  const play: typeof playRaw = useCallback((clip, opts) => playRaw(forStyle(clip, style), opts), [playRaw, style]);

  useEffect(() => {
    if (!visible || level === 'none') return;
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const every = (min: number, max: number, act: () => void) => {
      const next = () => {
        const t = setTimeout(() => {
          timers.delete(t);
          act();
          next();
        }, between(min, max) / speed);
        timers.add(t);
      };
      next();
    };
    every(3000, 6000, () => play(Math.random() < 0.2 ? DOUBLE_BLINK : BLINK));
    if (level === 'full') {
      if (moves.glances) every(6000, 10000, () => play(Math.random() < 0.5 ? GLANCE_L : GLANCE_R));
      every(moves.every[0], moves.every[1], () => play(pick(fidgets)));
    }
    return () => timers.forEach(clearTimeout);
  }, [visible, level, speed, play, moves, fidgets]);

  const react = useCallback(
    (full: Clip, reduced?: Clip) => {
      if (level === 'full') play(full, { replace: true });
      else if (level === 'blink' && reduced) play(reduced, { replace: true });
    },
    [level, play],
  );
  const pat = useCallback(() => react(moves.pat, PAT_FACE), [react, moves]);
  const wave = useCallback(() => {
    if (moves.waves) react(WAVE);
  }, [react, moves]);
  const talk = useCallback((ms: number) => react(talkClip(ms)), [react]);

  return { pose, play, pat, wave, talk, level };
}
