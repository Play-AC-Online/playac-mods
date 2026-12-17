/* lang-lint.mjs - what `playac-mod check` says about a language pack that the
 * game itself takes or only logs: a letter with no drawing, a keyboard
 * letter friends cannot read, a picture no texture is named after, a word rule
 * that never runs, a letter reply too long to join, the game's own text left
 * in the pack. And plainer words for a few refusals (plainer). The rules and
 * their refusals stay mods.js's. */
import fs from 'node:fs';
import path from 'node:path';
import { mods, VENDOR } from './contract.mjs';
import { CHECKOUT } from './checkout.mjs';
import { readPng } from './png.mjs';

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const q = (s) => JSON.stringify(s);
/* "a", "b" and 3 more */
const some = (list, n = 5) => (list.length > n ? `${list.slice(0, n).join(', ')} and ${list.length - n} more` : list.join(', '));
const s = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/* ── the starter kit ── the checkout's, or the copy the package carries */
export const KIT = CHECKOUT ? CHECKOUT.languageKit : path.join(VENDOR, 'language-kit');
export const FONTS = ['cyrillic']; /* new language --font */

/* ── the font ── */

/* A letter drawn with the game's own letter on purpose: the two look the same
 * (Cyrillic а on the cell of a), so an empty cell there is no mistake. */
const ALIKE = new Map(Object.entries({
  А: 'A', В: 'B', Е: 'E', К: 'K', М: 'M', Н: 'H', О: 'O', Р: 'P', С: 'C', Т: 'T', У: 'Y', Х: 'X', І: 'I', Ј: 'J', Ѕ: 'S', Ё: 'Ë', Ї: 'Ï',
  а: 'a', е: 'e', о: 'o', р: 'p', с: 'c', у: 'y', х: 'x', і: 'i', ј: 'j', ѕ: 's', ё: 'ë', ї: 'ï',
  Α: 'A', Β: 'B', Ε: 'E', Ζ: 'Z', Η: 'H', Ι: 'I', Κ: 'K', Μ: 'M', Ν: 'N', Ο: 'O', Ρ: 'P', Τ: 'T', Υ: 'Y', Χ: 'X', ο: 'o', ν: 'v',
}));
/* font cell -> the character the game's own font draws there */
const BASE_CHAR = new Map();
for (const [from, to] of [[0x20, 0x7e], [0xa0, 0x2fff]]) {
  for (let cp = from; cp <= to; cp++) {
    const cell = mods.langBaseCell(cp);
    if (cell >= 0 && !BASE_CHAR.has(cell)) BASE_CHAR.set(cell, String.fromCodePoint(cp));
  }
}
const GRID = 16;

/* The font's problems and warnings. bytes: the PNG, or null when language.json
 * names none. file: the font's path; langFile: language.json's. */
export function fontReport(lang, bytes, file, langFile) {
  const out = { problems: [], warnings: [] };
  const glyphs = Object.entries(isObj(lang.glyphs) ? lang.glyphs : {}).filter(([, v]) => isObj(v) && Number.isInteger(v.cell));
  let drawn = () => false;
  if (bytes) {
    let img;
    try { img = readPng(bytes, 768 * 4, { alpha: true }); } catch (e) {
      out.problems.push({ file, message: `the game cannot read this font: ${e.message}. Save it again as a PNG` });
      return out;
    }
    if (img.w % GRID || img.h % GRID) return out; /* mods.js says which sizes a font has */
    const [cw, ch] = [img.w / GRID, img.h / GRID];
    const empty = new Array(256).fill(true);
    let solid = true;
    img.alpha.forEach((a, i) => {
      if (a) empty[Math.floor(Math.floor(i / img.w) / ch) * GRID + Math.floor((i % img.w) / cw)] = false;
      if (a !== 255) solid = false;
    });
    if (solid) {
      out.warnings.push({ file, message: 'has no see-through part, so every letter is a solid block. Draw the letters on a transparent background' });
      return out;
    }
    drawn = (cell) => !empty[cell];
  }
  const missing = glyphs.filter(([ch, v]) => !drawn(v.cell) && !/^\s$/u.test(ch)
    && mods.langBaseCell(ch.codePointAt(0)) !== v.cell && ALIKE.get(ch) !== BASE_CHAR.get(v.cell));
  if (missing.length) {
    const list = some(missing.map(([ch, v]) => `${q(ch)} (cell ${v.cell}${BASE_CHAR.has(v.cell) ? `, shows ${q(BASE_CHAR.get(v.cell))}` : ''})`), 8);
    out.warnings.push({ file: langFile, message: bytes
      ? `the font has no drawing for ${s(missing.length, 'letter')}: ${list}. The game draws its own letter there instead. Draw them in ${file}`
      : `names no "font", so nothing draws ${s(missing.length, 'letter')}: ${list}. The game draws its own letter there instead. Add the font's PNG to the folder and "font": "font.png"` });
  }
  return out;
}

