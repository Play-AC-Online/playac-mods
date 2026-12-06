#!/usr/bin/env node
/* model-kits.mjs - makes the model kits' Blender files and models (#4295):
 *
 *   templates/building-model-kit/source/bakery.blend
 *   templates/building-model-kit/model/bakery.acm
 *   templates/villager-model-kit/source/villager.blend
 *   templates/villager-model-kit/look/villager.acm
 *
 * The bakery is Play AC Online's Dream Suite cottage (model-kit-building.py):
 * given COTTAGE_GLB, the cottage as glTF from the game's own build, the .blend is
 * made from it; without, the kit's .blend is exported as it is. Minty is built in
 * Blender from its own primitives on Sprocket's skeleton (model-kit-villager.py;
 * examples/sprocket/look/sprocket.glb, so run example-rigged-villager.mjs first if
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
}

const building = path.join(ROOT, 'templates', 'building-model-kit');
fs.mkdirSync(path.join(building, 'source'), { recursive: true });
/* COTTAGE_GLB: Play AC Online's Dream Suite cottage as glTF, to make the .blend
 * afresh; without it the kit's own .blend is exported as it is. */
run('model-kit-building.py', building, ...(process.env.COTTAGE_GLB ? [process.env.COTTAGE_GLB] : []));
convert(building, 'bakery', 'model/bakery.acm');

const villager = path.join(ROOT, 'templates', 'villager-model-kit');
fs.mkdirSync(path.join(villager, 'source'), { recursive: true });
run('model-kit-villager.py', path.join(ROOT, 'examples', 'sprocket', 'look', 'sprocket.glb'), villager);
convert(villager, 'villager', 'look/villager.acm');
