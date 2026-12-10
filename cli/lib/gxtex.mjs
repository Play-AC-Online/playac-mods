/* gxtex.mjs - a PNG to the GameCube texture formats a .acm holds.
 *
 * decodePng: 8- and 16-bit PNGs of every colour type, not interlaced, to RGBA8.
 * fflate (the game's own build, contract.mjs) inflates, so no native code.
 * rgb5a3: the GameCube's 16-bit colour, as the palettes and RGB5A3 texels hold it.
 * encodeTexture: quantise and tile into CI4, CI8 or RGB5A3, GX's block layout. */
import { fflate } from './contract.mjs';
import { TEX } from './acm.mjs';

/* RGBA8 -> RGB5A3: opaque is 1 r5 g5 b5, else 0 a3 r4 g4 b4. */
export function rgb5a3(r, g, b, a) {
  if (a >= 0xe0) return 0x8000 | ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
  return ((a >> 5) << 12) | ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
}

/* RGB5A3 -> [r, g, b, a], as the engine's decode_rgb5a3_entry expands it. */
export function rgb5a3ToRgba(v) {
  if (v & 0x8000) {
    const x = (c) => (c << 3) | (c >> 2);
    return [x((v >> 10) & 31), x((v >> 5) & 31), x(v & 31), 255];
  }
  const x4 = (c) => (c << 4) | c;
  const a = (v >> 12) & 7;
  return [x4((v >> 8) & 15), x4((v >> 4) & 15), x4(v & 15), (a << 5) | (a << 2) | (a >> 1)];
}

const PNG_SIG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

/* bytes -> { w, h, rgba } or throws Error(reason). */
export function decodePng(bytes) {
  const b = bytes;
  if (!b || b.length < 8 || PNG_SIG.some((v, i) => b[i] !== v)) throw new Error('is not a PNG');
  const u32 = (o) => ((b[o] << 24) >>> 0) + (b[o + 1] << 16) + (b[o + 2] << 8) + b[o + 3];
  let o = 8, w = 0, h = 0, depth = 0, ctype = 0, interlace = 0;
  let plte = null, trns = null;
  const idat = [];
  while (o + 8 <= b.length) {
    const len = u32(o), type = String.fromCharCode(b[o + 4], b[o + 5], b[o + 6], b[o + 7]);
    const d = b.subarray(o + 8, o + 8 + len);
    if (o + 12 + len > b.length) throw new Error('is a PNG cut short');
    if (type === 'IHDR') { w = u32(o + 8); h = u32(o + 12); depth = d[8]; ctype = d[9]; interlace = d[12]; }
    else if (type === 'PLTE') plte = d;
    else if (type === 'tRNS') trns = d;
    else if (type === 'IDAT') idat.push(d);
    else if (type === 'IEND') break;
    o += 12 + len;
  }
  const chans = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[ctype];
  if (!w || !h || !chans || ![1, 2, 4, 8, 16].includes(depth)) throw new Error('is a PNG of a kind the converter does not read');
  if (interlace) throw new Error('is an interlaced PNG: save it without interlacing');
  if (w > 4096 || h > 4096) throw new Error(`is ${w}x${h}, far past the 128x128 a model texture may be`);
  let raw;
  const joined = new Uint8Array(idat.reduce((s, x) => s + x.length, 0));
  idat.reduce((at, x) => { joined.set(x, at); return at + x.length; }, 0);
  try { raw = fflate.unzlibSync(joined); } catch (e) { throw new Error(`is a damaged PNG (${e.message})`); }
  const bpp = Math.max(1, (chans * depth) >> 3);
  const stride = Math.ceil((w * chans * depth) / 8);
  if (raw.length < h * (stride + 1)) throw new Error('is a damaged PNG (its image data is short)');
  const cur = new Uint8Array(stride), prev = new Uint8Array(stride);
  const rgba = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)];
    const line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? cur[x - bpp] : 0, up = prev[x], c = x >= bpp ? prev[x - bpp] : 0;
      let v = line[x];
      if (f === 1) v += a; else if (f === 2) v += up; else if (f === 3) v += (a + up) >> 1;
      else if (f === 4) { const p = a + up - c, pa = Math.abs(p - a), pb = Math.abs(p - up), pc = Math.abs(p - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? up : c; }
      else if (f !== 0) throw new Error('is a damaged PNG (a bad row filter)');
      cur[x] = v & 0xff;
    }
    const sample = (i) => {
      if (depth === 8) return cur[i];
      if (depth === 16) return cur[2 * i];
      const per = 8 / depth, byte = cur[Math.floor(i / per)], shift = 8 - depth * ((i % per) + 1);
      return (byte >> shift) & ((1 << depth) - 1);
    };
    const scale = depth < 8 && ctype !== 3 ? 255 / ((1 << depth) - 1) : 1;
    for (let x = 0; x < w; x++) {
      const p = (y * w + x) * 4;
      if (ctype === 3) {
        const k = sample(x);
        if (!plte || k * 3 + 2 >= plte.length) throw new Error('is a damaged PNG (an index past its palette)');
        rgba[p] = plte[k * 3]; rgba[p + 1] = plte[k * 3 + 1]; rgba[p + 2] = plte[k * 3 + 2];
        rgba[p + 3] = trns && k < trns.length ? trns[k] : 255;
      } else if (ctype === 0 || ctype === 4) {
        const g = Math.round(sample(x * chans) * scale);
        rgba[p] = rgba[p + 1] = rgba[p + 2] = g;
        rgba[p + 3] = ctype === 4 ? sample(x * chans + 1) : 255;
      } else {
        rgba[p] = sample(x * chans); rgba[p + 1] = sample(x * chans + 1); rgba[p + 2] = sample(x * chans + 2);
        rgba[p + 3] = ctype === 6 ? sample(x * chans + 3) : 255;
      }
    }
    prev.set(cur);
  }
  return { w, h, rgba };
}

