/**
 * Small geometry helpers for the panda drawing (Phase 6c). Pure, no React.
 *
 * All drawings live on a 512 × 512 canvas, y pointing down. Paths are written with absolute
 * commands and "x,y" pairs (e.g. `M150,166 Q150,86 164,70`), which lets these helpers move,
 * mirror and turn them by rewriting the pairs.
 *
 * Functions marked 'worklet' also run on the UI thread (arms and tail are recomputed every frame).
 */

export const CANVAS = 512;
export const MID = CANVAS / 2;
/** The square of the canvas a round face badge shows: the head with its ears and any hat. */
export const FACE_BOX = { x: 96, y: 10, d: 320 } as const;

export type Pt = [number, number];

/** One decimal is plenty at 512 units and keeps path strings short. */
export function n1(v: number): number {
  'worklet';
  return Math.round(v * 10) / 10;
}

/** Rewrites every "x,y" pair of an absolute path. */
export function mapPoints(d: string, fn: (p: Pt) => Pt): string {
  return d.replace(/(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/g, (_, x: string, y: string) => {
    const [nx, ny] = fn([Number(x), Number(y)]);
    return `${n1(nx)},${n1(ny)}`;
  });
}

/** Mirror left ↔ right around the middle of the canvas. */
export function mirrorX(d: string): string {
  return mapPoints(d, ([x, y]) => [CANVAS - x, y]);
}

export function rotatePt([x, y]: Pt, deg: number, [cx, cy]: Pt): Pt {
  'worklet';
  const a = (deg * Math.PI) / 180;
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c];
}

/** Turns a path around a point (degrees, clockwise on screen like SVG and React Native). */
export function rotatePath(d: string, deg: number, center: Pt): string {
  return mapPoints(d, (p) => rotatePt(p, deg, center));
}

/** A turned ellipse as a closed path (four cubic arcs), so drawings never need transforms. */
export function ellipsePath(cx: number, cy: number, rx: number, ry: number, deg = 0): string {
  const k = 0.5523; // cubic approximation of a quarter circle
  const c: Pt = [cx, cy];
  const p = (x: number, y: number) => rotatePt([cx + x, cy + y], deg, c);
  const pts: Pt[] = [
    p(rx, 0),
    p(rx, ry * k), p(rx * k, ry), p(0, ry),
    p(-rx * k, ry), p(-rx, ry * k), p(-rx, 0),
    p(-rx, -ry * k), p(-rx * k, -ry), p(0, -ry),
    p(rx * k, -ry), p(rx, -ry * k), p(rx, 0),
  ];
  const f = ([x, y]: Pt) => `${n1(x)},${n1(y)}`;
  return (
    `M${f(pts[0])} C${f(pts[1])} ${f(pts[2])} ${f(pts[3])} C${f(pts[4])} ${f(pts[5])} ${f(pts[6])} ` +
    `C${f(pts[7])} ${f(pts[8])} ${f(pts[9])} C${f(pts[10])} ${f(pts[11])} ${f(pts[12])} Z`
  );
}

/** Point and unit tangent on a cubic Bézier. */
export function cubicAt(a: Pt, b: Pt, c: Pt, d: Pt, t: number): { p: Pt; tan: Pt } {
  'worklet';
  const mt = 1 - t;
  const p: Pt = [
    mt * mt * mt * a[0] + 3 * mt * mt * t * b[0] + 3 * mt * t * t * c[0] + t * t * t * d[0],
    mt * mt * mt * a[1] + 3 * mt * mt * t * b[1] + 3 * mt * t * t * c[1] + t * t * t * d[1],
  ];
  const dx = 3 * mt * mt * (b[0] - a[0]) + 6 * mt * t * (c[0] - b[0]) + 3 * t * t * (d[0] - c[0]);
  const dy = 3 * mt * mt * (b[1] - a[1]) + 6 * mt * t * (c[1] - b[1]) + 3 * t * t * (d[1] - c[1]);
  const len = Math.hypot(dx, dy) || 1;
  return { p, tan: [dx / len, dy / len] };
}
