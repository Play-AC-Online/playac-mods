/* acm.mjs - the .acm v1 mesh file: write it, and read it back by every rule.
 *
 * The format is pinned in docs/development/mod-buildings-and-villagers.md,
 * "Models: .acm v1". The engine's reader is the game engine; readAcm here
 * applies the same rules in the same order, and the host test parses a file this
 * module wrote (test/acm.test.mjs writes the fixture, check-mods.sh reads it).
 *
 * The model object writeAcm takes, and readAcm returns:
 *   { rig: 0|1, jointCount, vertices: [{x,y,z,s,t,c:[4],joint}], materials: [...],
 *     groups: [{material, joint, batches: [{first, count, tris: [[a,b,c],...]}]}] }
 * A static mesh's group joint is its part (ACM.PART_BODY 0xFF, ACM.PART_DOOR 0).
 * A material: { texture: 0..4, lit, doubleSided, alpha: 0..2, wrapS, wrapT,
 *   width, height, rgba: [4], texels: Uint8Array | disc: 'symbol',
 *   palette: 0..3, paletteEntries: [u16] | paletteDisc: 'symbol' }. */
import fs from 'node:fs';

export const DISC = JSON.parse(fs.readFileSync(new URL('./acm-disc.json', import.meta.url), 'utf8'));

export const ACM = Object.freeze({
  MAGIC: 'ACM1',
  HEADER: 64,
  MATERIAL: 24,
  VERTEX: 14,
  GROUP: 8,
  BATCH: 4,
  MAX_VERTICES: 6000,
  MAX_TRIANGLES: 12000,
  MAX_MATERIALS: 8,
  MAX_BATCH_VERTICES: 32,
  MAX_BATCH_TRIANGLES: 255,
  MAX_FILE: 1024 * 1024,
  MAX_MOD_BYTES: 4 * 1024 * 1024,
  TEX_SIDES: [8, 16, 32, 64, 128],
  NAME_MAX: 63,
  /* glTF (world units, 40 a tile) to .acm model units (4000 a tile) */
  UNITS: 100,
  RIG_NONE: 0,
  RIG_VILLAGER: 1,
  VILLAGER_JOINTS: 26,
  /* a static mesh's group "joint" byte names its PART: 0xFF the body,
   * PART_DOOR the door leaf (the glTF node named "door"), drawn by a building as
   * its swinging leaf. A mesh with no door part is exactly a v1 mesh. */
  PART_BODY: 0xff,
  PART_DOOR: 0,
  STATIC_PARTS: 2,
});

export const TEX = Object.freeze({ NONE: 0, CI4: 1, CI8: 2, RGB5A3: 3, DISC: 4 });
export const PAL = Object.freeze({ NONE: 0, OWN: 1, DISC: 2, ACTOR: 3 });
export const ALPHA = Object.freeze({ OPAQUE: 0, MASK: 1, BLEND: 2 });
export const WRAP = Object.freeze({ REPEAT: 0, CLAMP: 1, MIRROR: 2 });

/* The villager rig's joint names (villager-joints.mjs: no node:fs there, for the
 * model viewer's "Save rig"). */
export { VILLAGER_JOINT_NAMES } from './villager-joints.mjs';

const NAME_RE = /^[A-Za-z0-9_]{1,63}$/;

/* Bytes of texels for a texture format and size. */
export function texelBytes(texture, w, h) {
  if (texture === TEX.CI4) return (w * h) / 2;
  if (texture === TEX.CI8) return w * h;
  if (texture === TEX.RGB5A3) return w * h * 2;
  return 0;
}

class Writer {
  constructor() { this.buf = new Uint8Array(1024); this.len = 0; }
  need(n) {
    if (this.len + n <= this.buf.length) return;
    let cap = this.buf.length;
    while (cap < this.len + n) cap *= 2;
    const b = new Uint8Array(cap);
    b.set(this.buf.subarray(0, this.len));
    this.buf = b;
  }
  u8(v) { this.need(1); this.buf[this.len++] = v & 0xff; }
  u16(v) { this.u8(v >> 8); this.u8(v); }
  s16(v) { this.u16(v & 0xffff); }
  u32(v) { this.u16((v >>> 16) & 0xffff); this.u16(v & 0xffff); }
  bytes(b) { this.need(b.length); this.buf.set(b, this.len); this.len += b.length; }
  align(n) { while (this.len % n) this.u8(0); }
  at(off, fn) { const keep = this.len; this.len = off; fn(); this.len = keep; }
  out() { return this.buf.slice(0, this.len); }
}

