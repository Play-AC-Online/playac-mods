/* check.mjs - the whole contract over a mod folder, problems per file.
 *
 * Every rule comes from the game's mods.js (contract.mjs). readMod stops at the
 * first four reasons joined in one line, and at the first stage that fails
 * (JSON, then the manifest, then the content files), which suits an install
 * dialog, not a modder fixing a folder; so this runs the same exported pieces
 * one by one (normalizeEntries, parseJsonStrict, validateManifest, then
 * contentProblems: the content files' rules exactly as readMod runs them)
 * to list EVERY problem against its file in one run, each
 * content file checked whenever mod.json names it, even when mod.json has
 * problems of its own. Then it packs and runs readMod itself as the final
 * word. If readMod refuses something the pieces did not name, that refusal is
 * reported too: the CLI can never pass a mod the game would refuse, and never
 * refuses one the game takes.
 *
 * Warnings are things the game page accepts but that probably do not do what
 * the author meant, each saying what happens: a texture name the loader will
 * not match, a .png or .dds the game leaves out or the mod list refuses on
 * upload (dds.mjs), a picture smaller or another shape than the original, a
 * script that calls on() or cmd.* against its mod.json (scriptscan.mjs), a
 * shop good the game drops or re-prices (items.mjs). */
import fs from 'node:fs';
import { mods, fflate } from './contract.mjs';
import { readFolder } from './files.mjs';
import { EXTS } from './contract.mjs';
import { pack } from './pack.mjs';
import { readDds } from './dds.mjs';
import { scanScript } from './scriptscan.mjs';
import { luaSyntaxError } from './luasyntax.mjs';
import { loadItems, lookup, shopItemWarnings } from './items.mjs';
import { loadSounds } from './sounds.mjs';
import { CLI_DOCS_URL } from './help.mjs';
import { readPng } from './png.mjs';
import { symbolWarnings, templateInside } from './lang-lint.mjs';
import { glbToAcm, acmProblem } from './convert.mjs';
import { ACM, readAcm } from './acm.mjs';
import { materialTextureName, materialLabel } from './texkey.mjs';
import { languageReport, formatLanguage, plainLanguage } from './lang.mjs';
import path from 'node:path';

/* Dolphin's custom texture names, as the game engine parses them; a
 * mod may end one in .png as well, any case. This is the tex1_ part
 * alone: the check reads a file's name with mods.textureName, which also takes
 * a label in front. */
export const TEXTURE_NAME_RE = /^tex1_[0-9]+x[0-9]+_[0-9a-fA-F]{16}(_([0-9a-fA-F]{16}|\$))?_[0-9]+\.(dds|png)$/i;

/* The engine's PNG rules (the game engine texpack_png_admit, the game engine): a
 * side at most 2048, and every switched-on mod's PNGs together at most 96 MiB
 * of decoded RGBA, 24 MiB on a phone. */
export const PNG_MAX_SIDE = 2048;
export const PNG_BUDGET = 96 * 1024 * 1024;
export const PNG_BUDGET_PHONE = 24 * 1024 * 1024;

const NOT_UTF8 = 'this file is not UTF-8 text. The game and the site refuse it. Save it as UTF-8.';
const UPLOAD_REFUSES = 'the mod list refuses it when you upload it';

/* A PNG's size from its header (signature + IHDR), as pc_png_size reads it, or null. */
export function pngSize(bytes) {
  const b = bytes;
  const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (!b || b.length < 33 || sig.some((v, i) => b[i] !== v)) return null;
  const u32 = (o) => ((b[o] << 24) >>> 0) + (b[o + 1] << 16) + (b[o + 2] << 8) + b[o + 3];
  if (u32(8) !== 13 || String.fromCharCode(b[12], b[13], b[14], b[15]) !== 'IHDR') return null;
  const w = u32(16), h = u32(20), depth = b[24], ctype = b[25];
  const ok = { 0: [1, 2, 4, 8, 16], 2: [8, 16], 3: [1, 2, 4, 8], 4: [8, 16], 6: [8, 16] }[ctype];
  if (!w || !h || !ok || !ok.includes(depth) || b[26] || b[27] || b[28] > 1) return null;
  return { w, h };
}

/* "\"messages.json\" is over 256 KB" -> messages.json */
function fileOf(problem, names) {
  const m = /^"((?:[^"\\]|\\.)*)"/.exec(problem);
  if (m) {
    try { return JSON.parse(`"${m[1]}"`); } catch { /* fall through */ }
  }
  for (const n of names) if (problem.startsWith(`${n}:`) || problem.startsWith(`${n} `)) return n;
  return '';
}

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

/* Where a JSON text fails, by the grammar mods.js parseJsonStrict follows
 * (RFC 8259, no duplicate keys, no \u0000, at most depth levels): { at, what }
 * with at a character offset, or null when it finds no fault. Used only for
 * the position of a fault parseJsonStrict already found; the verdict is
 * always parseJsonStrict's. */
export function jsonFault(text, depthMax = 32) {
  let i = 0;
  const n = text.length;
  const NUM_RE = /-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?/y;
  class Fault { constructor(at, what) { this.at = at; this.what = what; } }
  const near = () => (i >= n ? 'the file ends' : `found ${JSON.stringify(text[i])}`);
  const fail = (what, at = i) => { throw new Fault(at, what); };
  const ws = () => { while (i < n && ' \t\n\r'.includes(text[i])) i++; };
  const str = () => {
    const open = i++;
    for (;;) {
      if (i >= n) fail('a string is not closed', open);
      const c = text.charCodeAt(i);
      if (c === 34) { i++; return text.slice(open + 1, i - 1); }
      if (c === 0) fail('a string holds a NUL character (\\u0000)');
      if (c < 0x20) fail(c === 10 ? 'a string runs past the end of the line (write \\n for a line break)' : 'a string holds a control character');
      if (c === 92) {
        const e = text[i + 1];
        if (e === 'u') {
          const h = text.slice(i + 2, i + 6);
          if (!/^[0-9a-fA-F]{4}$/.test(h)) fail('\\u must be followed by 4 hex digits');
          if (parseInt(h, 16) === 0) fail('a string holds a NUL character (\\u0000)');
          i += 6;
        } else if ('"\\/bfnrt'.includes(e || 'x')) i += 2;
        else fail(`${JSON.stringify(`\\${e || ''}`)} is not a JSON escape`);
        continue;
      }
      i++;
    }
  };
  const value = (depth) => {
    if (depth > depthMax) fail(`nested more than ${depthMax} levels deep`);
    ws();
    if (i >= n) fail('a value is missing: the file ends');
    const c = text[i];
    if (c === '﻿') fail('the file starts with a byte order mark (BOM): save it as UTF-8 without BOM');
    if (c === '{') {
      i++;
      const keys = new Set();
      ws();
      if (text[i] === '}') { i++; return; }
      for (;;) {
        ws();
        if (text[i] !== '"') fail(`expected a key in double quotes, ${near()}${text[i] === '}' ? ' (a comma before "}" is not allowed)' : ''}`);
        const at = i;
        const k = str();
        if (keys.has(k)) fail(`duplicate key ${JSON.stringify(k)}`, at);
        keys.add(k);
        ws();
        if (text[i] !== ':') fail(`expected ":" after the key, ${near()}`);
        i++;
        value(depth + 1);
        ws();
        if (text[i] === ',') { i++; continue; }
        if (text[i] === '}') { i++; return; }
        fail(`expected "," or "}", ${near()}`);
      }
    }
    if (c === '[') {
      i++;
      ws();
      if (text[i] === ']') { i++; return; }
      for (;;) {
        ws();
        if (text[i] === ']') fail('a comma before "]" is not allowed');
        value(depth + 1);
        ws();
        if (text[i] === ',') { i++; continue; }
        if (text[i] === ']') { i++; return; }
        fail(`expected "," or "]", ${near()}`);
      }
    }
    if (c === '"') { str(); return; }
    for (const w of ['true', 'false', 'null']) if (text.startsWith(w, i)) { i += w.length; return; }
    NUM_RE.lastIndex = i;
    const m = NUM_RE.exec(text);
    if (!m || !m[0].length || m[0] === '-') fail(c === "'" ? 'strings take double quotes, not single' : `expected a value, ${near()}`);
    if (!Number.isFinite(Number(m[0]))) fail('a number is out of range');
    i += m[0].length;
  };
  try {
    value(0);
    ws();
    if (i !== n) fail(`more after the end of the JSON value, ${near()}`);
  } catch (e) {
    if (e instanceof Fault) return e;
    return null;
  }
  return null;
}

