/* acm.test.mjs - the .acm format, the glTF converter and the check/pack hook. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ACM, TEX, PAL, DISC, VILLAGER_JOINT_NAMES, readAcm, writeAcm } from '../lib/acm.mjs';
import { glbToAcm, villagerJoint } from '../lib/convert.mjs';
import { decodePng, encodeTexture, rgb5a3, rgb5a3ToRgba } from '../lib/gxtex.mjs';
import { checkFolder } from '../lib/check.mjs';
import { EXTS } from '../lib/contract.mjs';
import { glb, png, image, box } from './glb.mjs';
import { modFiles, writeFiles } from './mod.mjs';
import { CHECKOUT } from '../lib/checkout.mjs';

/* A test that reads the game's source checkout: skipped in every other copy */
const SOURCE_ONLY = { skip: !CHECKOUT && 'needs the game\'s source checkout' };
const FOUR = [[200, 40, 40, 255], [40, 200, 40, 255], [40, 40, 200, 255], [240, 240, 240, 255]];
const quad = (x, y) => FOUR[((x >> 3) + (y >> 3)) & 3];

function house() {
  const tex = image(32, 32, quad);
  return glb({
    meshes: [{ name: 'house', prims: [box([-60, 0, -60], [60, 80, 60], 0)] }],
    materials: [{ name: 'walls', pbrMetallicRoughness: { baseColorTexture: { index: 0 } } }],
    images: [png(tex.w, tex.h, tex.rgba)],
  });
}

test('a box house converts to a .acm that reads back by every rule', () => {
  const r = glbToAcm(house(), 'house.glb');
  assert.deepEqual(r.problems, []);
  const back = readAcm(r.acm);
  assert.equal(back.error, '');
  const m = back.model;
  assert.equal(m.rig, 0);
  assert.equal(m.materials.length, 1);
  assert.equal(m.materials[0].texture, TEX.CI4, '4 colours quantise to CI4');
  assert.equal(m.materials[0].palette, PAL.OWN);
  assert.equal(m.materials[0].paletteEntries.length, 16);
  assert.equal(m.materials[0].lit, true);
  assert.equal(r.stats.triangles, 12);
  assert.equal(m.vertices.length, 24, 'each face its own 4 corners (the UVs differ)');
  /* units: glTF world units x 100 */
  const xs = m.vertices.map((v) => v.x), ys = m.vertices.map((v) => v.y);
  assert.equal(Math.min(...xs), -6000);
  assert.equal(Math.max(...xs), 6000);
  assert.equal(Math.max(...ys), 8000);
  /* uv 1 on a 32-texel texture is 32 * 32 */
  assert.ok(m.vertices.some((v) => v.s === 1024 && v.t === 1024));
  /* normals from the winding: the +y face's vertices point up */
  const up = m.vertices.filter((v) => v.y === 8000 && v.c[1] === 127);
  assert.equal(up.length, 4);
});

test('the .acm header is the contract\'s, byte for byte', () => {
  const b = glbToAcm(house(), 'house.glb').acm;
  assert.equal(String.fromCharCode(...b.subarray(0, 4)), 'ACM1');
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  assert.equal(dv.getUint32(4), b.length);
  assert.equal(dv.getUint16(12), 24);
  assert.equal(dv.getUint16(14), 12);
  assert.equal(b[16], 1);
  assert.equal(dv.getUint32(36), 64, 'the material table follows the 64-byte header');
  assert.equal(dv.getUint32(40), 64 + 24);
  assert.equal(dv.getUint32(44), 0, 'a static mesh has no joint table');
  for (const k of [36, 40, 48, 52, 56, 60]) assert.equal(dv.getUint32(k) % 4, 0);
});

test('texture formats: CI4, CI8, RGB5A3 by colour count, and forced', () => {
  const few = encodeTexture(image(16, 16, quad));
  assert.equal(few.texture, TEX.CI4);
  assert.equal(few.texels.length, 128);
  const mid = encodeTexture(image(16, 16, (x, y) => [x * 16, y * 16, 0, 255]));
  assert.equal(mid.texture, TEX.CI8);
  assert.equal(mid.palette.length, 256);
  const many = encodeTexture(image(32, 32, (x, y) => [x * 8, y * 8, (x * y) & 255, 255]));
  assert.equal(many.texture, TEX.RGB5A3);
  assert.equal(many.texels.length, 32 * 32 * 2);
  const forced = encodeTexture(image(32, 32, (x, y) => [x * 8, y * 8, (x * y) & 255, 255]), 'ci4');
  assert.equal(forced.texture, TEX.CI4);
  assert.equal(forced.lossy, true);
});

