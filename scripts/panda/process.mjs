// Turns the Gemini panda images into app assets (Phase 6a). Run: npm run panda
//
// In:  assets/panda/raw/*.png   (names from docs/panda-prompts.md; flat green background)
// Out: assets/panda/<name>.png  (green removed; panda images 768×768, outfits trimmed, max 512)
//      assets/panda/blink_<key>.png (optional eyes-closed copy of a panda image: only the part that
//      changed (the eyes) is copied onto the pose, so a blink never makes the panda jump)
//      assets/panda/worn/<item>__<pose>.png (the item fitted onto the panda, see wear.mjs; hats and
//      glasses need only two versions, `any` and proud_sage, because the other poses share one head)
//      src/features/panda/art.generated.ts (lists the images that exist)
//
// Only PNG input. Nothing here runs in the app.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PNG } from 'pngjs';

import { wear } from './wear.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const RAW = path.join(ROOT, 'assets/panda/raw');
const OUT = path.join(ROOT, 'assets/panda');
const WORN = path.join(OUT, 'worn');
const GEN = path.join(ROOT, 'src/features/panda/art.generated.ts');

const STYLES = ['sage', 'brainy', 'zen', 'sporty', 'muscular'];
const PANDA_KEYS = [...STYLES.map((s) => `proud_${s}`), ...STYLES.map((s) => `full_${s}`), 'grumpy'];
const OUTFIT_IDS = [
  'head_beanie', 'head_cap', 'head_crown', 'head_wizard',
  'face_round', 'face_star', 'face_heart', 'face_monocle',
  'neck_scarf', 'neck_bowtie', 'neck_bandana', 'neck_medal',
];
const PANDA_SIZE = 768;
const OUTFIT_MAX = 512;

/** Reads a PNG as { w, h, d: Float32Array RGBA 0–1 }. */
function read(file) {
  const png = PNG.sync.read(fs.readFileSync(file));
  const d = new Float32Array(png.width * png.height * 4);
  for (let i = 0; i < d.length; i++) d[i] = png.data[i] / 255;
  return { w: png.width, h: png.height, d };
}

function write(img, file) {
  const png = new PNG({ width: img.w, height: img.h });
  for (let i = 0; i < img.d.length; i++) png.data[i] = Math.round(Math.min(1, Math.max(0, img.d[i])) * 255);
  fs.writeFileSync(file, PNG.sync.write(png, { colorType: 6 }));
}

/**
 * Removes the green background: clearly green pixels become see-through, edge pixels partly, and
 * the green tint ("spill") on the remaining edges is taken out.
 */
function keyGreen(img) {
  const { d } = img;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], g = d[i + 1], b = d[i + 2];
    const other = Math.max(r, b);
    const green = g - other; // how much greener than the other channels
    let a = d[i + 3];
    if (green > 0.35 && g > 0.45) a = 0;
    else if (green > 0.12) a *= 1 - (green - 0.12) / 0.23;
    if (green > 0.04) d[i + 1] = other + 0.04; // despill
    d[i + 3] = a;
  }
  return img;
}

function crop(img, x0, y0, w, h) {
  const d = new Float32Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    const from = ((y0 + y) * img.w + x0) * 4;
    d.set(img.d.subarray(from, from + w * 4), y * w * 4);
  }
  return { w, h, d };
}

/** Center square crop (in case the image isn't square). */
function square(img) {
  const s = Math.min(img.w, img.h);
  return crop(img, Math.floor((img.w - s) / 2), Math.floor((img.h - s) / 2), s, s);
}

/** The box around the visible pixels plus a small margin. */
function bounds(img, pad) {
  let x0 = img.w, y0 = img.h, x1 = -1, y1 = -1;
  for (let y = 0; y < img.h; y++)
    for (let x = 0; x < img.w; x++)
      if (img.d[(y * img.w + x) * 4 + 3] > 0.04) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
  if (x1 < 0) throw new Error('nothing left after removing the green');
  x0 = Math.max(0, x0 - pad);
  y0 = Math.max(0, y0 - pad);
  x1 = Math.min(img.w - 1, x1 + pad);
  y1 = Math.min(img.h - 1, y1 + pad);
  return [x0, y0, x1 - x0 + 1, y1 - y0 + 1];
}

