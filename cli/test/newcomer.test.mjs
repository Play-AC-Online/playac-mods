/* newcomer.test.mjs - the messages a newcomer can act on, and `new`.
 *
 *   cd cli && node --test test/newcomer.test.mjs
 *
 * A reviewer ran about 35 deliberate mistakes through `check`. Each fix here
 * has its test. No event or command name is written out: they come from the
 * game's own lists (mods.EVENTS, mods.PERMISSIONS), so a renamed name never
 * breaks a test. */
import test from 'node:test';
import './gen-checkout.mjs'; /* builds the generated files these tests read, in a checkout */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fflate, mods } from '../lib/contract.mjs';
import { checkEntries, checkFolder, errorDocUrl, formatReport, jsonOffset, lineCol } from '../lib/check.mjs';
import { scanScript } from '../lib/scriptscan.mjs';
import { KINDS as NEW_KINDS, defaultId, newModFiles, writeNewMod, findLuaTypes } from '../lib/new.mjs';
import { CHECKOUT } from '../lib/checkout.mjs';
import { main } from '../bin/playac-mod.mjs';

const enc = (s) => new TextEncoder().encode(s);
const js = (v, indent) => enc(JSON.stringify(v, null, indent));
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'playac-mod-'));
const quiet = async (fn) => {
  const { log, error } = console;
  const out = [];
  console.log = (...a) => out.push(a.join(' '));
  console.error = (...a) => out.push(a.join(' '));
  try { return { code: await fn(), out: out.join('\n') }; } finally { console.log = log; console.error = error; }
};
const base = { schema: 1, api: 1, id: 'test.mod', name: 'Test Mod', version: '1.0.0', authors: ['Tester'], scope: 'client', assets_original: true };
const gameOk = (entries) => { try { mods.readMod(fflate.zipSync(entries), fflate); return true; } catch { return false; } };
async function check(entries) {
  const r = await checkEntries(entries, { lua: false });
  assert.equal(r.installs, gameOk(entries), `check and readMod disagree: ${JSON.stringify(r.problems)}`);
  return r;
}
const problem = (r, file, re) => r.problems.find((p) => p.file === file && re.test(p.message));
const warning = (r, file, re) => r.warnings.find((p) => p.file === file && re.test(p.message));
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/* a one-letter typo of a name */
const typoOf = (n) => n.slice(0, -1) + (n.endsWith('x') ? 'y' : 'x');
const OUT_OF_DATE = /the tool is out of date/;
/* the game's first event and a command that needs no world scope */
const EVENT = mods.EVENTS[0];
const COMMAND = mods.PERMISSIONS.find((c) => !mods.WORLD_PERMISSIONS.includes(c));
const scriptMod = (src, patch = {}) => ({
  'mod.json': js({ ...base, scripts: { main: 'main.lua', events: [EVENT] }, ...patch }),
  'main.lua': enc(src),
});

/* ── 1. an unknown command, a command missing from "permissions": problems ── */

test('1: cmd.<typo> and a command missing from "permissions" are problems, still the scan\'s guess', async () => {
  const typo = typoOf(COMMAND);
  const r = await check(scriptMod(`on("${EVENT}", function(e) cmd.${typo}{} end)`, { permissions: [COMMAND] }));
  const p = problem(r, 'main.lua', new RegExp(`^line 1: cmd\\.${esc(typo)} is not a command \\(did you mean "cmd\\.${esc(COMMAND)}"\\?\\), so calling it raises an error`));
  assert.ok(p, JSON.stringify(r.problems));
  assert.equal(p.scan, true, 'a pattern read: pack still goes on');
  assert.equal(r.ok, false, 'check fails');
  assert.equal(r.installs, true, 'the game installs it');
  assert.equal(r.guessesOnly, true);
  const missing = await check(scriptMod(`on("${EVENT}", function(e) cmd.${COMMAND}{} end)`));
  const m = problem(missing, 'main.lua', new RegExp(`cmd\\.${esc(COMMAND)}: "${esc(COMMAND)}" is not in "permissions" in mod\\.json.*Add "${esc(COMMAND)}" to "permissions"`));
  assert.ok(m && m.scan, JSON.stringify(missing.problems));
  assert.equal(mods.errorCode(m.message), 'command-permission');
  /* a script with its own cmd table is not calling the game's */
  const own = await check(scriptMod(`local cmd = {}\nfunction cmd.${typo}() end\non("${EVENT}", function(e) cmd.${typo}() end)`));
  assert.deepEqual(own.problems, []);
  /* pack goes on: the scan can be wrong */
  const dir = tmp();
  for (const [k, v] of Object.entries(scriptMod(`on("${EVENT}", function(e) cmd.${typo}{} end)`, { permissions: [COMMAND] }))) fs.writeFileSync(path.join(dir, k), v);
  const out = path.join(tmp(), 'x.zip');
  const packed = await quiet(() => main(['pack', dir, '--no-lua', '--out', out]));
  assert.equal(packed.code, 0, packed.out);
  assert.match(packed.out, /packed anyway/);
});

