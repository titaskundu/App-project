// Fits the outfits onto the panda so they look worn, not pasted on (used by process.mjs).
//
// Every item becomes a see-through layer the size of the panda image (then trimmed), made by:
//  1. cutting away what the panda's body would hide (the empty inside of a hat),
//  2. bending the item a little so it follows the head,
//  3. hiding it behind the ears (hats), the chin (neck items) and hands or books (some poses),
//  4. painting the shadow it throws on the fur.
//
// All points below are pixels of the 768×768 panda image ("head space"). Ten of the eleven poses
// share exactly the same head; proud_sage has a smaller, higher one (SAGE maps head space onto it).

const S = 768;

/** Head space → proud_sage: x' = x0 + x·kx, y' = y0 + y·ky. */
const SAGE = { kx: 0.89, ky: 0.875, x0: 45.2, y0: -25 };

// The ears as seen from the front: their white rim, inside and the tufts at the base.
const LEFT_EAR = [
  [273, 130], [282, 142], [299, 157], [304, 171], [285, 185], [283, 192], [271, 201], [256, 219], [247, 234], [240, 250],
  [234, 263], [205, 275], [205, 130],
];
const RIGHT_EAR = [
  [500, 130], [487, 143], [470, 152], [455, 164], [444, 174], [455, 187], [467, 190], [471, 199], [482, 211], [496, 219],
  [506, 234], [511, 250], [519, 264], [529, 276], [565, 285], [565, 130],
];
// Everything above the jaw line (from cheek to cheek).
const HEAD = [
  [190, 100], [190, 320], [208, 330], [222, 352], [245, 379], [269, 394.5], [290, 403], [300, 407.5], [325, 413],
  [350, 416], [375, 417], [400, 415.5], [425, 412], [450, 407], [471, 403], [485, 399.5], [492, 394.5], [515, 377],
  [530, 359], [545, 340], [580, 320], [580, 100],
];

// What each pose holds in front of its chest: these stay in front of scarves, bandanas and medals.
const IN_FRONT = {
  proud_brainy: [[[200, 400], [240, 410], [261, 416], [279, 432], [289, 449], [301, 439], [321, 431], [345, 427], [389, 418], [396, 428], [404, 428.6], [413, 462], [430, 463], [447, 474], [480, 486], [480, 600], [240, 600], [240, 520], [200, 500]]],
  grumpy: [[[230, 446], [260, 444], [263, 436], [272, 423], [286, 419], [303, 422], [321, 434], [342, 431], [366, 430], [387, 437], [403, 448], [407, 457], [428, 447], [470, 450], [500, 450], [500, 560], [230, 560]]],
  full_muscular: [[[384, 476], [387, 470], [405, 469], [430, 465.5], [458, 457], [500, 450], [500, 520], [468, 537], [430, 539], [394.5, 545], [380, 537], [371, 523], [370, 511], [367, 499], [372, 488], [386, 483]]],
  full_zen: [
    [[375, 506], [380, 492], [401.5, 478], [422.6, 465.5], [431, 453], [451, 453], [500, 460], [500, 530], [451, 541], [401, 555], [384, 544], [377, 534], [379, 523]],
    [[230, 436], [261, 439], [279, 455], [298, 460], [304, 469], [301, 478], [307, 490], [300, 513], [279, 530], [230, 530]],
  ],
  full_sage: [
    [[403, 478], [408.5, 469], [426, 464], [458, 478], [486, 506], [494.5, 537], [479, 555], [415.5, 554], [394.5, 548], [380, 537], [373, 516], [373, 508], [382, 499], [384, 490], [394.5, 482]],
    [[230, 453], [264.6, 455], [279, 467], [287, 485], [287, 499], [279, 520], [261, 541], [230, 541]],
  ],
  full_sporty: [[[405, 485], [422.6, 467], [440, 464], [500, 464], [500, 544], [440, 544], [394.5, 550], [379, 544], [379, 530], [372, 520], [375, 511], [380, 506], [382, 493.6]]],
  proud_sporty: [[[405, 485], [422.6, 465.5], [440, 462], [500, 460], [500, 544], [437, 551], [398, 558], [380, 550], [377, 534], [372, 523], [373, 515], [380, 508], [380, 493.6], [391, 488]]],
  full_brainy: [[[373, 502], [384, 495], [391, 479.5], [408.5, 471], [426, 473.6], [437, 460], [486, 471], [500, 530], [500, 600], [230, 600], [230, 465], [254, 462], [275, 467], [286, 481], [289, 499.5], [307, 504], [324, 516], [335.5, 527], [342, 522], [356, 513], [372, 511]]],
  proud_zen: [[[394.5, 516], [401.5, 502], [422.6, 485], [437, 467], [500, 467], [500, 544], [458, 562], [437, 562], [405, 551], [398, 541], [393, 530]]],
};

