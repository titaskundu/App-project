import * as SQLite from 'expo-sqlite';

import type { Area, Question } from '@/features/brain/types';

import { HAD_KEEP, type BankEntry, type Band } from './bank';

/**
 * The downloaded question batches, in their own SQLite database (`questions.db`). Each cloud
 * area has a "current" batch (in use) and a "next" one (downloaded early). Also remembers the
 * cloud questions this phone has already had, so new batches skip them.
 *
 * All calls are synchronous and never throw: a broken bank just means the starter pack is used.
 * Batches are cached in memory after the first read (a few hundred small rows per area).
 */
export type Slot = 'current' | 'next';

export type Batch = { area: Area; band: Band; entries: BankEntry[]; fetchedAt: number; checkedAt: number };

let db: SQLite.SQLiteDatabase | null = null;
const cache = new Map<string, Batch | null>();
const key = (area: Area, slot: Slot) => `${area}/${slot}`;

function open(): SQLite.SQLiteDatabase {
  if (db) return db;
  db = SQLite.openDatabaseSync('questions.db');
  db.execSync(`
    CREATE TABLE IF NOT EXISTS bank_batches (
      area TEXT NOT NULL,
      slot TEXT NOT NULL,
      lo INTEGER NOT NULL,
      hi INTEGER NOT NULL,
      fetched_at INTEGER NOT NULL,
      checked_at INTEGER NOT NULL,
      PRIMARY KEY (area, slot)
    );
    CREATE TABLE IF NOT EXISTS bank_questions (
      area TEXT NOT NULL,
      slot TEXT NOT NULL,
      id TEXT NOT NULL,
      json TEXT NOT NULL,
      shown INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (area, slot, id)
    );
    CREATE TABLE IF NOT EXISTS bank_had (
      id TEXT PRIMARY KEY NOT NULL,
      ts INTEGER NOT NULL
    );
  `);
  return db;
}

export function getBatch(area: Area, slot: Slot): Batch | null {
  const k = key(area, slot);
  if (cache.has(k)) return cache.get(k) ?? null;
  let batch: Batch | null = null;
  try {
    const meta = open().getFirstSync<{ lo: number; hi: number; fetched_at: number; checked_at: number }>(
      'SELECT lo, hi, fetched_at, checked_at FROM bank_batches WHERE area = ? AND slot = ?',
      [area, slot]
    );
    if (meta) {
      const rows = open().getAllSync<{ json: string; shown: number }>(
        'SELECT json, shown FROM bank_questions WHERE area = ? AND slot = ?',
        [area, slot]
      );
      batch = {
        area,
        band: { lo: meta.lo, hi: meta.hi } as Band,
        entries: rows.map((r) => ({ q: JSON.parse(r.json) as Question, shown: r.shown })),
        fetchedAt: meta.fetched_at,
        checkedAt: meta.checked_at,
      };
    }
  } catch {
    batch = null;
  }
  cache.set(k, batch);
  return batch;
}

export function saveBatch(area: Area, slot: Slot, band: Band, questions: Question[], now = Date.now()): void {
  try {
    const d = open();
    d.withTransactionSync(() => {
      d.runSync('DELETE FROM bank_questions WHERE area = ? AND slot = ?', [area, slot]);
      d.runSync(
        'INSERT OR REPLACE INTO bank_batches (area, slot, lo, hi, fetched_at, checked_at) VALUES (?, ?, ?, ?, ?, ?)',
        [area, slot, band.lo, band.hi, now, now]
      );
      for (const q of questions) {
        d.runSync('INSERT OR REPLACE INTO bank_questions (area, slot, id, json, shown) VALUES (?, ?, ?, ?, 0)', [
          area,
          slot,
          q.id,
          JSON.stringify(q),
        ]);
      }
    });
  } catch {
    // ignore: the old batch (or the starter pack) keeps working
  }
  cache.delete(key(area, slot));
}

/** The next batch becomes the current one. */
export function promote(area: Area): void {
  try {
    const d = open();
    d.withTransactionSync(() => {
      d.runSync("DELETE FROM bank_questions WHERE area = ? AND slot = 'current'", [area]);
      d.runSync("DELETE FROM bank_batches WHERE area = ? AND slot = 'current'", [area]);
      d.runSync("UPDATE bank_questions SET slot = 'current', shown = 0 WHERE area = ? AND slot = 'next'", [area]);
      d.runSync("UPDATE bank_batches SET slot = 'current' WHERE area = ? AND slot = 'next'", [area]);
    });
  } catch {
    // ignore
  }
  cache.delete(key(area, 'current'));
  cache.delete(key(area, 'next'));
}

/** A cloud question was shown: count it in the current batch and remember it was had. */
export function noteShown(area: Area, id: string, now = Date.now()): void {
  const batch = cache.get(key(area, 'current'));
  const entry = batch?.entries.find((e) => e.q.id === id);
  if (entry) entry.shown += 1;
  try {
    const d = open();
    const res = d.runSync("UPDATE bank_questions SET shown = shown + 1 WHERE area = ? AND slot = 'current' AND id = ?", [
      area,
      id,
    ]);
    if (res.changes > 0 || entry) d.runSync('INSERT OR REPLACE INTO bank_had (id, ts) VALUES (?, ?)', [id, now]);
  } catch {
    // ignore
  }
}

/** Ids of cloud questions already had (newest first), for the next download to skip. */
export function hadIds(limit = HAD_KEEP): string[] {
  try {
    const d = open();
    d.runSync('DELETE FROM bank_had WHERE id NOT IN (SELECT id FROM bank_had ORDER BY ts DESC LIMIT ?)', [limit]);
    return d.getAllSync<{ id: string }>('SELECT id FROM bank_had ORDER BY ts DESC LIMIT ?', [limit]).map((r) => r.id);
  } catch {
    return [];
  }
}

/** Removes questions from every batch (reported here, or retired in the cloud). */
export function dropQuestions(ids: string[]): void {
  if (!ids.length) return;
  try {
    open().runSync(`DELETE FROM bank_questions WHERE id IN (${ids.map(() => '?').join(',')})`, ids);
  } catch {
    // ignore
  }
  cache.clear();
}

/** Marks a batch as checked against the cloud for retired questions. */
export function markChecked(area: Area, slot: Slot, now = Date.now()): void {
  try {
    open().runSync('UPDATE bank_batches SET checked_at = ? WHERE area = ? AND slot = ?', [now, area, slot]);
  } catch {
    // ignore
  }
  const b = cache.get(key(area, slot));
  if (b) b.checkedAt = now;
}

/** Deletes every batch and the "already had" list (sign-out / delete account). */
export function clearBank(): void {
  try {
    open().execSync('DELETE FROM bank_questions; DELETE FROM bank_batches; DELETE FROM bank_had;');
  } catch {
    // ignore
  }
  cache.clear();
}