/* ── 2. "the tool is out of date" only for a name no known one is close to ── */

test('2: the out-of-date note is for a name that is not a typo', async () => {
  const typo = typoOf(COMMAND);
  for (const r of [
    await check(scriptMod('', { permissions: [typo] })),
    await check(scriptMod(`cmd.${typo}{}`)),
    await check(scriptMod('', { scripts: { main: 'main.lua', events: [typoOf(EVENT)] } })),
    await check(scriptMod(`on("${typoOf(EVENT)}", function(e) end)`)),
  ]) assert.ok(!r.warnings.some((w) => OUT_OF_DATE.test(w.message)), JSON.stringify(r.warnings));
  for (const r of [
    await check(scriptMod('', { permissions: ['zzzzqqqq'] })),
    await check(scriptMod('cmd.zzzzqqqq{}')),
    await check(scriptMod('on("zzzzqqqq", function(e) end)')),
  ]) assert.equal(r.warnings.filter((w) => OUT_OF_DATE.test(w.message)).length, 1, JSON.stringify(r.warnings));
});

/* ── 3. "did you mean" everywhere a name is refused ── */

test('3: did you mean, for scripts.events, on(), permissions, content keys', async () => {
  const ev = typoOf(mods.EVENTS[3]);
  let r = await check(scriptMod('', { scripts: { main: 'main.lua', events: [EVENT, ev] } }));
  const evp = problem(r, 'mod.json', /^"scripts\.events"/);
  assert.equal(evp.message, `"scripts.events" must list one or more events, each once: "${ev}" is not an event (did you mean "${mods.EVENTS[3]}"?)`);
  assert.ok(!evp.message.includes(mods.EVENTS.slice(5).join(', ')), 'no list of every event');
  assert.equal(mods.errorCode(evp.message), 'scripts-events');
  r = await check(scriptMod(`on("${ev}", function(e) end)`));
  assert.match(problem(r, 'main.lua', /names no event/).message, new RegExp(`names no event the game has \\(did you mean "${esc(mods.EVENTS[3])}"\\?\\)`));
  const pm = typoOf(COMMAND);
  r = await check(scriptMod('', { permissions: [pm] }));
  assert.equal(problem(r, 'mod.json', /^"permissions"/).message, `"permissions" must list one or more commands, each once: "${pm}" is not a command (did you mean "${COMMAND}"?)`);
  /* a content key: a swap of two letters */
  const key = mods.CONTENT_KEYS.find((k) => k.length > 3);
  const swapped = key[0] + key[2] + key[1] + key.slice(3);
  r = await check({ 'mod.json': js({ ...base, content: { [swapped]: 'x.json' } }), 'x.json': enc('{}') });
  assert.ok(problem(r, 'mod.json', new RegExp(`^"content\\.${esc(swapped)}" is not something a mod can add yet \\(did you mean "content\\.${esc(key)}"\\?\\)$`)), JSON.stringify(r.problems));
});

