import { describe, expect, it } from '@jest/globals';

import { brainLine, muscleLine, timeLine } from '../coach';
import { addDays, dayStart, daysUpTo, formatHm, longDay, mondayOf, weekDays, weekdayIndex } from '../days';
import { isEmptyRecap, recapWeek, weekRecap } from '../recap';
import { farmByDay, shade, statRow, type AnswerStat, type SetStat } from '../rows';
import { brainCorners, brainSummary, brainWeb, muscleSummary, muscleWeb, perWeek, ratingsAt, topicScores } from '../skills';
import {
  appIn,
  averageBefore,
  daysFromWeeks,
  dayShare,
  recentAverage,
  reclaimedOn,
  topApps,
  trend,
  weekAgainstWeek,
  weekReclaimed,
  worth,
  type Bucket,
  type Usage,
} from '../time';

const MIN = 60_000;
const HOUR = 60 * MIN;
const IG = 'com.instagram.android';
const YT = 'com.google.android.youtube';
const TODAY = '2026-12-16'; // a Wednesday
const at = (day: string, h = 12) => dayStart(day) + h * HOUR;
const WEEK = weekDays('2026-12-14');

describe('days', () => {
  it('counts over month ends and daylight-saving changes', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-29', 1)).toBe('2026-03-30');
    expect(daysUpTo('2026-10-27', 4)).toEqual(['2026-10-24', '2026-10-25', '2026-10-26', '2026-10-27']);
  });
  it('weeks run Monday to Sunday', () => {
    expect(mondayOf(TODAY)).toBe('2026-12-14');
    expect(mondayOf('2026-12-20')).toBe('2026-12-14');
    expect(WEEK[6]).toBe('2026-12-20');
    expect(weekdayIndex('2026-12-20')).toBe(6);
    expect(longDay(TODAY)).toBe('Wed, 16 Dec');
  });
  it('formats screen time', () => {
    expect(formatHm(0)).toBe('0m');
    expect(formatHm(59.6 * MIN)).toBe('1h 00m');
    expect(formatHm(125 * MIN)).toBe('2h 05m');
  });
});

const bucket = (from: string, to: string, apps: Record<string, number>): Bucket => ({ start: dayStart(from), end: dayStart(to), apps });

describe('the average before limits', () => {
  const months = [
    bucket('2026-07-01', '2026-07-31', { [IG]: 300 * HOUR }),
    bucket('2026-08-01', '2026-08-31', { [IG]: 30 * HOUR }),
    bucket('2026-09-01', '2026-10-01', { [IG]: 60 * HOUR }),
    bucket('2026-10-01', '2026-10-31', { [IG]: 90 * HOUR, [YT]: 30 * HOUR }),
    bucket('2026-10-31', '2026-11-30', { [IG]: 5 * HOUR }),
  ];
  const since = dayStart('2026-11-01');
  const hours = (ms: number | null) => (ms ?? 0) / HOUR;
  it('uses the newest three months before the limit', () => {
    expect(hours(averageBefore(months, [], since, appIn(IG)))).toBeCloseTo(2, 1);
  });
  it('accepts a month that only just overlaps the limit, but not more', () => {
    const one = [bucket('2026-10-12', '2026-11-11', { [IG]: 30 * HOUR })];
    expect(averageBefore(one, [], dayStart('2026-11-08'), appIn(IG))).not.toBeNull();
    expect(averageBefore(one, [], since, appIn(IG))).toBeNull();
  });
  it('skips months before the app was installed, and falls back to weeks', () => {
    expect(hours(averageBefore(months, [], since, appIn(YT)))).toBeCloseTo(1, 1);
    const weeks = [bucket('2026-10-13', '2026-10-20', { tok: 7 * HOUR })];
    expect(hours(averageBefore(months, weeks, since, appIn('tok')))).toBeCloseTo(1, 1);
    expect(averageBefore(months, weeks, since, appIn('never'))).toBeNull();
  });
});