test('CI4 texels are in GX 8x8 blocks, not rows', () => {
  /* left half colour A, right half colour B, 16x8: block 0 is all A, block 1 all B */
  const enc = encodeTexture(image(16, 8, (x) => (x < 8 ? [255, 0, 0, 255] : [0, 0, 255, 255])));
  const a = enc.texels[0] >> 4, b = enc.texels[32] >> 4;
  assert.notEqual(a, b);
  assert.ok(enc.texels.subarray(0, 32).every((v) => v === ((a << 4) | a)));
  assert.ok(enc.texels.subarray(32, 64).every((v) => v === ((b << 4) | b)));
});

test('RGB5A3 rounds as the GameCube does, both ways', () => {
  assert.equal(rgb5a3(255, 255, 255, 255), 0xffff);
  assert.equal(rgb5a3(0, 0, 0, 0), 0x0000);
  assert.deepEqual(rgb5a3ToRgba(0xffff), [255, 255, 255, 255]);
  assert.equal(rgb5a3(255, 0, 0, 128) >> 15, 0, 'translucent is the 3444 form');
});

test('decodePng reads the PNGs the test writes', () => {
  const img = image(8, 8, quad);
  const d = decodePng(png(8, 8, img.rgba));
  assert.equal(d.w, 8);
  assert.deepEqual([...d.rgba], [...img.rgba]);
});

