#!/usr/bin/env node
/* model-kits.mjs - makes the model kits' Blender files and models:
 *
 *   templates/building-model-kit/source/bakery.blend
 *   templates/building-model-kit/model/bakery.acm
 *   templates/building-model-kit/model/hd/        its HD pictures, under the game's texture names
 *   templates/villager-model-kit/source/villager.blend
 *   templates/villager-model-kit/look/villager.acm
 *
 * The Moonlight Bakery is a building of its own, modelled and painted in code
 * (model-kit-building.py): with BUILD_BAKERY=1 its .blend is made afresh;
 * without, the kit's .blend is exported as it is. Minty is built in
 * Blender from its own primitives on Sprocket's skeleton (model-kit-villager.py;
 * playac-example-sprocket/source/sprocket.glb, the example's own repository cloned
 * beside playac-mods or in EXAMPLE_REPOS, so run example-rigged-villager.mjs first if
 * that changed). Each .blend is exported to a .glb, the CLI's converter
 * (cli/lib/convert.mjs, what `playac-mod pack` runs) turns it into the .acm the
 * kit ZIP installs with, and the .glb is deleted.
 *
 *   node tools/model-kits.mjs   BLENDER=<path> for a Blender not in /Applications
 *                               or on the PATH; PLAYAC_MOD_LIB=<lib folder> for
 *                               a playac-mod newer than cli/ (1.2 or later)
 *
 * Blender 4.3 or later. Made again, a .blend's bytes differ (Blender stamps
 * each save), and so may the villager's .acm by a few vertices: Blender's glTF
 * exporter writes the same triangles in a different order from run to run.
 * Runs in the playac-mods tree. */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
/* PLAYAC_MOD_LIB: another copy of the CLI's lib/ (cli/ here is the released one). */
const LIB = process.env.PLAYAC_MOD_LIB || path.join(ROOT, 'cli', 'lib');
if (!fs.existsSync(path.join(LIB, 'convert.mjs'))) {
  console.error(`model-kits: ${path.relative(process.cwd(), LIB) || '.'} has no convert.mjs: the models need playac-mod 1.2 or later. Set PLAYAC_MOD_LIB to its lib/ folder.`);
  process.exit(1);
}
const { glbToAcm } = await import(path.join(LIB, 'convert.mjs'));
const { readAcm } = await import(path.join(LIB, 'acm.mjs'));
const { materialTextureName, materialLabel } = await import(path.join(LIB, 'texkey.mjs'));

function blender() {
  if (process.env.BLENDER) return process.env.BLENDER;
  const mac = '/Applications/Blender.app/Contents/MacOS/Blender';
  return fs.existsSync(mac) ? mac : 'blender';
}

function run(script, ...args) {
  const out = execFileSync(blender(), ['--background', '--factory-startup', '--python', path.join(HERE, script), '--', ...args],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] });
  for (const line of out.split('\n')) if (line.startsWith('[model-kit]')) console.log(line);
}

/* source/<name>.glb -> <to>, then the .glb goes: the kit keeps the .blend. */
function convert(kit, name, to) {
  const glb = path.join(kit, 'source', `${name}.glb`);
  const r = glbToAcm(new Uint8Array(fs.readFileSync(glb)), `${name}.glb`);
  if (r.problems.length || !r.acm) throw new Error(`${name}.glb: ${r.problems.join(' | ') || 'no model'}`);
  for (const w of r.warnings) console.log(`  warning: ${name}.glb: ${w}`);
  fs.mkdirSync(path.dirname(path.join(kit, to)), { recursive: true });
  fs.writeFileSync(path.join(kit, to), r.acm);
  fs.rmSync(glb);
  console.log(`wrote ${path.relative(ROOT, path.join(kit, to))}: ${r.stats.vertices} vertices, ${r.stats.triangles} triangles${r.stats.rigged ? ', rigged' : ''}`);
  return r;
}

/* The HD pictures: the building script writes model/hd/<material>.png;
 * a kit ZIP is installed as it is, with no pack to name them, so each is filed
 * here under the texture name the game looks up, as pack would. */
function nameHd(kit, to, r) {
  const dir = path.join(kit, 'model', 'hd');
  if (!fs.existsSync(dir)) return;
  const mats = readAcm(new Uint8Array(fs.readFileSync(path.join(kit, to)))).model.materials;
  const want = new Set();
  for (const [i, name] of r.materialNames.entries()) {
    const t = materialTextureName(mats[i]);
    if (!t.name) continue;
    const label = materialLabel(name);
    const file = `${label ? `${label}_` : ''}${t.name}.png`;
    want.add(file);
    const src = path.join(dir, `${name}.png`);
    if (fs.existsSync(src)) fs.renameSync(src, path.join(dir, file));
  }
  /* a picture named for a texture the model no longer has (its low-res picture
   * was repainted, so its hash moved) would never show: refuse it */
  const stale = fs.readdirSync(dir).filter((f) => !want.has(f));
  if (stale.length) throw new Error(`model/hd: ${stale.join(', ')} match no texture of the bakery now: make them again with BUILD_BAKERY=1, or name each after its material`);
  console.log(`named ${fs.readdirSync(dir).length} HD pictures in ${path.relative(ROOT, dir)}`);
}

const building = path.join(ROOT, 'templates', 'building-model-kit');
fs.mkdirSync(path.join(building, 'source'), { recursive: true });
/* BUILD_BAKERY=1: make the bakery's .blend afresh from model-kit-building.py's
 * own geometry and pictures; without it the kit's own .blend is exported as it is. */
if (process.env.BUILD_BAKERY) fs.rmSync(path.join(building, 'model', 'hd'), { recursive: true, force: true });
run('model-kit-building.py', building, ...(process.env.BUILD_BAKERY ? ['--build'] : []));
nameHd(building, 'model/bakery.acm', convert(building, 'bakery', 'model/bakery.acm'));

const villager = path.join(ROOT, 'templates', 'villager-model-kit');
fs.mkdirSync(path.join(villager, 'source'), { recursive: true });
/* Sprocket's skeleton, from the example's own repository */
const sprocket = path.join(process.env.EXAMPLE_REPOS || path.join(ROOT, '..'), 'playac-example-sprocket', 'source', 'sprocket.glb');
if (!fs.existsSync(sprocket)) throw new Error(`${sprocket}: clone the Sprocket example beside playac-mods, or set EXAMPLE_REPOS to the folder that holds it`);
run('model-kit-villager.py', sprocket, villager);
convert(villager, 'villager', 'look/villager.acm');
