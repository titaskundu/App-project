import { AppBlocker, type DaySummary } from '@modules/app-blocker';

import { trackedPackages } from '@/features/blocker/limits';
import { dayKey } from '@/features/economy/rules';

import { addDays, dayStart, daysUpTo } from './days';
import { loadUsage, saveUsageDay } from './db';
import { mergeReclaimed, useStats } from './store';
import { allApps, appIn, averageBefore, dayShare, daysFromWeeks, reclaimedOn, type Reclaimed } from './time';

/**
 * Brings the screen-time numbers up to date: reads Android's usage history (or, without Usage
 * access, the blocker's own counts), saves them per day, and works out the time won back.
 * Runs when Home or Stats opens and when the app comes back, at most once a minute.
 */

/** Android keeps its exact log for about ten days. */
const LOG_DAYS = 12;
const DAY_MS = 86_400_000;
const GAP_MS = 60_000;

let lastRun = 0;
let running: Promise<void> | null = null;
/** Averages Android had no history for are looked up once per app start, not every minute. */
let lookedUp = '';

export function refreshStats(force = false): Promise<void> {
  if (running) return running;
  if (!force && Date.now() - lastRun < GAP_MS && dayKey(Date.now()) === useStats.getState().day) return Promise.resolve();
  running = run()
    .catch((e) => {
      if (__DEV__) console.warn('[stats]', e);
    })
    .finally(() => {
      lastRun = Date.now();
      running = null;
    });
  return running;
}

async function run(): Promise<void> {
  const now = Date.now();
  const today = dayKey(now);
  const targets = AppBlocker.getTargets();
  const pkgs = trackedPackages(targets);
  const hasAccess = AppBlocker.hasUsageAccess();

  noteLimits(pkgs, now);
  if (hasAccess) {
    await readAverages(pkgs);
    await readLog(today);
  }

  // The blocker's own counts: the last 7 finished days and today (limited apps only).
  const counted = AppBlocker.getToday();
  const summaries: Record<string, DaySummary> = Object.fromEntries(AppBlocker.getEconomy().days.map((d) => [d.day, d]));
  summaries[counted.day] = { day: counted.day, usage: counted.usage, extra: counted.extra, targets, off: counted.off };
  for (const s of Object.values(summaries)) {
    const apps = Object.fromEntries(Object.entries(s.usage).filter(([scope]) => !scope.endsWith(':short')));
    if (Object.keys(s.targets).length > 0) saveUsageDay(s.day, apps, 'blocker'); // Never replaces exact numbers.
  }

  const { baselines, reclaimed } = useStats.getState();
  const from = addDays(today, -14);
  const usage = loadUsage(from);
  const limitedOn = (day: string) => (summaries[day] ? trackedPackages(summaries[day].targets) : pkgs);

  const finished: Record<string, Reclaimed> = {};
  const wrong: string[] = [];
  for (const day of daysUpTo(addDays(today, -1), 14)) {
    const old = reclaimed[day];
    // Older days keep their total: we no longer know which limits were set then.
    if (old && !old.est && !summaries[day]) continue;
    const r = reclaimedOn(day, limitedOn(day), baselines, usage[day], summaries[day]);
    if (!r && old?.est && summaries[day]) wrong.push(day);
    if (r && !(old && !old.est && r.est) && (old?.ms !== r.ms || old?.est !== r.est)) finished[day] = r;
  }
  const live = reclaimedOn(today, pkgs, baselines, usage[today], summaries[today], dayShare(now));
  useStats.setState((s) => ({
    hasAccess,
    day: today,
    // With blocking off nothing is counted, so today's estimate would call everything "unused".
    todayReclaimed: live?.est && !AppBlocker.isAccessibilityEnabled() ? null : live,
    ...(Object.keys(finished).length || wrong.length
      ? { reclaimed: mergeReclaimed(Object.fromEntries(Object.entries(s.reclaimed).filter(([d]) => !wrong.includes(d))), finished) }
      : {}),
    version: s.version + 1,
  }));
}

/** Remembers when each app got its first limit. Apps limited before this feature: since install. */
function noteLimits(pkgs: string[], now: number): void {
  const s = useStats.getState();
  const fresh = pkgs.filter((p) => !s.baselines[p]);
  if (s.started && fresh.length === 0) return;
  const since = s.started ? now : AppBlocker.getInstalledAt();
  useStats.setState({
    started: true,
    baselines: { ...s.baselines, ...Object.fromEntries(fresh.map((p) => [p, { since, ms: null }])) },
  });
}

/** The "before limits" averages that are still missing, plus the trend's older days (once). */
async function readAverages(pkgs: string[]): Promise<void> {
  const s = useStats.getState();
  const missing = pkgs.filter((p) => s.baselines[p]?.ms === null);
  const key = [...missing, s.phoneBefore === null ? 'phone' : ''].join('|');
  const first = s.exactThrough === null;
  if (!first && ((missing.length === 0 && s.phoneBefore !== null) || key === lookedUp)) return;
  lookedUp = key;

  const { months, weeks } = await AppBlocker.getUsageBuckets();
  const baselines = { ...s.baselines };
  for (const p of missing) baselines[p] = { ...baselines[p], ms: averageBefore(months, weeks, baselines[p].since, appIn(p)) };
  const firstLimit = Math.min(AppBlocker.getInstalledAt(), ...Object.values(baselines).map((b) => b.since));
  useStats.setState({
    baselines,
    phoneBefore: s.phoneBefore ?? averageBefore(months, weeks, firstLimit, allApps),
  });
  if (first) {
    const today = dayKey(Date.now());
    for (const [day, apps] of Object.entries(daysFromWeeks(weeks, today))) saveUsageDay(day, apps, 'average');
  }
}

/** Exact minutes per app per day from Android's log, from the last saved day on. */
async function readLog(today: string): Promise<void> {
  const { exactThrough } = useStats.getState();
  const oldest = addDays(today, -LOG_DAYS);
  const start = exactThrough && exactThrough > oldest ? exactThrough : oldest;
  // Starting two days early also catches an app that was already open at midnight, and shows
  // whether the log really covers `start` (a day that began before the log would be too short).
  const log = await AppBlocker.getUsageDays(dayStart(start) - 2 * DAY_MS);
  if (log.firstEvent === 0) return;
  for (let day = start; day <= today; day = addDays(day, 1)) {
    if (dayStart(day) >= log.firstEvent) saveUsageDay(day, log.days[day] ?? {}, 'exact');
  }
  useStats.setState({ exactThrough: today });
}
