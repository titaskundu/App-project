import * as SQLite from 'expo-sqlite';

import { statRow, type AnswerStat, type FarmStat, type SetStat } from './rows';
import type { Usage, UsageQuality } from './time';

/**
 * `stats.db`: what the Stats tab draws from. Answers, exercise sets and earned Bamboo keep the id
 * of their uploaded row (so the account's history can be added without doubles); `usage` holds
 * minutes per app per day and never leaves the phone. All calls are synchronous and never throw.
 */
let db: SQLite.SQLiteDatabase | null = null;

function open(): SQLite.SQLiteDatabase {
  if (db) return db;
  db = SQLite.openDatabaseSync('stats.db');
  db.execSync(`
    CREATE TABLE IF NOT EXISTS answers (
      id TEXT PRIMARY KEY NOT NULL, ts INTEGER NOT NULL, mode TEXT NOT NULL, area TEXT NOT NULL,
      subskill TEXT NOT NULL, difficulty INTEGER NOT NULL, correct INTEGER NOT NULL, ms INTEGER NOT NULL, fast INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sets (
      id TEXT PRIMARY KEY NOT NULL, ts INTEGER NOT NULL, exercise TEXT NOT NULL, reps INTEGER NOT NULL, full INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS farm (
      id TEXT PRIMARY KEY NOT NULL, ts INTEGER NOT NULL, day TEXT NOT NULL, kind TEXT NOT NULL, amount INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS usage_days (day TEXT PRIMARY KEY NOT NULL, quality TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS usage (
      day TEXT NOT NULL, pkg TEXT NOT NULL, ms INTEGER NOT NULL, PRIMARY KEY (day, pkg)
    ) WITHOUT ROWID;
  `);
  return db;
}

function read<T>(fallback: T, fn: (d: SQLite.SQLiteDatabase) => T): T {
  try {
    return fn(open());
  } catch {
    return fallback;
  }
}

/** Adds uploaded-style rows (see rows.ts); ones already known are skipped. Returns false on failure. */
export function addRows(table: string, payloads: Record<string, unknown>[]): boolean {
  return read(false, (d) => {
    d.withTransactionSync(() => {
      for (const p of payloads) {
        const s = statRow(table, p);
        if (s?.type === 'answer') {
          const r = s.row;
          d.runSync('INSERT OR IGNORE INTO answers (id, ts, mode, area, subskill, difficulty, correct, ms, fast) VALUES (?,?,?,?,?,?,?,?,?)', [
            r.id, r.ts, r.mode, r.area, r.subskill, r.difficulty, r.correct ? 1 : 0, Math.round(r.ms), r.fast ? 1 : 0,
          ]);
        } else if (s?.type === 'set') {
          const r = s.row;
          d.runSync('INSERT OR IGNORE INTO sets (id, ts, exercise, reps, full) VALUES (?,?,?,?,?)', [r.id, r.ts, r.exercise, r.reps, r.full]);
        } else if (s?.type === 'farm') {
          const r = s.row;
          d.runSync('INSERT OR IGNORE INTO farm (id, ts, day, kind, amount) VALUES (?,?,?,?,?)', [r.id, r.ts, r.day, r.kind, r.amount]);
        }
      }
    });
    return true;
  });
}

export function loadAnswers(): AnswerStat[] {
  type Row = Omit<AnswerStat, 'correct' | 'fast'> & { correct: number; fast: number };
  return read<AnswerStat[]>([], (d) =>
    d.getAllSync<Row>('SELECT * FROM answers ORDER BY ts').map((r) => ({ ...r, correct: r.correct === 1, fast: r.fast === 1 }))
  );
}

/** When the oldest known answer was given (ms), or null. */
export function firstAnswerAt(): number | null {
  return read<number | null>(null, (d) => d.getFirstSync<{ ts: number | null }>('SELECT MIN(ts) AS ts FROM answers')?.ts ?? null);
}

export function loadSets(): SetStat[] {
  return read<SetStat[]>([], (d) => d.getAllSync<SetStat>('SELECT * FROM sets ORDER BY ts'));
}

export function loadFarm(fromDay: string): FarmStat[] {
  return read<FarmStat[]>([], (d) => d.getAllSync<FarmStat>('SELECT * FROM farm WHERE day >= ? ORDER BY ts', [fromDay]));
}

const RANK: Record<UsageQuality, number> = { average: 0, blocker: 1, exact: 2 };

/** Replaces one day's minutes per app, unless better numbers are already saved for that day. */
export function saveUsageDay(day: string, apps: Record<string, number>, quality: UsageQuality): void {
  read(undefined, (d) => {
    const old = d.getFirstSync<{ quality: UsageQuality }>('SELECT quality FROM usage_days WHERE day = ?', [day])?.quality;
    if (old && RANK[old] > RANK[quality]) return undefined;
    d.withTransactionSync(() => {
      d.runSync('DELETE FROM usage WHERE day = ?', [day]);
      d.runSync('INSERT OR REPLACE INTO usage_days (day, quality) VALUES (?, ?)', [day, quality]);
      for (const [pkg, ms] of Object.entries(apps)) {
        if (ms >= 1000) d.runSync('INSERT INTO usage (day, pkg, ms) VALUES (?, ?, ?)', [day, pkg, Math.round(ms)]);
      }
    });
    return undefined;
  });
}

export function loadUsage(fromDay: string): Usage {
  return read<Usage>({}, (d) => {
    const out: Usage = {};
    for (const r of d.getAllSync<{ day: string; quality: UsageQuality }>('SELECT day, quality FROM usage_days WHERE day >= ?', [fromDay])) {
      out[r.day] = { apps: {}, quality: r.quality };
    }
    for (const r of d.getAllSync<{ day: string; pkg: string; ms: number }>('SELECT day, pkg, ms FROM usage WHERE day >= ?', [fromDay])) {
      if (out[r.day]) out[r.day].apps[r.pkg] = r.ms;
    }
    return out;
  });
}

/** Forget everything (sign-out, delete account). App use comes back from Android's own history. */
export function clearStatsDb(): void {
  read(undefined, (d) => {
    d.execSync('DELETE FROM answers; DELETE FROM sets; DELETE FROM farm; DELETE FROM usage_days; DELETE FROM usage;');
    return undefined;
  });
}
