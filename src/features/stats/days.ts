import { dayKey, weekKey } from '@/features/economy/rules';

/** Pure helpers for local calendar days ("YYYY-MM-DD") and Monday-based weeks. */

/** Noon of a day key, so adding days never trips over daylight-saving changes. */
function noon(day: string): Date {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
}

export function addDays(day: string, n: number): string {
  const d = noon(day);
  d.setDate(d.getDate() + n);
  return dayKey(d.getTime());
}

/** Local midnight at the start of a day (ms). */
export function dayStart(day: string): number {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d).getTime();
}

/** The last `n` days ending with `today`, oldest first. */
export function daysUpTo(today: string, n: number): string[] {
  return Array.from({ length: n }, (_, i) => addDays(today, i - n + 1));
}

/** Monday of the week a day falls in. */
export function mondayOf(day: string): string {
  return weekKey(noon(day).getTime());
}

/** The seven days of a week, from its Monday. */
export function weekDays(monday: string): string[] {
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

/** 0 = Monday … 6 = Sunday. */
export function weekdayIndex(day: string): number {
  return (noon(day).getDay() + 6) % 7;
}

/** A number that goes up by one each day (for "one line per day" picks). */
export function dayNumber(day: string): number {
  const [y, m, d] = day.split('-').map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / 86_400_000);
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** "14 Dec" */
export function shortDay(day: string): string {
  const d = noon(day);
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

/** "Mon, 14 Dec" */
export function longDay(day: string): string {
  return `${WEEKDAYS[weekdayIndex(day)]}, ${shortDay(day)}`;
}

/** "45m", "2h 05m"; for screen time, so never seconds. */
export function formatHm(ms: number): string {
  const min = Math.max(0, Math.round(ms / 60_000));
  if (min < 60) return `${min}m`;
  return `${Math.floor(min / 60)}h ${String(min % 60).padStart(2, '0')}m`;
}
