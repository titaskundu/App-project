import { pandaColors as C } from '../../../theme/tokens';

/**
 * The panda drawing as plain data (Phase 6c): a list of SVG shapes per rig part. No React here,
 * so the same data is drawn by the app (`components/PandaRig.tsx`), by the computer preview
 * (`scripts/panda/preview.mts`) and checked by Jest.
 */

export type Paint = {
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  strokeLinecap?: 'round' | 'butt';
  strokeLinejoin?: 'round';
  opacity?: number;
};

export type Shape =
  | ({ k: 'path'; d: string } & Paint)
  | ({ k: 'circle'; cx: number; cy: number; r: number } & Paint)
  | ({ k: 'line'; x1: number; y1: number; x2: number; y2: number } & Paint)
  /** Shapes cut to an outline (clothes inside the body). */
  | { k: 'clip'; d: string; shapes: Shape[]; stroke?: undefined; strokeWidth?: undefined };

/** Outline width (the thin dark-brown line around every outer shape). */
export const LINE = 6;

export const outline: Paint = { stroke: C.line, strokeWidth: LINE, strokeLinejoin: 'round' };

export function path(d: string, paint: Paint): Shape {
  return { k: 'path', d, ...paint };
}

/** Shapes cut to the outline `d`. */
export function clip(d: string, shapes: Shape[]): Shape {
  return { k: 'clip', d, shapes };
}

/** A short id for a clip outline (same outline → same id, so ids never clash). */
export function clipId(d: string): string {
  let h = 0;
  for (let i = 0; i < d.length; i++) h = (h * 31 + d.charCodeAt(i)) | 0;
  return `c${(h >>> 0).toString(36)}`;
}

export function circle(cx: number, cy: number, r: number, paint: Paint): Shape {
  return { k: 'circle', cx, cy, r, ...paint };
}

/**
 * A thick rounded stroke with an outline: a wider dark stroke underneath, then the colored one.
 * Used for arms and the tail.
 */
export function outlinedStroke(d: string, width: number, color: string): Shape[] {
  return [
    path(d, { fill: 'none', stroke: C.line, strokeWidth: width + LINE * 2, strokeLinecap: 'round', strokeLinejoin: 'round' }),
    path(d, { fill: 'none', stroke: color, strokeWidth: width, strokeLinecap: 'round', strokeLinejoin: 'round' }),
  ];
}

/** A box on the canvas: [left, top, right, bottom]. */
export type Box = [number, number, number, number];

/**
 * The box a list of shapes fits in, with room for strokes and edge smoothing. Uses a path's
 * control points, which always contain its curve, so the box may be a little generous.
 */
export function boundsOf(shapes: Shape[], pad = 2): Box {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  const add = (x: number, y: number, r: number) => {
    x0 = Math.min(x0, x - r);
    y0 = Math.min(y0, y - r);
    x1 = Math.max(x1, x + r);
    y1 = Math.max(y1, y + r);
  };
  for (const s of shapes) {
    const half = (s.stroke && s.stroke !== 'none' ? (s.strokeWidth ?? 1) / 2 : 0) + pad;
    if (s.k === 'clip') {
      const b = boundsOf([{ k: 'path', d: s.d }], pad);
      add(b[0], b[1], 0);
      add(b[2], b[3], 0);
    } else if (s.k === 'circle') add(s.cx, s.cy, s.r + half);
    else if (s.k === 'line') {
      add(s.x1, s.y1, half);
      add(s.x2, s.y2, half);
    } else {
      const n = (s.d.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
      for (let i = 0; i + 1 < n.length; i += 2) add(n[i], n[i + 1], half);
    }
  }
  return [Math.floor(x0), Math.floor(y0), Math.ceil(x1), Math.ceil(y1)];
}

/** The smallest box holding all the given boxes. */
export function unionBox(boxes: Box[]): Box {
  return [
    Math.min(...boxes.map((b) => b[0])),
    Math.min(...boxes.map((b) => b[1])),
    Math.max(...boxes.map((b) => b[2])),
    Math.max(...boxes.map((b) => b[3])),
  ];
}
