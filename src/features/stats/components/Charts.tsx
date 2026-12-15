import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, G, Line, Path, Polygon, Rect } from 'react-native-svg';

import { AppText } from '@/components/ui/AppText';
import { Card } from '@/components/ui/Card';
import { colors, radius, space } from '@/theme/tokens';

import { formatHm, longDay, shortDay, weekdayIndex, WEEKDAYS } from '../days';
import { shade, type FarmDay } from '../rows';
import type { WebPoint } from '../skills';
import type { WeekDayPair } from '../time';

/**
 * The Stats tab's charts, drawn with react-native-svg. Shared rules: one color per meaning (the
 * tab's color = now, grey = before), thin marks, quiet gridlines, values shown on tap rather than
 * on every bar, and one spoken summary per chart for screen readers.
 */

const HOUR = 3_600_000;
const PLOT_H = 140;
const AXIS_W = 34;
/** Room above the plot for a value or the average line's label. */
const TOP = 10;

/** The chart's own width, measured once it's on screen. */
function useWidth(): [number, (e: LayoutChangeEvent) => void] {
  const [w, setW] = useState(0);
  return [w, (e) => setW(Math.round(e.nativeEvent.layout.width))];
}

/** White card with a title, an optional line under it, and a chart. */
export function ChartCard({ title, note, right, children }: { title: string; note?: string; right?: ReactNode; children: ReactNode }) {
  return (
    <Card style={styles.card}>
      <View style={styles.cardHead}>
        <View style={styles.flex}>
          <AppText variant="bodyLg" accessibilityRole="header">
            {title}
          </AppText>
          {note && (
            <AppText variant="caption" color={colors.textMuted}>
              {note}
            </AppText>
          )}
        </View>
        {right}
      </View>
      {children}
    </Card>
  );
}

/** Color key: a small mark and its name. */
export function Legend({ items }: { items: { label: string; color: string; dashed?: boolean }[] }) {
  return (
    <View style={styles.legend}>
      {items.map((it) => (
        <View key={it.label} style={styles.legendItem}>
          {it.dashed ? (
            <Svg width={16} height={10}>
              <Line x1={0} y1={5} x2={16} y2={5} stroke={it.color} strokeWidth={2} strokeDasharray="5 3" />
            </Svg>
          ) : (
            <View style={[styles.swatch, { backgroundColor: it.color }]} />
          )}
          <AppText variant="caption" color={colors.textMuted} numberOfLines={1}>
            {it.label}
          </AppText>
        </View>
      ))}
    </View>
  );
}

/** The line above a chart with the picked day's numbers. */
function Readout({ title, value }: { title: string; value: string }) {
  return (
    <View style={styles.readout}>
      <AppText variant="caption" color={colors.textMuted} style={styles.flex}>
        {title}
      </AppText>
      <AppText variant="label">{value}</AppText>
    </View>
  );
}

/** A rounded-top bar sitting on the baseline. */
function bar(x: number, y: number, w: number, h: number): string {
  const r = Math.min(4, w / 2, h);
  return `M${x} ${y + h}V${y + r}Q${x} ${y} ${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h}Z`;
}

/** Clean hour steps for the axis: at most 4 lines. Short days use half or quarter hours. */
function timeTicks(max: number): number[] {
  const step = [0.25, 0.5, 1, 2, 3, 4, 6].find((s) => max / (s * HOUR) <= 3.2) ?? 8;
  const n = Math.max(1, Math.ceil(max / (step * HOUR)));
  return Array.from({ length: n + 1 }, (_, i) => i * step * HOUR);
}
const tickLabel = (ms: number) => (ms === 0 ? '0' : ms < HOUR || ms % HOUR ? `${Math.round(ms / 60_000)}m` : `${ms / HOUR}h`);

/** Gridlines with their hour labels, and the dashed "before limits" line on top. */
function TimeAxis({ width, ticks, average }: { width: number; ticks: number[]; average: number | null }) {
  const top = ticks[ticks.length - 1];
  const y = (ms: number) => TOP + PLOT_H * (1 - ms / top);
  return (
    <>
      {ticks.map((t) => (
        <Line key={t} x1={AXIS_W} x2={width} y1={y(t)} y2={y(t)} stroke={colors.border} strokeWidth={1} />
      ))}
      {average !== null && (
        <Line x1={AXIS_W} x2={width} y1={y(average)} y2={y(average)} stroke={colors.textMuted} strokeWidth={1.5} strokeDasharray="6 4" />
      )}
    </>
  );
}
function TickLabels({ ticks }: { ticks: number[] }) {
  const top = ticks[ticks.length - 1];
  return (
    <>
      {ticks.map((t) => (
        <AppText key={t} variant="caption" color={colors.textMuted} style={[styles.tick, { top: TOP + PLOT_H * (1 - t / top) - 8 }]}>
          {tickLabel(t)}
        </AppText>
      ))}
    </>
  );
}

