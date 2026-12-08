import Storage from 'expo-sqlite/kv-store';
import { AppState } from 'react-native';

import { AppBlocker } from '@modules/app-blocker';

import { START_RATING } from '@/features/brain/rating';
import { useBrain } from '@/features/brain/store';
import type { Area, Question } from '@/features/brain/types';
import { supabase } from '@/features/sync/supabase';
import { hasSession, isAccountReady, onAccountReady } from '@/features/sync/sync';

import { BATCH_SIZE, bandFor, fitsBand, isBankArea, rowToQuestion, shouldPromote, type BankArea } from './bank';
import { dropQuestions, getBatch, hadIds, markChecked, promote, saveBatch } from './bankDb';

/**
 * Downloads from Supabase, in the background: question batches for the player's cloud areas,
 * and the latest Reels/Shorts detection rules (kept after sign-out, since blocking keeps running). Never awaited by a toll or a screen; any failure
 * just means trying again later. Only runs for a signed-in, ready account.
 */
const RECHECK_MS = 24 * 60 * 60 * 1000;
const FOREGROUND_GAP_MS = 10 * 60 * 1000;
const RULES_KEY = 'mms-remote-rules';

let running = false;
let lastForegroundRun = 0;

function ratingOf(area: Area): number {
  const { ratings } = useBrain.getState();
  return ratings[area] ?? START_RATING;
}

async function fetchBatch(area: BankArea, rating: number, exclude: string[]): Promise<Question[] | null> {
  if (!supabase) return null;
  const band = bandFor(rating);
  const { data, error } = await supabase.rpc('question_batch', {
    p_area: area,
    p_lo: band.lo,
    p_hi: band.hi,
    p_size: BATCH_SIZE,
    p_exclude: exclude,
  });
  if (error || !Array.isArray(data)) return null;
  return (data as Record<string, unknown>[]).map(rowToQuestion).filter((q): q is Question => q !== null);
}

/** Drops questions that were retired in the cloud (checked once a day per batch). */
async function dropRetired(area: BankArea): Promise<void> {
  if (!supabase) return;
  for (const slot of ['current', 'next'] as const) {
    const batch = getBatch(area, slot);
    if (!batch || Date.now() - batch.checkedAt < RECHECK_MS) continue;
    const ids = batch.entries.map((e) => e.q.id);
    const { data, error } = await supabase.rpc('live_question_ids', { p_ids: ids });
    if (error || !Array.isArray(data)) continue;
    const live = new Set((data as unknown[]).map(String));
    dropQuestions(ids.filter((id) => !live.has(id)));
    markChecked(area, slot);
  }
}

async function refreshArea(area: BankArea): Promise<void> {
  const rating = ratingOf(area);
  const band = bandFor(rating);
  await dropRetired(area);

  if (shouldPromote(getBatch(area, 'current'), getBatch(area, 'next'), rating)) promote(area);

  const current = getBatch(area, 'current');
  if (!current || current.entries.length === 0) {
    const qs = await fetchBatch(area, rating, hadIds());
    if (qs?.length) saveBatch(area, 'current', band, qs);
    return; // the next batch is fetched on a later run
  }

  const next = getBatch(area, 'next');
  if (!next || next.entries.length === 0 || !fitsBand(rating, next.band)) {
    const exclude = [...new Set([...current.entries.map((e) => e.q.id), ...hadIds()])];
    const qs = await fetchBatch(area, rating, exclude);
    if (qs?.length) saveBatch(area, 'next', band, qs);
  }
}

/** Keeps a current and a next batch on the phone for each picked cloud area. */
export async function refreshQuestionBanks(): Promise<void> {
  if (!supabase || running || !isAccountReady() || !(await hasSession())) return;
  running = true;
  try {
    for (const area of useBrain.getState().areas) if (isBankArea(area)) await refreshArea(area);
  } catch {
    // try again later
  } finally {
    running = false;
  }
}

/** Downloads the Reels/Shorts rules and hands them to the blocker when they changed. */
export async function refreshRemoteRules(): Promise<void> {
  if (!supabase || !isAccountReady() || !(await hasSession())) return;
  try {
    const { data, error } = await supabase.from('short_form_rules').select('pkg, rule').eq('enabled', true).order('pkg');
    if (error || !Array.isArray(data)) return;
    const rules = data.map((r) => ({ ...(r.rule as Record<string, unknown>), pkg: r.pkg as string }));
    const json = JSON.stringify(rules);
    if (Storage.getItemSync(RULES_KEY) === json) return;
    AppBlocker.setRemoteRules(rules);
    Storage.setItemSync(RULES_KEY, json);
  } catch {
    // try again later
  }
}

function refreshAll(): void {
  lastForegroundRun = Date.now();
  void refreshQuestionBanks();
  void refreshRemoteRules();
}

let started = false;

/** Starts background downloads once (from the root layout): on sign-in and when the app opens. */
export function startContentRefresh(): void {
  if (started) return;
  started = true;
  onAccountReady(refreshAll);
  AppState.addEventListener('change', (s) => {
    if (s === 'active' && Date.now() - lastForegroundRun > FOREGROUND_GAP_MS) refreshAll();
  });
}