/* The offset in text (a JSON document parseJsonStrict took) of the member
 * at path (keys and array indexes): its key for an object member, its value
 * for an array element. -1 when the path is not there. */
export function jsonOffset(text, path) {
  let i = 0;
  const ws = () => { while (i < text.length && ' \t\n\r'.includes(text[i])) i++; };
  const str = () => {
    const start = i++;
    while (i < text.length && text[i] !== '"') i += text[i] === '\\' ? 2 : 1;
    i++;
    return JSON.parse(text.slice(start, i));
  };
  const skip = () => {
    ws();
    const c = text[i];
    if (c === '"') { str(); return; }
    if (c === '{' || c === '[') {
      const close = c === '{' ? '}' : ']';
      i++;
      ws();
      if (text[i] === close) { i++; return; }
      for (;;) {
        ws();
        if (c === '{') { str(); ws(); i++; }
        skip();
        ws();
        if (text[i++] === close) return;
      }
    }
    while (i < text.length && !',]} \t\n\r'.includes(text[i])) i++;
  };
  let at = -1;
  for (const step of path) {
    ws();
    const c = text[i];
    if (c !== '{' && c !== '[') return -1;
    const close = c === '{' ? '}' : ']';
    i++;
    ws();
    let found = false;
    for (let k = 0; i < text.length && text[i] !== close; k++) {
      ws();
      const here = i;
      let hit;
      if (c === '{') {
        const key = str();
        ws();
        i++; /* the colon */
        hit = key === step;
      } else hit = k === step;
      ws();
      if (hit) { at = c === '{' ? here : i; found = true; break; }
      skip();
      ws();
      if (text[i] === ',') i++;
      ws();
    }
    if (!found) return -1;
  }
  return at;
}

/* where a content file's problem is, from its words: the line of the
 * field it names (and the value there, when the words do not already say
 * it). mods.js says "<file>: <kind>: layout 2: \"anchor\" must be ...", so
 * the path is read off that. Returns { line?, value? }; {} when the field
 * is not found. The message itself is never changed: its words are the
 * game's, and its errors-catalogue code is read from them. */