/* a building the kit's way, the tailor's shell, for the building tests */
const building = (patch = {}) => ({
  name: 'The Thimble',
  body: { shell: 'tailor' },
  layouts: [{ name: 'plain', ground: 'plain', anchor: [8, 11] }],
  hours: { open: 9, close: 20 },
  keeper: { npc: 'Goldie', x: 180, z: 100 },
  interior: { light: 'warm' },
  ...patch,
});
const buildingMod = (b, extra = {}) => ({
  'mod.json': js({ ...base, scope: 'world', content: { buildings: 'buildings.json' }, ...extra }),
  'buildings.json': js({ buildings: { shop: b } }, 2),
});

test('3: did you mean, in buildings.json: a field that sounds the same, a keeper, a shell', async () => {
  const ok = await check(buildingMod(building()));
  assert.deepEqual(ok.problems, [], 'the building is fine as it is');
  let r = await check(buildingMod(building({ interior: { lite: 'warm' } })));
  assert.ok(problem(r, 'buildings.json', /^buildings: shop: interior: unknown key "lite" \(did you mean "light"\?\)$/), JSON.stringify(r.problems));
  r = await check(buildingMod(building({ keeper: { npc: 'Goldy', x: 180, z: 100 } })));
  assert.ok(problem(r, 'buildings.json', /"keeper\.npc" must be joan or a villager the game has, not "Goldy" \(did you mean "Goldie"\?\)$/), JSON.stringify(r.problems));
  r = await check(buildingMod(building({ body: { shell: 'taylor' } })));
  const shell = problem(r, 'buildings.json', /"body\.shell" must be/);
  assert.match(shell.message, /, not "taylor" \(did you mean "tailor"\?\)$/);
  assert.equal(mods.errorCode(shell.message), 'building-body');
  /* the closest-key rule all three layers share is unchanged; the sound-alike is a hint on top */
  assert.equal(mods.closestKey('lite', ['room', 'light']), '');
  assert.equal(mods.nearName('lite', ['room', 'light']), 'light');
  assert.equal(mods.nearName('set_flag', mods.PERMISSIONS.filter((c) => c.startsWith('set_'))), '', 'a shared prefix is not a sound-alike');
});

test('3: a model\'s door faces south only: check refuses west, north and east with one message', async () => {
  const model = (facing, door = { dx: 0, dz: 1 }) => buildingMod(building({ body: { model: 'model/shop.acm', collision: { cells: [[0, 0]], door: { ...door, facing } } } }));
  const want = /^buildings: shop: "body\.collision\.door\.facing" must be south: a building with its own model has its door on its south side$/;
  for (const [facing, door] of [['west', { dx: -1, dz: 0 }], ['north', { dx: 0, dz: -1 }], ['east', { dx: 1, dz: 0 }], ['up', undefined]]) {
    const r = await check(model(facing, door));
    const p = problem(r, 'buildings.json', want);
    assert.ok(p, facing + ': ' + JSON.stringify(r.problems));
    assert.equal(mods.errorCode(p.message), 'building-door-facing');
  }
  const south = await check(model('south'));
  assert.equal(south.problems.filter((p) => /facing/.test(p.message)).length, 0, JSON.stringify(south.problems));
});

test('3: bad cells stop the collision checks, as the registry and the game do: no door error after them', async () => {
  /* Go (validate_defs.go) and C (pd_collision) return at the cells error, so a west
   * door after it is not reported: one error in all three, not two here. */
  for (const cells of [[[1, 1]], [[0, 0], [0, 0]], 'none']) {
    const r = await check(buildingMod(building({ body: { model: 'model/shop.acm', collision: { cells, door: { dx: -1, dz: 0, facing: 'west' } } } })));
    const col = r.problems.filter((p) => /body\.collision/.test(p.message));
    assert.equal(col.length, 1, JSON.stringify(r.problems));
    assert.match(col[0].message, /"body\.collision\.cells" must list 1 to/);
  }
});

/* ── 4. a data file's problem: the field, the value, the line ── */

