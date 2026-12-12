#!/usr/bin/env node
/* gen-acm-fixtures.mjs <dir> - the .acm files the engine's host test reads.
 *
 * the game's build runs this before pc/tests/test_pc_mod_mesh.c, so the C
 * reader parses files the CLI wrote, and no mesh is committed as a blob. Writes:
 *   house.acm     a 3x3-tile box house, one CI4 texture of its own
 *   disc.acm      a box over Able's disc texture: the default palette, the actor's, a disc one
 *   villager.acm  two rigid parts, chest (joint 13) and head (joint 24), lit
 *   many.acm      100 loose triangles, so many batches
 *   door.acm      the house with a door leaf, the node "door" (x -10..10,
 *                 z 59..61, 30 high), in a material of its own: part 0
 *   rig-cat.acm   with a second argument, the cat's bind pose as
 *                 test_pc_villager_rig --write-rest wrote it: a reference rig from
 *                 lib/rig.mjs with a box on each of its joints (rig-body.mjs), converted
 *                 like any author's .glb; the C test binds it back
 *   bad-<n>.acm   damaged copies, and expected.txt: "<file>\t<readAcm's error>" a line,
 *                 which the C reader must give word for word */
import fs from 'node:fs';
import path from 'node:path';
import { glbToAcm } from '../lib/convert.mjs';
import { readAcm } from '../lib/acm.mjs';
import { materialTextureName } from '../lib/texkey.mjs';
import { glb, png, image, box } from './glb.mjs';
import { rigGlb } from '../lib/rig.mjs';
import { boxBody } from './rig-body.mjs';

const dir = process.argv[2];
const restJson = process.argv[3];
if (!dir) { console.error('usage: gen-acm-fixtures.mjs <dir> [rest.json]'); process.exit(2); }
fs.mkdirSync(dir, { recursive: true });
const must = (r, name) => {
  if (!r.acm) throw new Error(`${name}: ${r.problems.join(' ')}`);
  fs.writeFileSync(path.join(dir, name), r.acm);
  return r.acm;
};

const FOUR = [[200, 40, 40, 255], [40, 200, 40, 255], [40, 40, 200, 255], [240, 240, 240, 255]];
const tex = image(32, 32, (x, y) => FOUR[((x >> 3) + (y >> 3)) & 3]);
const house = must(glbToAcm(glb({
  meshes: [{ name: 'house', prims: [box([-60, 0, -60], [60, 80, 60], 0)] }],
  materials: [{ name: 'walls', pbrMetallicRoughness: { baseColorTexture: { index: 0 } } }],
  images: [png(tex.w, tex.h, tex.rgba)],
}), 'house.acm'), 'house.acm');

must(glbToAcm(glb({
  meshes: [{ prims: [box([-20, 0, -20], [20, 40, 20], 0), box([-20, 40, -20], [20, 50, 20], 1), box([-5, 50, -5], [5, 60, 5], 2)] }],
  materials: [
    { name: 'disc:obj_s_tailor_1_tex_txt' },
    { name: 'roof', extras: { acm: { disc: 'obj_s_tailor_2_tex_txt', palette: 'actor' } } },
    { name: 'chimney', extras: { acm: { disc: 'obj_s_tailor_3_tex_txt', palette: 'obj_w_tailor_pal' } }, alphaMode: 'BLEND' },
  ],
}), 'disc.acm'), 'disc.acm');

const a = box([-10, 20, -10], [10, 40, 10]);
const b = box([-8, 40, -8], [8, 56, 8]);
const pos = [...a.pos, ...b.pos];
must(glbToAcm(glb({
  skins: [{ joints: ['chest', 'head'], translations: [[0, 20, 0], [0, 20, 0]] }],
  meshes: [{ prims: [{ pos, idx: [...a.idx, ...b.idx.map((i) => i + a.pos.length)], joints: pos.map((_, i) => (i < a.pos.length ? [0, 0, 0, 0] : [1, 0, 0, 0])), weights: pos.map(() => [1, 0, 0, 0]) }], node: { skin: 0 } }],
}), 'villager.acm'), 'villager.acm');

/* a body and a leaf, the leaf in its own node named "door" */
const doorAcm = must(glbToAcm(glb({
  meshes: [
    { name: 'house', prims: [box([-60, 0, -60], [60, 80, 60], 0)] },
    { name: 'door', prims: [box([-10, 0, 59], [10, 30, 61], 1)] },
  ],
  materials: [{ name: 'walls', pbrMetallicRoughness: { baseColorTexture: { index: 0 } } }, { name: 'wood' }],
  images: [png(tex.w, tex.h, tex.rgba)],
}), 'door.acm'), 'door.acm');

const lp = [], li = [];
for (let i = 0; i < 100; i++) { const k = lp.length; lp.push([i, 0, 0], [i + 0.5, 0, 0], [i, 1, 0]); li.push(k, k + 1, k + 2); }
must(glbToAcm(glb({ meshes: [{ prims: [{ pos: lp, idx: li }] }] }), 'many.acm'), 'many.acm');

