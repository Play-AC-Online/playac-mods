/* playac-mod and a language pack: coverage, the entries too long, the
 * width linter, check --template, the text memory estimate, dev's restart
 * line and `new language`. */
import test from 'node:test';
import './gen-checkout.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { mods, fflate } from '../lib/contract.mjs';
import { CHECKOUT } from '../lib/checkout.mjs';
import { checkEntries, checkFolder, formatReport } from '../lib/check.mjs';
import { changeEvents, kindOf, startDev } from '../lib/dev.mjs';
import {
  TABLE_BYTES, WINDOWS, SET_WINDOW, fontOf, isStructural, measure, readTemplate, templateWarnings, textMemory, widthWarnings, worstWarnings,
} from '../lib/lang.mjs';
import { main } from '../bin/playac-mod.mjs';

const FONT = JSON.parse(fs.readFileSync(new URL('../lib/font.json', import.meta.url), 'utf8'));
const enc = (s) => new TextEncoder().encode(s);
const js = (v) => enc(JSON.stringify(v, null, 1));
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'playac-lang-'));
const quiet = async (fn) => {
  const { log, error } = console;
  const out = [];
  console.log = (...a) => out.push(a.join(' '));
  console.error = (...a) => out.push(a.join(' '));
  try { return { code: await fn(), out: out.join('\n') }; } finally { console.log = log; console.error = error; }
};
const MANIFEST = { schema: 1, api: 1, id: 'test.lang', name: 'Test Language', version: '1.0.0', authors: ['Tester'], scope: 'client', assets_original: true, content: { language: 'language' } };
const LANG = { locale: 'ru', name: 'Русский', glyphs: { 'П': { cell: 223, width: 9 }, 'р': { cell: 224 }, 'и': { cell: 225 }, 'в': { cell: 226 }, 'е': { cell: 227 }, 'т': { cell: 228 } } };
const pack = (sets, lang = LANG) => {
  const e = { 'mod.json': js(MANIFEST), 'language/language.json': js(lang) };
  for (const [k, v] of Object.entries(sets)) e[`language/${k}`] = js(v);
  return e;
};
const font = fontOf(LANG);
const W = (s) => Array.from(s).reduce((n, ch) => n + FONT.widths[mods.langBaseCell(ch.codePointAt(0))], 0);

/* This runs in the public copy too (its dry run allows only so many skipped
 * tests): the source comparison runs when the checkout is there. */
test('font.json is the game\'s widths and TABLE_BYTES its table sizes, as the sources say', () => {
  if (CHECKOUT) {
    const offsets = /offset_data\[256\]\s*=\s*\{([^}]*)\}/.exec(fs.readFileSync(CHECKOUT.fontOffset, 'utf8'))[1].split(',').map((s) => s.trim()).filter(Boolean).map(Number);
    assert.deepEqual(FONT.widths, offsets.map((o) => 12 - o));
    const sizes = [...fs.readFileSync(CHECKOUT.regionText, 'utf8').matchAll(/\{ "(\w+)\.bin", "\w+\.bin", "\w+_table\.bin", (\d+),/g)].map((m) => [m[1] === 'msg' ? 'message.json' : `${m[1]}.json`, Number(m[2])]);
    assert.deepEqual(TABLE_BYTES, Object.fromEntries(sizes));
  }
  assert.equal(FONT.widths.length, 256);
  assert.equal(FONT.widths[0x41], 12 - 3, 'A: offset 3');
});

