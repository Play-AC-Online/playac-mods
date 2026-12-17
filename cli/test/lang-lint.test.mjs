/* What check says of a language pack's font, keyboard, pictures, word rules
 * and left-in game text, and the starter kit. */
import test from 'node:test';
import './gen-checkout.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { mods, fflate } from '../lib/contract.mjs';
import { checkEntries, checkFolder, formatReport } from '../lib/check.mjs';
import { KIT } from '../lib/lang-lint.mjs';
import { png } from './png-make.mjs';
import { main } from '../bin/playac-mod.mjs';

const enc = (s) => new TextEncoder().encode(s);
const js = (v) => enc(JSON.stringify(v, null, 1));
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'playac-lint-'));
const quiet = async (fn) => {
  const { log, error } = console;
  const out = [];
  console.log = (...a) => out.push(a.join(' '));
  console.error = (...a) => out.push(a.join(' '));
  try { return { code: await fn(), out: out.join('\n') }; } finally { console.log = log; console.error = error; }
};

/* a 192x256 font with one pixel in each of the cells given */
function fontPng(cells) {
  const raw = Buffer.alloc(256 * (1 + 192 * 4));
  for (const c of cells) raw[(Math.floor(c / 16) * 16 + 5) * (1 + 192 * 4) + 1 + ((c % 16) * 12 + 4) * 4 + 3] = 255;
  return png(192, 256, { raw });
}

const MANIFEST = { schema: 1, api: 1, id: 'test.lang', name: 'Test Language', version: '1.0.0', authors: ['Tester'], scope: 'client', assets_original: true, content: { language: 'language' } };
const POLISH = { locale: 'pl', name: 'Polski', font: 'font.png', glyphs: { 'ą': { cell: 1, width: 7, fallback: 'a' }, 'ł': { cell: 2, width: 5, fallback: 'l' } } };
const pack = (files, lang = POLISH, manifest = MANIFEST) => ({ 'mod.json': js(manifest), 'language/language.json': js(lang), 'language/font.png': fontPng([1, 2]),
  ...Object.fromEntries(Object.entries(files).map(([k, v]) => [k, v instanceof Uint8Array ? v : js(v)])) });
const run = async (files, lang, opts = {}, manifest) => {
  const entries = pack(files, lang, manifest);
  if (!lang || !lang.font) if (lang) delete entries['language/font.png'];
  return checkEntries(entries, { lua: false, ...opts });
};
const says = (list) => list.map((w) => `${w.file}: ${w.message}`).join('\n');