if (restJson) {
  const { rest, parent } = JSON.parse(fs.readFileSync(restJson, 'utf8'));
  const r = glbToAcm(rigGlb({ rest, parent, mesh: boxBody(rest) }));
  if (r.warnings && r.warnings.length) throw new Error(`rig-cat.acm: ${r.warnings.join(' ')}`);
  must(r, 'rig-cat.acm');
}

/* Damaged copies of the house, one rule each. */
const dv = (u) => new DataView(u.buffer, u.byteOffset, u.byteLength);
const u32 = (u, o) => dv(u).getUint32(o);
const damage = [
  (u) => { u[3] = 0x32; return u; },
  (u) => u.slice(0, u.length - 4),
  (u) => { dv(u).setUint16(8, 2); return u; },
  (u) => { dv(u).setUint16(12, 6001); return u; },
  (u) => { u[16] = 9; return u; },
  (u) => { dv(u).setUint32(40, 3); return u; },
  (u) => { dv(u).setInt16(24, -9999); return u; },
  (u) => { u[u32(u, 36)] = 9; return u; },
  (u) => { dv(u).setUint16(u32(u, 36) + 4, 24); return u; },
  (u) => { u[u32(u, 36) + 16] = 0; return u; },
  (u) => { u[u32(u, 48)] = 5; return u; },
  (u) => { u[u32(u, 52) + 2] = 33; return u; },
  (u) => { u[u32(u, 56)] = 31; return u; },
  (u) => { u[u32(u, 56) + 1] = u[u32(u, 56)]; return u; },
  (u) => { u[u32(u, 52) + 3] = 200; return u; },
];
/* a static group on a part that is neither the body nor the door */
const doorDamage = [(u) => { u[u32(u, 48) + 1] = 1; return u; }];
const lines = [];
damage.forEach((fn, i) => {
  const bytes = fn(house.slice());
  const err = readAcm(bytes).error;
  if (!err) throw new Error(`damage ${i} left a file readAcm takes`);
  const name = `bad-${i}.acm`;
  fs.writeFileSync(path.join(dir, name), bytes);
  lines.push(`${name}\t${err}`);
});
doorDamage.forEach((fn, i) => {
  const bytes = fn(doorAcm.slice());
  const err = readAcm(bytes).error;
  if (!err) throw new Error(`door damage ${i} left a file readAcm takes`);
  const name = `bad-door-${i}.acm`;
  fs.writeFileSync(path.join(dir, name), bytes);
  lines.push(`${name}\t${err}`);
});
fs.writeFileSync(path.join(dir, 'expected.txt'), `${lines.join('\n')}\n`);

/* texkey.acm, one material of each kind the CLI names for an HD picture
 * (CI4 own palette, CI8, RGB5A3, CI4 on the actor's palette), and texkey.txt:
 * "<material index>\t<the CLI's name>" a line, which the engine's
 * pc_texpack_texture_names must give for the same texels and palette
 * (pc/tests/test_pc_texkey_acm.c). */
{
  const ci8 = image(32, 16, (x, y) => [x * 8, y * 16, (x * y) & 255, 255]);
  const rgb = image(32, 32, (x, y) => [x * 8, y * 8, ((x + y) * 4) & 255, 255]);
  const tk = glbToAcm(glb({
    meshes: [{ prims: [box([-20, 0, -20], [20, 20, 20], 0), box([-20, 20, -20], [20, 40, 20], 1), box([-20, 40, -20], [20, 60, 20], 2), box([-20, 60, -20], [20, 80, 20], 3)] }],
    materials: [
      { name: 'front', pbrMetallicRoughness: { baseColorTexture: { index: 0 } } },
      { name: 'side', pbrMetallicRoughness: { baseColorTexture: { index: 1 } }, extras: { acm: { format: 'ci8' } } },
      { name: 'stone', pbrMetallicRoughness: { baseColorTexture: { index: 2 } } },
      { name: 'trim', pbrMetallicRoughness: { baseColorTexture: { index: 0 } }, extras: { acm: { palette: 'actor' } } },
    ],
    images: [png(tex.w, tex.h, tex.rgba), png(ci8.w, ci8.h, ci8.rgba), png(rgb.w, rgb.h, rgb.rgba)],
  }), 'texkey.glb');
  must(tk, 'texkey.acm');
  const read = readAcm(tk.acm);
  const kinds = read.model.materials.map((m) => m.texture).join(',');
  if (kinds !== '1,2,3,1') throw new Error(`texkey.acm: materials are ${kinds}, not CI4, CI8, RGB5A3, CI4`);
  fs.writeFileSync(path.join(dir, 'texkey.txt'),
    `${read.model.materials.map((m, i) => `${i}\t${materialTextureName(m).name}`).join('\n')}\n`);
}
console.log(`wrote ${4 + damage.length} .acm fixtures to ${dir}`);