function trim(img, pad = 4) {
  return crop(img, ...bounds(img, pad));
}

/** Box-filter downscale (premultiplied alpha, so edges don't get dark fringes). Never upscales. */
function resize(img, w, h) {
  if (w >= img.w && h >= img.h) return img;
  const out = new Float32Array(w * h * 4);
  const sx = img.w / w, sy = img.h / h;
  for (let y = 0; y < h; y++) {
    const ya = y * sy, yb = ya + sy;
    for (let x = 0; x < w; x++) {
      const xa = x * sx, xb = xa + sx;
      let r = 0, g = 0, b = 0, a = 0, area = 0;
      for (let py = Math.floor(ya); py < Math.ceil(yb); py++) {
        const wy = Math.min(yb, py + 1) - Math.max(ya, py);
        for (let px = Math.floor(xa); px < Math.ceil(xb); px++) {
          const wx = Math.min(xb, px + 1) - Math.max(xa, px);
          const k = wx * wy;
          const i = (py * img.w + px) * 4;
          const pa = img.d[i + 3] * k;
          r += img.d[i] * pa; g += img.d[i + 1] * pa; b += img.d[i + 2] * pa;
          a += pa; area += k;
        }
      }
      const o = (y * w + x) * 4;
      out[o] = a ? r / a : 0; out[o + 1] = a ? g / a : 0; out[o + 2] = a ? b / a : 0;
      out[o + 3] = a / area;
    }
  }
  return { w, h, d: out };
}

function rawFile(name) {
  const f = path.join(RAW, `${name}.png`);
  return fs.existsSync(f) ? f : null;
}

/** Brightness × alpha sampled every `step` pixels, for comparing two images. */
function lumaGrid(img, step) {
  const gw = Math.floor(img.w / step), gh = Math.floor(img.h / step);
  const g = new Float32Array(gw * gh);
  for (let y = 0; y < gh; y++)
    for (let x = 0; x < gw; x++) {
      const i = (y * step * img.w + x * step) * 4;
      g[y * gw + x] = (0.3 * img.d[i] + 0.59 * img.d[i + 1] + 0.11 * img.d[i + 2] + 0.5) * img.d[i + 3];
    }
  return { gw, gh, g };
}

/** Mean difference of two grids with b moved by (dx, dy) cells (ignores a border of 8 cells). */
function gridDiff(a, b, dx, dy) {
  let sum = 0, n = 0;
  for (let y = 8; y < a.gh - 8; y++)
    for (let x = 8; x < a.gw - 8; x++) {
      sum += Math.abs(a.g[y * a.gw + x] - b.g[(y - dy) * b.gw + (x - dx)]);
      n++;
    }
  return sum / n;
}

/** Moves an image by whole pixels (what moves out is lost, what comes in is see-through). */
function shift(img, dx, dy) {
  const d = new Float32Array(img.d.length);
  for (let y = 0; y < img.h; y++) {
    const sy = y - dy;
    if (sy < 0 || sy >= img.h) continue;
    for (let x = 0; x < img.w; x++) {
      const sx = x - dx;
      if (sx < 0 || sx >= img.w) continue;
      const from = (sy * img.w + sx) * 4;
      d.set(img.d.subarray(from, from + 4), (y * img.w + x) * 4);
    }
  }
  return { w: img.w, h: img.h, d };
}

/**
 * Lines the eyes-closed copy up with the pose, finds the box where they really differ (the eyes)
 * and copies only that box, with soft edges, onto the pose.
 */