test('font: a letter with an empty cell is warned about, naming it and what shows instead', async () => {
  let r = await run({});
  assert.deepEqual([r.problems, r.warnings], [[], []]);
  r = await run({ 'language/font.png': fontPng([2]) });
  assert.equal(r.ok, true);
  assert.match(says(r.warnings), /^language\/language\.json: the font has no drawing for 1 letter: "ą" \(cell 1, shows "[^"]+"\)\. The game draws its own letter there instead\. Draw them in language\/font\.png$/);
  /* no font at all */
  const { font, ...bare } = POLISH;
  r = await run({}, bare);
  assert.equal(font, 'font.png');
  assert.match(says(r.warnings), /names no "font", so nothing draws 2 letters: "ą" \(.*"ł" \(/);
  /* a letter left on the cell of one that looks the same is meant */
  r = await run({}, { locale: 'ru', name: 'Р', glyphs: { 'а': { cell: mods.langBaseCell(0x61), fallback: 'a' } } });
  assert.deepEqual(r.warnings, []);
});

test('font: no see-through part is one warning, not one a letter', async () => {
  const r = await run({ 'language/font.png': png(192, 256, { ctype: 2 }) });
  assert.match(says(r.warnings), /^language\/font\.png: has no see-through part/);
  assert.equal(r.warnings.length, 1);
});

test('keyboard: letters with no fallback are named once', async () => {
  const keyboard = { lower: ['ął', '', '', ''], upper: ['ął', '', '', ''] };
  const glyphs = { 'ą': { cell: 1 }, 'ł': { cell: 2, fallback: 'l' } };
  const r = await run({}, { ...POLISH, glyphs, keyboard });
  assert.match(says(r.warnings), /1 keyboard letter has no "fallback": "ą"\. A friend without this pack reads \?/);
});

test('pictures: a name or a size that is not the game\'s is warned about, with the nearest name', async () => {
  const man = { ...MANIFEST, content: { language: 'language', textures: 'textures' } };
  const t = JSON.parse(fs.readFileSync(path.join(KIT, 'textures.json'), 'utf8')).textures;
  assert.ok(t.length >= 180 && t.every((x) => x.symbol && x.width && x.height));
  const ok = t[0];
  let r = await run({ [`textures/sym/${ok.symbol}.png`]: png(ok.width * 2, ok.height * 2) }, POLISH, {}, man);
  assert.deepEqual(r.warnings, []);
  r = await run({ [`textures/sym/${ok.symbol.slice(0, -1)}y.png`]: png(ok.width, ok.height) }, POLISH, {}, man);
  assert.match(says(r.warnings), new RegExp(`is not the name of a picture with words \\(did you mean "${ok.symbol}"\\?\\)`));
  r = await run({ [`textures/sym/${ok.symbol}.png`]: png(ok.width, ok.height * 2) }, POLISH, {}, man);
  assert.match(says(r.warnings), new RegExp(`is ${ok.width}x${ok.height * 2}, and the game's picture is ${ok.width}x${ok.height}`));
});

test('word rules: one that an earlier rule covers is warned about; a shorter second choice is not', async () => {
  const rules = async (list) => says((await run({ 'language/rewrites.json': { rules: list } })).warnings);
  assert.equal(await rules([{ match: 'goodbye', with: 'farewell, ye' }, { match: 'goodbye', with: 'bye' }]), '', 'the second is tried when the first does not fit');
  assert.match(await rules([{ match: 'you', with: 'ye' }, { match: 'you all', with: 'ye lot' }]), /rule 2 \("you all"\) comes after rule 1 \("you"\), which finds the same words first\. Put the longer phrase first/);
  assert.equal(await rules([{ match: 'you all', with: 'ye lot' }, { match: 'you', with: 'ye' }]), '');
  assert.match(await rules([{ match: 'you', with: 'ye' }, { match: 'you', with: 'matey' }]), /so rule 2 never runs/);
  assert.equal(await rules([{ match: 'you', with: 'ye', whole_word: true }, { match: 'your', with: 'yer' }]), '', 'a whole word is not in a longer one');
  assert.equal(await rules([{ match: 'You', with: 'Ye' }, { match: 'you', with: 'ye' }]), '', 'another case');
});

test('word rules: a refusal names the character or the length', async () => {
  const why = async (doc) => says((await run({ 'language/rewrites.json': doc })).problems);
  assert.match(await why({ rules: [{ match: 'you', with: 'ye' }, { match: 'hi', with: 'ahoy ж' }] }), /rule 2: "with" must be plain text.*: "ж" is not in the font/);
  assert.match(await why({ rules: [{ match: 'x'.repeat(41), with: 'a' }] }), /rule 1: "match" must be plain text.*: it is 41 letters long/);
  assert.match(await why({ rules: [{ match: 'a{LAST}', with: 'a' }] }), /it holds \{LAST\}/);
});

test('plainer words: what glyphs cannot fix, a colour in one piece, a file name a letter off', async () => {
  const entry = async (text) => {
    const r = await run({ 'language/message.json': { 0: `${text}{LAST}` } });
    assert.equal(r.problems.length, 1, says(r.problems));
    return r.problems[0].message;
  };
  assert.match(await entry('a|b'), /"\|" is not in the font: a pack cannot add a keyboard sign\. Use another sign/);
  assert.match(await entry('a\tb'), /is not in the font: it is a tab\. Use spaces/);
  assert.match(await entry('a\r\nb'), /it is half of a Windows line end/);
  assert.match(await entry('a\u0328'), /Save the text in composed form \(NFC\)/);
  assert.match(await entry('ж'), /is not in the font, so add it to glyphs in language\.json/, 'a letter still goes in glyphs');
  assert.match(await entry('{COLOR ff3232}red'), /\{COLOR ff3232\} is not a control code: write \{COLOR ff 32 32\}, each byte on its own/);
  for (const name of ['Message.json', 'messages.json']) {
    const r = await run({ [`language/${name}`]: {} });
    assert.match(says(r.problems), /is not a file a language pack has \(did you mean "message\.json"\?\): its folder holds/);
    assert.equal(r.problems.length, 1, says(r.problems));
  }
});

test('a pack still named yourname, or with the locale xx, is warned', async () => {
  const r = await run({}, { ...POLISH, locale: 'xx' }, {}, { ...MANIFEST, id: 'yourname.polish' });
  assert.match(says(r.warnings), /"locale" is still xx/);
  assert.match(says(r.warnings), /mod\.json: "id" is still "yourname\.polish"/);
});

/* ── the game's own text ── */

function folder(root, name, files) {
  const dir = path.join(root, name);
  for (const [p, b] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, p)), { recursive: true });
    fs.writeFileSync(path.join(dir, p), b);
  }
  return dir;
}
const templateZip = () => fflate.zipSync({ 'language/language.json': enc('{}'), 'language/message.json': enc('{"0":"Hi!{LAST}","1":"Bye!{LAST}"}'), 'language/ui.json': enc('{}') });