/** This week (color) next to last week (grey), day by day. Tap a day for its numbers. */
export function WeekCompareChart({ days, today, average, color }: { days: WeekDayPair[]; today: string; average: number | null; color: string }) {
  const [width, onLayout] = useWidth();
  const [picked, setPicked] = useState<string | null>(null);
  const day = days.find((d) => d.day === picked) ?? days.find((d) => d.day === today) ?? days[0];
  const ticks = timeTicks(Math.max(HOUR / 4, average ?? 0, ...days.flatMap((d) => [d.now ?? 0, d.before ?? 0])));
  const top = ticks[ticks.length - 1];
  const slot = (width - AXIS_W) / 7;
  const bw = Math.min(14, (slot - 10) / 2);
  const say = (ms: number | null) => (ms === null ? 'no data' : formatHm(ms));

  return (
    <View>
      <Readout title={longDay(day.day) + (day.day === today ? ' · so far' : '')} value={`${say(day.now)} · last week ${say(day.before)}`} />
      <View
        onLayout={onLayout}
        style={styles.plot}
        accessible
        accessibilityLabel={`Screen time this week, last week in brackets. ${days
          .filter((d) => d.day <= today)
          .map((d) => `${WEEKDAYS[weekdayIndex(d.day)]} ${say(d.now)} (${say(d.before)})`)
          .join(', ')}.${average === null ? '' : ` Before limits: ${formatHm(average)} a day.`}`}>
        {width > 0 && (
          <>
            <Svg width={width} height={TOP + PLOT_H + 1}>
              {days.map(
                (d, i) =>
                  d.day === day.day && (
                    <Rect key={d.day} x={AXIS_W + i * slot + 1} y={0} width={slot - 2} height={TOP + PLOT_H} rx={10} fill={colors.surfaceMuted} />
                  )
              )}
              <TimeAxis width={width} ticks={ticks} average={null} />
              {days.map((d, i) => {
                const mid = AXIS_W + (i + 0.5) * slot;
                const h = (ms: number | null) => (ms ? Math.max(2, (PLOT_H * ms) / top) : 0);
                return (
                  <G key={d.day}>
                    {h(d.before) > 0 && <Path d={bar(mid - bw - 1, TOP + PLOT_H - h(d.before), bw, h(d.before))} fill={colors.chartMuted} />}
                    {h(d.now) > 0 && <Path d={bar(mid + 1, TOP + PLOT_H - h(d.now), bw, h(d.now))} fill={color} />}
                  </G>
                );
              })}
              {average !== null && <TimeAxis width={width} ticks={[0, top]} average={average} />}
            </Svg>
            <TickLabels ticks={ticks} />
            <View style={styles.slots}>
              {days.map((d) => (
                <Pressable key={d.day} style={styles.slot} onPress={() => setPicked(d.day)} accessible={false}>
                  <AppText variant="caption" color={d.day === day.day ? colors.text : colors.textMuted}>
                    {WEEKDAYS[weekdayIndex(d.day)]}
                  </AppText>
                </Pressable>
              ))}
            </View>
          </>
        )}
      </View>
    </View>
  );
}

