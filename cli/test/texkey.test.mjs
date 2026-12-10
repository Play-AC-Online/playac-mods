/* texkey.test.mjs - HD pictures named after a model's material. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { xxh64, gcDataSize, materialTextureName, materialLabel } from '../lib/texkey.mjs';
import { readAcm, TEX, PAL } from '../lib/acm.mjs';
import { glbToAcm } from '../lib/convert.mjs';
import { checkFolder } from '../lib/check.mjs';
import { glb, png, image, box } from './glb.mjs';
import { modFiles, writeFiles } from './mod.mjs';

const enc = (s) => new TextEncoder().encode(s);

test('XXH64 seed 0 matches the published vectors and the engine', () => {
  assert.equal(xxh64(new Uint8Array(0)), 'ef46db3751d8e999');
  assert.equal(xxh64(enc('a')), 'd24ec4f1a98c6e5b');
  assert.equal(xxh64(enc('abc')), '44bc2cf5ad770999');
  /* past 32 bytes: the four-lane loop, then the 8, 4 and 1 byte tails */
  assert.equal(xxh64(enc('Nobody inspects the spammish repetition')), 'fbcea83c8a378bf1');
});

test('gc_texture_data_size: whole 32-byte blocks', () => {
  assert.equal(gcDataSize(64, 32, 8), 1024);
  assert.equal(gcDataSize(16, 16, 9), 256);
  assert.equal(gcDataSize(32, 32, 5), 2048);
});

test('a material label is the file-name rule: lowercase, dashes, at most 40', () => {
  assert.equal(materialLabel('Front Wall'), 'front-wall');
  assert.equal(materialLabel('roof_tiles.001'), 'roof-tiles-001');
  assert.equal(materialLabel('___'), '');
  assert.equal(materialLabel('x'.repeat(50)).length, 40);
});

const FOUR = [[200, 40, 40, 255], [40, 200, 40, 255], [40, 40, 200, 255], [240, 240, 240, 255]];
const low = image(32, 16, (x, y) => FOUR[((x >> 3) + (y >> 3)) & 3]);

function bakery() {
  return glb({
    meshes: [{ prims: [box([-40, 0, -40], [40, 40, 40], 0), box([-40, 40, -40], [40, 60, 40], 1), box([-5, 60, -5], [5, 70, 5], 2)] }],
    materials: [
      { name: 'front', pbrMetallicRoughness: { baseColorTexture: { index: 0 } } },
      { name: 'shingles', pbrMetallicRoughness: { baseColorTexture: { index: 0 } }, extras: { acm: { palette: 'actor' } } },
      { name: 'disc:obj_s_tailor_1_tex_txt' },
    ],
    images: [png(low.w, low.h, low.rgba)],
  });
}

test('the names: own palette, the actor\'s palette ($), and a disc texture refused', () => {
  const r = glbToAcm(bakery(), 'bakery.glb');
  assert.deepEqual(r.materialNames, ['front', 'shingles', 'disc:obj_s_tailor_1_tex_txt']);
  const m = readAcm(r.acm).model.materials;
  assert.equal(m[0].texture, TEX.CI4);
  assert.equal(m[0].palette, PAL.OWN);
  assert.match(materialTextureName(m[0]).name, /^tex1_32x16_[0-9a-f]{16}_[0-9a-f]{16}_8$/);
  assert.match(materialTextureName(m[1]).name, /^tex1_32x16_[0-9a-f]{16}_\$_8$/);
  assert.match(materialTextureName(m[2]).why, /disc:obj_s_tailor_1_tex_txt/);
});

function hdMod(pictures) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hd-'));
  const files = modFiles('bean.hd-bakery', 'script');
  const man = JSON.parse(files['mod.json']);
  man.content = { textures_hd: 'model/hd' };
  files['mod.json'] = JSON.stringify(man);
  writeFiles(dir, { ...files, 'model/bakery.glb': bakery(), ...pictures });
  return dir;
}
const big = (w, h) => { const i = image(w, h, (x, y) => [x & 255, y & 255, 128, 255]); return png(i.w, i.h, i.rgba); };

test('pack files model/hd/<material>.png under the texture\'s name', async () => {
  const dir = hdMod({ 'model/hd/front.png': big(128, 64), 'model/hd/Shingles.png': big(64, 32) });
  const r = await checkFolder(dir, { lua: false });
  assert.deepEqual(r.problems, []);
  const front = readAcm(r.entries['model/bakery.acm']).model.materials[0];
  const want = `model/hd/front_${materialTextureName(front).name}.png`;
  assert.ok(r.entries[want], `packed as ${want}: ${Object.keys(r.entries).join(' ')}`);
  assert.ok(!r.entries['model/hd/front.png'], 'the material-named file is not packed');
  assert.ok(r.entries['model/hd/shingles_' + materialTextureName(readAcm(r.entries['model/bakery.acm']).model.materials[1]).name + '.png'],
    'a material on the actor\'s palette gets the every-palette name');
  assert.equal(r.hdRenamed.length, 2);
  assert.ok(r.result, 'the package reads back through the game\'s reader');
  assert.ok(!r.warnings.some((w) => /not a texture name/.test(w.message)), 'the renamed files are texture names');
});

test('check says plainly what is wrong with an HD picture', async () => {
  let r = await checkFolder(hdMod({ 'model/hd/door.png': big(128, 64) }), { lua: false });
  assert.ok(r.problems.some((p) => /names no material of the mod's models.*front, shingles/.test(p.message)), JSON.stringify(r.problems));
  r = await checkFolder(hdMod({ 'model/hd/front.png': big(96, 48) }), { lua: false });
  assert.ok(r.problems.some((p) => /is 96x48: an HD picture is a power of two a side/.test(p.message)));
  r = await checkFolder(hdMod({ 'model/hd/front.png': big(32, 16) }), { lua: false });
  assert.ok(r.problems.some((p) => /is 32x16, not larger than the 32x16 texture of material "front"/.test(p.message)));
  r = await checkFolder(hdMod({ 'model/hd/front.png': big(128, 128) }), { lua: false });
  assert.deepEqual(r.problems, []);
  assert.ok(r.warnings.some((w) => /not the shape of the 32x16 texture/.test(w.message)));
  r = await checkFolder(hdMod({ 'model/hd/disc-obj-s-tailor-1-tex-txt.png': big(128, 128), 'model/hd/front.png': big(64, 32) }), { lua: false });
  assert.ok(r.problems.some((p) => /names no material/.test(p.message)));
});
