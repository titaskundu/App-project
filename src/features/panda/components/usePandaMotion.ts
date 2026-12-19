import { useIsFocused } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import type { PandaMood, PandaStyle } from '../look';
import {
  BLINK,
  CHEER,
  CHEER_FACE,
  DOUBLE_BLINK,
  fidgetsFor,
  forStyle,
  GLANCE_L,
  GLANCE_R,
  MOOD_CHANGE,
  MOOD_MOTION,
  PAT_FACE,
  poseBase,
  STAR_EYES,
  STAR_FACE,
  talkClip,
  WAVE,
} from '../motion/clips';
import type { Clip } from '../motion/sample';
import { usePosePlayer } from './PandaRig';

/** `full` = idle + fidgets + reactions; `blink` = only blinks (and face-only reactions); `none` = still. */
export type PandaMotion = 'full' | 'blink' | 'none';

/**
 * Something the panda does once when its screen shows it (and again when `id` changes): a wave hello
 * or a celebration.
 */
export type PandaCue = { act: 'wave' | 'cheer' | 'starEyes'; id: string };
/** A speech bubble's text: the panda's mouth moves when it appears (once per `id`). */
export type PandaSpeech = { text: string; id: string };

/** Lets the screen finish sliding in before a cue plays, and before the first words. */
const CUE_DELAY = 350;
const SAY_DELAY = 500;
/** How long the mouth moves for a line. */
const talkMs = (text: string) => Math.min(2200, Math.max(700, text.length * 28));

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
 * from the mood's set, plus `pat`, `talk` and `wave` reactions and the `cheer` and `starEyes`
 * celebrations (grumpy won't wave or celebrate: its arms are crossed).
 *
 * When `mood` changes, the panda acts it out once its screen is visible, `moodDelay` ms later:
 * draw it in the returned `mood`, which switches part way through that animation.
 * `cue` (a wave or celebration) and `say` (a speech bubble) play once each, waiting for whatever
 * is playing to finish.
 * Reduced motion keeps only the blinks, and a pat just changes the face for a moment.
 * Everything pauses while the screen isn't visible. `speed` < 1 slows it all (gallery).
 */
export function usePandaMotion({
  motion = 'full',
  mood = 'proud',
  style = 'zen',
  speed = 1,
  moodDelay = 1500,
  cue,
  say,
}: {
  motion?: PandaMotion;
  mood?: PandaMood;
  style?: PandaStyle;
  speed?: number;
  moodDelay?: number;
  cue?: PandaCue | null;
  say?: PandaSpeech | null;
} = {}) {
  const reduceMotion = useReducedMotion();
  const visible = useVisible();
  const level: PandaMotion = motion === 'full' && reduceMotion ? 'blink' : motion;
  // the mood being drawn: trails `mood` until the change has been acted out
  const [acted, setActed] = useState(mood);
  const shown = level === 'full' ? acted : mood;
  const moves = MOOD_MOTION[shown];
  const fidgets = useMemo(() => fidgetsFor(shown, style), [shown, style]);
  const base = useMemo(() => poseBase(shown, style), [shown, style]);
  const { pose, play: playRaw } = usePosePlayer({
    idle: level === 'full' ? moves.idle : undefined,
    base,
    speed,
    running: visible && level !== 'none',
  });
  const play: typeof playRaw = useCallback((clip, opts) => playRaw(forStyle(clip, style), opts), [playRaw, style]);

  // While a reaction, celebration or mood change plays, glances and fidgets wait their turn.
  const busyUntil = useRef(0);
  const perform = useCallback(
    (clip: Clip) => {
      busyUntil.current = Date.now() + clip.ms / speed;
      play(clip, { replace: true });
    },
    [play, speed],
  );
  /** Runs `act` after `delay` ms, or once the panda has finished what it's doing. Returns a cancel. */
  const whenFree = useCallback((delay: number, act: () => void) => {
    let timer: ReturnType<typeof setTimeout>;
    const wait = (ms: number) => {
      timer = setTimeout(() => {
        const left = busyUntil.current - Date.now();
        if (left > 0) wait(left + 50);
        else act();
      }, ms);
    };
    wait(delay);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!visible || level !== 'full' || mood === acted) return;
    let swap: ReturnType<typeof setTimeout> | undefined;
    const cancel = whenFree(moodDelay, () => {
      const { clip, swapAt } = MOOD_CHANGE[mood];
      perform(clip);
      swap = setTimeout(() => setActed(mood), swapAt / speed);
    });
    return () => {
      cancel();
      clearTimeout(swap);
    };
  }, [visible, level, mood, acted, perform, whenFree, speed, moodDelay]);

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
    const idly = (clip: Clip) => {
      if (Date.now() >= busyUntil.current) play(clip);
    };
    every(3000, 6000, () => idly(Math.random() < 0.2 ? DOUBLE_BLINK : BLINK));
    if (level === 'full') {
      if (moves.glances) every(6000, 10000, () => idly(Math.random() < 0.5 ? GLANCE_L : GLANCE_R));
      every(moves.every[0], moves.every[1], () => idly(pick(fidgets)));
    }
    return () => timers.forEach(clearTimeout);
  }, [visible, level, speed, play, moves, fidgets]);

  const react = useCallback(
    (full: Clip, reduced?: Clip) => {
      if (level === 'full') perform(full);
      else if (level === 'blink' && reduced) perform(reduced);
    },
    [level, perform],
  );
  const pat = useCallback(() => react(moves.pat, PAT_FACE), [react, moves]);
  const wave = useCallback(() => {
    if (moves.waves) react(WAVE);
  }, [react, moves]);
  const talk = useCallback((ms: number) => react(talkClip(ms)), [react]);

  const cheer = useCallback(() => {
    if (moves.celebrates) react(CHEER, CHEER_FACE);
  }, [react, moves]);
  const starEyes = useCallback(() => {
    if (moves.celebrates) react(STAR_EYES, STAR_FACE);
  }, [react, moves]);

  // Cues and speech: once per id, and only while the screen shows.
  const done = useRef(new Set<string>());
  const cueAct = cue?.act;
  const cueId = cue?.id;
  useEffect(() => {
    if (!visible || !cueAct || !cueId || done.current.has(cueId)) return;
    return whenFree(CUE_DELAY, () => {
      done.current.add(cueId);
      ({ wave, cheer, starEyes })[cueAct]();
    });
  }, [visible, cueAct, cueId, whenFree, wave, cheer, starEyes]);
  const sayId = say?.id;
  const sayText = say?.text;
  useEffect(() => {
    if (!visible || !sayId || !sayText || done.current.has(sayId)) return;
    return whenFree(SAY_DELAY, () => {
      done.current.add(sayId);
      talk(talkMs(sayText));
    });
  }, [visible, sayId, sayText, whenFree, talk]);

  return { pose, mood: shown, play, pat, wave, talk, cheer, starEyes, level };
}