test('4: a data file\'s problem names the field and the value, with its line', async () => {
  const r = await check(buildingMod(building({ hours: { open: '9', close: 20 } })));
  const p = problem(r, 'buildings.json', /"hours" must be/);
  assert.match(p.message, /: "hours\.open" is "9", text: write the number without quotes$/);
  assert.equal(mods.errorCode(p.message), 'building-hours');
  const text = JSON.stringify({ buildings: { shop: building({ hours: { open: '9', close: 20 } }) } }, null, 2);
  assert.equal(p.line, text.split('\n').findIndex((l) => l.includes('"open": "9"')) + 1);
  assert.match(formatReport(r), new RegExp(`^    line ${p.line}: buildings: shop: "hours" must be`, 'm'));
  /* a field whose words do not say its value: the report adds it */
  const named = await check(buildingMod(building({ name: 'x'.repeat(30) })));
  const n = problem(named, 'buildings.json', /"name" must be/);
  assert.equal(n.value, JSON.stringify('x'.repeat(30)));
  assert.match(formatReport(named), /\(it is "x{30}"\)$/m);
  /* talk.json: the pool's bad line */
  const talk = { pools: [{ place: 'topic', lines: ['fine'] }, { place: 'topic', lines: ['fine', 42] }] };
  const t = await check({ 'mod.json': js({ ...base, content: { talk: 'talk.json' } }), 'talk.json': js(talk, 2) });
  const tp = problem(t, 'talk.json', /^talk: pool 2 "lines" must list/);
  assert.match(tp.message, /: line 2 is 42$/);
  const rows = JSON.stringify(talk, null, 2).split('\n');
  const second = rows.map((l, k) => (l.trim() === '"lines": [' ? k + 1 : 0)).filter(Boolean)[1];
  assert.equal(tp.line, second, 'the second pool\'s "lines"');
  assert.equal(mods.errorCode(tp.message), 'talk-lines');
});

test('4: jsonOffset finds a member by its path', () => {
  const text = '{\n  "a": [1, {"b": "x"}],\n  "c": {"d": 2}\n}';
  assert.equal(lineCol(text, jsonOffset(text, ['a', 1, 'b'])).line, 2);
  assert.equal(lineCol(text, jsonOffset(text, ['c', 'd'])).line, 3);
  assert.equal(jsonOffset(text, ['c', 'e']), -1);
  assert.equal(jsonOffset(text, ['a', 5]), -1);
});

/* ── 5. playac-mod new ── */

test('5: new writes a mod that passes check, of each kind, with the editor files', async () => {
  assert.deepEqual(NEW_KINDS, ['lines', 'script', 'building', 'villager', 'language']);
  for (const kind of NEW_KINDS) {
    const dir = path.join(tmp(), `my-${kind}`);
    const r = await quiet(() => main(['new', kind, dir, '--id', `bean.my-${kind}`]));
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /Next:\n {2}1\. .*\n {2}2\. Run playac-mod dev .*\n {2}3\. When it works, run playac-mod pack /);
    const c = await checkFolder(dir, { lua: true });
    assert.deepEqual(c.problems, [], kind);
    /* a language pack's locale is the author's to fill in, and check says so */
    assert.deepEqual(c.warnings.map((w) => w.message.slice(0, 20)), kind === 'language' ? ['"locale" is still xx'] : [], kind);
    assert.equal(c.manifest.id, `bean.my-${kind}`);
    const settings = JSON.parse(fs.readFileSync(path.join(dir, '.vscode', 'settings.json'), 'utf8'));
    assert.ok(settings['json.schemas'].some((s) => s.fileMatch[0] === '/mod.json'));
    /* a language pack's files are mapped, every text set the game reads */
    const langText = settings['json.schemas'].find((s) => s.url.endsWith('/language-text.schema.json'));
    assert.deepEqual(langText.fileMatch, Object.keys(mods.LANG_SETS).map((f) => `/language/${f}`));
    for (const sc of ['language.schema.json', 'language-ui.schema.json', 'language-rewrites.schema.json']) assert.ok(settings['json.schemas'].some((s) => s.url.endsWith(`/${sc}`)), sc);
    /* a building or villager is a world mod, and the building's script
     * compares the key new made from the id */
    assert.equal(c.manifest.scope, ['building', 'villager'].includes(kind) ? 'world' : 'client', kind);
    if (kind === 'building') {
      assert.match(fs.readFileSync(path.join(dir, 'main.lua'), 'utf8'), /^local SHOP = "bean\.my-building:shop"$/m);
      assert.match(r.out, /Then place it in the map editor's Buildings tab\./);
    }
    if (kind === 'villager') assert.ok(fs.existsSync(path.join(dir, 'look', 'body.png')));
    if (kind === 'script' || kind === 'building') {
      assert.deepEqual(settings['Lua.workspace.library'], ['.playac/playac.lua']);
      assert.equal(fs.readFileSync(path.join(dir, '.playac', 'playac.lua'), 'utf8'), fs.readFileSync(findLuaTypes(), 'utf8'));
      assert.ok(c.manifest.scripts.events.every((e) => mods.EVENTS.includes(e)));
    } else assert.ok(!fs.existsSync(path.join(dir, '.playac')));
    /* pack leaves the editor files out */
    assert.ok(!Object.keys(c.result ? mods.readMod(c.result.zip, fflate).entries : {}).some((n) => n.startsWith('.')));
  }
});