/** One line over many days. Tap or slide along it for a day's number. */
export function TrendChart({ points, average, color }: { points: { day: string; ms: number | null }[]; average: number | null; color: string }) {
  const [width, onLayout] = useWidth();
  const [picked, setPicked] = useState<number | null>(null);
  const known = points.map((p, i) => ({ ...p, i })).filter((p) => p.ms !== null);
  const last = known[known.length - 1];
  const at = picked !== null && points[picked]?.ms != null ? picked : (last?.i ?? 0);
  const ticks = timeTicks(Math.max(HOUR / 4, average ?? 0, ...points.map((p) => p.ms ?? 0)));
  const top = ticks[ticks.length - 1];
  const left = AXIS_W + 6;
  const step = (width - left - 8) / (points.length - 1);
  const x = (i: number) => left + i * step;
  const y = (ms: number) => TOP + PLOT_H * (1 - ms / top);

  // Days without numbers break the line into pieces.
  const runs: { i: number; ms: number }[][] = [];
  points.forEach((p, i) => {
    if (p.ms === null) return;
    const run = runs[runs.length - 1];
    if (run && run[run.length - 1].i === i - 1) run.push({ i, ms: p.ms });
    else runs.push([{ i, ms: p.ms }]);
  });
  const path = (run: { i: number; ms: number }[]) => run.map((p, n) => `${n ? 'L' : 'M'}${x(p.i)} ${y(p.ms)}`).join('');
  const touch = (px: number) => {
    const i = Math.max(0, Math.min(points.length - 1, Math.round((px - left) / step)));
    if (points[i].ms !== null) setPicked(i);
  };
  const avg = known.length ? known.reduce((n, p) => n + (p.ms ?? 0), 0) / known.length : 0;
  const now = points[at];

  return (
    <View>
      <Readout title={longDay(now.day)} value={now.ms === null ? 'no data' : formatHm(now.ms)} />
      <View
        onLayout={onLayout}
        style={styles.plot}
        onStartShouldSetResponder={() => true}
        onResponderGrant={(e) => touch(e.nativeEvent.locationX)}
        onResponderMove={(e) => touch(e.nativeEvent.locationX)}
        accessible
        accessibilityLabel={`Screen time from ${shortDay(points[0].day)} to ${shortDay(points[points.length - 1].day)}: ${formatHm(avg)} a day on average.${
          average === null ? '' : ` Before limits: ${formatHm(average)} a day.`
        }`}>
        {width > 0 && (
          // Touches go to the plot itself, so the finger position is measured from its left edge.
          <View pointerEvents="none">
            <Svg width={width} height={TOP + PLOT_H + 1}>
              <TimeAxis width={width} ticks={ticks} average={average} />
              {runs.map((run) => (
                <G key={run[0].i}>
                  {run.length > 1 && (
                    <Path d={`${path(run)}L${x(run[run.length - 1].i)} ${TOP + PLOT_H}L${x(run[0].i)} ${TOP + PLOT_H}Z`} fill={color} fillOpacity={0.1} />
                  )}
                  {run.length > 1 ? (
                    <Path d={path(run)} stroke={color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" fill="none" />
                  ) : (
                    <Circle cx={x(run[0].i)} cy={y(run[0].ms)} r={2.5} fill={color} />
                  )}
                </G>
              ))}
              {now.ms !== null && (
                <>
                  <Line x1={x(at)} x2={x(at)} y1={TOP} y2={TOP + PLOT_H} stroke={colors.borderDark} strokeWidth={1} />
                  <Circle cx={x(at)} cy={y(now.ms)} r={5} fill={color} stroke={colors.surface} strokeWidth={2} />
                </>
              )}
            </Svg>
            <TickLabels ticks={ticks} />
            <View style={styles.ends}>
              <AppText variant="caption" color={colors.textMuted} style={styles.flex}>
                {shortDay(points[0].day)}
              </AppText>
              <AppText variant="caption" color={colors.textMuted} style={styles.endRight}>
                {shortDay(points[points.length - 1].day)}
              </AppText>
            </View>
          </View>
        )}
      </View>
    </View>
  );
}

export type CompareRow = { id: string; label: string; icon?: ReactNode; now: number; before?: number | null };

/** One row per app: a grey bar for "before limits" and a colored one for now. */
export function CompareBars({ rows, color, format }: { rows: CompareRow[]; color: string; format: (n: number) => string }) {
  const max = Math.max(1, ...rows.flatMap((r) => [r.now, r.before ?? 0]));
  return (
    <View style={styles.rows}>
      {rows.map((r) => (
        <View
          key={r.id}
          style={styles.compareRow}
          accessible
          accessibilityLabel={`${r.label}: ${format(r.now)} now${r.before == null ? '' : `, ${format(r.before)} before limits`}`}>
          {r.icon}
          <View style={styles.flex}>
            <AppText variant="caption" numberOfLines={1}>
              {r.label}
            </AppText>
            {r.before != null && <HBar share={r.before / max} color={colors.chartMuted} text={format(r.before)} />}
            <HBar share={r.now / max} color={color} text={format(r.now)} strong />
          </View>
        </View>
      ))}
    </View>
  );
}

function HBar({ share, color, text, strong }: { share: number; color: string; text: string; strong?: boolean }) {
  return (
    <View style={styles.hbar}>
      <View style={styles.flex}>
        <View style={[styles.hbarFill, { width: share > 0 ? `${Math.max(1.5, share * 100)}%` : 0, backgroundColor: color }]} />
      </View>
      <AppText variant="caption" color={strong ? colors.text : colors.textMuted} style={styles.hbarText}>
        {text}
      </AppText>
    </View>
  );
}

/** One column per week. Tap a week for its number; the newest is picked at first. */
export function WeekColumns({ weeks, color, unit }: { weeks: { monday: string; n: number }[]; color: string; unit: string }) {
  const [width, onLayout] = useWidth();
  const [picked, setPicked] = useState(weeks.length - 1);
  const max = Math.max(1, ...weeks.map((w) => w.n));
  const slot = width / weeks.length;
  const bw = Math.min(24, slot - 8);
  const H = 96;
  const name = (i: number) => (i === weeks.length - 1 ? 'This week' : i === weeks.length - 2 ? 'Last week' : `Week of ${shortDay(weeks[i].monday)}`);
  return (
    <View>
      <Readout title={name(picked)} value={`${weeks[picked].n} ${unit}`} />
      <View
        onLayout={onLayout}
        style={styles.plot}
        accessible
        accessibilityLabel={`${unit} per week: ${weeks.map((w, i) => `${name(i)} ${w.n}`).join(', ')}.`}>
        {width > 0 && (
          <>
            <Svg width={width} height={H + 1}>
              <Line x1={0} x2={width} y1={H + 0.5} y2={H + 0.5} stroke={colors.border} strokeWidth={1} />
              {weeks.map((w, i) => {
                const h = w.n ? Math.max(3, (w.n / max) * (H - 4)) : 0;
                return h ? <Path key={w.monday} d={bar((i + 0.5) * slot - bw / 2, H - h, bw, h)} fill={color} fillOpacity={i === picked ? 1 : 0.45} /> : null;
              })}
            </Svg>
            <View style={styles.ends}>
              <AppText variant="caption" color={colors.textMuted} style={styles.flex}>
                {shortDay(weeks[0].monday)}
              </AppText>
              <AppText variant="caption" color={colors.textMuted} style={styles.endRight}>
                This week
              </AppText>
            </View>
            <View style={[StyleSheet.absoluteFill, styles.row]}>
              {weeks.map((w, i) => (
                <Pressable key={w.monday} style={styles.flex} onPress={() => setPicked(i)} accessible={false} />
              ))}
            </View>
          </>
        )}
      </View>
    </View>
  );
}

const HEAT_TEXT = [colors.textMuted, colors.text, colors.text, colors.text, colors.textOnColor];

/** 30 days as a small calendar, darker = more Bamboo earned. Tap a day to see where it came from. */
export function FarmCalendar({ days, farm }: { days: string[]; farm: Record<string, FarmDay> }) {
  const today = days[days.length - 1];
  const [picked, setPicked] = useState<string | null>(null);
  const day = picked && days.includes(picked) ? picked : today;
  const f = farm[day];
  const parts = f
    ? [
        f.brain && `Brain ${f.brain}`,
        f.muscle && `Muscle ${f.muscle}`,
        f.idle && `Screen off ${f.idle}`,
        f.midnight && `Under the limits ${f.midnight}`,
      ].filter(Boolean)
    : [];
  const blanks = weekdayIndex(days[0]);
  const cells: (string | null)[] = [...Array<null>(blanks).fill(null), ...days];
  while (cells.length % 7) cells.push(null);
  const rows = Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
  const total = days.reduce((n, d) => n + (farm[d]?.total ?? 0), 0);

  return (
    <View style={styles.heat} accessibilityLabel={`${total} Bamboo earned in 30 days.`}>
      <View style={styles.heatRow}>
        {WEEKDAYS.map((w) => (
          <AppText key={w} variant="micro" color={colors.textMuted} center style={styles.flex}>
            {w.charAt(0)}
          </AppText>
        ))}
      </View>
      {rows.map((row, r) => (
        <View key={r} style={styles.heatRow}>
          {row.map((d, i) => {
            if (!d) return <View key={i} style={styles.flex} />;
            const s = shade(farm[d]?.total ?? 0);
            return (
              <Pressable
                key={d}
                accessibilityRole="button"
                accessibilityLabel={`${longDay(d)}: ${farm[d]?.total ?? 0} Bamboo`}
                accessibilityState={{ selected: d === day }}
                onPress={() => setPicked(d)}
                style={[styles.heatCell, { backgroundColor: colors.heat[s] }, d === day && styles.heatPicked]}>
                <AppText variant="caption" color={HEAT_TEXT[s]}>
                  {Number(d.slice(8))}
                </AppText>
              </Pressable>
            );
          })}
        </View>
      ))}
      <View style={styles.heatFoot}>
        <View style={styles.flex}>
          <AppText variant="label">{`${longDay(day)}: ${f?.total ?? 0} Bamboo`}</AppText>
          <AppText variant="caption" color={colors.textMuted}>
            {parts.length ? parts.join(' · ') : day === today ? 'Nothing yet today.' : 'Nothing farmed that day.'}
          </AppText>
        </View>
        <View style={styles.heatKey} accessible accessibilityLabel="Darker means more Bamboo">
          <AppText variant="caption" color={colors.textMuted}>
            0
          </AppText>
          {colors.heat.map((c) => (
            <View key={c} style={[styles.keyCell, { backgroundColor: c }]} />
          ))}
          <AppText variant="caption" color={colors.textMuted}>
            60+
          </AppText>
        </View>
      </View>
    </View>
  );
}

/** The dashed shape needs at least 3 corners with older numbers; fewer would be just a line. */
export const showsBefore = (points: WebPoint[]) => points.filter((p) => p.before !== null).length >= 3;

const WEB_R = 92;
const TRIANGLE_R = 124;
const LABEL_W = 96;
const LABEL_H = 34;

/**
 * The web graph: one corner per topic, further out = more. Solid = the last 30 days, dashed = the
 * 30 days before. Corners can be buttons (Brain areas open their topics). Needs 3+ corners.
 */
export function WebGraph({
  points,
  color,
  picked,
  onPick,
}: {
  points: WebPoint[];
  color: string;
  picked?: string | null;
  onPick?: (id: string) => void;
}) {
  const [width, onLayout] = useWidth();
  const n = points.length;
  // A triangle has room for its lower labels underneath, so it can be bigger than the other webs.
  const triangle = n === 3;
  const r = triangle ? Math.min(TRIANGLE_R, Math.max(60, (width - LABEL_W) / 1.74)) : Math.min(WEB_R, Math.max(60, width / 2 - LABEL_W * 0.75));
  const lowest = Math.max(...points.map((_, i) => Math.sin(-Math.PI / 2 + (i * 2 * Math.PI) / n)));
  const cx = width / 2;
  const cy = r + LABEL_H + 10;
  const height = cy + r * lowest + LABEL_H + 10;
  const pos = (i: number, share: number) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / n;
    return { x: cx + Math.cos(a) * r * share, y: cy + Math.sin(a) * r * share };
  };
  const poly = (share: (p: WebPoint) => number) =>
    points
      .map((p, i) => {
        const q = pos(i, share(p));
        return `${q.x},${q.y}`;
      })
      .join(' ');
  const hasBefore = showsBefore(points);
  const hasNow = points.some((p) => (p.now ?? 0) > 0);

  return (
    <View onLayout={onLayout} style={{ height }}>
      {width > 0 && (
        <>
          <Svg width={width} height={height}>
            {[0.25, 0.5, 0.75, 1].map((s) => (
              <Polygon key={s} points={poly(() => s)} fill={s === 1 ? colors.background : 'none'} stroke={colors.border} strokeWidth={1} />
            ))}
            {points.map((p, i) => {
              const q = pos(i, 1);
              return <Line key={p.id} x1={cx} y1={cy} x2={q.x} y2={q.y} stroke={colors.border} strokeWidth={1} />;
            })}
            {hasNow && (
              <Polygon points={poly((p) => p.now ?? 0)} fill={color} fillOpacity={0.18} stroke={color} strokeWidth={2} strokeLinejoin="round" />
            )}
            {hasBefore && (
              <Polygon points={poly((p) => p.before ?? 0)} fill="none" stroke={colors.textMuted} strokeWidth={1.5} strokeDasharray="5 4" strokeLinejoin="round" />
            )}
            {points.map((p, i) => {
              if (!p.now) return null;
              const q = pos(i, p.now);
              return <Circle key={p.id} cx={q.x} cy={q.y} r={5} fill={color} stroke={colors.surface} strokeWidth={2} />;
            })}
          </Svg>
          {points.map((p, i) => {
            // Labels sit just outside their corner: beside it at the sides, above/below at the ends.
            const a = -Math.PI / 2 + (i * 2 * Math.PI) / n;
            const under = triangle && i > 0;
            const lx = cx + Math.cos(a) * (under ? r : r + 10 + (LABEL_W / 2) * Math.abs(Math.cos(a)));
            const ly = under ? cy + Math.sin(a) * r + 8 + LABEL_H / 2 : cy + Math.sin(a) * (r + 6 + LABEL_H / 2);
            const left = Math.max(0, Math.min(width - LABEL_W, lx - LABEL_W / 2));
            return (
              <Pressable
                key={p.id}
                disabled={!onPick}
                onPress={() => onPick?.(p.id)}
                hitSlop={9}
                accessibilityRole={onPick ? 'button' : undefined}
                accessibilityHint={onPick ? 'Shows its topics' : undefined}
                accessibilityLabel={`${p.label}: ${p.text}`}
                style={[styles.webLabel, { left, top: ly - LABEL_H / 2 }, picked === p.id && styles.webPicked]}>
                <AppText variant="caption" center numberOfLines={1}>
                  {p.label}
                </AppText>
                <AppText variant="caption" color={colors.textMuted} center numberOfLines={1}>
                  {p.text}
                </AppText>
              </Pressable>
            );
          })}
        </>
      )}
    </View>
  );
}