/**
 * How each item sits. `from` (a point of the item picture) lands on `at` (a point of the head).
 * sx/sy = size, rot = tilt in degrees, arc = how many pixels lower the sides are than the middle
 * at `half` pixels from it, cut = the part the head hides, front = the part that is in front of
 * the ears (a cap's peak), persp = how much wider the right side is (the face looks a bit left),
 * lens = see-through glass painted into the frame, arms = from the frame to the ears,
 * sxAt = width per height, strap = a band around the neck.
 */
const FITS = {
  head_beanie: {
    from: [250, 412], at: [383, 212], sx: 0.55, sy: 0.43, rot: -6, arc: 9, half: 130,
    cut: [[-20, 420], [20, 412], [51, 409], [102, 400], [161, 400], [214, 406], [278, 418], [343, 433], [401, 454], [455, 478], [480, 500], [480, 560], [-20, 560]],
  },
  head_cap: {
    from: [323, 300], at: [398, 228], sx: 0.6, sy: 0.52, rot: -4, arc: 0, half: 130,
    cut: [[92, 218], [125, 215], [173, 228], [232, 254], [286, 286], [323, 300], [366, 294], [404, 278], [420, 268], [446, 278], [473, 292], [489, 308], [499, 322], [499, 380], [80, 380], [91, 255]],
    front: [[-10, 195], [60, 200], [88, 187], [120, 174], [173, 169], [232, 179], [313, 209], [393, 235], [422, 250], [420, 268], [404, 278], [366, 300], [323, 306], [280, 290], [90, 225], [91, 256], [30, 290], [-10, 290]],
  },
  head_crown: {
    from: [257, 375], at: [374, 190], sx: 0.5, sy: 0.42, rot: 0, arc: 8, half: 100,
    cut: [[40, 412], [70, 406], [88, 401], [134, 385], [214, 375], [257, 374], [321, 380], [375, 388], [423, 402], [440, 407], [470, 412], [470, 480], [40, 480]],
  },
  head_wizard: {
    from: [256, 448], at: [380, 200], sx: 0.6, sy: 0.365, rot: 0, arc: 12, half: 150,
    cut: [[-10, 300], [72, 300], [72, 430], [98, 426], [125, 429], [195, 441], [286, 451], [366, 454], [446, 453], [446, 300], [530, 300], [530, 520], [-10, 520]],
  },
  face_round: { from: [256, 105], at: [346, 296], sx: 0.437, sy: 0.437, rot: 1.5, persp: 0.0003, arms: { color: [0.25, 0.17, 0.15], y: 88 } },
  face_star: {
    from: [256, 110], at: [346, 296], sx: 0.437, sy: 0.437, rot: 1.5, persp: 0.0003, arms: { color: [0.8, 0.62, 0.27], y: 88 },
    lens: {
      color: [0.09, 0.12, 0.13], alpha: 0.88,
      polys: [
        [[122, 30], [155, 80], [217, 102], [183, 147], [183, 212], [122, 191], [63, 212], [62, 147], [28, 100], [88, 77]],
        [[390, 30], [355, 80], [294, 102], [328, 147], [328, 212], [390, 191], [450, 212], [450, 147], [484, 102], [423, 77]],
      ],
    },
  },
  face_heart: {
    from: [256, 95], at: [346, 296], sx: 0.437, sy: 0.437, rot: 1.5, persp: 0.0003, arms: { color: [0.93, 0.42, 0.34], y: 60 },
    lens: {
      color: [0.95, 0.4, 0.48], alpha: 0.46,
      polys: [
        [[120, 46], [145, 30], [170, 29], [200, 42], [211, 70], [205, 105], [170, 150], [120, 182], [70, 150], [37, 105], [31, 70], [42, 42], [65, 29], [95, 32]],
        [[392, 46], [415, 32], [445, 29], [470, 42], [482, 70], [475, 105], [445, 150], [392, 182], [345, 150], [310, 105], [300, 70], [310, 45], [345, 30], [370, 32]],
      ],
    },
  },
  face_monocle: { from: [209, 206], at: [406, 296], sx: 0.215, sy: 0.215, rot: 0 },
  neck_scarf: { from: [245, 141], at: [368, 408], sx: 0.485, sy: 0.39, rot: 0, arc: -6, half: 115 },
  neck_bandana: { from: [256, 162], at: [366, 410], sx: 0.46, sy: 0.34, rot: 0, arc: -8, half: 115 },
  neck_medal: { from: [150, 0], at: [358, 384], sx: 0.36, sy: 0.335, sxAt: (v) => 0.36 + 0.3 * clamp((285 - v) / 285), rot: 0 },
  neck_bowtie: { from: [256, 136], at: [350, 433], sx: 0.26, sy: 0.26, rot: 0, strap: [0.17, 0.2, 0.42] },
};

