/* texkey.mjs - the texture-pack name of a texture, as the game computes it.
 *
 * The engine looks a texture up by a Dolphin-style key (the game engine
 * texpack_key and the game engine pc_texpack_build_name):
 *
 *   tex1_<w>x<h>_<XXH64 of the texels>[_<XXH64 of the palette entries used>|_$]_<fmt>
 *
 * - the texels are the GX-tiled big-endian bytes the game binds, gc_texture_data_size
 *   of them (whole 8x8, 8x4 or 4x4 blocks of 32 bytes), XXH64 with seed 0;
 * - a CI4 or CI8 texture with a palette adds the XXH64 of the entries its texels use,
 *   min..max index, as big-endian u16 (what the disc holds and what the file holds);
 * - fmt is GX's: 8 CI4, 9 CI8, 5 RGB5A3.
 *
 * A mod's own model textures are known at pack time (the converted .acm), so the CLI
 * names a modder's HD picture for them (check.mjs hdModelPictures). The host test
 * (pc/tests/test_pc_texkey_acm.c, fed by gen-acm-fixtures.mjs) holds this name equal to
 * the engine's pc_texpack_texture_names for the same .acm material.
 *
 * Pure JS (BigInt), no node: imports. */
import { TEX, PAL } from './acm.mjs';

const M = (1n << 64n) - 1n;
const P1 = 11400714785074694791n, P2 = 14029467366897019727n, P3 = 1609587929392839161n,
  P4 = 9650029242287828579n, P5 = 2870177450012600261n;
const rotl = (x, r) => ((x << BigInt(r)) | (x >> BigInt(64 - r))) & M;
const round = (acc, v) => (rotl((acc + v * P2) & M, 31) * P1) & M;
const merge = (acc, v) => ((acc ^ round(0n, v)) * P1 + P4) & M;

function u64le(b, p) {
  let v = 0n;
  for (let i = 7; i >= 0; i--) v = (v << 8n) | BigInt(b[p + i]);
  return v;
}
const u32le = (b, p) => BigInt((b[p] | (b[p + 1] << 8) | (b[p + 2] << 16) | (b[p + 3] << 24)) >>> 0);

/* XXH64 with seed 0 (Dolphin's GetHash64) of bytes, as 16 lowercase hex digits. */
export function xxh64(bytes) {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const len = b.length;
  let p = 0, h;
  if (len >= 32) {
    let v1 = (P1 + P2) & M, v2 = P2, v3 = 0n, v4 = (0n - P1) & M;
    for (; p <= len - 32; p += 32) {
      v1 = round(v1, u64le(b, p)); v2 = round(v2, u64le(b, p + 8));
      v3 = round(v3, u64le(b, p + 16)); v4 = round(v4, u64le(b, p + 24));
    }
    h = (rotl(v1, 1) + rotl(v2, 7) + rotl(v3, 12) + rotl(v4, 18)) & M;
    for (const v of [v1, v2, v3, v4]) h = merge(h, v);
  } else h = P5;
  h = (h + BigInt(len)) & M;
  for (; p + 8 <= len; p += 8) { h ^= round(0n, u64le(b, p)); h = (rotl(h, 27) * P1 + P4) & M; }
  if (p + 4 <= len) { h ^= (u32le(b, p) * P1) & M; h = (rotl(h, 23) * P2 + P3) & M; p += 4; }
  for (; p < len; p++) { h ^= (BigInt(b[p]) * P5) & M; h = (rotl(h, 11) * P1) & M; }
  h ^= h >> 33n; h = (h * P2) & M; h ^= h >> 29n; h = (h * P3) & M; h ^= h >> 32n;
  return h.toString(16).padStart(16, '0');
}

/* GX format numbers, as the names carry them. */
export const GX_FMT = Object.freeze({ [TEX.CI4]: 8, [TEX.CI8]: 9, [TEX.RGB5A3]: 5 });

/* gc_texture_data_size: whole blocks of 32 bytes. */
export function gcDataSize(w, h, fmt) {
  const [bw, bh] = fmt === 8 ? [8, 8] : fmt === 9 ? [8, 4] : [4, 4];
  return Math.ceil(w / bw) * Math.ceil(h / bh) * 32;
}

/* The palette half: XXH64 of the entries the texels use (min..max), big-endian. */
export function paletteHash(texels, entries, fmt) {
  let lo = 0xffff, hi = 0;
  for (const v of texels) {
    if (fmt === 8) {
      lo = Math.min(lo, v & 15, v >> 4);
      hi = Math.max(hi, v & 15, v >> 4);
    } else {
      lo = Math.min(lo, v);
      hi = Math.max(hi, v);
    }
  }
  if (lo > hi) { lo = 0; hi = 0; }
  const out = new Uint8Array((hi + 1 - lo) * 2);
  for (let i = lo; i <= hi; i++) {
    out[(i - lo) * 2] = (entries[i] >> 8) & 0xff;
    out[(i - lo) * 2 + 1] = entries[i] & 0xff;
  }
  return xxh64(out);
}

/* The name (no extension) of an .acm material's texture as the game looks it up, from
 * readAcm's material: { name } or { why } when this tool cannot name it. A material on
 * the actor's palette is named for every palette ("$"): its colours come from the
 * building at draw time. */
export function materialTextureName(m) {
  if (!m || m.texture === TEX.NONE) return { why: 'has no texture' };
  if (m.texture === TEX.DISC) return { why: `samples the game's own disc:${m.disc}, which has no picture in the mod to replace` };
  const fmt = GX_FMT[m.texture];
  const n = Math.min(gcDataSize(m.width, m.height, fmt), m.texels.length);
  const data = xxh64(m.texels.subarray(0, n));
  let pal = '';
  if (m.texture === TEX.CI4 || m.texture === TEX.CI8) {
    if (m.palette === PAL.OWN) pal = `_${paletteHash(m.texels.subarray(0, n), m.paletteEntries, fmt)}`;
    else if (m.palette === PAL.ACTOR) pal = '_$';
    else return { why: `draws through the game's own palette disc:${m.paletteDisc}, which this tool cannot read` };
  }
  return { name: `tex1_${m.width}x${m.height}_${data}${pal}_${fmt}` };
}

/* A label for a file name from a material name: lowercase, anything outside
 * [a-z0-9-] a dash, runs of dashes one, no dash at either end, at most max
 * characters. '' when nothing is left. */
export function materialLabel(name, max = 40) {
  return String(name || '').toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '').slice(0, max).replace(/-+$/g, '');
}
