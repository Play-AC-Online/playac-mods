/* lib/sounds.mjs - the sound names cmd.play_sound takes (sounds.json).
 *
 * The game's own list, the one the engine looks a name up in. check warns
 * about a literal name the list does not have: the game refuses that call with
 * command-args. */
import fs from 'node:fs';
import path from 'node:path';
import { CHECKOUT } from './checkout.mjs';
import { VENDOR } from './contract.mjs';

/* The path of sounds.json, or null: the checkout's generated API outputs, then vendor/api. */
export function findSoundsFile() {
  const list = [];
  for (const dir of [...(CHECKOUT ? CHECKOUT.api : []), path.join(VENDOR, 'api')]) list.push(path.join(dir, 'sounds.json'));
  return list.find((f) => fs.existsSync(f)) || null;
}

let cached;
/* The names, read once; null when there is no list. */
export function loadSounds() {
  if (cached !== undefined) return cached;
  cached = null;
  const file = findSoundsFile();
  if (file) {
    try {
      const rows = JSON.parse(fs.readFileSync(file, 'utf8'));
      const names = (Array.isArray(rows) ? rows : []).map((r) => r && r.name).filter((n) => typeof n === 'string');
      cached = names.length ? names : null;
    } catch { cached = null; }
  }
  return cached;
}