describe('time won back', () => {
  const base = { [IG]: { since: dayStart('2026-11-08'), ms: 2 * HOUR }, [YT]: { since: dayStart('2026-12-10'), ms: HOUR } };
  const exact = (apps: Record<string, number>) => ({ quality: 'exact' as const, apps });
  it('is old average minus use, and more use counts as minus', () => {
    expect(reclaimedOn('2026-12-15', [IG, YT], base, exact({ [IG]: 30 * MIN, [YT]: 90 * MIN }), undefined)).toEqual({ ms: HOUR, est: false });
    expect(reclaimedOn('2026-12-15', [IG], base, exact({ [IG]: 3 * HOUR }), undefined)?.ms).toBe(-HOUR);
  });
  it('leaves out apps that had no limit yet that day', () => {
    expect(reclaimedOn('2026-12-09', [IG, YT], base, exact({ [IG]: HOUR, [YT]: 5 * HOUR }), undefined)?.ms).toBe(HOUR);
  });
  it('counts only the part of today that has passed', () => {
    expect(dayShare(at(TODAY, 6))).toBe(0);
    expect(dayShare(at(TODAY, 15.5))).toBe(0.5);
    expect(reclaimedOn(TODAY, [IG], base, exact({ [IG]: 15 * MIN }), undefined, 0.5)?.ms).toBe(45 * MIN);
  });
  it('without history: unused minutes, once per app, marked as an estimate', () => {
    const summary = {
      day: '2026-12-15',
      usage: { [IG]: 10 * MIN, [`${IG}:short`]: 0 },
      extra: {},
      targets: { [IG]: 30, [`${IG}:short`]: 15 },
    };
    expect(reclaimedOn('2026-12-15', [IG], {}, { quality: 'blocker', apps: {} }, summary)).toEqual({ ms: 20 * MIN, est: true });
    expect(reclaimedOn('2026-12-15', [], {}, undefined, undefined)).toBeNull();
    // Nothing counted at all: blocking was off, so there's nothing to estimate from.
    expect(reclaimedOn('2026-12-15', [IG], {}, undefined, { ...summary, usage: {} })).toBeNull();
    // Counted, but blocking was off most of the day: no estimate either.
    expect(reclaimedOn('2026-12-15', [IG], {}, undefined, { ...summary, off: 13 * HOUR })).toBeNull();
    expect(reclaimedOn('2026-12-15', [IG], {}, undefined, { ...summary, off: 10 * MIN })?.ms).toBe(10 * MIN);
  });
  it('a week adds up and never goes below zero', () => {
    const days = {
      '2026-12-13': { ms: 9 * HOUR, est: false },
      '2026-12-14': { ms: -HOUR, est: false },
      '2026-12-15': { ms: 3 * HOUR, est: true },
    };
    expect(weekReclaimed('2026-12-14', days)).toEqual({ ms: 2 * HOUR, est: true, days: 2 });
    expect(weekReclaimed('2026-12-14', { '2026-12-14': { ms: -HOUR, est: false } }).ms).toBe(0);
  });
  it('says what the time is worth, with at most 6 of something', () => {
    expect(worth(2 * MIN, TODAY)).toBeNull();
    for (const min of [4, 20, 61, 200, 700, 1500]) {
      for (const day of WEEK) {
        const text = worth(min * MIN, day);
        expect(text).not.toBeNull();
        const n = Number(/\d+/.exec(text ?? '')?.[0] ?? 1);
        expect(n).toBeGreaterThanOrEqual(1);
        expect(n).toBeLessThanOrEqual(6);
      }
    }
    expect(worth(6000 * MIN, TODAY)).toBe("That's 20 whole books.");
  });
});

describe('screen-time graphs', () => {
  const usage: Usage = {
    '2026-12-08': { quality: 'exact', apps: { [IG]: HOUR, maps: HOUR } },
    '2026-12-14': { quality: 'exact', apps: { [IG]: 2 * HOUR, maps: 3 * HOUR } },
    '2026-12-15': { quality: 'blocker', apps: { [IG]: 4 * HOUR } },
    [TODAY]: { quality: 'exact', apps: { [IG]: 9 * HOUR } },
  };
  it('puts this week next to last week; days to come are empty', () => {
    const w = weekAgainstWeek(TODAY, usage, [IG]);
    expect(w.map((d) => d.now)).toEqual([2 * HOUR, 4 * HOUR, 9 * HOUR, null, null, null, null]);
    expect(w[1].before).toBe(HOUR);
    expect(w[0].before).toBeNull();
  });
  it('whole-phone numbers leave out days with only the blocker counts', () => {
    expect(trend(TODAY, 3, usage, 'all').map((d) => d.ms)).toEqual([5 * HOUR, null, 9 * HOUR]);
    expect(topApps(TODAY, { ...usage, '2026-12-13': { quality: 'exact', apps: { maps: HOUR } } }, 5)).toEqual(['maps', IG]);
  });
  it('averages finished days only', () => {
    expect(recentAverage('2026-12-16', { '2026-12-14': usage['2026-12-14'], '2026-12-15': usage['2026-12-15'], [TODAY]: usage[TODAY] }, [IG])).toBe(3 * HOUR);
    expect(recentAverage(TODAY, {}, [IG])).toBeNull();
  });
  it('fills older days from weekly averages', () => {
    const d = daysFromWeeks([bucket('2026-11-30', '2026-12-07', { [IG]: 7 * HOUR })], '2026-12-05');
    expect(Object.keys(d)).toEqual(['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04']);
    expect(d['2026-12-01'][IG]).toBe(HOUR);
  });
});