test('5: new: the kind defaults to lines, the id to yourname.<folder>, and it never writes over files', async () => {
  const root = tmp();
  const dir = path.join(root, 'Tea Time!');
  let r = await quiet(() => main(['new', dir]));
  assert.equal(r.code, 0, r.out);
  assert.equal(JSON.parse(fs.readFileSync(path.join(dir, 'mod.json'), 'utf8')).id, 'yourname.tea-time');
  assert.ok(fs.existsSync(path.join(dir, 'talk.json')));
  assert.match(r.out, /Put your name in mod\.json "id" and "authors"/);
  r = await quiet(() => main(['new', dir]));
  assert.equal(r.code, 2);
  assert.match(r.out, /is not empty, and new never writes over files/);
  r = await quiet(() => main(['new', 'texture', path.join(root, 'x')]));
  assert.equal(r.code, 2);
  assert.match(r.out, /there is no kind "texture": the kinds are lines, script, building, villager and language/);
  r = await quiet(() => main(['new', path.join(root, 'y'), '--id', 'Bad Id']));
  assert.equal(r.code, 2);
  assert.match(r.out, /--id "Bad Id" must look like author\.mod-name/);
  r = await quiet(() => main(['new']));
  assert.equal(r.code, 2);
  assert.match(r.out, /new needs a folder/);
  assert.throws(() => newModFiles('script', 'not-an-id'), /must look like author\.mod-name/);
  /* a building or villager mod's id is at most 40 characters, and the
   * default id is cut to fit */
  const long = `yourname.${'a'.repeat(40)}`;
  assert.throws(() => newModFiles('building', long), /a mod with a building has an id of at most 40/);
  assert.ok(newModFiles('lines', long)['mod.json']);
  assert.equal(defaultId('villager', 'a'.repeat(60)).length, 40);
  assert.equal(defaultId('lines', 'a'.repeat(60)), `yourname.${'a'.repeat(48)}`);
  r = await quiet(() => main(['new', 'building', path.join(root, 'b'.repeat(50))]));
  assert.equal(r.code, 0, r.out);
  r = await quiet(() => main(['help', 'new']));
  assert.equal(r.code, 0);
  assert.match(r.out, /^Usage: playac-mod new \[kind\] <folder> \[options\]/);
  assert.ok(writeNewMod);
});

/* the README and pack's help name the file types the game takes
 * (mods.EXTS, api.json rule file_types), .acm among them, and the folders
 * pack leaves out. They are prose, so this holds them to the rule. */