test('measure: the font\'s widths, a glyph\'s own width, pages at CLEAR, inserted names at a nominal width', () => {
  assert.deepEqual(measure('Hi', font), [{ page: 1, line: 1, px: W('Hi'), nominal: false, letters: 2 }]);
  /* П has width 9 in language.json; р takes the font's width for its cell */
  assert.equal(measure('Пр', font)[0].px, 9 + FONT.widths[224]);
  const m = measure('a\nb{BUTTON}{CLEAR}c{COLOR ff 00 00}d', font);
  assert.deepEqual(m.map((l) => [l.page, l.line]), [[1, 1], [1, 2], [2, 1]]);
  assert.equal(m[2].px, W('cd'), 'a colour code has no width');
  const n = measure('Hi {PUT_STRING_PLAYER_NAME}!', font)[0];
  assert.equal(n.px, W('Hi !') + 56);
  assert.equal(n.nominal, true);
  /* GENDER and PLURAL: the widest alternative */
  assert.equal(measure('{GENDER PLAYER он|она}', LANG && fontOf({ ...LANG, glyphs: { ...LANG.glyphs, 'о': { cell: 229, width: 7 }, 'н': { cell: 230, width: 7 }, 'а': { cell: 231, width: 7 } } }))[0].px, 21);
  assert.equal(measure('{SPACE 0a}', font)[0].px, 10, 'SPACE adds its pixels');
  /* a form may hold a line break: its lines are counted apart, never added up */
  const f = measure('a{GENDER PLAYER bb\ncc|d}e', font);
  assert.deepEqual(f.map((l) => [l.line, l.px]), [[1, W('abb')], [2, W('cce')]]);
  /* a size code in 32nds: the rest of its line, or one letter */
  assert.equal(measure('a{SET_LINE_SCALE 10}bb\nb', font)[0].px, Math.round(W('a') + W('bb') / 2));
  assert.equal(measure('a{SET_LINE_SCALE 10}bb\nb', font)[1].px, W('b'), 'the next line is full size again');
  assert.equal(measure('{SET_CHAR_SCALE 40}ab', font)[0].px, 2 * W('a') + W('b'));
});

test('width warnings: each says the file, key, line, width and the window\'s max', () => {
  assert.equal(SET_WINDOW['message.json'], 'talk');
  assert.equal(WINDOWS.talk.px, 192);
  assert.equal(WINDOWS.talk.lines, 4);
  assert.equal(WINDOWS.letter.px, 192);
  assert.equal(WINDOWS.letter.lines, 6);
  const wide = 'W'.repeat(Math.ceil(193 / FONT.widths[0x57]));
  let w = widthWarnings('language/message.json', 'message.json', { 7: `ok\n${wide}`, 8: 'fine' }, font);
  assert.equal(w.length, 1);
  assert.deepEqual([w[0].key, w[0].entryLine, w[0].width, w[0].max], ['7', 2, W(wide), 192]);
  assert.match(w[0].message, /^key "7" line 2 is \d+ px wide, and the talk window holds 192 px/);
  w = widthWarnings('language/message.json', 'message.json', { 1: 'a\nb\nc\nd\ne', 2: 'a\nb\nc\nd{BUTTON}{CLEAR}e' }, font);
  assert.equal(w.length, 1);
  assert.deepEqual([w[0].key, w[0].lines, w[0].max], ['1', 5, 4]);
  assert.match(w[0].message, /has 5 lines, and the talk window shows 4: end a page with \{BUTTON\}\{CLEAR\}/);
  /* a message the game shows locked takes no page break, so none is advised */
  for (const key of ['2638', '4937', '11115']) {
    w = widthWarnings('language/message.json', 'message.json', { [key]: 'a\nb\nc\nd\ne{CONTINUE}' }, font);
    assert.equal(w.length, 1);
    assert.match(w[0].message, /has 5 lines, and the talk window shows 4: say it in fewer lines\. The game takes no button press/);
    assert.doesNotMatch(w[0].message, /BUTTON/);
  }
  /* a newline just before the end or a page break opens no line (the game's own 4241) */
  assert.equal(widthWarnings('language/message.json', 'message.json', { 4241: 'a\nb\nc\nd\n{LAST}', 5: 'a\nb\nc\nd\n', 7: 'a\nb\nc\nd\n{CURSOR_SET_TIME 08}{BUTTON}{LAST}', 8: 'a\nb\nc\nd\n{COLOR ff 00 00}{CONTINUE}', 6: 'a\nb\nc\nd\n{BUTTON}{CLEAR}e' }, font).length, 0);
  assert.deepEqual(measure('a\n\nb', font).map((l) => l.line), [1, 2, 3], 'a blank line inside a page still counts');
  /* a letter holds 6 lines; its first line is one line */
  assert.equal(widthWarnings('language/mail.json', 'mail.json', { 1: 'a\nb\nc\nd\ne\nf' }, font).length, 0);
  assert.equal(widthWarnings('language/mail.json', 'mail.json', { 1: 'a\nb\nc\nd\ne\nf\ng' }, font).length, 1);
  assert.equal(widthWarnings('language/super.json', 'super.json', { 1: 'Dear \n,' }, font).length, 0, 'the line break is where the name goes');
  assert.match(widthWarnings('language/super.json', 'super.json', { 1: 'Dear\n\nyou' }, font)[0].message, /has 3 lines, .* One line break only, where the name goes/);
  /* sets drawn in a box that follows its text get none */
  assert.equal(widthWarnings('language/select.json', 'select.json', { 1: wide + wide }, font).length, 0);
});