test('the export inside the mod is refused by check and pack, as a folder or a ZIP', async () => {
  const root = tmp();
  const dir = folder(root, 'a', pack({ 'language/message.json': { 0: 'Hej!{LAST}' } }));
  assert.equal((await checkFolder(dir, { lua: false })).ok, true);
  fs.writeFileSync(path.join(dir, 'language-template.zip'), templateZip());
  const r = await checkFolder(dir, { lua: false });
  assert.equal(r.ok, false);
  assert.equal(r.result, null);
  assert.match(says(r.problems), /^language-template\.zip: is the game's own text, from the Export button\. Move it out of the mod's folder/);
  const p = await quiet(() => main(['pack', dir, '--no-lua']).catch((e) => { console.error(e.message); return 1; }));
  assert.equal(p.code, 1, p.out);
  assert.equal(fs.readdirSync(root).length, 1, 'no ZIP written');
  const b = folder(root, 'b', pack({ 'language-template/language/message.json': { 0: 'Hi!{LAST}' } }));
  const rb = await checkFolder(b, { lua: false });
  assert.equal(rb.ok, false);
  assert.ok(rb.problems.some((x) => x.file === 'language-template'), says(rb.problems));
});

test('--template: found beside the mod; entries still the game\'s are a warning in check and stop pack', async () => {
  const root = tmp();
  const dir = folder(root, 'mine', pack({ 'language/message.json': { 0: 'Hi!{LAST}', 1: 'Pa!{LAST}' } }));
  fs.writeFileSync(path.join(root, 'language-template.zip'), templateZip());
  let r = await quiet(() => main(['check', dir, '--template', 'language-template.zip', '--no-lua']));
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /warn {2}language\/message\.json\n +1 entry is still the game's own text: "0"\. Delete it: the game already shows it/);
  r = await quiet(() => main(['pack', dir, '--template', 'language-template.zip', '--no-lua']).catch((e) => { console.error(e.message); return 1; }));
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /error language\/message\.json\n +1 entry is still the game's own text/);
  r = await quiet(() => main(['check', dir, '--template', 'nope.zip', '--no-lua']));
  assert.equal(r.code, 2);
  assert.match(r.out, /there is no .*nope\.zip and no .*nope\.zip\. Give the path of the language-template\.zip that the game's Export button saved, or put that file beside the mod's folder/);
});

/* ── letter replies ── */

test('letter replies: three parts of one block that pass 192 bytes together are warned about, once a block', async () => {
  const x = (n) => 'x'.repeat(n);
  const sets = (a, b, c) => ({ 'language/maila.json': a, 'language/mailb.json': b, 'language/mailc.json': c });
  const replies = (r) => r.warnings.filter((w) => /joins one entry each/.test(w.message));
  /* the longest of each, wherever they are in the block */
  let r = replies(await run(sets({ 0: x(60), 31: x(64) }, { 5: x(96) }, { 9: x(32) })));
  assert.deepEqual(r, [], '64 + 96 + 32 is 192');
  r = replies(await run(sets({ 0: x(60), 31: x(65) }, { 5: x(96) }, { 9: x(32) })));
  assert.equal(r.length, 1);
  assert.deepEqual([r[0].file, r[0].key], ['language/mailb.json', '5']);
  assert.match(r[0].message, /Of entries 0 to 31 the longest are maila "31" \(65\), mailb "5" \(96\), mailc "9" \(32\): 193 bytes\. The game leaves out the part that does not fit, so shorten them \(entries you have not translated are not counted\)/);
  /* another block's entries never join these */
  assert.deepEqual(replies(await run(sets({ 32: x(65) }, { 5: x(96) }, { 9: x(32) }))), []);
  /* the game's own entries count for the untranslated ones, with --template only */
  const template = { sets: { 'maila.json': { 0: x(62) }, 'mailb.json': { 0: x(90), 1: x(90) }, 'mailc.json': { 0: x(32) } } };
  assert.equal(replies(await run(sets({ 0: x(71) }, {}, {}))).length, 0);
  assert.equal(replies(await run(sets({ 0: x(71) }, {}, {}), POLISH, { template })).length, 1);
  assert.equal(replies(await run(sets({ 0: x(50) }, {}, {}), POLISH, { template })).length, 0);
});