/* model -> Uint8Array. Throws on a model that breaks a rule (a converter bug, not
 * an author's: the converter reports those first); readAcm is run on the result. */
export function writeAcm(model) {
  const out = encodeAcm(model);
  const back = readAcm(out);
  if (back.error) throw new Error(`internal: the .acm written does not read back: ${back.error}`);
  return out;
}

/* model -> bytes, unchecked (writeAcm checks; tests damage its output). */
export function encodeAcm(model) {
  const w = new Writer();
  const verts = model.vertices;
  const mats = model.materials;
  const groups = model.groups;
  const batches = groups.flatMap((g) => g.batches);
  const tris = batches.flatMap((b) => b.tris);
  const rigged = model.rig !== ACM.RIG_NONE;
  const min = [32767, 32767, 32767];
  const max = [-32768, -32768, -32768];
  for (const v of verts) {
    [v.x, v.y, v.z].forEach((c, k) => { if (c < min[k]) min[k] = c; if (c > max[k]) max[k] = c; });
  }
  w.need(ACM.HEADER);
  w.len = ACM.HEADER; /* filled at the end */
  const offMat = w.len;
  w.len += mats.length * ACM.MATERIAL;
  const offVert = w.len;
  for (const v of verts) {
    w.s16(v.x); w.s16(v.y); w.s16(v.z); w.s16(v.s); w.s16(v.t);
    for (const c of v.c) w.u8(c);
  }
  w.align(4);
  let offJoint = 0;
  if (rigged) {
    offJoint = w.len;
    for (const v of verts) w.u8(v.joint);
    w.align(4);
  }
  const offGroup = w.len;
  let bi = 0;
  for (const g of groups) {
    w.u8(g.material); w.u8(rigged || g.joint === ACM.PART_DOOR ? g.joint : ACM.PART_BODY); w.u16(bi); w.u16(g.batches.length); w.u16(0);
    bi += g.batches.length;
  }
  const offBatch = w.len;
  for (const b of batches) { w.u16(b.first); w.u8(b.count); w.u8(b.tris.length); }
  const offTri = w.len;
  for (const t of tris) { w.u8(t[0]); w.u8(t[1]); w.u8(t[2]); }
  w.align(4);
  const offBlob = w.len;
  const name = (s) => {
    const at = w.len - offBlob;
    w.u8(s.length);
    for (const ch of s) w.u8(ch.charCodeAt(0));
    w.align(4);
    return at;
  };
  const matRows = mats.map((m) => {
    let texels = 0;
    let palAt = 0;
    let palCount = 0;
    if (m.texture === TEX.DISC) texels = name(m.disc);
    else if (m.texture !== TEX.NONE) { texels = w.len - offBlob; w.bytes(m.texels); w.align(4); }
    if (m.palette === PAL.OWN) {
      palAt = w.len - offBlob;
      palCount = m.paletteEntries.length;
      for (const e of m.paletteEntries) w.u16(e);
      w.align(4);
    } else if (m.palette === PAL.DISC) palAt = name(m.paletteDisc);
    return { texels, palAt, palCount };
  });
  mats.forEach((m, i) => w.at(offMat + i * ACM.MATERIAL, () => {
    const r = matRows[i];
    w.u8(m.texture); w.u8((m.lit ? 1 : 0) | (m.doubleSided ? 2 : 0)); w.u8(m.alpha);
    w.u8((m.wrapS & 3) | ((m.wrapT & 3) << 2));
    w.u16(m.width || 0); w.u16(m.height || 0);
    for (const c of m.rgba || [255, 255, 255, 255]) w.u8(c);
    w.u32(r.texels); w.u8(m.palette); w.u8(0); w.u16(r.palCount); w.u32(r.palAt);
  }));
  const size = w.len;
  w.at(0, () => {
    for (const ch of ACM.MAGIC) w.u8(ch.charCodeAt(0));
    w.u32(size); w.u16(rigged ? 1 : 0); w.u8(model.rig); w.u8(rigged ? model.jointCount : 0);
    w.u16(verts.length); w.u16(tris.length); w.u8(mats.length); w.u8(0);
    w.u16(groups.length); w.u16(batches.length); w.u16(0);
    for (const c of min) w.s16(c);
    for (const c of max) w.s16(c);
    w.u32(offMat); w.u32(offVert); w.u32(offJoint); w.u32(offGroup); w.u32(offBatch); w.u32(offTri); w.u32(offBlob);
  });
  return w.out();
}