/** Topics as a plain list of bars: for one area's topics, or when there are too few for a web. */
export function TopicBars({ points, color }: { points: WebPoint[]; color: string }) {
  return (
    <View style={styles.rows}>
      {points.map((p) => (
        <View key={p.id} style={styles.topic} accessible accessibilityLabel={`${p.label}: ${p.text}`}>
          <View style={styles.topicHead}>
            <AppText variant="caption">{p.label}</AppText>
            <AppText variant="caption" color={colors.textMuted}>
              {p.text}
            </AppText>
          </View>
          <View style={styles.track}>
            <View style={[styles.trackFill, { width: `${Math.round((p.now ?? 0) * 100)}%`, backgroundColor: color }]} />
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row' },
  card: { padding: space.md, gap: space.md },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.md, rowGap: space.xs },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  swatch: { width: 10, height: 10, borderRadius: 3 },
  readout: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: space.sm, marginBottom: space.xs },
  plot: { alignSelf: 'stretch' },
  tick: { position: 'absolute', left: 0, width: AXIS_W - 6, textAlign: 'right' },
  // The day buttons cover the whole plot, with the day's name at the bottom.
  slots: { flexDirection: 'row', marginLeft: AXIS_W, marginTop: -(TOP + PLOT_H + 1), height: TOP + PLOT_H + 24 },
  slot: { flex: 1, alignItems: 'center', justifyContent: 'flex-end' },
  ends: { flexDirection: 'row', justifyContent: 'space-between', marginTop: space.xs },
  endRight: { flex: 1, textAlign: 'right' },
  rows: { gap: 12 },
  compareRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  hbar: { flexDirection: 'row', alignItems: 'center', gap: space.sm, height: 18 },
  hbarFill: { height: 10, borderTopRightRadius: 4, borderBottomRightRadius: 4 },
  hbarText: { width: 58, textAlign: 'right' },
  heat: { gap: 6 },
  heatRow: { flexDirection: 'row', gap: 6 },
  heatCell: { flex: 1, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: 'transparent' },
  heatPicked: { borderColor: colors.text },
  heatFoot: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginTop: space.xs },
  heatKey: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  keyCell: { width: 12, height: 12, borderRadius: 4 },
  webLabel: { position: 'absolute', width: LABEL_W, height: LABEL_H, justifyContent: 'center', borderRadius: radius.sm },
  webPicked: { backgroundColor: colors.surfaceMuted },
  topic: { gap: 4 },
  topicHead: { flexDirection: 'row', justifyContent: 'space-between', gap: space.sm },
  track: { height: 10, borderRadius: radius.full, backgroundColor: colors.surfaceMuted, overflow: 'hidden' },
  trackFill: { height: 10, borderRadius: radius.full },
});