test('5: the README and pack --help list the file types pack keeps, and source/', async () => {
  const readme = fs.readFileSync(new URL('../README.md', import.meta.url), 'utf8');
  const list = mods.EXTS.join(' ');
  assert.ok(mods.EXTS.includes('.acm'));
  assert.ok(readme.includes(`\`${list}\``), `the README names ${list}`);
  const r = await quiet(() => main(['pack', '--help']));
  assert.ok(r.out.includes(`${list}.`), `pack --help names ${list}`);
  for (const dir of ['media', 'source']) {
    assert.ok(mods.isRepoFile(`${dir}/x.glb`), dir);
    assert.ok(readme.includes(`\`${dir}/\``) && r.out.includes(`${dir}/`), dir);
  }
  assert.ok(!mods.isRepoFile('model/x.acm'));
  for (const kind of NEW_KINDS) assert.ok(readme.includes(`playac-mod new ${kind === 'lines' ? 'my-lines' : kind}`), kind);
});

/* every layer accepts what new writes. the contract's test cases holds
 * each kind, as new writes it for yourname.my-<kind> (the files pack keeps),
 * and the Go registry (validate_contract_test.go), mods.js and the game engine
 * (contract-native) all run that file. A change to a template fails here
 * until the case says the same: rewrite the case's "files" from
 * newModFiles(kind, 'yourname.my-<kind>'), PNGs as {"hex": ...}. */
test('5: each kind new writes is a case in the contract, byte for byte', { skip: !CHECKOUT && 'needs the game\'s source checkout' }, () => {
  const cases = JSON.parse(fs.readFileSync(path.join(CHECKOUT.contract, 'cases.json'), 'utf8'));
  for (const kind of NEW_KINDS) {
    const name = `new: the ${kind} mod playac-mod new writes`;
    const c = cases.find((x) => x.name === name);
    assert.ok(c, `cases.json has no case "${name}"`);
    assert.equal(c.ok, true, name);
    assert.equal(c.visits, ['building', 'villager'].includes(kind), name);
    const want = {};
    for (const [p, v] of Object.entries(newModFiles(kind, `yourname.my-${kind}`))) {
      if (!p.startsWith('.')) want[p] = typeof v === 'string' ? v : { hex: Buffer.from(v).toString('hex') };
    }
    assert.deepEqual(c.files, want, `${name}: the case and new disagree`);
  }
});

/* ── 6. the building key in main.lua ── */

test('6: a building key in main.lua that is none of the mod\'s own is warned about, naming the right one', async () => {
  const id = 'yourname.my-building';
  const files = (src) => ({ ...buildingMod(building(), { id, scripts: { main: 'main.lua', events: [EVENT] } }), 'main.lua': enc(src) });
  let r = await check(files(`local SHOP = "yourname.my-shop:shop"\non("${EVENT}", function(e)\n  if e.building ~= SHOP then return nil end\nend)`));
  const w = warning(r, 'main.lua', /is compared with a building key/);
  assert.ok(w, JSON.stringify(r.warnings));
  assert.match(w.message, /^line 1: "yourname\.my-shop:shop" is compared with a building key, but this mod's buildings are yourname\.my-building:shop: .* Use "yourname\.my-building:shop"\.$/);
  r = await check(files(`on("${EVENT}", function(e) if "yourname.my-building:hut" == e.building then end end)`));
  assert.ok(warning(r, 'main.lua', /"yourname\.my-building:hut" is compared/), 'the own id, another kind');
  /* the right key, another mod's building, or a string never compared: nothing */
  for (const src of [
    `local SHOP = "${id}:shop"\non("${EVENT}", function(e) if e.building == SHOP then end end)`,
    `on("${EVENT}", function(e) if e.building == "bean.bakery:oven" then end end)`,
    `local NOTE = "yourname.my-shop:shop"\nlog(NOTE)`,
  ]) {
    r = await check(files(src));
    assert.ok(!warning(r, 'main.lua', /compared with a building key/), src);
  }
});

/* ── 7. the minor ones ── */

test('7: help version and help help answer', async () => {
  for (const c of ['version', 'help']) {
    const r = await quiet(() => main(['help', c]));
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, new RegExp(`^Usage: playac-mod ${c}`));
  }
});

