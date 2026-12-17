/* png.mjs: a PNG read as the game reads it. */
import test from 'node:test';
import './gen-checkout.mjs';
import assert from 'node:assert/strict';
import { checkEntries } from '../lib/check.mjs';
import { readPng } from '../lib/png.mjs';
import { png } from './png-make.mjs';

const MANIFEST = { schema: 1, api: 1, id: 'test.tex', name: 'Test', version: '1.0.0', authors: ['Tester'], scope: 'client', assets_original: true, content: { textures: 'textures' } };
test('a texture the game cannot read is warned about; a good one reads', async () => {
  const run = (bytes) => checkEntries({ 'mod.json': new TextEncoder().encode(JSON.stringify(MANIFEST)), 'textures/tex1_64x32_0123456789abcdef_5.png': bytes }, { lua: false });
  let r = await run(png(64, 32));
  assert.deepEqual(r.warnings, []);
  r = await run(png(64, 32).slice(0, 60));
  assert.match(r.warnings.map((w) => w.message).join('\n'), /cannot be read: the file is cut short\. The game leaves it out/);
});

test('readPng: the alpha of a filtered image', () => {
  /* 2x2 RGBA, the second row filtered "up": alpha 255, 0 over 255, 128 */
  const raw = Buffer.from([0, 1, 2, 3, 255, 4, 5, 6, 0, 2, 0, 0, 0, 0, 0, 0, 0, 128]);
  assert.deepEqual([...readPng(png(2, 2, { raw }), 16, { alpha: true }).alpha], [255, 0, 255, 128]);
});