/* Keyboard letters of the pack's own with no "fallback". */
export function keyboardWarnings(lang, langFile) {
  const kb = isObj(lang.keyboard) ? lang.keyboard : {};
  const typed = new Set([kb.lower, kb.upper].flat().filter((r) => typeof r === 'string').flatMap((r) => Array.from(r)));
  const glyphs = isObj(lang.glyphs) ? lang.glyphs : {};
  const bare = [...typed].filter((ch) => isObj(glyphs[ch]) && glyphs[ch].fallback === undefined);
  if (!bare.length) return [];
  return [{ file: langFile, message: `${s(bare.length, 'keyboard letter')} ${bare.length === 1 ? 'has' : 'have'} no "fallback": ${some(bare.map(q), 8)}. A friend without this pack reads ? in a name or letter typed with them. Give each 1 to 3 plain letters, like "Zh"` }];
}

/* ── pictures by symbol ── */
let pictures = null;
function wordPictures() {
  if (!pictures) {
    const list = JSON.parse(fs.readFileSync(path.join(KIT, 'textures.json'), 'utf8')).textures;
    pictures = new Map(list.map((t) => [t.symbol, t]));
  }
  return pictures;
}
export const WORD_PICTURES_URL = 'https://playaconline.com/modding/guides/language-packs/drawn-text/#list';

/* dir: the textures folder with its "/"; sizeOf(path): { w, h } or null. */
export function symbolWarnings(dir, names, sizeOf) {
  const out = [];
  const known = wordPictures();
  for (const file of names.filter((n) => n.startsWith(`${dir}sym/`) && n.endsWith('.png'))) {
    const name = file.slice(`${dir}sym/`.length, -4);
    const t = known.get(name);
    if (!t) {
      out.push({ file, message: `is not the name of a picture with words${mods.didYouMean(name, [...known.keys()])}. The game leaves out a name it does not know. The names: ${WORD_PICTURES_URL}` });
      continue;
    }
    const size = sizeOf(file);
    if (size && (size.w < t.width || size.w * t.height !== size.h * t.width)) {
      out.push({ file, message: `is ${size.w}x${size.h}, and the game's picture is ${t.width}x${t.height}. Make it that size, or 2 or 4 times it, or it looks stretched or blurred` });
    }
  }
  return out;
}

/* ── word rules ── the order pc_lang_rewrite.c_inc tries them in: at each
 * letter the first rule in the file that matches and fits. */
const baseCp = (cell) => (BASE_CHAR.has(cell) ? BASE_CHAR.get(cell).codePointAt(0) : 0);
const isLetter = (cell) => {
  const cp = baseCp(cell);
  return (cp >= 48 && cp <= 57) || (cp >= 65 && cp <= 90) || (cp >= 97 && cp <= 122) || (cp >= 0xc0 && cp !== 0xd7 && cp !== 0xf7);
};
const cased = (cell, up) => {
  const ch = BASE_CHAR.get(cell);
  const to = ch === undefined ? '' : up ? ch.toUpperCase() : ch.toLowerCase();
  const k = Array.from(to).length === 1 ? mods.langBaseCell(to.codePointAt(0)) : -1;
  return k < 0 ? cell : k;
};
const small = (cell) => cased(cell, false);