function blinkPatch(base, blink) {
  // 1. Line up: coarse search on a 4 px grid (±20 px), then ±3 px around the best.
  const A4 = lumaGrid(base, 4), B4 = lumaGrid(blink, 4);
  let coarse = { dx: 0, dy: 0, e: Infinity };
  for (let dy = -5; dy <= 5; dy++)
    for (let dx = -5; dx <= 5; dx++) {
      const e = gridDiff(A4, B4, dx, dy);
      if (e < coarse.e) coarse = { dx, dy, e };
    }
  const A2 = lumaGrid(base, 2);
  let fine = { dx: coarse.dx * 4, dy: coarse.dy * 4, e: Infinity };
  for (let dy = coarse.dy * 4 - 3; dy <= coarse.dy * 4 + 3; dy++)
    for (let dx = coarse.dx * 4 - 3; dx <= coarse.dx * 4 + 3; dx++) {
      const e = gridDiff(A2, lumaGrid(shift(blink, dx, dy), 2), 0, 0);
      if (e < fine.e) fine = { dx, dy, e };
    }
  const moved = shift(blink, fine.dx, fine.dy);

  // 2. The box around the 16 px cells where many pixels clearly changed.
  const CELL = 16, cw = Math.ceil(base.w / CELL), ch = Math.ceil(base.h / CELL);
  const count = new Uint16Array(cw * ch);
  for (let y = 0; y < base.h; y++)
    for (let x = 0; x < base.w; x++) {
      const i = (y * base.w + x) * 4;
      const a = Math.max(base.d[i + 3], moved.d[i + 3]);
      let dc = 0;
      for (let c = 0; c < 3; c++) dc = Math.max(dc, Math.abs(base.d[i + c] - moved.d[i + c]));
      if (Math.max(dc * a, Math.abs(base.d[i + 3] - moved.d[i + 3])) > 0.15) count[Math.floor(y / CELL) * cw + Math.floor(x / CELL)]++;
    }
  let x0 = cw, y0 = ch, x1 = -1, y1 = -1;
  for (let cy = 0; cy < ch; cy++)
    for (let cx = 0; cx < cw; cx++)
      if (count[cy * cw + cx] > CELL * CELL * 0.2) {
        x0 = Math.min(x0, cx); x1 = Math.max(x1, cx); y0 = Math.min(y0, cy); y1 = Math.max(y1, cy);
      }
  if (x1 < 0) return { img: base, box: null, shift: fine };
  const PAD = 12, FEATHER = 10;
  const box = {
    x0: Math.max(0, x0 * CELL - PAD), y0: Math.max(0, y0 * CELL - PAD),
    x1: Math.min(base.w, (x1 + 1) * CELL + PAD), y1: Math.min(base.h, (y1 + 1) * CELL + PAD),
  };

  // 3. Copy the box, fading in over the outer FEATHER pixels.
  const out = { w: base.w, h: base.h, d: Float32Array.from(base.d) };
  for (let y = box.y0; y < box.y1; y++)
    for (let x = box.x0; x < box.x1; x++) {
      const edge = Math.min(x - box.x0, box.x1 - 1 - x, y - box.y0, box.y1 - 1 - y);
      const k = Math.min(1, edge / FEATHER);
      const i = (y * base.w + x) * 4;
      for (let c = 0; c < 4; c++) out.d[i + c] = base.d[i + c] * (1 - k) + moved.d[i + c] * k;
    }
  return { img: out, box, shift: fine };
}

/** Writes the item as worn on each pose: only the box it covers, and where that box goes. */
function fitted(id, img) {
  const keys = id.startsWith('neck_') ? PANDA_KEYS : ['proud_zen', 'proud_sage'];
  made.worn[id] = {};
  for (const key of keys) {
    if (!bases[key]) continue;
    const layer = wear(img, id, bases[key], key);
    const [x, y, w, h] = bounds(layer, 2);
    const pose = id.startsWith('neck_') || key === 'proud_sage' ? key : 'any';
    write(crop(layer, x, y, w, h), path.join(WORN, `${id}__${pose}.png`));
    made.worn[id][pose] = { x, y, w, h };
    if (y === 0) console.log(`worn    ${id} on ${key} touches the top edge: part of it may be cut off`);
  }
}

const made = { panda: {}, outfits: {}, blink: {}, worn: {} };
const bases = {};
fs.rmSync(WORN, { recursive: true, force: true });
fs.mkdirSync(WORN, { recursive: true });
const missing = [];