test('a page that draws over 300 letters in its first four lines is warned about', () => {
  const of = (text) => widthWarnings('f', 'message.json', { 1: text }, font).filter((w) => w.letters);
  const x = (n) => 'i'.repeat(n);
  assert.deepEqual(of(`${x(300)}{LAST}`), []);
  const w = of(`${x(301)}{LAST}`);
  assert.equal(w.length, 1);
  assert.match(w[0].message, /^key "1" draws 301 letters in its first 4 lines, and the talk window draws at most 300: the game will skip this entry .*Is a line break \(\\n\) missing\?$/);
  assert.deepEqual(of(`${x(80)}\n${x(80)}\n${x(80)}\n${x(60)}\n${x(90)}{LAST}`), [], 'the fifth line is not drawn');
  assert.deepEqual(of(`${x(200)}{BUTTON}{CLEAR}${x(200)}{LAST}`), [], 'each page on its own');
  assert.equal(of(`a{BUTTON}{CLEAR}${x(290)}{PUT_STRING_PLAYER_NAME}{LAST}`)[0].letters, 306, 'a name counts as 16');
});

test('the steering codes are the game\'s (mods.LANG_STEERING, read from the engine), never what shapes the text', () => {
  for (const n of ['SET_DEMO_ORDER_NPC0', 'SET_SELECT_WINDOW', 'SET_SELECT_STRING_3', 'SET_NEXT_MESSAGE_0', 'SET_NEXT_MESSAGE_RANDOM_2', 'SET_FORCE_NEXT', 'SET_PLAYER_DESTINY3', 'ABLE_CANCEL', 'SELECT_NO_B_CLOSE', 'GIVE_OPEN', 'BGM_MAKE', 'LAST', 'MSG_TIME_END', 'AGB_MALE_FEMALE_CHECK', 'SET_MESSAGE_CONTENTS_ANGRY']) assert.ok(isStructural(n), n);
  for (const n of ['COLOR', 'SET_COLOR_CHAR', 'BUTTON', 'CLEAR', 'CONTINUE', 'PUT_STRING_PLAYER_NAME', 'CAPITAL_LETTER', 'CUT_ARTICLE', 'SPACE', 'SOUND_CUT', 'AGB_DUMMY0', 'CASE', 'GENDER']) assert.ok(!isStructural(n), n);
  /* exactly the game's list: the CLI never keeps a list of its own */
  assert.deepEqual(mods.LANG_TOKENS.map(([name]) => name).filter(isStructural), [...mods.LANG_STEERING]);
});

test('check refuses a page break in a message the game shows locked, and one inside a form', async () => {
  const errors = async (message) => (await checkEntries(pack({ 'message.json': message }), { lua: false })).problems.map((p) => p.message).join('\n');
  for (const [key, code] of [['2638', 'BUTTON'], ['4937', 'BUTTON2'], ['11115', 'BUTTON']]) {
    assert.match(await errors({ [key]: `a{${code}}{CLEAR}b{CONTINUE}` }), new RegExp(`entry "${key}" cannot be encoded: \\{${code}\\} stops the game here`));
    assert.equal(await errors({ [key]: 'a\nb{CONTINUE}', [Number(key) + 1]: `a{${code}}{CLEAR}b{CONTINUE}` }), '');
  }
  for (const code of ['BUTTON', 'BUTTON2', 'CLEAR', 'CONTINUE']) assert.match(await errors({ 1: `{GENDER PLAYER a|b{${code}}}{LAST}` }), new RegExp(`\\{${code}\\} breaks the page`));
});