export function rewriteWarnings(doc, font, file) {
  if (!isObj(doc) || !Array.isArray(doc.rules)) return [];
  const cells = (v) => mods.langEncode(v, font.glyphs, font).cells;
  const rules = doc.rules.map((r) => (isObj(r) ? { r, match: cells(r.match), with: cells(r.with), whole: r.whole_word === true, keep: r.case === 'keep' } : {}));
  const px = (list) => list.reduce((n, c) => n + (font.widths[c] || 0), 0);
  /* the widest and narrowest a rule's text is in the cases it may be written in */
  const widths = (x) => (x.keep ? [x.with, x.with.map((c) => cased(c, true)), x.with.map((c, i) => (i ? c : cased(c, true)))] : [x.with]).map(px);
  const out = [];
  rules.forEach((b, k) => {
    if (!b.match || !b.with || !b.match.length) return;
    const j = rules.slice(0, k).findIndex((a) => {
      if (!a.match || !a.with || !a.match.length || a.match.length > b.match.length || (b.keep && !a.keep)) return false;
      if (!a.match.every((c, i) => (a.keep ? small(c) === small(b.match[i]) : c === b.match[i]))) return false;
      return !a.whole || (b.whole && (a.match.length === b.match.length || !isLetter(b.match[a.match.length])));
    });
    if (j < 0) return;
    const a = rules[j];
    const names = `rule ${k + 1} (${q(b.r.match)}) comes after rule ${j + 1} (${q(a.r.match)}), which`;
    if (a.match.length < b.match.length) out.push({ file, message: `${names} finds the same words first. Put the longer phrase first` });
    /* the same words: the later rule is the shorter second choice, or it never runs */
    else if (a.with.length <= b.with.length && Math.max(...widths(a)) <= Math.min(...widths(b))) out.push({ file, message: `${names} finds the same words and fits wherever this one does, so rule ${k + 1} never runs. A second choice must be shorter than the first` });
  });
  return out;
}

/* Why a rewrites.json text is refused, named by its letter, or ''. */
function rewriteTextWhy(text, font) {
  if (typeof text !== 'string') return 'it is missing or not text';
  const e = mods.langEncode(text, font.glyphs, font);
  if (e.why) return plainWhy(e.why);
  if (e.codes.length) return `it holds {${e.codes[0]}}`;
  if (text.includes('\n')) return 'it holds a line break';
  return text.length ? `it is ${s(e.bytes, 'letter')} long` : 'it is empty';
}

/* ── letter replies ── mNpc_GetRemailGoodData picks one entry of maila, mailb
 * and mailc from the same 32 (one block a personality, in town and away) and
 * mHandbillz_mail_load joins the three into MAIL_BODY_LEN bytes. */
const REPLY_SETS = ['maila.json', 'mailb.json', 'mailc.json'];
export const REPLY_BLOCK = 32;
const REPLY_ENTRIES = 12 * REPLY_BLOCK;

export function replyWarnings(docs, font, template, dir) {
  const cap = mods.LANG_SETS['mail.json'];
  const none = new Map();
  const out = [];
  for (let from = 0; from < REPLY_ENTRIES; from += REPLY_BLOCK) {
    let own = false, left = false;
    const longest = REPLY_SETS.map((set) => {
      let top = { key: '', bytes: 0, own: false };
      for (let k = from; k < from + REPLY_BLOCK; k++) {
        const mine = docs[set] && docs[set][k] !== undefined ? mods.langEncode(docs[set][k], font.glyphs, font).bytes : undefined;
        const theirs = template && template.sets[set] ? mods.langEncode(template.sets[set][k], none).bytes : undefined;
        if (mine === undefined && theirs === undefined) left = true;
        const bytes = mine ?? theirs ?? 0;
        if (bytes > top.bytes && bytes <= cap) top = { key: String(k), bytes, own: mine !== undefined };
      }
      own = own || top.own;
      return { set, ...top };
    });
    const sum = longest.reduce((n, t) => n + t.bytes, 0);
    if (!own || sum <= cap) continue;
    const worst = longest.filter((t) => t.own).sort((a, b) => b.bytes - a.bytes)[0];
    out.push({ file: dir + worst.set, key: worst.key,
      message: `a villager's reply joins one entry each of maila, mailb and mailc into one letter of ${cap} bytes. Of entries ${from} to ${from + REPLY_BLOCK - 1} the longest are ${longest.filter((t) => t.bytes).map((t) => `${t.set.replace('.json', '')} ${q(t.key)} (${t.bytes})`).join(', ')}: ${sum} bytes. The game leaves out the part that does not fit, so shorten them${left ? ' (entries you have not translated are not counted)' : ''}` });
  }
  return out;
}

/* ── the game's own text ── */

/* The export, under the name the Export button gives it, inside the mod. */
const TEMPLATE_RE = /^language-template/i;
export function templateInside(names) {
  const tops = new Set(names.map((n) => {
    const parts = n.split('/');
    const at = parts.findIndex((x) => TEMPLATE_RE.test(x));
    return at < 0 ? '' : parts.slice(0, at + 1).join('/');
  }).filter(Boolean));
  return [...tops].map((file) => ({ file, message: 'is the game\'s own text, from the Export button. Move it out of the mod\'s folder: it must never be in a pack you share' }));
}