describe('rows from uploads', () => {
  const ts = '2026-12-15T10:00:00.000Z';
  it('keeps earned Bamboo and gives the midnight bonus to its own day', () => {
    const base = { id: 'a', ts, brain: 0, muscle: 0, neutral: 6 };
    expect(statRow('bamboo_events', { ...base, source: 'midnight', detail: { day: '2026-12-14' } })).toEqual({
      type: 'farm',
      row: { id: 'a', ts: Date.parse(ts), day: '2026-12-14', kind: 'midnight', amount: 6 },
    });
    for (const source of ['feed', 'gems', 'shop', 'migration', 'limit_change']) {
      expect(statRow('bamboo_events', { ...base, source })).toBeNull();
    }
  });
  it('reads sets and answers, and drops broken or unrelated rows', () => {
    const set = { id: 's', ts, kind: 'muscle', detail: { exercise: 'squat', reps: 5, fullReps: 9 } };
    expect(statRow('toll_events', set)).toEqual({ type: 'set', row: { id: 's', ts: Date.parse(ts), exercise: 'squat', reps: 5, full: 5 } });
    expect(statRow('toll_events', { ...set, kind: 'brain' })).toBeNull();
    expect(statRow('answers', { id: 'x', ts, area: 'math' })).toBeNull();
    expect(statRow('question_reports', { id: 'x', ts })).toBeNull();
    expect(statRow('answers', { id: 'x', ts: 'never', area: 'math', subskill: 'a', ms: 1, difficulty: 1 })).toBeNull();
  });
  it('adds up days and shades them', () => {
    const d = farmByDay([
      { day: TODAY, kind: 'brain', amount: 20 },
      { day: TODAY, kind: 'idle', amount: 12 },
    ]);
    expect(d[TODAY]).toEqual({ brain: 20, muscle: 0, idle: 12, midnight: 0, total: 32 });
    expect([0, 1, 14, 15, 29, 30, 59, 60, 500].map(shade)).toEqual([0, 1, 1, 2, 2, 3, 3, 4, 4]);
  });
});

let nextId = 0;
const answer = (day: string, area: string, subskill: string, correct: boolean): AnswerStat => ({
  id: `a${nextId++}`,
  ts: at(day),
  mode: 'practice',
  area,
  subskill,
  difficulty: 2,
  correct,
  ms: 5000,
  fast: false,
});
const many = (n: number, fn: (i: number) => AnswerStat) => Array.from({ length: n }, (_, i) => fn(i));

describe('brain web', () => {
  const answers = [
    ...many(4, () => answer('2026-11-01', 'math', 'addition', true)),
    ...many(8, (i) => answer('2026-12-10', 'math', 'addition', i < 6)),
    ...many(2, () => answer('2026-12-12', 'words', 'synonyms', false)),
  ];
  it('has one corner per picked area, or topics when fewer than 3 are picked', () => {
    expect(brainCorners(['math', 'logic', 'words'], {}, answers, null).map((c) => c.key)).toEqual(['math', 'logic', 'words']);
    expect(brainCorners(['math'], { 'math/fractions': 1000 }, answers, null).map((c) => c.key)).toEqual(['math/addition', 'math/fractions']);
    expect(brainCorners(['math', 'logic', 'words'], {}, answers, 'words').map((c) => c.label)).toEqual(['Synonyms']);
  });
  it('practice: the most practiced is full, both periods on one scale', () => {
    const corners = brainCorners(['math', 'logic', 'words'], {}, answers, null);
    const web = brainWeb(corners, 'practice', {}, answers, TODAY);
    expect(web.map((p) => p.now)).toEqual([1, 0, 0.25]);
    expect(web.map((p) => p.before)).toEqual([0.5, 0, 0]);
    expect(web[0].text).toBe('8 questions');
  });
  it('level: now from the ratings, before by replaying old answers', () => {
    const old = ratingsAt(answers, dayStart('2026-11-17'));
    expect(old['math/addition']).toBeGreaterThan(1000);
    expect(old.words).toBeUndefined();
    const corners = [{ key: 'math', label: 'Math' }, { key: 'logic', label: 'Logic' }];
    const web = brainWeb(corners, 'level', { math: 1100 }, answers, TODAY);
    expect(web[0].now).toBeCloseTo(0.5);
    expect(web[0].before).toBeGreaterThan(0.3);
    expect(web[1]).toMatchObject({ now: null, before: null, text: 'No answers yet' });
  });
  it('sums up and ranks topics', () => {
    expect(brainSummary(answers, TODAY)).toEqual({ count: 10, accuracy: 0.6, medianMs: 5000 });
    expect(brainSummary([], TODAY).accuracy).toBeNull();
    expect(topicScores(['math', 'words'], { 'math/addition': 900 }, answers, TODAY, 8)).toEqual([
      { area: 'math', subskill: 'addition', answers: 8, accuracy: 0.75, rating: 900 },
    ]);
  });
});