test('disc textures: by extras or by material name, palettes by kind', () => {
  const mk = (material) => glb({ meshes: [{ prims: [box([0, 0, 0], [40, 40, 40], 0)] }], materials: [material] });
  let r = glbToAcm(mk({ name: 'disc:obj_s_tailor_1_tex_txt' }), 'a.glb');
  assert.deepEqual(r.problems, []);
  let m = readAcm(r.acm).model.materials[0];
  assert.equal(m.texture, TEX.DISC);
  assert.equal(m.disc, 'obj_s_tailor_1_tex_txt');
  assert.equal(m.width, 64);
  assert.equal(m.palette, PAL.NONE);
  r = glbToAcm(mk({ name: 'wall', extras: { acm: { disc: 'obj_s_tailor_2_tex_txt', palette: 'actor' } } }), 'a.glb');
  assert.equal(readAcm(r.acm).model.materials[0].palette, PAL.ACTOR);
  r = glbToAcm(mk({ name: 'wall', extras: { acm: { disc: 'obj_s_tailor_2_tex_txt', palette: 'disc:obj_w_tailor_pal' } } }), 'a.glb');
  m = readAcm(r.acm).model.materials[0];
  assert.equal(m.palette, PAL.DISC);
  assert.equal(m.paletteDisc, 'obj_w_tailor_pal');
  const own = Array.from({ length: 16 }, (_, i) => `#${(i * 16).toString(16).padStart(2, '0')}2040`);
  r = glbToAcm(mk({ name: 'wall', extras: { acm: { disc: 'obj_s_tailor_3_tex_txt', palette: own } } }), 'a.glb');
  m = readAcm(r.acm).model.materials[0];
  assert.equal(m.palette, PAL.OWN);
  assert.equal(m.paletteEntries.length, 16);
  r = glbToAcm(mk({ name: 'disc:obj_s_nook_1_tex_txt' }), 'a.glb');
  assert.match(r.problems[0], /^"a\.glb" has material "disc:obj_s_nook_1_tex_txt" sampling disc:obj_s_nook_1_tex_txt, which is not on the engine's allowlist/);
});

test('unlit materials keep vertex colours; lit ones carry normals', () => {
  const p = box([0, 0, 0], [40, 40, 40], 0);
  p.col = p.pos.map(() => [1, 0, 0, 1]);
  const r = glbToAcm(glb({ meshes: [{ prims: [p] }], materials: [{ name: 'flat', extensions: { KHR_materials_unlit: {} } }] }), 'a.glb');
  const m = readAcm(r.acm).model;
  assert.equal(m.materials[0].lit, false);
  assert.ok(m.vertices.every((v) => v.c[0] === 255 && v.c[1] === 0 && v.c[2] === 0 && v.c[3] === 255));
});

test('batches hold at most 32 vertices and tile the vertices', () => {
  const pos = [], idx = [];
  for (let i = 0; i < 100; i++) {
    const b = pos.length;
    pos.push([i, 0, 0], [i + 0.5, 0, 0], [i, 1, 0]);
    idx.push(b, b + 1, b + 2);
  }
  const r = glbToAcm(glb({ meshes: [{ prims: [{ pos, idx }] }] }), 'a.glb');
  assert.deepEqual(r.problems, []);
  const m = readAcm(r.acm).model;
  const batches = m.groups.flatMap((g) => g.batches);
  assert.ok(batches.length >= 10);
  assert.ok(batches.every((b) => b.count <= 32));
  assert.equal(batches.reduce((s, b) => s + b.tris.length, 0), 100);
});

test('the converter refuses what the game cannot draw, in words a modder can act on', () => {
  const tex = (w, h) => {
    const i = image(w, h, quad);
    return glb({ meshes: [{ prims: [box([0, 0, 0], [40, 40, 40], 0)] }], materials: [{ pbrMetallicRoughness: { baseColorTexture: { index: 0 } } }], images: [png(w, h, i.rgba)] });
  };
  assert.match(glbToAcm(tex(256, 256), 'big.glb').problems[0], /is 256x256: a model texture is a power of two from 8 to 128/);
  assert.match(glbToAcm(tex(24, 24), 'odd.glb').problems[0], /is 24x24: a model texture is a power of two/);
  const far = glb({ meshes: [{ prims: [box([0, 0, 0], [400, 40, 40])] }] });
  assert.match(glbToAcm(far, 'far.glb').problems[0], /reaches 400 world units from its origin: a model reaches at most 327/);
  const mats = Array.from({ length: 9 }, (_, i) => ({ name: `m${i}` }));
  const nine = glb({ meshes: [{ prims: mats.map((_, i) => box([i * 10, 0, 0], [i * 10 + 5, 5, 5], i)) }], materials: mats });
  assert.match(glbToAcm(nine, 'nine.glb').problems[0], /uses more than 8 materials: a mesh has at most 8/);
  assert.match(glbToAcm(new Uint8Array(40), 'x.glb').problems[0], /^"x\.glb" is not a \.glb file/);
  const draco = glb({ meshes: [{ prims: [box([0, 0, 0], [4, 4, 4])] }], extensionsRequired: ['KHR_draco_mesh_compression'] });
  assert.match(glbToAcm(draco, 'd.glb').problems[0], /needs KHR_draco_mesh_compression, which the converter does not read\. Export without mesh compression/);
  const lines = glb({ meshes: [{ prims: [{ pos: [[0, 0, 0], [1, 1, 1]], mode: 1 }] }] });
  assert.match(glbToAcm(lines, 'l.glb').problems[0], /as lines\. Export triangles/);
});

/* A two-part villager: a chest box on joint "chest", a head box on "head". */
function villager({ second = 0, names = ['chest', 'head'] } = {}) {
  const a = box([-10, 20, -10], [10, 40, 10]);
  const b = box([-8, 40, -8], [8, 56, 8]);
  const pos = [...a.pos, ...b.pos];
  const idx = [...a.idx, ...b.idx.map((i) => i + a.pos.length)];
  const joints = pos.map((_, i) => (i < a.pos.length ? [0, 1, 0, 0] : [1, 0, 0, 0]));
  const weights = pos.map(() => [1 - second, second, 0, 0]);
  return glb({ skins: [{ joints: names, translations: [[0, 20, 0], [0, 20, 0]] }], meshes: [{ prims: [{ pos, idx, joints, weights }], node: { skin: 0 } }] });
}

test('a rigged mesh maps bones by name, one joint per vertex and per triangle', () => {
  const r = glbToAcm(villager(), 'v.glb');
  assert.deepEqual(r.problems, []);
  const m = readAcm(r.acm).model;
  assert.equal(m.rig, ACM.RIG_VILLAGER);
  assert.equal(m.jointCount, 26);
  const js = new Set(m.groups.map((g) => g.joint));
  assert.deepEqual([...js].sort((x, y) => x - y), [13, 24]);
  /* the head box's vertices are on joint 24 */
  assert.ok(m.vertices.filter((v) => v.y >= 4000 && v.y <= 5600 && Math.abs(v.x) === 800).every((v) => v.joint === 24));
  assert.equal(villagerJoint('HEAD'), 24);
  assert.equal(villagerJoint('joint_3'), 3);
  assert.equal(villagerJoint('joint26'), -1);
  assert.equal(VILLAGER_JOINT_NAMES.length, 26);
});

test('a rigged mesh with a heavy second weight or an unknown bone is refused', () => {
  assert.match(glbToAcm(villager({ second: 0.4 }), 'v.glb').problems[0], /a second bone pulls more than 0\.25 \(the most 0\.40\)/);
  assert.deepEqual(glbToAcm(villager({ second: 0.2 }), 'v.glb').problems, []);
  assert.match(glbToAcm(villager({ names: ['spine', 'skull'] }), 'v.glb').problems[0], /has joints the villager rig does not have: spine, skull/);
});

test('readAcm refuses a damaged file at the first broken rule', () => {
  const good = glbToAcm(house(), 'h.glb').acm;
  const bad = (fn) => { const b = good.slice(); fn(b, new DataView(b.buffer)); return readAcm(b).error; };
  assert.match(bad((b) => { b[3] = 0x32; }), /does not start with ACM1/);
  assert.match(readAcm(good.slice(0, good.length - 4)).error, /says it is \d+ bytes but is/);
  assert.match(bad((b, dv) => dv.setUint16(12, 6001)), /has 6001 vertices: a mesh has 1 to 6000/);
  assert.match(bad((b, dv) => { const t = dv.getUint32(56); b[t] = 31; }), /an index past its vertices/);
  assert.match(bad((b, dv) => { const g = dv.getUint32(48); b[g] = 5; }), /past the last/);
  assert.match(bad((b, dv) => dv.setInt16(24, -9999)), /bounds that are not its vertices' bounds/);
  assert.match(bad((b, dv) => { b[dv.getUint32(36)] = 9; }), /texture kind 9/);
});

test('the disc allowlist is the engine\'s, name for name', SOURCE_ONLY, () => {
  const h = fs.readFileSync(CHECKOUT.meshDisc, 'utf8');
  const rows = [...h.matchAll(/PCMM_DISC_TEX\(\s*(\w+),\s*(\w+),\s*(\d+),\s*(\d+),\s*(\w+),\s*(\w+)\s*\)/g)]
    .map(([, n, f, w, hh, pal, win]) => [n, { format: f.toLowerCase(), width: +w, height: +hh, palette: pal, winter: win === 'NONE' ? '' : win }]);
  assert.deepEqual(Object.fromEntries(rows), DISC.textures);
  const pals = [...h.matchAll(/PCMM_DISC_PAL\(\s*(\w+),\s*(\d+),\s*(\w+)\s*\)/g)]
    .map(([, n, c, win]) => [n, { count: +c, winter: win === 'NONE' ? '' : win }]);
  assert.deepEqual(Object.fromEntries(pals), DISC.palettes);
});

test('check converts a .glb in the folder and files its problems against it', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'acm-'));
  writeFiles(dir, { ...modFiles('bean.acm-house', 'script'), 'models/house.glb': house(), 'models/broken.glb': new Uint8Array(30) });
  const r = await checkFolder(dir, { lua: false });
  assert.equal(r.converted.length, 1);
  assert.equal(r.converted[0].to, 'models/house.acm');
  assert.ok(r.entries['models/house.acm'] instanceof Uint8Array);
  assert.ok(!r.entries['models/house.glb'], 'the .glb never goes in the package');
  const p = r.problems.find((x) => x.file === 'models/broken.glb');
  assert.match(p.message, /is not a \.glb file/);
  fs.writeFileSync(path.join(dir, 'models/house.acm'), 'x');
  const r2 = await checkFolder(dir, { lua: false });
  assert.ok(r2.problems.some((x) => /are both in the folder/.test(x.message)));
});

test('check packs a converted mesh: the package rules take .acm', async () => {
  assert.ok(EXTS.includes('.acm'), 'the package rules take .acm');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'acm-'));
  writeFiles(dir, { ...modFiles('bean.acm-house', 'script'), 'models/house.glb': house() });
  const r = await checkFolder(dir, { lua: false });
  assert.deepEqual(r.problems, []);
  assert.ok(r.result);
});

test('writeAcm refuses a model it would write wrong', () => {
  assert.throws(() => writeAcm({ rig: 0, jointCount: 0, vertices: [{ x: 0, y: 0, z: 0, s: 0, t: 0, c: [0, 0, 0, 0] }], materials: [{ texture: 0, alpha: 0, wrapS: 0, wrapT: 0, palette: 0 }], groups: [{ material: 0, joint: 0xff, batches: [{ first: 0, count: 1, tris: [[0, 0, 0]] }] }] }), /does not read back/);
});