/* Entries that still say what the game's do: [{ file, count, message }].
 * docs and the template's sets by file name, ui.json included. */
export function untranslated(docs, template, dir) {
  const out = [];
  for (const [set, doc] of Object.entries(docs)) {
    const t = template.sets[set];
    if (!isObj(t) || !isObj(doc)) continue;
    const same = Object.keys(doc).filter((k) => typeof doc[k] === 'string' && doc[k] !== '' && Object.prototype.hasOwnProperty.call(t, k) && doc[k] === t[k]);
    if (same.length) out.push({ file: dir + set, count: same.length, message: `${s(same.length, 'entry is', 'entries are')} still the game's own text: ${some(same.map(q))}. Delete ${same.length === 1 ? 'it' : 'these'}: the game already shows ${same.length === 1 ? 'it' : 'them'}` });
  }
  return out;
}

/* ── plainer words ── */

/* "X is not in the font, so add it to glyphs" is the wrong advice for a sign a
 * glyph may not replace, a stray control character and an accent on its own. */
const NOT_IN_FONT = /("(?:[^"\\]|\\.)*"(?: \(U\+[0-9A-F]+\))?) is not in the font, so add it to glyphs in language\.json/;
export function plainWhy(why) {
  let m = NOT_IN_FONT.exec(why);
  if (m) {
    const ch = JSON.parse(m[1].replace(/ \(U\+[0-9A-F]+\)$/, ''));
    const fix = /^\p{M}$/u.test(ch) ? 'it is an accent typed apart from its letter. Save the text in composed form (NFC), where the two are one character'
      : ch === '\r' ? 'it is half of a Windows line end. Write \\n alone'
        : ch === '\t' ? 'it is a tab. Use spaces'
          : /^\s$/u.test(ch) ? 'it is a special space. Use the plain one'
            : /^[\p{C}]$/u.test(ch) ? 'it is an invisible character. Delete it'
              : ch <= '~' ? 'a pack cannot add a keyboard sign. Use another sign' : '';
    return fix ? why.replace(m[0], () => `${m[1]} is not in the font: ${fix}`) : why;
  }
  m = /\{([A-Za-z][A-Za-z0-9_]*)([^{}]*)\} is not a control code/.exec(why);
  if (m) {
    const t = mods.LANG_TOKENS.find(([name]) => name === m[1].toUpperCase());
    const hex = m[2].replace(/[\s,]/g, '');
    if (t && /^[0-9a-f]*$/i.test(hex) && hex.length === t[2] * 2) return why.replace(m[0], () => `${m[0]}: write {${[t[0], ...(hex.match(/../g) || [])].join(' ')}}${hex ? ', each byte on its own' : ''}`);
    const near = t ? '' : mods.didYouMean(m[1], mods.LANG_TOKENS.map(([name]) => name));
    return why.replace(m[0], () => `${m[0]}${near}`);
  }
  return why;
}

/* One of mods.js's problems with a language pack, in plainer words or with
 * what it leaves out: the file name meant, the rule's letter. */
export function plainer(p, dir, doc, font) {
  const m = p.message;
  if (m.startsWith(`${p.file} is not a file a language pack has`)) {
    const known = ['language.json', 'ui.json', 'rewrites.json', ...Object.keys(mods.LANG_SETS)];
    return m.replace(' is not a file a language pack has', () => ` is not a file a language pack has${mods.didYouMean(p.file.slice(dir.length), known)}`);
  }
  if (p.file === `${dir}rewrites.json` && font && isObj(doc) && /must be plain text of/.test(m)) {
    const r = /rule (\d+): "(match|with)"/.exec(m);
    if (r) return `${m}: ${rewriteTextWhy(doc.rules[r[1] - 1][r[2]], font)}`;
    const least = (t) => rewriteTextWhy(t, font);
    const at = (Array.isArray(doc.line_end) ? doc.line_end : []).findIndex((t) => typeof t !== 'string' || /^it holds|not in the font|control code|outside/.test(least(t)) || mods.langEncode(t, font.glyphs, font).bytes > 40);
    return at < 0 ? m : `${m}: text ${at + 1}: ${least(doc.line_end[at])}`;
  }
  return plainWhy(m);
}