const clamp = (v) => Math.min(1, Math.max(0, v));

function inside(poly, x, y) {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

/** Bilinear sample, premultiplied. Outside the picture = see-through. */
function sample(img, u, v, out) {
  out[0] = out[1] = out[2] = out[3] = 0;
  const x0 = Math.floor(u - 0.5), y0 = Math.floor(v - 0.5);
  for (let y = y0; y <= y0 + 1; y++)
    for (let x = x0; x <= x0 + 1; x++) {
      if (x < 0 || y < 0 || x >= img.w || y >= img.h) continue;
      const k = (1 - Math.abs(u - 0.5 - x)) * (1 - Math.abs(v - 0.5 - y));
      const i = (y * img.w + x) * 4, a = img.d[i + 3] * k;
      out[0] += img.d[i] * a; out[1] += img.d[i + 1] * a; out[2] += img.d[i + 2] * a; out[3] += a;
    }
}

/** Repaints the glass of sunglasses: an even tint you can see the eyes through, with a soft glint. */
function glass(lens, u, v, px) {
  if (!lens.polys.some((p) => inside(p, u, v))) return;
  const glint = Math.abs(((u + v * 0.6) % 262) - 95) < 16 ? 0.14 : 0;
  px[3] = lens.alpha;
  for (let c = 0; c < 3; c++) px[c] = (lens.color[c] + (1 - lens.color[c]) * glint) * lens.alpha;
}

const layer = () => ({ w: S, h: S, d: new Float32Array(S * S * 4) }); // premultiplied while we work
const plane = () => new Float32Array(S * S);

/** Draws an item into head space. Returns the picture and which part of it is in front of the ears. */
function place(img, f) {
  const out = layer(), front = plane(), N = 3, px = [0, 0, 0, 0];
  const r = ((f.rot ?? 0) * Math.PI) / 180, cos = Math.cos(r), sin = Math.sin(r);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const o = (y * S + x) * 4;
      for (let s = 0; s < N * N; s++) {
        const dx = x + ((s % N) + 0.5) / N - f.at[0], dy0 = y + (Math.floor(s / N) + 0.5) / N - f.at[1];
        const dy = dy0 - (f.arc ?? 0) * (dx / (f.half ?? 100)) ** 2;
        const a = cos * dx + sin * dy, b = -sin * dx + cos * dy;
        const v = f.from[1] + b / f.sy;
        let du = a / (f.sxAt ? f.sxAt(v) : f.sx);
        if (f.persp) du = (Math.sqrt(Math.max(0, 1 + 4 * f.persp * du)) - 1) / (2 * f.persp);
        const u = f.from[0] + du;
        if (u < -2 || v < -2 || u > img.w + 2 || v > img.h + 2) continue;
        if (f.cut && inside(f.cut, u, v)) continue;
        sample(img, u, v, px);
        if (f.lens) glass(f.lens, u, v, px);
        for (let c = 0; c < 4; c++) out.d[o + c] += px[c] / (N * N);
        if (f.front && inside(f.front, u, v)) front[y * S + x] += 1 / (N * N);
      }
    }
  return { out, front };
}