const set = (day: string, exercise: string, reps: number, full: number): SetStat => ({ id: `s${nextId++}`, ts: at(day), exercise, reps, full });

describe('muscle web', () => {
  const sets = [set('2026-12-15', 'squat', 5, 4), set('2026-12-14', 'jack', 10, 5), set('2026-11-01', 'jack', 20, 20)];
  it('form is the share of full reps; practice scales each exercise to its toll', () => {
    const form = muscleWeb('form', sets, TODAY);
    expect(form.map((p) => p.now)).toEqual([0.8, 0.5, null]);
    expect(form.map((p) => p.before)).toEqual([null, 1, null]);
    // 5 squats = 10 jacks = one toll; 20 jacks a month ago = two, the fullest.
    const practice = muscleWeb('practice', sets, TODAY);
    expect(practice.map((p) => p.now)).toEqual([0.5, 0.5, 0]);
    expect(practice[1].before).toBe(1);
    expect(muscleSummary(sets, TODAY)).toEqual({ reps: 15, form: 0.6 });
  });
  it('an empty web has no NaN', () => {
    for (const p of muscleWeb('practice', [], TODAY)) expect(p).toMatchObject({ now: 0, before: null });
  });
  it('counts per Monday week', () => {
    const w = perWeek(sets.map((s) => ({ ts: s.ts, n: s.reps })), TODAY, 8);
    expect(w).toHaveLength(8);
    expect(w[7]).toEqual({ monday: '2026-12-14', n: 15 });
    expect(w[1]).toEqual({ monday: '2026-11-02', n: 0 });
  });
});

describe('coach lines', () => {
  it('praises the biggest drop and warns about a rise', () => {
    const changes = [{ name: 'YouTube', change: 20 * MIN }, { name: 'Instagram', change: -HOUR }];
    const texts = WEEK.map((day) => timeLine({ day, hasLimits: true, reclaimed: null, changes }).text);
    expect(texts.some((t) => t.startsWith('Instagram gets 1h 00m less'))).toBe(true);
    expect(texts.some((t) => t.startsWith('YouTube is sneaking up'))).toBe(true);
    expect(timeLine({ day: TODAY, hasLimits: false, reclaimed: null, changes: [] }).text).toContain('guard');
  });
  it('offers practice for a weak topic and when there is nothing yet', () => {
    expect(brainLine({ day: TODAY, count: 0, topics: [] }).action).toBeDefined();
    const weak = [{ area: 'math' as const, subskill: 'fractions', answers: 12, accuracy: 0.5, rating: 900 }];
    const line = brainLine({ day: TODAY, count: 12, topics: weak });
    expect(line.text).toContain('50% right');
    expect(line.action?.label).toBe('Practice');
  });
  it('sends you to the exercise it talks about', () => {
    const sets = [set('2026-12-15', 'squat', 5, 1)];
    const hrefs = WEEK.map((day) => muscleLine({ day, form: muscleWeb('form', sets, TODAY), practice: muscleWeb('practice', sets, TODAY) }).action?.href);
    expect(hrefs).toContain('/muscle?mode=practice&exercise=squat');
    expect(hrefs).toContain('/muscle?mode=practice&exercise=jack');
  });
});

describe('recap', () => {
  it('covers last week, Monday to Wednesday, until dismissed', () => {
    expect(recapWeek(TODAY, null)).toBe('2026-12-07');
    expect(recapWeek(TODAY, '2026-12-07')).toBeNull();
    expect(recapWeek('2026-12-17', null)).toBeNull();
  });
  it('adds the week up', () => {
    const answers = [
      ...many(6, (i) => answer('2026-12-08', 'gk', 'history', i < 5)),
      ...many(3, () => answer('2026-12-08', 'math', 'addition', true)),
    ];
    const sets = [set('2026-12-13', 'squat', 7, 7), set('2026-12-14', 'squat', 9, 9)];
    const r = weekRecap('2026-12-07', { '2026-12-08': { ms: HOUR, est: false } }, answers, sets);
    expect(r).toMatchObject({ reclaimed: { ms: HOUR, est: false }, questions: 9, reps: 7, bestTopic: { label: 'Knowledge' } });
    expect(isEmptyRecap(r)).toBe(false);
    expect(isEmptyRecap(weekRecap('2026-12-07', {}, [], []))).toBe(true);
  });
});
