/* png.mjs - is this a PNG the game can draw, and where does it draw.
 *
 * The same refusals as the engine's reader (the game engine), so a font or picture
 * the game would leave out is named here: a damaged or cut short file, image
 * data that is not zlib, or is more or less than the header promises. The
 * inflate is held to the size the header promises, so a small file cannot
 * ask for a huge buffer. */
import zlib from 'node:zlib';

const SIG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const CHANNELS = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 };
const DEPTHS = { 0: [1, 2, 4, 8, 16], 2: [8, 16], 3: [1, 2, 4, 8], 4: [8, 16], 6: [8, 16] };
const ADAM7 = [[0, 0, 8, 8], [4, 0, 8, 8], [0, 4, 4, 8], [2, 0, 4, 4], [0, 2, 2, 4], [1, 0, 2, 2], [0, 1, 1, 2]];

const CRC = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(b) {
  let c = 0xffffffff;
  for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function unfilter(raw, at, rb, bpp, first) {
  const f = raw[at];
  const r = at + 1;
  const up = r - rb - 1;
  if (f === 0) return;
  for (let i = 0; i < rb; i++) {
    const a = i >= bpp ? raw[r + i - bpp] : 0;
    const b = first ? 0 : raw[up + i];
    let add = a;
    if (f === 2) add = b;
    else if (f === 3) add = (a + b) >> 1;
    else if (f === 4) {
      const c = first || i < bpp ? 0 : raw[up + i - bpp];
      const p = a + b - c;
      const [pa, pb, pc] = [Math.abs(p - a), Math.abs(p - b), Math.abs(p - c)];
      add = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
    }
    raw[r + i] += add;
  }
}

/* bytes -> { w, h, alpha } (alpha: a byte a pixel, only with opts.alpha), or
 * throws Error(why). maxSide: the most pixels a side may be. */
export function readPng(bytes, maxSide, opts = {}) {
  const b = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.length);
  if (b.length < 33 || SIG.some((v, i) => b[i] !== v) || b.readUInt32BE(8) !== 13 || b.toString('latin1', 12, 16) !== 'IHDR') throw new Error('it is not a PNG');
  const [w, h] = [b.readUInt32BE(16), b.readUInt32BE(20)];
  const [depth, ctype, interlace] = [b[24], b[25], b[28]];
  if (!w || !h || !(DEPTHS[ctype] || []).includes(depth) || b[26] || b[27] || interlace > 1) throw new Error('it is a kind of PNG the game does not read');
  if (w > maxSide || h > maxSide) throw new Error(`it is ${w}x${h}, and the most is ${maxSide}x${maxSide}`);
  const idat = [];
  let at = 8, done = false, ended = false, plte = 0, trns = null;
  while (!ended && at + 12 <= b.length) {
    const n = b.readUInt32BE(at);
    if (n > b.length - at - 12) throw new Error('the file is cut short');
    const type = b.toString('latin1', at + 4, at + 8);
    const d = b.subarray(at + 8, at + 8 + n);
    if (crc32(b.subarray(at + 4, at + 8 + n)) !== b.readUInt32BE(at + 8 + n)) throw new Error('the file is damaged (a checksum is wrong)');
    if (type === 'IDAT') {
      if (done) throw new Error('the file is damaged (its image data is split up)');
      idat.push(d);
    } else {
      done = idat.length > 0;
      if (type === 'IEND') ended = true;
      else if (type === 'PLTE') {
        if (done || plte || !n || n % 3 || n > 768) throw new Error('the file is damaged (its palette)');
        plte = n / 3;
      } else if (type === 'tRNS') { if (!done) trns = d; } else if (!(b[at + 4] & 0x20) && type !== 'IHDR') throw new Error('it has a part the game does not read');
    }
    at += 12 + n;
  }
  if (!ended || !idat.length) throw new Error('the file is cut short');
  if (ctype === 3 && !plte) throw new Error('the file is damaged (its palette is missing)');
  const bits = CHANNELS[ctype] * depth;
  const bpp = Math.ceil(bits / 8);
  const passes = (interlace ? ADAM7 : [[0, 0, 1, 1]])
    .map(([x0, y0, dx, dy]) => ({ x0, y0, dx, dy, pw: Math.max(0, Math.ceil((w - x0) / dx)), ph: Math.max(0, Math.ceil((h - y0) / dy)) }))
    .filter((p) => p.pw && p.ph)
    .map((p) => ({ ...p, rb: Math.ceil((p.pw * bits) / 8) }));
  const size = passes.reduce((s, p) => s + p.ph * (p.rb + 1), 0);
  let raw;
  try {
    raw = zlib.inflateSync(Buffer.concat(idat), { maxOutputLength: size });
  } catch (e) {
    throw new Error(e.code === 'ERR_BUFFER_TOO_LARGE' ? 'its image data is bigger than the image' : 'its image data is damaged');
  }
  if (raw.length !== size) throw new Error('its image data is smaller than the image');
  const alpha = opts.alpha ? new Uint8Array(w * h) : null;
  const byte = depth === 16 ? 2 : 1;
  let o = 0;
  for (const p of passes) {
    for (let y = 0; y < p.ph; y++, o += p.rb + 1) {
      if (raw[o] > 4) throw new Error('the file is damaged (a row filter)');
      if (!alpha) continue;
      unfilter(raw, o, p.rb, bpp, y === 0);
      for (let x = 0; x < p.pw; x++) {
        let v = 255;
        if (ctype === 6 || ctype === 4) v = raw[o + 1 + (x + 1) * bpp - byte];
        else if (trns && ctype === 3) {
          const i = (raw[o + 1 + ((x * depth) >> 3)] >> (8 - depth - ((x * depth) & 7))) & ((1 << depth) - 1);
          v = i < trns.length ? trns[i] : 255;
        } else if (trns && (ctype === 0 ? trns.length === 2 : trns.length === 6)) {
          /* one colour is see-through */
          const s = (c) => (depth === 16 ? raw.readUInt16BE(o + 1 + (x * CHANNELS[ctype] + c) * 2)
            : depth === 8 ? raw[o + 1 + x * CHANNELS[ctype] + c]
              : (raw[o + 1 + ((x * depth) >> 3)] >> (8 - depth - ((x * depth) & 7))) & ((1 << depth) - 1));
          if (Array.from({ length: CHANNELS[ctype] }, (_, c) => s(c) === trns.readUInt16BE(c * 2)).every(Boolean)) v = 0;
        }
        alpha[(p.y0 + y * p.dy) * w + p.x0 + x * p.dx] = v;
      }
    }
  }
  return { w, h, alpha };
}