/* Median cut over RGB5A3 colours (with counts) to at most k; returns the palette
 * and a map from colour to index. */
function medianCut(counts, k) {
  const cols = [...counts.keys()].map((v) => ({ v, rgba: rgb5a3ToRgba(v), n: counts.get(v) }));
  let boxes = [cols];
  while (boxes.length < k) {
    let best = -1, bestRange = 0, bestAxis = 0;
    boxes.forEach((bx, i) => {
      if (bx.length < 2) return;
      for (let a = 0; a < 4; a++) {
        let lo = 255, hi = 0;
        for (const c of bx) { lo = Math.min(lo, c.rgba[a]); hi = Math.max(hi, c.rgba[a]); }
        if (hi - lo > bestRange) { bestRange = hi - lo; best = i; bestAxis = a; }
      }
    });
    if (best < 0) break;
    const bx = boxes[best].sort((p, q) => p.rgba[bestAxis] - q.rgba[bestAxis]);
    const total = bx.reduce((s, c) => s + c.n, 0);
    let acc = 0, cut = 1;
    for (let i = 0; i < bx.length - 1; i++) { acc += bx[i].n; if (acc * 2 >= total) { cut = i + 1; break; } }
    boxes.splice(best, 1, bx.slice(0, cut), bx.slice(cut));
  }
  const palette = boxes.map((bx) => {
    const t = bx.reduce((s, c) => s + c.n, 0);
    const m = [0, 1, 2, 3].map((a) => Math.round(bx.reduce((s, c) => s + c.rgba[a] * c.n, 0) / t));
    return rgb5a3(m[0], m[1], m[2], m[3]);
  });
  const index = new Map();
  boxes.forEach((bx, i) => { for (const c of bx) index.set(c.v, i); });
  return { palette, index };
}

/* Texels in GX's tiled order: blocks of bw x bh texels, left to right, top to bottom. */
function tile(w, h, bw, bh, put) {
  for (let by = 0; by < h; by += bh) {
    for (let bx = 0; bx < w; bx += bw) {
      for (let y = by; y < by + bh; y++) for (let x = bx; x < bx + bw; x++) put(x, y);
    }
  }
}

/* { w, h, rgba } -> { texture, texels, palette, colours, lossy }. format: '' (the
 * smallest exact one), 'ci4', 'ci8' or 'rgb5a3'. */
export function encodeTexture(img, format = '') {
  const { w, h, rgba } = img;
  const px = new Uint16Array(w * h);
  const counts = new Map();
  for (let i = 0; i < w * h; i++) {
    const v = rgb5a3(rgba[4 * i], rgba[4 * i + 1], rgba[4 * i + 2], rgba[4 * i + 3]);
    px[i] = v;
    counts.set(v, (counts.get(v) || 0) + 1);
  }
  const colours = counts.size;
  let texture = { ci4: TEX.CI4, ci8: TEX.CI8, rgb5a3: TEX.RGB5A3 }[format];
  if (!texture) texture = colours <= 16 ? TEX.CI4 : colours <= 256 ? TEX.CI8 : TEX.RGB5A3;
  if (texture === TEX.RGB5A3) {
    const out = new Uint8Array(w * h * 2);
    let o = 0;
    tile(w, h, 4, 4, (x, y) => { const v = px[y * w + x]; out[o++] = v >> 8; out[o++] = v & 0xff; });
    return { texture, texels: out, palette: null, colours, lossy: false };
  }
  const k = texture === TEX.CI4 ? 16 : 256;
  const { palette, index } = medianCut(counts, k);
  while (palette.length < k) palette.push(palette.length ? palette[palette.length - 1] : 0x8000);
  const idx = (x, y) => index.get(px[y * w + x]);
  let out;
  if (texture === TEX.CI4) {
    out = new Uint8Array((w * h) / 2);
    let o = 0, hi = -1;
    tile(w, h, 8, 8, (x, y) => {
      if (hi < 0) hi = idx(x, y);
      else { out[o++] = (hi << 4) | idx(x, y); hi = -1; }
    });
  } else {
    out = new Uint8Array(w * h);
    let o = 0;
    tile(w, h, 8, 4, (x, y) => { out[o++] = idx(x, y); });
  }
  return { texture, texels: out, palette, colours, lossy: colours > k };
}