/** A soft-edged mask of a polygon. */
function mask(poly) {
  const m = plane(), N = 3;
  const xs = poly.map((p) => p[0]), ys = poly.map((p) => p[1]);
  for (let y = Math.max(0, Math.floor(Math.min(...ys))); y < Math.min(S, Math.max(...ys) + 1); y++)
    for (let x = Math.max(0, Math.floor(Math.min(...xs))); x < Math.min(S, Math.max(...xs) + 1); x++)
      for (let s = 0; s < N * N; s++)
        if (inside(poly, x + ((s % N) + 0.5) / N, y + (Math.floor(s / N) + 0.5) / N)) m[y * S + x] += 1 / (N * N);
  return blur(m, 1);
}

/** Three box blurs, close to a Gaussian. */
function blur(m, r) {
  let a = m;
  for (let pass = 0; pass < 3; pass++)
    for (const [step, line] of [[1, S], [S, 1]]) {
      const b = plane();
      for (let l = 0; l < S; l++) {
        let sum = 0;
        const at = (i) => (i < 0 || i >= S ? 0 : a[l * line + i * step]);
        for (let i = -r; i <= r; i++) sum += at(i);
        for (let i = 0; i < S; i++) {
          b[l * line + i * step] = sum / (2 * r + 1);
          sum += at(i + r + 1) - at(i - r);
        }
      }
      a = b;
    }
  return a;
}

const SHADOW = [0.17, 0.05, 0.02]; // dark warm brown, like the panda's own shadows

/** Puts a shadow (amount 0–1 per pixel) under the item. */
function underlay(out, amount) {
  for (let p = 0; p < S * S; p++) {
    const k = amount[p] * (1 - out.d[p * 4 + 3]);
    if (k <= 0) continue;
    for (let c = 0; c < 3; c++) out.d[p * 4 + c] += SHADOW[c] * k;
    out.d[p * 4 + 3] += k;
  }
}

const moved = (m, dx, dy) => {
  const b = plane();
  for (let y = Math.max(0, dy); y < Math.min(S, S + dy); y++)
    for (let x = Math.max(0, dx); x < Math.min(S, S + dx); x++) b[y * S + x] = m[(y - dy) * S + (x - dx)];
  return b;
};
const alphaOf = (img) => Float32Array.from({ length: S * S }, (_, p) => img.d[p * 4 + 3]);

const ears = () => {
  const l = mask(LEFT_EAR), r = mask(RIGHT_EAR);
  return l.map((v, p) => Math.max(v, r[p]));
};
const headMask = () => mask(HEAD);

function wearHat(img, id, pose, earMask) {
  const { out, front } = place(img, FITS[id]);
  const body = alphaOf(pose);
  // Ears first: they hide the hat, and throw a little shade on it.
  const shade = blur(earMask, 5);
  for (let p = 0; p < S * S; p++) {
    const behind = 1 - front[p];
    const keep = 1 - earMask[p] * body[p] * behind;
    const dark = 1 - 0.45 * clamp(shade[p] * 1.3) * behind;
    for (let c = 0; c < 3; c++) out.d[p * 4 + c] *= keep * dark;
    out.d[p * 4 + 3] *= keep;
  }
  // Then the shadow on the forehead, right under the rim.
  const a = alphaOf(out);
  const near = blur(moved(a, 0, 3), 2), wide = blur(moved(a, 1, 9), 6);
  underlay(out, a.map((_, p) => clamp(0.45 * near[p] + 0.4 * wide[p]) * body[p] * (1 - earMask[p] * 0.75)));
  return out;
}

/** Paints a rounded band along a curve, under what is already there. Lighter on top, darker below. */
function band(out, points, width, color) {
  const pts = [];
  for (let i = 0; i + 1 < points.length; i++)
    for (let t = 0; t < 1; t += 0.02) pts.push([points[i][0] + (points[i + 1][0] - points[i][0]) * t, points[i][1] + (points[i + 1][1] - points[i][1]) * t]);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      let best = Infinity, side = 0;
      if (y < points[0][1] - 80 || y > points[0][1] + 80) continue;
      for (const [px, py] of pts) {
        const d = (px - x) ** 2 + (py - y) ** 2;
        if (d < best) { best = d; side = y - py; }
      }
      const a = clamp(width / 2 - Math.sqrt(best) + 0.5), p = (y * S + x) * 4, k = a * (1 - out.d[p + 3]);
      if (k <= 0) continue;
      const light = 1.12 - 0.5 * clamp(side / width + 0.5);
      for (let c = 0; c < 3; c++) out.d[p + c] += clamp(color[c] * light) * k;
      out.d[p + 3] += k;
    }
}