export function placeProblem(message, doc, text) {
  const m = /^(buildings|villagers|talk): (.*)$/s.exec(message);
  if (!m || !isObj(doc) || !text) return {};
  let rest = m[2];
  const base = m[1] === 'talk' ? [] : [m[1]];
  if (m[1] !== 'talk') {
    const k = /^([a-z0-9][a-z0-9-]*): /.exec(rest);
    if (!k) return {};
    base.push(k[1]);
    rest = rest.slice(k[0].length);
  }
  /* "layout 2: ", "decor 1: ", "interior.furniture 3: ", "pool 4 ", "keeper: " */
  for (let seg; (seg = /^([a-z_][a-z0-9_.]*?)(?: (\d+))?(?:: | (?="))/.exec(rest));) {
    const names = seg[1].split('.');
    if (seg[2]) {
      const plural = { layout: 'layouts', pool: 'pools' }[names[names.length - 1]];
      if (plural) names[names.length - 1] = plural;
      base.push(...names, Number(seg[2]) - 1);
    } else base.push(...names);
    rest = rest.slice(seg[0].length);
  }
  const get = (p) => p.reduce((o, k) => (o !== null && typeof o === 'object' && Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined), doc);
  const tries = [];
  const unknownKey = /^unknown key ("(?:[^"\\]|\\.)*")/.exec(rest);
  if (unknownKey) tries.push([JSON.parse(unknownKey[1])]);
  /* the quoted fields, the most precise first ("hours.open" before "hours") */
  const fields = [...rest.matchAll(/"([a-z_][a-z0-9_]*(?:\.[a-z_][a-z0-9_]*)*)"(?: (\d+))?/g)]
    .map((f) => [...f[1].split('.'), ...(f[2] ? [Number(f[2]) - 1] : [])]);
  fields.sort((a, b) => b.length - a.length);
  tries.push(...fields, []);
  for (const t of tries) {
    const p = [...base, ...t];
    const v = get(p);
    if (v === undefined) continue;
    const at = jsonOffset(text, p);
    if (at < 0) continue;
    const out = { line: lineCol(text, at).line };
    const said = /, not |" is |" are | is \S/.test(rest);
    if (!unknownKey && !said && t.length && (v === null || typeof v !== 'object')) out.value = JSON.stringify(v);
    return out;
  }
  return {};
}

/* Line and column (1-based, in characters) of offset in text. */
export function lineCol(text, at) {
  const before = text.slice(0, at);
  const line = before.split('\n').length;
  const col = Array.from(before.slice(before.lastIndexOf('\n') + 1)).length + 1;
  return { line, col };
}

/* { value } or { error, said }: error is check's line (with a position when
 * the fault is found), said is the line readMod prints for the same fault, so
 * it is not listed twice. */
function parseJson(name, bytes) {
  /* As mods.js decodeUtf8: bytes that are not UTF-8 refuse the file,
   * in the game, on the site and here. Said in its own words, since "not
   * valid JSON" sends an author looking for a comma. */
  try { new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch {
    return { error: `${name}: ${NOT_UTF8}`, said: `${name} is not valid JSON` };
  }
  const text = new TextDecoder('utf-8', { ignoreBOM: true }).decode(bytes);
  try {
    return { value: mods.parseJsonStrict(text) };
  } catch (e) {
    /* The words mods.js parseFile uses. */
    const said = e && e.jsonRule ? `${name}: ${e.message}` : `${name} is not valid JSON`;
    const f = jsonFault(text, (mods.LIMITS && mods.LIMITS.MAX_JSON_DEPTH) || 32);
    if (!f) return { error: said, said };
    const { line, col } = lineCol(text, f.at);
    const why = e && e.jsonRule ? e.message : `this is not valid JSON (${f.what})`;
    return { error: `${name}: line ${line}, column ${col}: ${why}`, said };
  }
}

/* Tool files a mod folder often holds that the pack rule takes (a .json) but
 * the game never reads. */
const TOOL_FILES = new Set(['package.json', 'package-lock.json', 'npm-shrinkwrap.json', 'tsconfig.json', 'jsconfig.json',
  'composer.json', 'deno.json', 'renovate.json', 'biome.json']);

/* files that go in the ZIP (the pack rule takes every .json .dds .png)
 * but that nothing in mod.json points at, so the game never reads them: a
 * package.json, a stray export. A warning, not a problem: the pack rule is
 * shared with the registry's GitHub import (pack-cases.json), and an extra
 * file is harmless, only wasted bytes that players download. Docs (.md .txt)
 * and scripts (warned about on their own) are left alone.
 * itemsDoc: the parsed content.items file, if any. each item's own
 * "textures" folder is read by the game too, so its files are used.
 * cmd.set_hat and cmd.set_shirt read a PNG by a path the script
 * builds, which mod.json never names, so in a mod with either permission a
 * PNG they can wear (32 x 32, the one size they take) is not called unused:
 * the advice to move one out would break it. Any other PNG still is, with
 * the reason the script cannot wear it either. sizeOf(name): pngSize of
 * that file's bytes, or null. */
export function unusedFileWarnings(manifest, names, itemsDoc, sizeOf = () => null, defDocs = []) {
  if (!isObj(manifest)) return [];
  const c = isObj(manifest.content) ? manifest.content : {};
  const perms = Array.isArray(manifest.permissions) ? manifest.permissions : [];
  const scriptPictures = perms.includes('set_hat') || perms.includes('set_shirt');
  const used = new Set(['mod.json']);
  const dirs = [];
  for (const k of ['messages', 'shops', 'items', 'letters', 'calendar', 'talk', 'buildings', 'villagers']) {
    if (typeof c[k] !== 'string' || !c[k]) continue;
    used.add(c[k]);
  }
  /* the pictures and models a building or villager names */
  const walk = (v) => {
    if (typeof v === 'string') { if (names.includes(v)) used.add(v); } else if (Array.isArray(v)) v.forEach(walk); else if (isObj(v)) Object.values(v).forEach(walk);
  };
  defDocs.forEach(walk);
  if (typeof c.textures === 'string' && c.textures) dirs.push(c.textures.replace(/\/$/, '') + '/');
  if (typeof c.textures_hd === 'string' && c.textures_hd) dirs.push(c.textures_hd.replace(/\/$/, '') + '/');
  /* a language pack's folder (the game refuses a file there it does not read) */
  if (typeof c.language === 'string' && c.language) dirs.push(c.language.replace(/\/+$/, '') + '/');
  if (isObj(itemsDoc) && Array.isArray(itemsDoc.items)) {
    for (const it of itemsDoc.items) {
      if (isObj(it) && typeof it.textures === 'string' && it.textures) dirs.push(it.textures.replace(/\/+$/, '') + '/');
    }
  }
  const out = [];
  for (const name of names) {
    const lower = name.toLowerCase();
    if (!/\.(json|dds|png)$/.test(lower)) continue;
    if (used.has(name) || dirs.some((d) => name.startsWith(d))) continue;
    const base = lower.slice(lower.lastIndexOf('/') + 1);
    if (scriptPictures && lower.endsWith('.png')) {
      const size = sizeOf(name);
      if (size && size.w === 32 && size.h === 32) continue;
      out.push({
        file: name,
        message: `is packed, but nothing in mod.json points at it, and set_hat and set_shirt take only a 32 x 32 PNG (this is ${size ? `${size.w} x ${size.h}` : 'not a PNG they can read'}), so the game never reads it. Make it 32 x 32, or move it out of the mod folder.`,
      });
      continue;
    }
    out.push({
      file: name,
      message: TOOL_FILES.has(base)
        ? `is a tool's file (${base}), not part of the mod. The game never reads it, but it is packed and every player downloads it. Move it out of the mod folder, or keep the mod in a subfolder of your project.`
        : 'is packed, but nothing in mod.json points at it, so the game never reads it. Name it in "content", or move it out of the mod folder.',
    });
  }
  return out;
}

/* the mailbox list has an 8-character sender slot. A letter with no
 * "sender" shows its footer's first 8 characters there, so a longer footer is
 * cut mid-word ("The Lantern Keepers" reads "The Lant"). A warning: the letter
 * itself signs with the whole footer, and the game takes it as it is. */
export function letterSenderWarnings(doc) {
  if (!isObj(doc) || !Array.isArray(doc.letters)) return [];
  const out = [];
  const max = mods.LETTER_SENDER_MAX; /* the game's sender slot (not a copy) */
  doc.letters.forEach((L, k) => {
    if (!isObj(L) || Object.prototype.hasOwnProperty.call(L, 'sender') || typeof L.footer !== 'string') return;
    if (L.footer.length <= max) return;
    const name = typeof L.id === 'string' ? `"${L.id}"` : String(k + 1);
    out.push(`letters: letter ${name}: the mailbox list shows only ${max} characters of the sender, so it reads ${JSON.stringify(L.footer.slice(0, max).trimEnd())} there. The letter itself still signs ${JSON.stringify(L.footer)}. Add "sender" with a name of up to ${max} characters for the list.`);
  });
  return out;
}

/* The texture warnings for the files under dir. A language pack's
 * <dir>sym/<symbol>.png is a picture the game names by symbol (rule
 * language_symbols; mods.js holds its name), not a tex1_ hash. */
function textureWarnings(dir, names, ents, warn, language = false) {
  if (language) for (const w of symbolWarnings(dir, names, (f) => pngSize(ents[f]))) warn(w.file, w.message);
  let pngBytes = 0;
  /* the texture a file replaces (mods.textureName: a label before the name
   * is read off) -> { files, labelled } */
  const same = new Map();
  for (const name of names.filter((x) => x.startsWith(dir))) {
    const base = name.slice(name.lastIndexOf('/') + 1);
    const lower = base.toLowerCase();
    const png = lower.endsWith('.png');
    if (!lower.endsWith('.dds') && !png) continue;
    if (language && name.startsWith(`${dir}sym/`)) {
      if (png && pngSize(ents[name])) try { readPng(ents[name], PNG_MAX_SIDE); } catch (e) { warn(name, `cannot be read: ${e.message}. The game leaves it out. Save it again as a PNG.`); }
      continue;
    }
    const t = mods.textureName(base);
    if (!t) {
      warn(name, 'is not a texture name the game matches. A name looks like tex1_<w>x<h>_<hash>[_<palette>]_<format>.dds or .png, with an optional label in front such as bookshelf-top_tex1_.... Find names in the model viewer (playaconline.com/viewer/).');
      continue;
    }
    if (t.badLabel) continue; /* a problem already (mods.js contentProblems: texture-label) */
    if (!same.has(t.key)) same.set(t.key, { files: [], labelled: false });
    same.get(t.key).files.push(name);
    if (t.label) same.get(t.key).labelled = true;
    let size = null;
    if (png) {
      size = pngSize(ents[name]);
      if (!size) {
        warn(name, 'is not a PNG the game reads. The game leaves it out, and the mod list refuses it.');
        continue;
      }
      if (size.w > PNG_MAX_SIDE || size.h > PNG_MAX_SIDE) {
        warn(name, `is ${size.w}x${size.h}. A PNG texture is at most ${PNG_MAX_SIDE}x${PNG_MAX_SIDE}, so the game leaves it out and the mod list refuses it.`);
        continue;
      }
      try { readPng(ents[name], PNG_MAX_SIDE); } catch (e) {
        warn(name, `cannot be read: ${e.message}. The game leaves it out. Save it again as a PNG.`);
      }
      pngBytes += size.w * size.h * 4;
    } else {
      const d = readDds(ents[name]);
      if (d.error) {
        /* The engine (texpack_dds_read) reads the header and level 0 only: it
         * draws a file with bytes after level 0, never a bad or short one. */
        const drawn = /^(stores \d+ mip levels|has \d+ bytes after)/.test(d.error);
        warn(name, `${d.error} ${drawn ? 'The game still draws it, but ' : 'The game cannot draw it, and '}${UPLOAD_REFUSES}.`);
      }
      if (d.w && d.h) size = { w: d.w, h: d.h };
    }
    if (size) {
      const [, ow, oh] = /^tex1_([0-9]+)x([0-9]+)_/.exec(t.core).map(Number);
      if (size.w < ow || size.h < oh) {
        warn(name, `is ${size.w}x${size.h}, smaller than the original ${ow}x${oh}. The game stretches it over the original's place, so it looks blurrier than the game's own texture.`);
      }
      if (size.w * oh !== size.h * ow) {
        warn(name, `is ${size.w}x${size.h}, not the shape of the original ${ow}x${oh}. The game stretches it to the original's shape, so it looks squashed.`);
      }
    }
  }
  for (const { files, labelled } of same.values()) {
    /* a clash with a labelled file is a problem (texture-label-twice), not this warning */
    if (files.length < 2 || labelled) continue;
    warn(files[0], `${files.join(' and ')} are the same texture: the game uses only one of them. You cannot choose which, so the other is never drawn.`);
  }
  const mib = (n) => `${Math.round(n / (1024 * 1024))} MB`;
  if (pngBytes > PNG_BUDGET) {
    warn(dir, `holds PNG textures that are ${mib(pngBytes)} of pixels once loaded. The game loads at most ${mib(PNG_BUDGET)} of PNG pixels across all mods and leaves the rest out.`);
  } else if (pngBytes > PNG_BUDGET_PHONE) {
    warn(dir, `holds PNG textures that are ${mib(pngBytes)} of pixels once loaded. On a phone the game loads at most ${mib(PNG_BUDGET_PHONE)} of PNG pixels and leaves the rest out.`);
  }
}

/* entries: {path: Uint8Array}. Returns { ok, problems: [{file, message}],
 * warnings: [{file, message}], manifest, result } where result is pack()'s
 * answer when ok. opts.lua: check Lua syntax with the game's parser (default true).
 * opts.items: the item table (items.mjs itemTable), null for none; default:
 * the generated items.json when there is one. opts.template: a language
 * pack's template (lang.mjs readTemplate), for check --template;
 * opts.textBudget: the text memory in bytes (tests); opts.packing: pack
 * runs this, so the game's own text left in is a problem. */
export async function checkEntries(entries, opts = {}) {
  const problems = [];
  const warnings = [];
  const unknownNames = []; /* event and command names the script uses that this tool does not know */
  let language = null; /* languageReport, for a language pack */
  const said = new Set(); /* readMod's words for a problem already listed in check's own */
  const add = (list, file, message) => list.push({ file, message });
  const warn = (file, message) => add(warnings, file, message);
  const n = mods.normalizeEntries(entries);
  for (const p of n.problems) add(problems, fileOf(p, n.names), p);
  const ents = n.entries;
  const names = n.names;
  const json = {};
  const parsed = new Map();
  for (const name of names) {
    if (!name.toLowerCase().endsWith('.json')) continue;
    const r = parseJson(name, ents[name]);
    parsed.set(name, r);
    if (r.error) { add(problems, name, r.error); said.add(r.said); } else json[name] = r.value;
  }
  /* A content file by its path, as readMod's doc() reads it: parsed whatever
   * its name, with the .json size cap. undefined when it is missing or bad. */
  const MAX_JSON = (mods.LIMITS && mods.LIMITS.MAX_JSON) || 256 * 1024;
  /* a language pack's files have their own, larger cap, which
   * normalizeEntries has already applied (mods.js langDirOf) */
  const langMan = json['mod.json'];
  const langDir = isObj(langMan) && isObj(langMan.content) && typeof langMan.content.language === 'string' && langMan.content.language
    ? `${langMan.content.language.replace(/\/+$/, '')}/` : '';
  const docOf = (p) => {
    if (typeof p !== 'string' || /\.png$/i.test(p) || /* a picture's problem, not a document's */
      !Object.prototype.hasOwnProperty.call(ents, p)) return undefined;
    if (!parsed.has(p)) {
      if (ents[p].length > MAX_JSON && !(langDir && p.startsWith(langDir))) {
        const r = { error: `${JSON.stringify(p)} is over 256 KB` };
        r.said = r.error;
        parsed.set(p, r);
      } else parsed.set(p, parseJson(p, ents[p]));
      const r = parsed.get(p);
      if (r.error) { add(problems, p, r.error); said.add(r.said); }
    }
    return parsed.get(p).value;
  };
  const manifest = json['mod.json'];
  if (manifest !== undefined) {
    for (const e of mods.validateManifest(manifest, names)) add(problems, 'mod.json', e);
    /* the game stops at an "api" it cannot read and says nothing more,
     * which suits an install dialog. A modder fixing the file wants every
     * problem in one run, so the rest is read at the newest level too. */
    const apiSt = typeof mods.apiStatus === 'function' ? mods.apiStatus(manifest) : 'ok';
    if (isObj(manifest) && apiSt !== 'ok' && apiSt !== 'newer') {
      for (const e of mods.validateManifest({ ...manifest, api: mods.API_MAX }, names)) {
        if (!problems.some((p) => p.file === 'mod.json' && p.message === e)) add(problems, 'mod.json', e);
      }
    }
    const c = isObj(manifest) && isObj(manifest.content) ? manifest.content : {};
    const api = isObj(manifest) ? manifest.api : undefined;
    /* every rule of the content files (the items file and renames, the
     * shops file and its level, letters, calendar, talk and messages) is the game's own: mods.js contentProblems, the function
     * readMod runs. docOf has already reported a file that is too big or not
     * JSON, so such a file is skipped here (null). */
    const read = (p) => {
      const v = docOf(p);
      return v === undefined ? null : { value: v };
    };
    /* a data file's problem says where: the line, and the value */
    const textOf = (p) => (Object.prototype.hasOwnProperty.call(ents, p) ? new TextDecoder('utf-8').decode(ents[p]) : '');
    /* the pictures and models a building or villager names are measured */
    read.bytes = (p) => (ents[p] instanceof Uint8Array ? ents[p] : null);
    read.inflate = (d) => fflate.unzlibSync(d);
    const isLangMod = typeof mods.isLanguagePack === 'function' && mods.isLanguagePack(manifest) && typeof mods.languageProblems === 'function';
    for (const x of mods.contentProblems(manifest, names, read)) {
      const doc = typeof x.file === 'string' && parsed.has(x.file) ? parsed.get(x.file).value : undefined;
      const message = isLangMod ? plainLanguage(manifest, docOf, x) : x.message;
      if (message !== x.message) said.add(x.message);
      problems.push({ file: x.file, message, ...(doc !== undefined ? placeProblem(x.message, doc, textOf(x.file)) : {}) });
    }
    /* a language pack: coverage, the entries too long as a table, the
     * width linter, the template's codes and the text memory (lang.mjs) */
    if (isLangMod) {
      language = languageReport(manifest, names, docOf, { template: opts.template, budget: opts.textBudget, bytesOf: read.bytes, packing: opts.packing });
      for (const p of templateInside(names)) problems.push(p);
      for (const t of language.tooLong) {
        for (const p of problems) if (p.file === t.file && p.message.includes(`entry ${JSON.stringify(t.key)} `) && /\bcap\b/.test(p.message)) p.tooLong = true;
      }
      for (const w of language.warnings) warnings.push(w);
      /* the template shows what the game skips: a steering code not the disc's */
      for (const e of language.errors) if (e.key !== undefined || !problems.some((p) => p.file === e.file && p.message.startsWith('the font '))) problems.push(e);
    }
    /* warnings: what the game takes but probably not as meant */
    const shopsDoc = c.shops ? docOf(c.shops) : undefined;
    if (shopsDoc !== undefined) {
      const table = opts.items !== undefined ? opts.items : loadItems();
      for (const w of shopItemWarnings(shopsDoc, table)) warn(c.shops, w);
    }
    const lettersDoc = c.letters ? docOf(c.letters) : undefined;
    if (lettersDoc !== undefined) for (const w of letterSenderWarnings(lettersDoc)) warn(c.letters, w);
    if (typeof api === 'number' && api < mods.API_MAX) {
      warn('mod.json', `"api" is ${api}. The game's newest API level is ${mods.API_MAX}.`);
    }
    const isLang = typeof c.language === 'string' && c.language.length > 0;
    if (typeof c.textures === 'string') textureWarnings(c.textures.replace(/\/$/, '') + '/', names, ents, warn, isLang);
    if (typeof c.textures_hd === 'string') textureWarnings(c.textures_hd.replace(/\/$/, '') + '/', names, ents, warn, isLang);
    for (const w of unusedFileWarnings(manifest, names, c.items ? docOf(c.items) : undefined, (f) => pngSize(ents[f]),
      [c.buildings ? docOf(c.buildings) : undefined, c.villagers ? docOf(c.villagers) : undefined])) warn(w.file, w.message);
    const scripts = isObj(manifest) && isObj(manifest.scripts) ? manifest.scripts : null;
    const main = scripts && scripts.main;
    for (const name of names.filter((x) => x.endsWith('.lua'))) {
      if (name !== main) warn(name, 'is not scripts.main. The game runs only the main script, and there is no require.');
    }
    /* An own-property read: "main": "toString" found a function on
     * the object's prototype, the decoder threw, and the whole report was
     * lost to one line about an ArrayBuffer. */
    if (typeof main === 'string' && Object.prototype.hasOwnProperty.call(ents, main)) {
      const src = new TextDecoder('utf-8').decode(ents[main]);
      const buildingsDoc = c.buildings ? docOf(c.buildings) : undefined;
      const table = opts.items !== undefined ? opts.items : loadItems();
      const ctxs = {
        /* the close name for a typo, this mod's building keys, and what
         * Nook pays for an item (cmd.sell's floor) */
        hint: typeof mods.didYouMean === 'function' ? mods.didYouMean : undefined,
        buildingKeys: isObj(buildingsDoc) && isObj(buildingsDoc.buildings) && typeof manifest.id === 'string'
          ? Object.keys(buildingsDoc.buildings).map((k) => `${manifest.id}:${k}`) : [],
        nookPays: table ? (hex) => {
          const it = lookup(table, parseInt(hex.slice(2), 16));
          return it && typeof it.buyback === 'number' && it.buyback > 0 ? { name: it.name, buyback: it.buyback } : null;
        } : undefined,
        listed: Array.isArray(scripts.events) ? scripts.events : [],
        permissions: Array.isArray(manifest.permissions) ? manifest.permissions : [],
        events: mods.EVENTS,
        commands: mods.PERMISSIONS,
        /* the names cmd.play_sound takes (sounds.json); null: not checked */
        sounds: loadSounds(),
        /* the settings whose "scope" is "client", for the scope rule */
        clientSettings: (Array.isArray(manifest.settings) ? manifest.settings : [])
          .filter((s) => isObj(s) && typeof s.name === 'string' && s.scope === 'client').map((s) => s.name),
      };
      /* An on() the game refuses stops the whole script at load (the game engine
       * api_on raises): the mod installs, but its script is dead, so that is a
       * problem, not a warning. */
      for (const w of scanScript(src, ctxs)) {
        /* scan: a guess from a pattern read, not the game's word.
         * check lists it as a problem. pack goes ahead on it. */
        if (w.error) problems.push({ file: main, message: w.message, script: true, scan: true });
        else warn(main, w.message);
        if (w.unknown) unknownNames.push(w.unknown);
      }
    }
  }
  /* the game's own Lua 5.4.7 parser, compiled to WebAssembly, so the
   * syntax is checked on every machine (it used to need a luac on PATH and
   * said nothing without one). A syntax error stops the script at load. */
  let luaChecked = false;
  if (opts.lua !== false) {
    for (const name of names.filter((x) => x.toLowerCase().endsWith('.lua'))) {
      const why = await luaSyntaxError(name, ents[name]);
      if (why) problems.push({ file: name, message: `${why} (a Lua syntax error, so the game stops this script when it loads)`, script: true });
    }
    luaChecked = true;
  }
  /* models. A .glb in the folder was converted (convertModels) and its
   * problems come in opts.models; every .acm, converted or handed in, is read by
   * the engine's rules (acm.mjs), and all of them together stay under the cap. */
  if (opts.models) {
    for (const p of opts.models.problems) problems.push(p);
    for (const w of opts.models.warnings) warnings.push(w);
    /* a model's door leaf against the door its building declares */
    const c = isObj(manifest) && isObj(manifest.content) ? manifest.content : {};
    const bdoc = typeof c.buildings === 'string' ? docOf(c.buildings) : undefined;
    for (const w of doorLeafWarnings(bdoc, opts.models.converted)) warn(w.file, w.message);
  }
  {
    let acmBytes = 0;
    for (const name of names.filter((x) => x.toLowerCase().endsWith('.acm'))) {
      acmBytes += ents[name].length;
      const from = opts.models && opts.models.converted.find((c) => c.to === name);
      if (from) continue; /* written by the converter, which read it back */
      const why = acmProblem(ents[name], name);
      if (why) add(problems, name, why);
    }
    if (acmBytes > ACM.MAX_MOD_BYTES) add(problems, '', `the mod's .acm meshes come to ${acmBytes} bytes; a mod holds at most ${ACM.MAX_MOD_BYTES} (4 MiB) of .acm meshes`);
  }
  /* The final word: the ZIP through readMod, exactly as the Mods tab installs it. */
  let result = null;
  try {
    result = await pack(ents);
  } catch (e) {
    const words = String((e && e.message) || e).split(/;\s+/).filter(Boolean);
    for (const s of words) {
      if (!said.has(s) && !problems.some((p) => p.message === s)) add(problems, fileOf(s, names), s);
    }
  }
  /* a name this tool does not know may be one a newer game added (the
   * level's minor version, mods.API_MINOR). Say so once, as a warning: the
   * tool cannot know a later name, but it can say how new it is. The manifest's
   * lists are read by name: their refusal is the same words for an empty or
   * doubled list, which no newer tool would fix. */
  /* only for a name that is not a typo of a known one: a name close
   * to one the tool knows is the modder's typo, which the close-name hint covers. */
  const unknownIn = (list, known) => (Array.isArray(list) ? list.filter((x) => typeof x === 'string' && !known.includes(x)) : []);
  const unknown = [
    ...(isObj(manifest) ? unknownIn(manifest.permissions, mods.PERMISSIONS) : []),
    ...(isObj(manifest) && isObj(manifest.scripts) ? unknownIn(manifest.scripts.events, mods.EVENTS) : []),
    ...unknownNames,
  ];
  const nearOf = typeof mods.nearName === 'function' ? mods.nearName : () => '';
  if (unknown.some((x) => !nearOf(x, mods.EVENTS) && !nearOf(x, mods.PERMISSIONS))) {
    warn('mod.json', `this playac-mod knows mod API ${mods.API_MAX}.${mods.API_MINOR || 0}. If a command or event above is newer than that, the tool is out of date: install the newest from ${CLI_DOCS_URL}`);
  }
  /* A packed result stands when every problem is a guess of the script scan
   *: the game installs that mod, and the scan can be wrong. `ok`
   * stays false, so check still fails on it. */
  const guessesOnly = problems.length > 0 && problems.every((p) => p.scan);
  if (result && problems.length && !guessesOnly) result = null;
  /* installs: what readMod says (the Mods tab takes the mod); ok also needs a
   * script the game would run. A problem with `script: true` is one the game
   * installs but whose script it stops at load. */
  const installs = problems.every((p) => p.script);
  return { ok: problems.length === 0, installs, guessesOnly: guessesOnly && !!result, problems, warnings, manifest, result, luaChecked, language };
}

/* Would a hand-made ZIP of the folder be refused for this left-out file? The
 * game ignores the repository files (mods.js isRepoFile, hidden names,
 * README.md, LICENSE, media/ and the rest) and takes any mod file type;
 * anything else (a .zip in dist/, a .psd beside its .dds) refuses the whole
 * mod. */
export function handZipRefuses(rel) {
  if (mods.isRepoFile(rel)) return false;
  const parts = rel.split('/');
  const base = parts[parts.length - 1];
  const dot = base.lastIndexOf('.');
  return !EXTS.includes(dot < 0 ? '' : base.slice(dot).toLowerCase());
}

/* A folder: checkEntries plus the files the pack rule left out. A path to a
 * .zip is checked as the ZIP itself, exactly as the Mods tab reads it:
 * a ZIP made by hand (Finder's Compress, Windows' Send to) holds whatever the
 * folder held, so a stray file the pack rule would leave out is a problem
 * there. */
export async function checkFolder(dir, opts = {}) {
  if (/\.zip$/i.test(dir) && fs.existsSync(dir) && fs.statSync(dir).isFile()) return checkZip(dir, opts);
  const f = readFolder(dir);
  const models = convertModels(dir, f);
  hdModelPictures(f, models); /* model/hd/<material>.png to its texture's name */
  const r = await checkEntries(f.entries, { ...opts, models });
  /* the game's own text beside the pack's: pack would leave its ZIP out, but the author must not keep it there */
  if (r.language) {
    for (const p of templateInside(f.leftOut.map((l) => l.path))) {
      if (r.problems.some((x) => x.file === p.file)) continue;
      r.problems.push(p);
      Object.assign(r, { ok: false, installs: false, guessesOnly: false, result: null });
    }
  }
  const handZip = f.leftOut.filter((l) => handZipRefuses(l.path));
  if (handZip.length && r.ok) {
    const list = handZip.slice(0, 3).map((l) => l.path).join(', ') + (handZip.length > 3 ? ` and ${handZip.length - 3} more` : '');
    r.warnings.push({ file: '', message: `holds ${list}, which \`pack\` leaves out. A ZIP you make by hand (Compress, Send to) would include ${handZip.length === 1 ? 'it' : 'them'}, and the game refuses a mod with ${handZip.length === 1 ? 'that file' : 'those files'}. Use \`playac-mod pack\`, or move ${handZip.length === 1 ? 'it' : 'them'} out of the folder first.` });
  }
  return { ...r, leftOut: f.leftOut, entries: f.entries, converted: models.converted, hdRenamed: models.hdRenamed || [] };
}

/* every .glb the pack rule left out becomes the .acm beside its path
 * (rooms/salon.glb -> rooms/salon.acm) in f.entries; the .glb itself never goes
 * in a package, so it stays in f.leftOut (a hand-made ZIP would hold it). Returns { problems, warnings, converted: [{ from, to, stats }] }. */
export function convertModels(dir, f) {
  const out = { problems: [], warnings: [], converted: [] };
  const fold = (p) => p.toLowerCase();
  /* a .glb in a repository folder (source/, beside its .blend) is the
   * author's working file, not the mod's model: never converted. */
  for (const l of f.leftOut.filter((x) => /\.glb$/i.test(x.path) && !mods.isRepoFile(x.path))) {
    const to = l.path.replace(/\.glb$/i, '.acm');
    if (Object.keys(f.entries).some((n) => fold(n) === fold(to)) || f.leftOut.some((x) => x !== l && fold(x.path) === fold(to))) {
      out.problems.push({ file: l.path, message: `"${l.path}" and "${to}" are both in the folder: pack makes the .acm from the .glb. Delete the .acm, or the .glb if you made the .acm another way.` });
      continue;
    }
    const r = glbToAcm(new Uint8Array(fs.readFileSync(path.join(dir, ...l.path.split('/')))), l.path);
    for (const m of r.problems) out.problems.push({ file: l.path, message: m });
    for (const m of r.warnings) out.warnings.push({ file: l.path, message: m });
    if (r.acm) {
      f.entries[to] = r.acm;
      out.converted.push({ from: l.path, to, stats: r.stats, materialNames: r.materialNames || [], door: r.door || null });
    }
  }
  return out;
}

/* the door leaf. A model converted from a .glb whose object "door" became
 * its leaf (convert.mjs, the .acm's PART_DOOR) swings about the leaf's own east
 * edge, the right-hand one as the player faces the door from outside, at the
 * middle of its thickness: the engine reads that from the leaf itself, so the
 * modder places the leaf, closed, and does no maths. What can still be wrong is
 * WHERE it is: the player knocks and walks in at the building's door
 * (collision.door, the doorstep tile), and the leaf must fill the doorway there,
 * in the front wall on the doorstep's north edge: x within dx*40 +-20, z at
 * dz*40 - 20 (world units, glTF; Blender's y is -z). And its SIZE: the game's
 * doorways are one tile wide and a tile and a half tall, 40 x 60 (Able's shell,
 * the Dream Suite's DW 0.5 and DH 1.5 tiles), so a leaf much smaller than that
 * reads as a doll's door beside the player. Each building whose body.model is
 * such a .acm is measured; the words give the numbers.
 * Returns [{ file, message }] warnings. */
export const DOOR_WALL_SLACK = 4; /* world units the leaf's middle may sit off the wall line */
export const GAME_DOOR = { w: 40, h: 60 }; /* the game's doorway, world units */
export const DOOR_MIN = { w: 30, h: 45 }; /* a leaf smaller than this is warned about */
export function doorLeafWarnings(buildingsDoc, converted) {
  const out = [];
  if (!isObj(buildingsDoc) || !isObj(buildingsDoc.buildings) || !Array.isArray(converted)) return out;
  const fmt = (v) => String(Math.round(v * 10) / 10);
  for (const [key, b] of Object.entries(buildingsDoc.buildings)) {
    const body = isObj(b) ? b.body : null;
    if (!isObj(body) || typeof body.model !== 'string') continue;
    const conv = converted.find((x) => x.to === body.model);
    if (!conv || !conv.door) continue;
    const d = isObj(body.collision) && isObj(body.collision.door) ? body.collision.door : null;
    /* a door on another side is refused (mods.js: building-door-facing), not measured */
    if (!d || !Number.isInteger(d.dx) || !Number.isInteger(d.dz) || d.facing !== 'south') continue;
    const L = conv.door;
    const file = conv.from;
    const at = `building "${key}": the door leaf (the object "door" in ${conv.from})`;
    const cx = d.dx * 40, wall = d.dz * 40 - 20;
    const lo = cx - 20, hi = cx + 20;
    const w = L.max[0] - L.min[0], h = L.max[1] - L.min[1], zc = (L.min[2] + L.max[2]) / 2;
    if (w < 4) {
      out.push({ file, message: `${at} is ${fmt(w)} units wide: it turns about its right-hand (east) edge, so model it as a flat panel across the doorway, ${GAME_DOOR.w} units wide (x ${lo} to ${hi} for this door) and ${GAME_DOOR.h} tall, closed.` });
      continue;
    }
    if (w < DOOR_MIN.w || h < DOOR_MIN.h) {
      out.push({ file, message: `${at} is ${fmt(w)} wide and ${fmt(h)} tall, much smaller than the game's doors, which are ${GAME_DOOR.w} wide and ${GAME_DOOR.h} tall (one tile, and a tile and a half). The player would stand taller than it: make the doorway and the leaf about ${GAME_DOOR.w} by ${GAME_DOOR.h} (x ${lo} to ${hi} for this door, from the ground up), and the walls tall enough around it.` });
    }
    if (L.min[0] < lo - 0.5 || L.max[0] > hi + 0.5) {
      out.push({ file, message: `${at} spans x ${fmt(L.min[0])} to ${fmt(L.max[0])}, but the door (collision.door dx ${d.dx}) is the doorway from x ${lo} to ${hi}. The player walks in there, so move the leaf into it (its middle at x ${cx}).` });
    }
    if (Math.abs(zc - wall) > DOOR_WALL_SLACK) {
      out.push({ file, message: `${at} stands at z ${fmt(zc)} (Blender y ${fmt(-zc)}), but the door (collision.door dz ${d.dz}) is in the front wall at z ${wall} (Blender y ${-wall}), the north edge of the doorstep. Put the front wall and the closed leaf on that line, or move the door in buildings.json.` });
    }
  }
  return out;
}

/* HD pictures named after a model's material. In the folder mod.json's
 * content.textures_hd names, a .png whose name is not a texture name (no tex1_)
 * names a material of a .glb the mod converts (convertModels): model/hd/front.png
 * is the HD picture of every material "front" (case aside). The modder cannot
 * know the texture's hashed name, which is of the converted texels and palette,
 * so pack computes it from the .acm (texkey.mjs, the engine's key) and files the
 * picture as <label>_tex1_..._<fmt>.png in the same folder. The source file
 * leaves the package (a ZIP made by hand would hold it, and the game leaves a
 * file with no texture name out). Adds models.hdRenamed [{ from, to, material,
 * model }], and problems and warnings in the models' lists. */
export function hdModelPictures(f, models) {
  models.hdRenamed = [];
  const man = f.entries['mod.json'];
  let manifest;
  try { manifest = man ? JSON.parse(new TextDecoder().decode(man)) : null; } catch { return; }
  const hd = isObj(manifest) && isObj(manifest.content) && typeof manifest.content.textures_hd === 'string' ? manifest.content.textures_hd : '';
  if (!hd || mods.pathProblem && mods.pathProblem(hd.replace(/\/+$/, ''))) return;
  const folder = hd.replace(/\/+$/, '') + '/';
  const pictures = Object.keys(f.entries).filter((n) => n.startsWith(folder) && /\.png$/i.test(n) && !/(^|_)tex1_/i.test(n.slice(n.lastIndexOf('/') + 1)));
  if (!pictures.length) return;
  /* every material of every converted model: { model, name, mat } */
  const all = [];
  for (const c of models.converted) {
    const read = readAcm(f.entries[c.to]);
    if (read.error) continue;
    (c.materialNames || []).forEach((name, i) => all.push({ model: c.from, name, mat: read.model.materials[i] }));
  }
  const problem = (file, message) => models.problems.push({ file, message });
  const warn = (file, message) => models.warnings.push({ file, message });
  for (const pic of pictures) {
    const base = pic.slice(pic.lastIndexOf('/') + 1);
    const material = base.replace(/\.png$/i, '');
    const q = `"${pic}"`;
    const bytes = f.entries[pic];
    delete f.entries[pic];
    f.leftOut.push({ path: pic, why: 'an HD picture named after a material: pack files it under its texture name' });
    const hits = all.filter((x) => x.name.toLowerCase() === material.toLowerCase());
    if (!hits.length) {
      const names = [...new Set(all.map((x) => x.name))];
      problem(pic, names.length
        ? `${q} names no material of the mod's models. A picture in content.textures_hd named <material>.png is the HD picture of that material, and the materials are: ${names.join(', ')}. Rename it after one of them, or give it a texture name (tex1_...).`
        : `${q} is not a texture name, and the mod has no .glb model whose material it could name. A picture in content.textures_hd is named tex1_..., or after a material of a .glb in the mod (front.png for the material "front").`);
      continue;
    }
    const size = pngSize(bytes);
    if (!size) { problem(pic, `${q} is not a PNG the game reads.`); continue; }
    const pow2 = (v) => v > 0 && (v & (v - 1)) === 0;
    if (!pow2(size.w) || !pow2(size.h)) {
      problem(pic, `${q} is ${size.w}x${size.h}: an HD picture is a power of two a side (64, 128, 256, 512 ...). Scale it.`);
      continue;
    }
    if (size.w > PNG_MAX_SIDE || size.h > PNG_MAX_SIDE) {
      problem(pic, `${q} is ${size.w}x${size.h}: a PNG texture is at most ${PNG_MAX_SIDE}x${PNG_MAX_SIDE}.`);
      continue;
    }
    const done = new Set();
    for (const h of hits) {
      const what = `material "${h.name}" of ${h.model}`;
      const t = materialTextureName(h.mat);
      if (!t.name) { problem(pic, `${q} is for ${what}, which ${t.why}: there is no texture of the mod's own to give an HD picture.`); continue; }
      const lw = h.mat.width, lh = h.mat.height;
      if (size.w <= lw && size.h <= lh) {
        problem(pic, `${q} is ${size.w}x${size.h}, not larger than the ${lw}x${lh} texture of ${what}: an HD picture is bigger than the low-res one it replaces (${lw * 2}x${lh * 2} or more).`);
        continue;
      }
      if (size.w * lh !== size.h * lw) warn(pic, `is ${size.w}x${size.h}, not the shape of the ${lw}x${lh} texture of ${what}. The game stretches it to that shape, so it looks squashed.`);
      if (done.has(t.name)) continue;
      done.add(t.name);
      const label = materialLabel(h.name);
      const to = `${folder}${label ? `${label}_` : ''}${t.name}.png`;
      f.entries[to] = bytes;
      models.hdRenamed.push({ from: pic, to, material: h.name, model: h.model });
    }
  }
}

/* A mod ZIP: unzipped as the game unzips it, every rule over its files, then
 * the game's own reader over the ZIP's bytes as the last word (size, CRCs). */
export async function checkZip(file, opts = {}) {
  const bytes = new Uint8Array(fs.readFileSync(file));
  let raw;
  try {
    raw = fflate.unzipSync(bytes);
  } catch (e) {
    return { ok: false, problems: [{ file: '', message: `${file} is not a ZIP the game can read (${e.message}).` }], warnings: [], manifest: undefined, result: null, leftOut: [], entries: {}, luaChecked: false };
  }
  const r = await checkEntries(raw, opts);
  try {
    mods.readMod(bytes, fflate);
  } catch (e) {
    for (const s of String((e && e.message) || e).split(/;\s+/).filter(Boolean)) {
      if (!r.problems.some((p) => p.message === s)) r.problems.push({ file: '', message: s });
    }
  }
  r.ok = r.problems.length === 0;
  r.installs = r.problems.every((p) => p.script);
  if (!r.ok) r.result = null;
  return { ...r, leftOut: [], entries: raw, zip: true };
}

/* The errors catalogue entry for one problem, or '': mods.js names it
 * with the same code the Mods tab and the registry use. */
export function errorDocUrl(message) {
  const code = typeof mods.errorCode === 'function' ? mods.errorCode(message) : '';
  return code ? `${mods.ERROR_DOCS || 'https://playaconline.com/modding/errors/'}#${code}` : '';
}

/* Group problems by file for printing. */
export function formatReport(r, { verbose = false } = {}) {
  const lines = [];
  const group = (list, label) => {
    const by = new Map();
    for (const p of list) {
      const k = p.file || '(the mod)';
      if (!by.has(k)) by.set(k, []);
      by.get(k).push(p);
    }
    for (const [file, msgs] of by) {
      lines.push(`${label} ${file}`);
      for (const p of msgs) {
        const m = p.message;
        /* a content file's problem says its line, and the value there */
        lines.push(`    ${p.line ? `line ${p.line}: ` : ''}${m}${p.value !== undefined ? ` (it is ${p.value})` : ''}`);
        const doc = errorDocUrl(m);
        if (doc) lines.push(`      see ${doc}`);
      }
    }
  };
  /* an entry too long is listed once, in the language table */
  group(r.language ? r.problems.filter((p) => !p.tooLong) : r.problems, 'error');
  group(r.warnings || [], 'warn ');
  if (r.language) lines.push(formatLanguage(r.language));
  if (verbose && r.leftOut && r.leftOut.length) {
    for (const l of r.leftOut) lines.push(`skip  ${l.path}: ${l.why}`);
  }
  return lines.join('\n');
}

export { fflate };