test('7: a command\'s scope refusal links the rule for commands, not the shop entry', () => {
  const world = mods.PERMISSIONS.filter((c) => mods.WORLD_PERMISSIONS.includes(c));
  assert.ok(world.length);
  for (const c of world) {
    const [msg] = mods.validateManifest({ ...base, scripts: { main: 'main.lua', events: [EVENT] }, permissions: [c] }, ['main.lua']);
    assert.equal(errorDocUrl(msg), 'https://playaconline.com/modding/errors/#permission-needs-world', msg);
  }
  const [shops] = mods.validateManifest({ ...base, content: { shops: 'shops.json' } }, ['shops.json']);
  assert.match(errorDocUrl(shops), /#shops-need-world$/);
});

test('7: a missing "api" no longer hides the other manifest problems', async () => {
  const { api, ...noApi } = base;
  assert.equal(api, 1);
  const r = await check({ 'mod.json': js({ ...noApi, version: '1.0', scope: 'everyone' }) });
  const words = r.problems.map((p) => p.message);
  assert.ok(words.some((m) => /^"api" must be/.test(m)), words.join('\n'));
  assert.ok(words.some((m) => /^"version" must be/.test(m)), words.join('\n'));
  assert.ok(words.some((m) => /^"scope" must be/.test(m)), words.join('\n'));
  /* a newer api is a different story: the rules of a newer game are unknown */
  const newer = await check({ 'mod.json': js({ ...base, api: mods.API_MAX + 1, scope: 'everyone' }) });
  assert.equal(newer.problems.length, 1);
});

test('7: pack --out into a folder that cannot be made says so in words', async () => {
  const dir = tmp();
  fs.writeFileSync(path.join(dir, 'mod.json'), JSON.stringify(base));
  const file = path.join(tmp(), 'a-file');
  fs.writeFileSync(file, 'x');
  let r = await quiet(() => main(['pack', dir, '--out', path.join(file, 'dir', 'x.zip')]));
  assert.equal(r.code, 1);
  assert.match(r.out, /cannot write .*: .*a-file is a file, not a folder\./);
  assert.doesNotMatch(r.out, /ENOTDIR|ENOENT:/);
  r = await quiet(() => main(['pack', dir, '--out', path.join(tmp(), 'made', 'x.zip')]));
  assert.equal(r.code, 0, r.out);
});

test('7: a mod.json that is a folder is named as one', async () => {
  const dir = tmp();
  fs.mkdirSync(path.join(dir, 'mod.json'));
  for (const cmd of ['check', 'pack']) {
    const r = await quiet(() => main([cmd, dir]));
    assert.equal(r.code, 2);
    assert.match(r.out, /mod\.json is a folder, not a file/);
    assert.doesNotMatch(r.out, /ZIP/);
  }
});

test('7: cmd.sell with values in a row, and a price below what Nook pays, are warned about', () => {
  if (!mods.PERMISSIONS.includes('sell')) return; /* the till is API 1.2's */
  const ctx = { listed: [], permissions: ['sell'], events: mods.EVENTS, commands: mods.PERMISSIONS, nookPays: (hex) => (hex === '0x2800' ? { name: 'apple', buyback: 100 } : null) };
  const w = scanScript('cmd.sell(0x2807, 600)\ncmd.sell{ item = "0x2800", price = 1 }\ncmd.sell({ item = 0x2800, price = 99 })\ncmd.sell{ item = "0x2800", price = 100 }\ncmd.sell{ price = 1 }', ctx);
  assert.deepEqual(w.map((x) => x.line), [1, 2, 3]);
  assert.match(w[0].message, /^line 1: cmd\.sell takes one table, \{ item = "0x2800", price = 600 \}, not values in a row/);
  assert.equal(w[1].message, 'line 2: cmd.sell: price 1 is less than the 100 Bells Nook pays for apple, so the game refuses the call with command-price. Charge at least 100.');
  assert.ok(w.every((x) => !x.error), 'warnings: the script runs on');
});