function wearGlasses(img, id, pose, earMask) {
  const f = FITS[id];
  const { out } = place(img, f);
  const body = alphaOf(pose);
  if (f.arms) {
    const y = f.at[1] + (f.arms.y - f.from[1]) * f.sy;
    const arms = layer();
    band(arms, [[452, y + 3], [490, y - 6], [530, y - 20]], 11, f.arms.color); // right, up to the ear
    band(arms, [[242, y - 2], [214, y - 8]], 10, f.arms.color); // left, round the side of the head
    for (let p = 0; p < S * S; p++) {
      const k = body[p] * (1 - earMask[p]) * (1 - out.d[p * 4 + 3]);
      for (let c = 0; c < 4; c++) out.d[p * 4 + c] += arms.d[p * 4 + c] * k;
    }
  }
  const a = alphaOf(out), soft = blur(moved(a, 1, 5), 3);
  underlay(out, a.map((_, p) => 0.42 * soft[p] * body[p] * (1 - earMask[p])));
  return out;
}

function wearNeck(img, id, pose, key, head) {
  const f = FITS[id];
  const { out } = place(img, f);
  if (f.strap) {
    const arc = [];
    for (let t = 0; t <= 1.001; t += 0.1) arc.push([276 + 186 * t, 390 + 40 * Math.sin(Math.PI * t)]);
    band(out, arc, 15, f.strap);
  }
  const body = alphaOf(pose);
  const hide = plane();
  for (const poly of IN_FRONT[key] ?? []) mask(poly).forEach((v, p) => (hide[p] = Math.max(hide[p], v)));
  // The chin hides the back half and shades what is right under it; hands and books do the same.
  const chin = blur(moved(head, 0, 5), 6), hands = blur(hide, 4);
  for (let p = 0; p < S * S; p++) {
    const keep = (1 - head[p] * body[p]) * (1 - hide[p] * body[p]);
    const dark = (1 - 0.62 * clamp(chin[p] * 1.2)) * (1 - 0.4 * hands[p]);
    for (let c = 0; c < 3; c++) out.d[p * 4 + c] *= keep * dark;
    out.d[p * 4 + 3] *= keep;
  }
  const a = alphaOf(out), near = blur(moved(a, 0, 3), 2), wide = blur(moved(a, 2, 8), 6);
  underlay(out, a.map((_, p) => clamp(0.4 * near[p] + 0.35 * wide[p]) * body[p] * (1 - head[p]) * (1 - hide[p])));
  return out;
}

/** Moves a picture between head space and proud_sage (dir 1 = onto the sage pose, -1 = back). */
function sage(img, dir) {
  const out = layer(), px = [0, 0, 0, 0], N = 2;
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++)
      for (let s = 0; s < N * N; s++) {
        const X = x + ((s % N) + 0.5) / N, Y = y + (Math.floor(s / N) + 0.5) / N;
        if (dir > 0) sample(img, (X - SAGE.x0) / SAGE.kx, (Y - SAGE.y0) / SAGE.ky, px);
        else sample(img, X * SAGE.kx + SAGE.x0, Y * SAGE.ky + SAGE.y0, px);
        for (let c = 0; c < 4; c++) out.d[(y * S + x) * 4 + c] += px[c] / (N * N);
      }
  return out;
}

let masks;
/** The see-through layer (768×768) that puts outfit `id` on pose `key`. */
export function wear(img, id, pose, key) {
  masks ??= { ears: ears(), head: headMask() };
  const isSage = key === 'proud_sage';
  const body = isSage ? sage(pose, -1) : pose;
  const slot = id.split('_')[0];
  const out =
    slot === 'head' ? wearHat(img, id, body, masks.ears)
    : slot === 'face' ? wearGlasses(img, id, body, masks.ears)
    : wearNeck(img, id, body, key, masks.head);
  const straight = finish(out);
  return isSage ? finish(sage(straight, 1)) : straight;
}

/** Back to normal (not premultiplied) colors. */
function finish(img) {
  const d = Float32Array.from(img.d);
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 0) for (let c = 0; c < 3; c++) d[i + c] = clamp(d[i + c] / d[i + 3]);
  return { w: img.w, h: img.h, d };
}