for (const key of PANDA_KEYS) {
  const f = rawFile(key);
  if (!f) { missing.push(`${key}.png`); continue; }
  const img = resize(keyGreen(square(read(f))), PANDA_SIZE, PANDA_SIZE);
  write(img, path.join(OUT, `${key}.png`));
  made.panda[key] = { w: img.w, h: img.h };
  bases[key] = img;
  console.log(`panda   ${key}  ${img.w}×${img.h}`);
}

for (const key of PANDA_KEYS) {
  const f = rawFile(`blink_${key}`);
  if (!f) continue;
  if (!bases[key]) { console.log(`blink   ${key}  skipped: ${key}.png isn't there`); continue; }
  const raw = resize(keyGreen(square(read(f))), PANDA_SIZE, PANDA_SIZE);
  const { img, box, shift: s } = blinkPatch(bases[key], raw);
  if (!box) { console.log(`blink   ${key}  skipped: no difference found (are the eyes closed?)`); continue; }
  write(img, path.join(OUT, `blink_${key}.png`));
  made.blink[key] = { w: img.w, h: img.h };
  const bw = box.x1 - box.x0, bh = box.y1 - box.y0;
  const big = (bw * bh) / (img.w * img.h) > 0.12 ? '  <- big change, check it' : '';
  console.log(`blink   ${key}  moved ${s.dx},${s.dy} px, eye box ${bw}×${bh} at ${box.x0},${box.y0}${big}`);
}

for (const id of OUTFIT_IDS) {
  const f = rawFile(`outfit_${id}`);
  if (!f) { missing.push(`outfit_${id}.png`); continue; }
  let img = trim(keyGreen(read(f)));
  const k = Math.min(1, OUTFIT_MAX / Math.max(img.w, img.h));
  img = resize(img, Math.round(img.w * k), Math.round(img.h * k));
  write(img, path.join(OUT, `${id}.png`));
  made.outfits[id] = { w: img.w, h: img.h };
  console.log(`outfit  ${id}  ${img.w}×${img.h}`);
  fitted(id, img);
}

const entry = (name, s, file) => `  ${name}: { src: require('../../../assets/panda/${file}.png'), w: ${s.w}, h: ${s.h} },`;
const list = (o, prefix = '') =>
  Object.keys(o).length ? '\n' + Object.entries(o).map(([k, s]) => entry(k, s, prefix + k)).join('\n') + '\n' : '';
const wornList = Object.entries(made.worn)
  .map(([id, poses]) =>
    `  ${id}: {\n` +
    Object.entries(poses)
      .map(([k, b]) => `    ${k}: { src: require('../../../assets/panda/worn/${id}__${k}.png'), x: ${b.x}, y: ${b.y}, w: ${b.w}, h: ${b.h} },\n`)
      .join('') +
    '  },\n')
  .join('');
const gen = `// GENERATED by \`npm run panda\` (scripts/panda/process.mjs). Don't edit by hand.
// Lists only the images that exist in assets/panda, so the app falls back to the emoji until they do.
import type { PandaArt } from './art';

export const PANDA_ART: PandaArt['panda'] = {${list(made.panda)}};

/** Eyes-closed copies for blinking (only poses whose eyes are open have one). */
export const BLINK_ART: PandaArt['blink'] = {${list(made.blink, 'blink_')}};

export const OUTFIT_ART: PandaArt['outfits'] = {${list(made.outfits)}};

/** Outfits fitted onto the panda; the box is in pixels of the ${PANDA_SIZE}×${PANDA_SIZE} panda image. */
export const WORN_ART: PandaArt['worn'] = {
${wornList}};
`;
fs.writeFileSync(GEN, gen);
console.log(
  `\n${Object.keys(made.panda).length}/${PANDA_KEYS.length} panda images, ${Object.keys(made.blink).length} blinks, ` +
    `${Object.keys(made.outfits).length}/${OUTFIT_IDS.length} outfits.`,
);
if (missing.length) console.log(`Not there yet: ${missing.join(', ')}`);