test('template: a changed next message or a missing choice is an error (the game skips the entry); a key the game has not is a warning; text codes may move', () => {
  const t = { 1: 'Hi!{SET_NEXT_MESSAGE_0 00 05}{LAST}', 2: 'Pick{SET_SELECT_STRING_2 00 01 00 02}{SET_SELECT_WINDOW}{LAST}', 3: '{COLOR ff 00 00}Red{COLOR 00 00 00}{LAST}', 4: 'x{SET_NEXT_MESSAGE_0 00 0A}{LAST}', 5: 'a{LAST}', 6: 'b{LAST}', 7: 'c{LAST}' };
  const doc = { 1: 'Привет!{SET_NEXT_MESSAGE_0 00 06}{LAST}', 2: 'Привет{LAST}', 3: 'Red, {PUT_STRING_PLAYER_NAME}{LAST}', 4: 'y{SET_NEXT_MESSAGE_0 00 0a}{LAST}', 5: '{GENDER PLAYER a{LAST}|b{LAST}}', 6: '{GENDER PLAYER a|b}{LAST}', 7: 'no end', 99: 'z{LAST}' };
  const w = templateWarnings('language/message.json', 'message.json', doc, t, font);
  assert.deepEqual(w.map((x) => [x.key, !!x.error]), [['1', true], ['2', true], ['99', false]], 'mods.js already refuses 5 (a steering code in a form) and 7 (no end)');
  assert.match(w[0].message, /the game has \{SET_NEXT_MESSAGE_0 00 05\}\{LAST\}, this has \{SET_NEXT_MESSAGE_0 00 06\}\{LAST\}\. The game will skip this entry/);
  assert.match(w[2].message, /not in the template's message\.json/);
  /* a name written as its forms is looked up too */
  assert.equal(templateWarnings('language/item.json', 'item.json', { 2100: { nom: 'a' } }, {}, font).length, 1);
});

test('template: an entry that ends on another code than the game\'s, or goes on past an end the game\'s does not, is an error', () => {
  const t = { 1: 'a{CONTINUE}', 2: 'b{LAST}', 3: 'c{LAST}', 4: 'd{CONTINUE}e{LAST}', 5: 'f{MSG_TIME_END 1e}', 6: 'g{LAST}' };
  const doc = { 1: 'в{CONTINUE}', 2: 'в{CONTINUE}{LAST}', 3: 'в{LAST}x', 4: 'в{CONTINUE}е{LAST}', 5: 'е{MSG_TIME_END 1e}', 6: '{GENDER PLAYER в{CONTINUE}|в}{LAST}' };
  const w = templateWarnings('language/message.json', 'message.json', doc, t, font);
  assert.deepEqual(w.map((x) => [x.key, !!x.error]), [['2', true], ['3', true]], 'mods.js already refuses 6 (an end in a form)');
  assert.match(w[0].message, /key "2" must end on \{LAST\} as the game's entry does, and it ends on \{CONTINUE\}: the game will skip this entry/);
  /* LAST steers and CONTINUE does not: the words name the end that is missing */
  assert.match(templateWarnings('f', 'message.json', { 1: 'в{LAST}' }, t, font)[0].message, /must end on \{CONTINUE\} as the game's entry does, and it ends on \{LAST\}/);
  assert.match(w[1].message, /key "3" must end on \{LAST\} as the game's entry does, with nothing after it/);
});

test('worst case: a message that passes the talk window once its names are in warns alone, and fails only where the game\'s own is shorter', () => {
  const max = mods.LANG_SETS['message.json'];
  /* an ITEM can put in 37 bytes past its code's 2 (the game engine pc_lang_worst) */
  const at = (over) => `${'x'.repeat(max - 37 - 2 - 2 + over)}{PUT_STRING_ITEM0}{LAST}`;
  assert.deepEqual(worstWarnings('f', { 1: at(0) }, font), []);
  const w = worstWarnings('f', { 1: at(1), 2: 'no end' }, font);
  assert.equal(w.length, 1);
  assert.match(w[0].message, /^key "1" can reach 1537 bytes once its names are put in, and the talk window holds 1536: the game keeps its own text there unless that is as long/);
  const t = { 1: at(0), 2: at(1), 3: at(1) };
  const r = templateWarnings('f', 'message.json', { 1: at(1), 2: at(1), 3: at(2) }, t, font);
  assert.deepEqual(r.map((x) => [x.key, !!x.error]), [['1', true], ['3', true]], '2 is as long as the game\'s own');
  assert.match(r[0].message, /1537 bytes once its names are put in, .* the game will skip this entry/);
  /* each name counts, in every form, as the engine counts them */
  const form = '{GENDER PLAYER {PUT_STRING_PLAYER_NAME}|{PUT_STRING_MAIL}}{LAST}';
  const pad = 'x'.repeat(max - 20 - 130 - 14);
  assert.deepEqual(worstWarnings('f', { 1: pad + form }, font), []);
  assert.equal(worstWarnings('f', { 1: `x${pad}${form}` }, font).length, 1);
});

test('readTemplate takes the language folder, the folder holding it, or the export ZIP', () => {
  const root = tmp();
  fs.mkdirSync(path.join(root, 'language'));
  fs.writeFileSync(path.join(root, 'language', 'language.json'), '{"locale":"en","name":"English","glyphs":{}}');
  fs.writeFileSync(path.join(root, 'language', 'message.json'), '{"1":"Hi"}');
  fs.writeFileSync(path.join(root, 'language', 'notes.txt'), 'x');
  assert.deepEqual(readTemplate(root).sets, { 'message.json': { 1: 'Hi' } });
  assert.deepEqual(readTemplate(path.join(root, 'language')).sets, { 'message.json': { 1: 'Hi' } });
  const zip = path.join(root, 'language-template.zip');
  fs.writeFileSync(zip, fflate.zipSync({ 'language/language.json': enc('{}'), 'language/string.json': enc('{"0":"a"}') }));
  assert.deepEqual(readTemplate(zip).sets, { 'string.json': { 0: 'a' } });
  /* an editor's byte order mark is not a fault */
  fs.writeFileSync(path.join(root, 'language', 'message.json'), '\ufeff{"1":"Hi"}');
  assert.deepEqual(readTemplate(root).sets, { 'message.json': { 1: 'Hi' } });
  fs.writeFileSync(path.join(root, 'cut.zip'), 'PK');
  assert.throws(() => readTemplate(path.join(root, 'cut.zip')), /cut\.zip is not a ZIP this tool can open/);
  assert.throws(() => readTemplate(path.join(root, 'nope')), /is not a folder or a \.zip/);
  fs.mkdirSync(path.join(root, 'empty'));
  assert.throws(() => readTemplate(path.join(root, 'empty')), /has no language\.json/);
});

test('text memory: the pack\'s entries, the template\'s for the rest, against the budget', () => {
  const tpl = { sets: { 'message.json': { 0: 'a'.repeat(100), 1: 'b'.repeat(100) } } };
  const a = textMemory({ 'message.json': { 0: 'c'.repeat(1000) } }, font, tpl, 10);
  const b = textMemory({}, font, tpl, 10);
  assert.ok(a.bytes > b.bytes + 800, `${a.bytes} vs ${b.bytes}`);
  assert.equal(a.partial, true, 'the template has only message.json');
  assert.equal(textMemory({}, font, null).partial, true);
});

test('text memory: a PLURAL entry counts with its locale\'s forms; one that does not encode counts the template\'s', () => {
  const tpl = { sets: { 'message.json': { 0: 'a'.repeat(100) } } };
  const plural = `{PLURAL ITEM0 ${'x'.repeat(400)}|y|z|w}`;
  const base = textMemory({}, font, tpl, 10).bytes;
  const ru = textMemory({ 'message.json': { 0: plural } }, font, tpl, 10).bytes;
  assert.ok(ru > base + 300, `the 4-form PLURAL counts: ${ru} vs ${base}`);
  /* three forms where ru takes four: the game refuses it and keeps the disc's entry */
  const bad = textMemory({ 'message.json': { 0: `{PLURAL ITEM0 ${'x'.repeat(400)}|y|z}` } }, font, tpl, 10).bytes;
  assert.equal(bad, base, 'the template entry stands in for one that does not encode');
});

test('check on a pack of word rules counts them, and does not call the text the game\'s own', async () => {
  const r = await checkEntries(pack({ 'rewrites.json': { rules: [{ match: 'you', with: 'ye' }] } }));
  assert.equal(r.ok, true);
  assert.match(formatReport(r, {}), /rewrites: 1 word rule for/);
  assert.doesNotMatch(formatReport(r, {}), /keeps all of its own text/);
});

test('check on a language pack: coverage per set, the too-long table once, width warnings, the memory warning', async () => {
  const entries = pack({ 'message.json': { 0: 'Привет!{LAST}', 1: 'x'.repeat(1600), 2: `${'W'.repeat(30)}{LAST}` }, 'string.json': { 5: 'Привет' } });
  const r = await checkEntries(entries, { lua: false, textBudget: 1000 });
  assert.equal(r.ok, false);
  assert.deepEqual(r.language.coverage, { 'message.json': 2, 'string.json': 1 });
  assert.deepEqual(r.language.tooLong, [{ file: 'language/message.json', key: '1', bytes: 1600, cap: mods.LANG_SETS['message.json'] }]);
  assert.ok(r.problems.some((p) => p.tooLong), 'the game\'s own problem stands, marked');
  assert.ok(r.warnings.some((w) => w.key === '2' && w.width === W('W'.repeat(30))));
  assert.ok(r.warnings.some((w) => /text archives would come to about \d+ bytes .*over the 1000 bytes/.test(w.message)));
  const text = formatReport(r);
  assert.match(text, /^language Русский \(ru\)$/m);
  assert.match(text, /^ {4}message: 2 keys$/m);
  assert.match(text, /^ {4}string: 1 key$/m);
  assert.match(text, /^ {4}language\/message\.json {2}key 1 {2}\s*1600 bytes {2}cap 1536$/m);
  assert.equal(text.match(/entry "1"/g), null, 'the too-long entry is not listed twice');
  /* a pack without problems passes, warnings and all; a pack's big file is not over 256 KB */
  const big = {};
  for (let i = 0; i < 4000; i++) big[i] = `${'Привет, как дела? '.repeat(4).replace(/[кадл?,]/g, 'e')}{LAST}`;
  const ok = await checkEntries(pack({ 'message.json': big }), { lua: false });
  assert.ok(Object.values(pack({ 'message.json': big }))[2].length > 256 * 1024);
  assert.deepEqual(ok.problems, []);
  assert.equal(ok.language.coverage['message.json'], 4000);
});

test('check --template fails on a steering code the game would skip; --json carries the language report', async () => {
  const root = tmp();
  const dir = path.join(root, 'pack');
  for (const [p, b] of Object.entries(pack({ 'message.json': { 0: 'Привет!{SET_NEXT_MESSAGE_0 00 06}{LAST}' } }))) {
    fs.mkdirSync(path.dirname(path.join(dir, p)), { recursive: true });
    fs.writeFileSync(path.join(dir, p), b);
  }
  const tpl = path.join(root, 'language-template.zip');
  const tset = {};
  for (const set of Object.keys(mods.LANG_SETS)) tset[`language/${set}`] = enc(set === 'message.json' ? '{"0":"Hi!{SET_NEXT_MESSAGE_0 00 05}{LAST}"}' : '{}');
  fs.writeFileSync(tpl, fflate.zipSync({ 'language/language.json': enc('{}'), ...tset }));
  let r = await quiet(() => main(['check', dir, '--template', tpl, '--no-lua']));
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /error language\/message.json\n +key "0" steers the game differently from the game's entry: the game has \{SET_NEXT_MESSAGE_0 00 05\}\{LAST\}, this has \{SET_NEXT_MESSAGE_0 00 06\}\{LAST\}\. The game will skip this entry/);
  assert.match(r.out, /text archives: about \d+ of \d+ bytes/);
  r = await quiet(() => main(['check', dir, '--json', '--no-lua']));
  const j = JSON.parse(r.out);
  assert.deepEqual(j.language.coverage, { 'message.json': 1 });
  r = await quiet(() => main(['check', dir, '--template', path.join(root, 'none')]));
  assert.equal(r.code, 2);
  assert.match(r.out, /--template: there is no .*none\. Give the path of the language-template\.zip/);
  /* a mod that is no language pack has nothing to compare */
  const other = path.join(root, 'other');
  fs.mkdirSync(other);
  fs.writeFileSync(path.join(other, 'mod.json'), js({ ...MANIFEST, content: { talk: 'talk.json' } }));
  fs.writeFileSync(path.join(other, 'talk.json'), js({ pools: [{ place: 'topic', lines: ['Hi'] }] }));
  r = await quiet(() => main(['check', other, '--template', tpl, '--no-lua']));
  assert.equal(r.code, 2, r.out);
  assert.match(r.out, /--template is for a language pack, and this mod is not one/);
  r = await quiet(() => main(['check', '--help']));
  assert.match(r.out, /--template <folder \| file\.zip>/);
});

test('check: no width or language report for a mod that is not a language pack', async () => {
  const r = await checkEntries({ 'mod.json': js({ ...MANIFEST, content: { talk: 'talk.json' } }), 'talk.json': js({ pools: [{ place: 'topic', lines: ['Hi'] }] }) }, { lua: false });
  assert.equal(r.language, null);
  assert.doesNotMatch(formatReport(r), /^language/m);
});

test('dev: a language pack\'s file is a "language" change, and the terminal says to restart', async () => {
  const man = { content: { language: 'language/' } };
  assert.equal(kindOf('language/message.json', man), 'language');
  assert.equal(kindOf('language/font.png', man), 'language');
  assert.equal(kindOf('languages.json', man), '');
  assert.equal(mods.devTiers(['language/message.json'], man), 0, 'the game reloads none of it');
  assert.deepEqual(changeEvents(new Map([['language/message.json', 'a']]), new Map([['language/message.json', 'b']]), man),
    [{ kind: 'language', files: ['language/message.json'] }]);

  const dir = tmp();
  for (const [p, b] of Object.entries(pack({ 'message.json': { 0: 'Привет{LAST}' } }))) {
    fs.mkdirSync(path.dirname(path.join(dir, p)), { recursive: true });
    fs.writeFileSync(path.join(dir, p), b);
  }
  const lines = [];
  const dev = await startDev(dir, { port: 0, poll: 50, lua: false, log: (s) => lines.push(s) });
  try {
    assert.ok(dev.state().ok, JSON.stringify(dev.state().problems));
    fs.writeFileSync(path.join(dir, 'language', 'message.json'), JSON.stringify({ 0: 'Привет!{LAST}' }));
    const until = Date.now() + 5000;
    while (!lines.some((l) => l.startsWith('restart the game'))) {
      if (Date.now() > until) throw new Error(JSON.stringify(lines));
      await new Promise((r) => setTimeout(r, 25));
    }
    assert.ok(lines.includes('changed language/message.json'));
    assert.ok(lines.includes('restart the game to load the language pack: language/message.json (the game reads its text and font once, at boot). Press Restart now in the Developer panel'), JSON.stringify(lines));
    /* the page lists every changed file in its reload report: a pack's is never "reloaded" */
    const http = await import('node:http');
    await new Promise((resolve, reject) => {
      http.get(`${dev.url}/__playac/report?event=reloaded&file=language/message.json`, { headers: { Origin: 'https://playaconline.com' } }, (res) => { res.resume(); res.on('end', resolve); }).on('error', reject);
    });
    assert.ok(!lines.some((l) => l === 'reloaded language/message.json'), JSON.stringify(lines));
  } finally {
    await dev.close();
  }
});

test('new language: a pack that passes check, warned only that its locale is unset, client scope, a README for the export', async () => {
  const dir = path.join(tmp(), 'my-language');
  const r = await quiet(() => main(['new', 'language', dir, '--id', 'bean.my-language']));
  assert.equal(r.code, 0, r.out);
  const c = await checkFolder(dir, { lua: false });
  assert.deepEqual(c.problems, []);
  assert.deepEqual(c.warnings.map((w) => w.message), ['"locale" is still xx. Write your language\'s code, like "ru" or "pl"']);
  assert.equal(c.manifest.scope, 'client');
  assert.deepEqual(c.manifest.content, { language: 'language' });
  assert.deepEqual(c.language.coverage, { 'message.json': 0 });
  const readme = fs.readFileSync(path.join(dir, 'README.md'), 'utf8');
  assert.match(readme, /Export the game's text/);
  assert.match(readme, /playac-mod check my-language --template language-template\.zip/);
  assert.ok(!mods.readMod(c.result.zip, fflate).entries['README.md'], 'pack leaves the README out');
});

test('check on a language pack: a sym/<symbol>.png picture is not called a texture name the game misses', async () => {
  const png = new Uint8Array(33);
  png.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]);
  new DataView(png.buffer).setUint32(16, 64);
  new DataView(png.buffer).setUint32(20, 16);
  png[24] = 8;
  png[25] = 6;
  const entries = { ...pack({ 'message.json': { 0: 'Привет!' } }), 'textures/sym/mes_ok.png': png };
  entries['mod.json'] = js({ ...MANIFEST, content: { language: 'language', textures: 'textures' } });
  const r = await checkEntries(entries, { lua: false });
  assert.ok(!r.warnings.some((w) => /not a texture name/.test(w.message || '')), JSON.stringify(r.warnings));
  /* a misnamed texture beside it still gets the warning */
  entries['textures/oops.png'] = png;
  const r2 = await checkEntries(entries, { lua: false });
  assert.ok(r2.warnings.some((w) => /not a texture name/.test(w.message || '')), JSON.stringify(r2.warnings));
});