/* bytes -> { error: '' , model } or { error: 'why' }. The rules and their order
 * are pc_mod_mesh_parse's; an error here is one sentence, no file name. */
export function readAcm(bytes) {
  const b = bytes;
  const n = b ? b.length : 0;
  const fail = (error) => ({ error, model: null });
  const u8 = (o) => b[o];
  const u16 = (o) => (b[o] << 8) | b[o + 1];
  const s16 = (o) => { const v = u16(o); return v & 0x8000 ? v - 0x10000 : v; };
  const u32 = (o) => ((b[o] << 24) >>> 0) + (b[o + 1] << 16) + (b[o + 2] << 8) + b[o + 3];
  if (n < ACM.HEADER) return fail(`is ${n} bytes, shorter than the ${ACM.HEADER}-byte header`);
  if (String.fromCharCode(b[0], b[1], b[2], b[3]) !== ACM.MAGIC) return fail('does not start with ACM1: it is not a .acm mesh, or not version 1');
  if (n > ACM.MAX_FILE) return fail(`is ${n} bytes: a .acm is at most ${ACM.MAX_FILE} (1 MiB)`);
  if (u32(4) !== n) return fail(`says it is ${u32(4)} bytes but is ${n}: it is cut short or has bytes after it`);
  const flags = u16(8), rig = u8(10), joints = u8(11);
  const nv = u16(12), nt = u16(14), nm = u8(16), ng = u16(18), nb = u16(20);
  if ((flags & ~1) || u8(17) || u16(22)) return fail('has reserved header bits set');
  const rigged = (flags & 1) !== 0;
  if (rigged !== (rig !== ACM.RIG_NONE)) return fail('has the RIGGED flag and the rig out of step');
  if (rig > ACM.RIG_VILLAGER) return fail(`names rig ${rig}: version 1 knows 0 (none) and 1 (villager)`);
  if (rigged ? joints !== ACM.VILLAGER_JOINTS : joints !== 0) return fail(`has ${joints} joints: ${rigged ? `the villager rig has ${ACM.VILLAGER_JOINTS}` : 'a static mesh has 0'}`);
  if (nv < 1 || nv > ACM.MAX_VERTICES) return fail(`has ${nv} vertices: a mesh has 1 to ${ACM.MAX_VERTICES}`);
  if (nt < 1 || nt > ACM.MAX_TRIANGLES) return fail(`has ${nt} triangles: a mesh has 1 to ${ACM.MAX_TRIANGLES}`);
  if (nm < 1 || nm > ACM.MAX_MATERIALS) return fail(`has ${nm} materials: a mesh has 1 to ${ACM.MAX_MATERIALS}`);
  if (ng < 1 || ng > nm * (rigged ? joints : ACM.STATIC_PARTS)) return fail(`has ${ng} groups: at most one a material${rigged ? ' and joint' : ' and part'}`);
  if (nb < 1 || nb > ACM.MAX_VERTICES) return fail(`has ${nb} batches`);
  const off = { mat: u32(36), vert: u32(40), joint: u32(44), group: u32(48), batch: u32(52), tri: u32(56), blob: u32(60) };
  const table = (o, len, what, align = 4) => {
    if (o % align || o < ACM.HEADER || o + len > n) return `has its ${what} outside the file or misaligned`;
    return '';
  };
  const bad = table(off.mat, nm * ACM.MATERIAL, 'materials') || table(off.vert, nv * ACM.VERTEX, 'vertices')
    || (rigged ? table(off.joint, nv, 'joints') : (off.joint !== 0 ? 'has a joint table but no rig' : ''))
    || table(off.group, ng * ACM.GROUP, 'groups') || table(off.batch, nb * ACM.BATCH, 'batches')
    || table(off.tri, nt * 3, 'triangles') || table(off.blob, 0, 'blob area');
  if (bad) return fail(bad);
  const blobName = (at, what) => {
    const o = off.blob + at;
    if (o >= n) return { error: `has a ${what} name outside the file` };
    const len = u8(o);
    if (len < 1 || len > ACM.NAME_MAX || o + 1 + len > n) return { error: `has a ${what} name of a bad length` };
    const s = String.fromCharCode(...b.subarray(o + 1, o + 1 + len));
    if (!NAME_RE.test(s)) return { error: `has a ${what} name that is not letters, digits and _` };
    return { name: s };
  };
  const materials = [];
  for (let i = 0; i < nm; i++) {
    const o = off.mat + i * ACM.MATERIAL;
    const m = {
      texture: u8(o), lit: (u8(o + 1) & 1) !== 0, doubleSided: (u8(o + 1) & 2) !== 0, alpha: u8(o + 2),
      wrapS: u8(o + 3) & 3, wrapT: (u8(o + 3) >> 2) & 3, width: u16(o + 4), height: u16(o + 6),
      rgba: [u8(o + 8), u8(o + 9), u8(o + 10), u8(o + 11)], palette: u8(o + 16),
    };
    const where = `material ${i}`;
    if (u8(o + 1) & ~3 || u8(o + 3) & ~15 || u8(o + 17) || u16(o + 18) && m.palette !== PAL.OWN) return fail(`has reserved bits set in ${where}`);
    if (m.texture > TEX.DISC) return fail(`has ${where} with texture kind ${m.texture}`);
    if (m.alpha > ALPHA.BLEND) return fail(`has ${where} with alpha mode ${m.alpha}`);
    if (m.wrapS > 2 || m.wrapT > 2) return fail(`has ${where} with a wrap mode past mirror`);
    if (m.palette > PAL.ACTOR) return fail(`has ${where} with palette kind ${m.palette}`);
    const texAt = u32(o + 12), palCount = u16(o + 18), palAt = u32(o + 20);
    let format = m.texture;
    if (m.texture === TEX.NONE) {
      if (m.width || m.height || texAt || m.palette || palAt) return fail(`has ${where} with no texture but a size, texels or palette`);
    } else if (m.texture === TEX.DISC) {
      const nm2 = blobName(texAt, 'disc texture');
      if (nm2.error) return fail(`${nm2.error} in ${where}`);
      const d = DISC.textures[nm2.name];
      if (!d) return fail(`samples disc:${nm2.name} in ${where}, which is not on the engine's allowlist`);
      if (m.width !== d.width || m.height !== d.height) return fail(`gives disc:${nm2.name} as ${m.width}x${m.height} in ${where}: it is ${d.width}x${d.height}`);
      m.disc = nm2.name;
      format = { ci4: TEX.CI4, ci8: TEX.CI8, rgb5a3: TEX.RGB5A3 }[d.format];
    } else {
      if (!ACM.TEX_SIDES.includes(m.width) || !ACM.TEX_SIDES.includes(m.height)) return fail(`has a ${m.width}x${m.height} texture in ${where}: a side is 8, 16, 32, 64 or 128`);
      const len = texelBytes(m.texture, m.width, m.height);
      const to = off.blob + texAt;
      if (texAt % 4 || to + len > n) return fail(`has the texels of ${where} outside the file`);
      m.texels = b.slice(to, to + len);
    }
    const ci = format === TEX.CI4 || format === TEX.CI8;
    if (m.palette === PAL.NONE) {
      if (palCount || palAt) return fail(`has ${where} with no palette but a palette offset`);
      if (ci && m.texture !== TEX.DISC) return fail(`has a CI texture without a palette in ${where}`);
    } else if (!ci) return fail(`has a palette on ${where}, whose texture is not CI4 or CI8`);
    if (m.palette === PAL.OWN) {
      const want = format === TEX.CI4 ? 16 : 256;
      if (palCount !== want) return fail(`has ${palCount} palette entries in ${where}: its texture takes ${want}`);
      const po = off.blob + palAt;
      if (palAt % 4 || po + palCount * 2 > n) return fail(`has the palette of ${where} outside the file`);
      m.paletteEntries = Array.from({ length: palCount }, (_, k) => u16(po + 2 * k));
    } else if (m.palette === PAL.DISC) {
      if (palCount) return fail(`has a palette count on the disc palette of ${where}`);
      const pn = blobName(palAt, 'disc palette');
      if (pn.error) return fail(`${pn.error} in ${where}`);
      const d = DISC.palettes[pn.name];
      if (!d) return fail(`uses disc:${pn.name} as a palette in ${where}, which is not on the engine's allowlist`);
      if (d.count !== (format === TEX.CI4 ? 16 : 256)) return fail(`uses the ${d.count}-colour disc:${pn.name} in ${where}, whose texture is not that size`);
      m.paletteDisc = pn.name;
    } else if (m.palette === PAL.ACTOR) {
      if (palCount || palAt) return fail(`has a palette offset on the actor palette of ${where}`);
      if (format !== TEX.CI4) return fail(`uses the actor's palette in ${where}, whose texture is not CI4`);
    }
    materials.push(m);
  }
  const vertices = [];
  for (let i = 0; i < nv; i++) {
    const o = off.vert + i * ACM.VERTEX;
    vertices.push({ x: s16(o), y: s16(o + 2), z: s16(o + 4), s: s16(o + 6), t: s16(o + 8),
      c: [u8(o + 10), u8(o + 11), u8(o + 12), u8(o + 13)], joint: rigged ? u8(off.joint + i) : 0xff });
  }
  const min = [s16(24), s16(26), s16(28)], max = [s16(30), s16(32), s16(34)];
  const rmin = [32767, 32767, 32767], rmax = [-32768, -32768, -32768];
  for (const v of vertices) [v.x, v.y, v.z].forEach((c, k) => { rmin[k] = Math.min(rmin[k], c); rmax[k] = Math.max(rmax[k], c); });
  if (min.some((c, k) => c !== rmin[k]) || max.some((c, k) => c !== rmax[k])) return fail('has bounds that are not its vertices\' bounds');
  const groups = [];
  let nextBatch = 0, nextVert = 0, nextTri = 0;
  for (let gi = 0; gi < ng; gi++) {
    const o = off.group + gi * ACM.GROUP;
    const g = { material: u8(o), joint: u8(o + 1), batches: [] };
    const first = u16(o + 2), count = u16(o + 4);
    if (u16(o + 6)) return fail(`has reserved bits set in group ${gi}`);
    if (g.material >= nm) return fail(`has group ${gi} on material ${g.material}, past the last`);
    if (rigged ? g.joint >= joints : g.joint !== ACM.PART_BODY && g.joint !== ACM.PART_DOOR) return fail(`has group ${gi} on joint ${g.joint}`);
    if (first !== nextBatch || count < 1 || first + count > nb) return fail(`has group ${gi}'s batches out of order: groups tile the batches`);
    nextBatch += count;
    for (let k = first; k < first + count; k++) {
      const bo = off.batch + k * ACM.BATCH;
      const bf = u16(bo), bc = u8(bo + 2), bt = u8(bo + 3);
      if (bf !== nextVert || bc < 1 || bc > ACM.MAX_BATCH_VERTICES || bf + bc > nv) return fail(`has batch ${k} out of order or over ${ACM.MAX_BATCH_VERTICES} vertices: batches tile the vertices`);
      if (bt < 1 || nextTri + bt > nt) return fail(`has batch ${k} with ${bt} triangles, past the triangle count`);
      const ts = [];
      for (let t = 0; t < bt; t++) {
        const to = off.tri + (nextTri + t) * 3;
        const tri = [u8(to), u8(to + 1), u8(to + 2)];
        if (tri.some((x) => x >= bc) || tri[0] === tri[1] || tri[1] === tri[2] || tri[0] === tri[2]) return fail(`has a triangle in batch ${k} with an index past its vertices or repeated`);
        ts.push(tri);
      }
      if (rigged) {
        for (let v = bf; v < bf + bc; v++) if (vertices[v].joint !== g.joint) return fail(`has vertex ${v} on joint ${vertices[v].joint} in group ${gi}, which is joint ${g.joint}`);
      }
      nextVert += bc;
      nextTri += bt;
      g.batches.push({ first: bf, count: bc, tris: ts });
    }
    groups.push(g);
  }
  if (nextBatch !== nb) return fail('has batches no group draws');
  if (nextVert !== nv) return fail('has vertices no batch loads');
  if (nextTri !== nt) return fail('has triangles no batch draws');
  return { error: '', model: { rig, jointCount: joints, vertices, materials, groups } };
}