/* ── the starter kit ── */

test('new language --font cyrillic: the kit\'s font, letters and keyboard, with nothing to warn about', async () => {
  const dir = path.join(tmp(), 'ru-pack');
  const r = await quiet(() => main(['new', 'language', dir, '--font', 'cyrillic', '--id', 'bean.ru-pack']));
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /with the starter cyrillic font/);
  const c = await checkFolder(dir, { lua: false });
  assert.deepEqual([c.problems, c.warnings], [[], []]);
  const lang = JSON.parse(fs.readFileSync(path.join(dir, 'language/language.json'), 'utf8'));
  assert.equal(lang.locale, 'ru');
  assert.equal(Object.keys(lang.glyphs).length, 76);
  for (const [ch, g] of Object.entries(lang.glyphs)) assert.ok(g.fallback.length >= 1 && g.fallback.length <= 3, ch);
  assert.deepEqual(fs.readFileSync(path.join(dir, 'language/font.png')), fs.readFileSync(path.join(KIT, 'cyrillic/font.png')));
  assert.match(fs.readFileSync(path.join(dir, '.gitignore'), 'utf8'), /^language-template\*$/m);
  const readme = fs.readFileSync(path.join(dir, 'README.md'), 'utf8');
  assert.match(readme, /font\.png`: a Cyrillic font/);
  assert.match(readme, /playac-mod check ru-pack --template language-template\.zip/);
  assert.match(readme, /modding\/guides\/language-packs\//);
  assert.match(formatReport(c), /^language Русский \(ru\)$/m);
});

test('new: a kind with no folder, --font for another kind and an unknown font are usage errors', async () => {
  for (const [argv, why] of [
    [['new', 'language'], /new language needs a folder to make\. Example: playac-mod new language my-language/],
    [['new', 'script'], /new script needs a folder/],
    [['new', 'script', path.join(tmp(), 'x'), '--font', 'cyrillic'], /--font is for a language pack/],
    [['new', 'language', path.join(tmp(), 'x'), '--font', 'greek'], /there is no starter font "greek": the fonts are cyrillic/],
  ]) {
    const r = await quiet(() => main(argv));
    assert.equal(r.code, 2, r.out);
    assert.match(r.out, why);
  }
});

/* ── the PNG itself ── */

test('a font the game cannot read is an error: header only, cut short, not zlib, too much or too little data', async () => {
  const good = fontPng([1, 2]);
  const bad = {
    'it is cut short': good.slice(0, 33),
    'it is cut short ': good.slice(0, good.length - 20),
    'its image data is damaged': png(192, 256, { idat: Buffer.from('not zlib at all') }),
    'its image data is bigger than the image': png(192, 256, { raw: Buffer.alloc(50_000_000) }),
    'its image data is smaller than the image': png(192, 256, { raw: Buffer.alloc(100) }),
  };
  const flipped = good.slice();
  flipped[50] ^= 1;
  bad['the file is damaged (a checksum is wrong)'] = flipped;
  for (const [why, bytes] of Object.entries(bad)) {
    const r = await run({ 'language/font.png': bytes });
    assert.equal(r.ok, false, why);
    assert.equal(r.problems.length, 1, says(r.problems));
    /* the game page's own words for the header and chunks, the tool's for the data inside */
    assert.match(r.problems[0].message, /^the (game cannot read this font|font language\/font\.png must be a PNG the game can read): /);
    assert.ok(r.problems[0].message.includes(`: ${why.trim()}`), `${why}: ${says(r.problems)}`);
  }
});
