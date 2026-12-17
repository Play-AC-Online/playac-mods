/* lang.mjs - what `playac-mod check` adds for a language pack.
 *
 * The rules a pack must keep (the folder, language.json, the grammar, each
 * entry's byte cap) are the game's own: mods.js contentProblems runs
 * languageProblems, and check reports what it says. This file adds what the
 * game takes but a translator wants to know:
 *
 *   coverage      how many entries each set file gives (languageProblems' count)
 *   too long      the entries the game refuses for their length, as a table
 *   width         a line wider than its window, a page with more lines than
 *                 the window shows (warnings: the game draws it, past the edge)
 *   template      a steering code that differs from the game's own entry
 *                 (check --template <the developer-mode export>): the game
 *                 skips that entry, so check reports it as an error
 *   worst case    a message that passes the talk window's buffer once its names
 *                 are put in: the game skips it unless its own entry is as
 *                 long, so an error with --template and a warning without
 *   text memory   the rebuilt text archives against the memory the game has
 *                 for them (an estimate; the game itself refuses the text)
 *
 * What it says of the font, the keyboard, the pictures, the word rules and
 * the letter replies is lang-lint.mjs's.
 *
 * The text is read by mods.js langEncode (its items), never by a reader here. */
import fs from 'node:fs';
import path from 'node:path';
import { mods, fflate } from './contract.mjs';
import { fontReport, keyboardWarnings, plainer, replyWarnings, rewriteWarnings, untranslated } from './lang-lint.mjs';

const FONT = JSON.parse(fs.readFileSync(new URL('./font.json', import.meta.url), 'utf8'));
const BASE_WIDTH = FONT.widths; /* cell -> pixels */
const CELL_NEWLINE = 205;

/* ── the windows ──
 * Where each set's text is drawn, and how much the window holds. From the
 * game's sources:
 *   talk    192 px: m_msg_draw_font.c_inc draws from 96 left of the window's
 *           centre. The port wraps mod lines at 180 (PCMW_LINE_PX), but 2,419
 *           of the disc's own messages are wider than that;
 *           4 lines a page: m_msg.h mMsg_MAX_LINE. A page ends at CLEAR,
 *           CONTINUE, LAST or MSG_TIME_END (m_msg_draw_font.c_inc ends a
 *           sentence at the last three; CLEAR empties the window).
 *   letter  192 px: m_board_ovl.h mBD_MAX_WIDTH, 6 body lines:
 *           mBD_BODY_LINE_NUM (the letter paper; the game engine holds mod
 *           letters to the same two numbers). The header (super, superz) and
 *           the footer (ps, psz) are one line each: m_board_ovl.c measures
 *           each as one width (pre_back_width, footer_size). A header's one line
 *           break is no line: it marks where the name goes (m_handbill.c
 *           mHandbill_CheckSuperStringBorderAndCopy takes it out).
 * select, string, npc_name and item are inserted into other text or drawn in
 * a choice box whose width follows its text, so they get no width check. */
export const WINDOWS = {
  talk: { px: 192, lines: 4, words: 'the talk window' },
  letter: { px: 192, lines: 6, words: 'the letter paper' },
  header: { px: 192, lines: 1, words: 'a letter\'s first line' },
  footer: { px: 192, lines: 1, words: 'a letter\'s last line' },
};
export const SET_WINDOW = {
  'message.json': 'talk',
  'mail.json': 'letter', 'maila.json': 'letter', 'mailb.json': 'letter', 'mailc.json': 'letter',
  'super.json': 'header', 'superz.json': 'header',
  'ps.json': 'footer', 'psz.json': 'footer',
};
const PAGE_BREAKS = new Set(['CLEAR', 'CONTINUE', 'LAST', 'MSG_TIME_END']);

/* An inserted string is counted at a nominal width (the game fills it at run
 * time): a name of 8 letters at the font's 7 px average, a number of 2 digits,
 * a date's month or weekday spelled out. Said in the warning when a line has one. */
const NAME_PX = 56;
const NOMINAL_PX = {
  PLAYER_NAME: NAME_PX, TALK_NAME: NAME_PX, COUNTRY_NAME: NAME_PX, ISLAND_NAME: NAME_PX, TAIL: NAME_PX,
  YEAR: 28, MONTH: 56, WEEK: 56, DAY: 14, HOUR: 14, MIN: 14, SEC: 14, AM_PM: 14, RANDOM_NUMBER_2: 14,
};
/* The letters the talk window draws of one page: more in its four lines and
 * the game skips the entry. */
export const PAGE_LETTERS = 300;
const nominal = (name) => {
  const k = name.replace(/^PUT_STRING_/, '');
  return NOMINAL_PX[k] !== undefined ? NOMINAL_PX[k] : 64; /* an item, a free slot, a determination */
};

/* ── the codes that steer the game ──
 * A translation may move, add or drop the codes that only shape the text
 * (colour, size, cursor timing, sounds, the inserted strings, page breaks).
 * The ones the game calls steering (mods.LANG_STEERING, api.json rule
 * language_steering, read from the engine's pc_lang_code_steers) drive the
 * conversation: a demo order moves an NPC or the player, a select window and
 * its strings ask a question whose answers the game reads by position, a next
 * message chains to another entry, a destiny or a mood sets state, a give
 * opens the pocket, a BGM code starts or stops music, LAST and MSG_TIME_END
 * end the message. The game compares an entry's steering codes with the
 * disc's, arguments included and in order, and skips an entry that differs,
 * keeping the disc's text; no GENDER or PLURAL form may hold one. Pack-only
 * grammar (CASE, GENDER, PLURAL) is text. */
const STEERING = new Set(mods.LANG_STEERING || []);
export const isStructural = (name) => STEERING.has(name);

/* One entry as mods.js langEncode reads it. items: a cell's number, a code
 * { name, args }, a GENDER or PLURAL { name, forms: [items] }. null when it
 * does not encode: mods.js says why, so nothing here does. */
const encode = (text, font) => {
  const e = mods.langEncode(text, font.glyphs, font);
  return e.why ? null : e;
};

/* The longest a message gets in the talk window's buffer (the game engine
 * pc_lang_worst): its bytes, and what each code in it can put in. */
const INSERT = new Map(mods.LANG_TOKENS.map(([name, , , insert]) => [name, insert || 0]));
const messageWorst = (e) => e.codes.reduce((n, c) => n + (INSERT.get(c) || 0), e.bytes);
const MESSAGE_MAX = mods.LANG_SETS['message.json'];
const worstWords = (n) => `can reach ${n} bytes once its names are put in, and the talk window holds ${MESSAGE_MAX}`;

/* Without the game's own text: the messages whose worst case is over the
 * window, which the game skips unless its own entry is as long. */
export function worstWarnings(file, doc, font) {
  return Object.keys(doc).flatMap((key) => {
    const e = encode(doc[key], font);
    if (!e || e.bytes > MESSAGE_MAX || messageWorst(e) <= MESSAGE_MAX) return [];
    return [{ file, key, message: `key ${JSON.stringify(key)} ${worstWords(messageWorst(e))}: the game keeps its own text there unless that is as long. check --template tells which` }];
  });
}

/* language.json -> { glyphs: Map(code point -> cell), widths: [cell -> px],
 * locale, plurals (what langEncode needs for a {PLURAL}) } (a glyph's width, else the font's own for its cell), or null when it does not read */
export function fontOf(langJson) {
  if (!langJson || typeof langJson !== 'object' || Array.isArray(langJson)) return null;
  const glyphs = new Map();
  const widths = BASE_WIDTH.slice();
  const g = langJson.glyphs && typeof langJson.glyphs === 'object' ? langJson.glyphs : {};
  for (const [k, v] of Object.entries(g)) {
    const one = Array.from(k);
    if (one.length !== 1 || !v || !Number.isInteger(v.cell)) continue;
    glyphs.set(one[0].codePointAt(0), v.cell);
    if (Number.isInteger(v.width)) widths[v.cell] = v.width;
  }
  const locale = typeof langJson.locale === 'string' ? langJson.locale : '';
  return { glyphs, widths, locale, plurals: mods.langPlurals(locale) };
}

/* The lines of one entry, with their widths, cut into pages: [{ page, line,
 * px, nominal, letters }] where nominal says an inserted string was counted at
 * its nominal width, and letters is how many the line draws (an insert counts
 * the 16 it may be). A GENDER or PLURAL counts as its widest form, line by line.
 * Lines at a page's end that draw nothing (a newline, or only codes, before
 * CLEAR, LAST, ...) are not lines: the game's own 4241 is four lines and
 * "\n{LAST}". SET_LINE_SCALE sizes the rest of its line and SET_CHAR_SCALE one
 * letter, in 32nds (m_font_main.c_inc). */
const INSERT_LETTERS = 16;
const scaleOf = (it) => parseInt(it.args[0], 16) / 32;
export function measure(text, font) {
  const lines = [];
  let page = 1;
  let first = 0; /* the page's first line in lines */
  const blank = () => ({ px: 0, nominal: false, letters: 0, scale: 1, next: 1 });
  let cur = blank();
  const push = (l) => lines.push({ page, line: lines.length - first + 1, px: Math.round(l.px), nominal: l.nominal, letters: l.letters });
  const endPage = () => {
    push(cur);
    while (lines.length > first && !lines[lines.length - 1].letters && !lines[lines.length - 1].px) lines.pop();
    first = lines.length;
    cur = blank();
    page++;
  };
  /* one item that is not a page break, a line break or a form, onto line l */
  const draw = (l, it) => {
    if (typeof it === 'number') { l.px += (font.widths[it] || 0) * l.scale * l.next; l.letters++; l.next = 1; return; }
    if (it.name.startsWith('PUT_STRING_')) { l.px += nominal(it.name) * l.scale; l.nominal = true; l.letters += INSERT_LETTERS; l.next = 1; return; }
    if (it.name === 'SET_LINE_SCALE') l.scale = scaleOf(it);
    else if (it.name === 'SET_CHAR_SCALE') l.next = scaleOf(it);
    else if (it.name === 'SPACE') l.px += parseInt(it.args[0], 16) * l.scale;
  };
  for (const it of encode(text, font)?.items || []) {
    if (it === CELL_NEWLINE) { push(cur); cur = blank(); continue; }
    if (it.forms) {
      /* each form drawn on its own from here, then the widest of each line kept */
      const forms = it.forms.map((form) => {
        const out = [{ ...cur }];
        for (const x of form) {
          if (x === CELL_NEWLINE) out.push(blank());
          else draw(out[out.length - 1], x);
        }
        return out;
      });
      const n = Math.max(...forms.map((f) => f.length));
      for (let k = 0; k < n; k++) {
        if (k) push(cur);
        cur = forms.map((f) => f[k]).filter(Boolean).reduce((a, b) => ({ ...(b.px > a.px ? b : a), letters: Math.max(a.letters, b.letters), nominal: a.nominal || b.nominal }));
      }
      continue;
    }
    if (PAGE_BREAKS.has(it.name)) endPage();
    else draw(cur, it);
  }
  endPage();
  return lines;
}

/* Messages the game shows without taking A until the text is at its {CONTINUE}
 * (mods.LANG_LOCKED, api.json rule language_set_limits "locked"): a page break
 * there would wait for ever, and the check refuses it. */
const LOCKED = new Set((mods.LANG_LOCKED && mods.LANG_LOCKED.messages) || []);
const tooManyLines = (set, key, win) => {
  if (win === WINDOWS.header) return '. One line break only, where the name goes';
  if (SET_WINDOW[set] !== 'talk') return '';
  return LOCKED.has(Number(key))
    ? ': say it in fewer lines. The game takes no button press during this message, so it cannot have a second page'
    : ': end a page with {BUTTON}{CLEAR}';
};

/* Width warnings of one set file: [{ file, key, entryLine, page, width, max,
 * message }] (entryLine: the line in the entry's text; `line` is check's own,
 * the line of the JSON file) and [{ file, key, page, lines, max, message }]. */
export function widthWarnings(file, set, doc, font) {
  const win = WINDOWS[SET_WINDOW[set]];
  const out = [];
  if (!win || !doc || typeof doc !== 'object') return out;
  for (const key of Object.keys(doc)) {
    const v = doc[key];
    if (typeof v !== 'string') continue;
    let lines = measure(v, font);
    if (win === WINDOWS.header && lines.length === 2) lines = [{ ...lines[0], px: lines[0].px + lines[1].px + NAME_PX, nominal: true }];
    const pages = new Map();
    for (const l of lines) {
      pages.set(l.page, Math.max(pages.get(l.page) || 0, l.line));
      if (l.px > win.px) {
        const where = win.lines > 1 ? ` line ${l.line}${lines.some((x) => x.page > 1) ? ` of page ${l.page}` : ''}` : '';
        out.push({ file, key, page: l.page, entryLine: l.line, width: l.px, max: win.px,
          message: `key ${JSON.stringify(key)}${where} is ${l.px} px wide${l.nominal ? ' (an inserted name counted as about 56 px, other inserts about 64)' : ''}, and ${win.words} holds ${win.px} px: it runs past the edge` });
      }
    }
    if (win === WINDOWS.talk) {
      for (const page of pages.keys()) {
        const letters = lines.filter((l) => l.page === page && l.line <= win.lines).reduce((n, l) => n + l.letters, 0);
        if (letters > PAGE_LETTERS) {
          out.push({ file, key, page, letters, max: PAGE_LETTERS,
            message: `key ${JSON.stringify(key)}${pages.size > 1 ? ` page ${page}` : ''} draws ${letters} letters in its first ${win.lines} lines, and the talk window draws at most ${PAGE_LETTERS}: the game will skip this entry and keep its own text. Is a line break (\\n) missing?` });
        }
      }
    }
    for (const [page, n] of pages) {
      if (n > win.lines) {
        out.push({ file, key, page, lines: n, max: win.lines,
          message: `key ${JSON.stringify(key)}${pages.size > 1 ? ` page ${page}` : ''} has ${n} lines, and ${win.words} shows ${win.lines}${tooManyLines(set, key, win)}` });
      }
    }
  }
  return out;
}

/* ── the template ──
 * The developer-mode export ("Export the game's text"): a language folder,
 * the folder holding it, or its ZIP. Returns { sets: { 'message.json': {key:
 * text} }, from } (ui.json too, which untranslated compares) or throws with what is wrong. */
export function readTemplate(where) {
  const sets = {};
  const take = (name, bytes) => {
    const base = name.split('/').pop();
    if (base !== 'ui.json' && !Object.prototype.hasOwnProperty.call(mods.LANG_SETS, base)) return;
    /* TextDecoder drops the byte order mark an editor may have added */
    try { sets[base] = JSON.parse(new TextDecoder().decode(bytes)); } catch (e) { throw new Error(`the template's ${base} is not JSON (${e.message})`); }
  };
  if (/\.zip$/i.test(where) && fs.existsSync(where) && fs.statSync(where).isFile()) {
    let raw;
    try { raw = fflate.unzipSync(new Uint8Array(fs.readFileSync(where))); } catch (e) { throw new Error(`${where} is not a ZIP this tool can open (${e.message})`); }
    const names = Object.keys(raw).filter((n) => /(^|\/)language\.json$/.test(n));
    if (!names.length) throw new Error(`${where} has no language.json: give the ZIP the game's Export button wrote`);
    const dir = names[0].slice(0, -'language.json'.length);
    for (const n of Object.keys(raw)) if (n.startsWith(dir) && !n.slice(dir.length).includes('/')) take(n, raw[n]);
    return { sets, from: where };
  }
  if (!fs.existsSync(where) || !fs.statSync(where).isDirectory()) throw new Error(`${where} is not a folder or a .zip. Give the language-template.zip that the game's Export button saved`);
  let dir = where;
  if (!fs.existsSync(path.join(dir, 'language.json')) && fs.existsSync(path.join(dir, 'language', 'language.json'))) dir = path.join(dir, 'language');
  if (!fs.existsSync(path.join(dir, 'language.json'))) throw new Error(`${where} has no language.json: give the folder the game's Export button wrote`);
  for (const n of fs.readdirSync(dir)) {
    const p = path.join(dir, n);
    if (fs.statSync(p).isFile()) take(n, fs.readFileSync(p));
  }
  return { sets, from: where };
}

/* The path --template names: as given, or beside the mod's folder, where the
 * README says to keep it. Throws when it is in neither. */
export function findTemplate(given, modDir) {
  const here = path.resolve(given);
  if (fs.existsSync(here)) return here;
  const beside = path.resolve(path.dirname(path.resolve(modDir)), given);
  if (fs.existsSync(beside)) return beside;
  throw new Error(`there is no ${[...new Set([here, beside])].join(' and no ')}. Give the path of the language-template.zip that the game's Export button saved, or put that file beside the mod's folder`);
}

/* The steering codes of an entry, in order, as "{NAME xx xx}": what the game
 * compares with the disc's entry. None is in a GENDER or PLURAL form: mods.js
 * refuses that. */
const structuralCodes = (items) => items.filter((it) => isStructural(it.name)).map((it) => `{${[it.name, ...it.args.map((a) => a.toLowerCase())].join(' ')}}`);

/* An entry's end as the game finds it (the game engine terminator): the first
 * LAST, CONTINUE or MSG_TIME_END, forms included, in order; after: anything
 * follows it. { code: '' } when there is none. */
function ending(items) {
  const flat = items.flatMap((it) => (it.forms ? it.forms.flatMap((f) => [...f, it]) : [it]));
  const k = flat.findIndex((it) => mods.LANG_ENDS.includes(it.name));
  return k < 0 ? { code: '', after: false } : { code: flat[k].name, after: k < flat.length - 1 };
}

/* What --template finds in one set file: [{ file, key, message, error }].
 * error: the game skips the entry (it steers or ends otherwise than the
 * disc's, or its worst case is over the window); otherwise a warning. An entry mods.js refuses gets nothing more. */
export function templateWarnings(file, set, doc, tdoc, font) {
  const out = [];
  if (!tdoc || typeof tdoc !== 'object') return out;
  for (const key of Object.keys(doc)) {
    if (!Object.prototype.hasOwnProperty.call(tdoc, key)) {
      out.push({ file, key, message: `key ${JSON.stringify(key)} is not in the template's ${set}: the game has no such entry, and skips it` });
      continue;
    }
    const me = encode(doc[key], font);
    const te = encode(tdoc[key], fontOf({}));
    if (!me || !te || me.bytes > mods.LANG_SETS[set]) continue;
    const [mine, theirs] = [me.items, te.items];
    const b = ending(mine);
    if (set === 'message.json' && !b.code) continue; /* refused: a message ends */
    const fail = (what) => out.push({ file, key, error: true, message: `key ${JSON.stringify(key)} ${what}` });
    /* another end code first: LAST steers and CONTINUE does not, so the
     * steering words below would never name the {CONTINUE} that is missing */
    const a = ending(theirs);
    if (a.code !== b.code) {
      fail(`must end on ${a.code ? `{${a.code}}` : 'nothing'} as the game's entry does${b.code ? `, and it ends on {${b.code}}` : ''}: the game will skip this entry and keep its own text`);
      continue;
    }
    const [m, t] = [structuralCodes(mine).join(''), structuralCodes(theirs).join('')];
    if (m !== t) {
      fail(`steers the game differently from the game's entry: the game has ${t || 'none'}, this has ${m || 'none'}. The game will skip this entry and keep its own text: keep the same steering codes, with the same arguments, in the same order`);
      continue;
    }
    /* nothing after the end where the game's has nothing */
    if (!a.after && b.after) {
      fail(`must end on {${a.code}} as the game's entry does, with nothing after it: the game will skip this entry and keep its own text`);
      continue;
    }
    const worst = messageWorst(me);
    if (set === 'message.json' && worst > MESSAGE_MAX && worst > messageWorst(te)) fail(`${worstWords(worst)}: the game will skip this entry and keep its own text. Shorten it or put in fewer names`);
  }
  return out;
}

/* ── text memory ──
 * The two text archives share the game's graphics memory (ARAM) with
 * everything else mounted there. The game rebuilds them with the pack's
 * entries and, when they do not fit, refuses the pack's text and keeps the
 * disc's (the engine's rule). TEXT_ARAM_BUDGET is the room they have on the US
 * disc, as the game measures it (api.json rule language_set_limits, aram). */
export const TEXT_ARAM_BUDGET = mods.LANG_ARAM.budget;
/* Each set's table keeps the US disc's size (the game engine kSets
 * table_bytes, held equal by test/lang.test.mjs); an entry is padded to the next 32 bytes at worst. */
export const TABLE_BYTES = { 'message.json': 70000, 'mail.json': 6000, 'maila.json': 3000, 'mailb.json': 3000, 'mailc.json': 3000, 'ps.json': 5000, 'psz.json': 3000, 'select.json': 3000, 'string.json': 10000, 'super.json': 5000, 'superz.json': 3000 };
const ALIGN = 32;

/* { bytes, budget, partial }: the two archives' size as the pack would
 * rebuild them. partial: no template, so the entries the pack leaves out are
 * not counted (the estimate is a floor). font: fontOf's. An entry of the pack's that does
 * not encode is one the game refuses, so it keeps the disc's: the template's
 * entry counts in its place. */
export function textMemory(docs, font, template, budget = TEXT_ARAM_BUDGET) {
  const none = new Map();
  let bytes = 0;
  let partial = !template;
  for (const set of Object.keys(TABLE_BYTES)) {
    bytes += TABLE_BYTES[set];
    const doc = docs[set] && typeof docs[set] === 'object' ? docs[set] : {};
    const tdoc = template && template.sets[set] && typeof template.sets[set] === 'object' ? template.sets[set] : null;
    if (template && !tdoc) partial = true;
    const keys = new Set([...Object.keys(doc), ...(tdoc ? Object.keys(tdoc) : [])]);
    let data = 0;
    for (const k of keys) data += mods.langEncode(doc[k], font.glyphs, font).bytes ?? mods.langEncode(tdoc ? tdoc[k] : '', none).bytes ?? 0;
    /* realigning moves an entry to the next 32 bytes only when it would cross its window: about one pad in eight */
    bytes += Math.ceil((data + keys.size * ALIGN / 8) / ALIGN) * ALIGN;
  }
  return { bytes, budget, partial };
}

/* ── all of it ──
 * The language part of check: docOf reads a mod file (parsed JSON or
 * undefined). opts.template: readTemplate's; opts.budget: the text memory
 * (tests); opts.bytesOf(path): a file's bytes; opts.packing: pack runs this,
 * so the game's own text is an error. Returns { name, locale, coverage, tooLong, errors, warnings, memory }:
 * errors are entries the game skips that only the template shows, a font it
 * cannot read, and the game's own text when packing. */
export function languageReport(manifest, names, docOf, opts = {}) {
  const dir = String(manifest.content.language).replace(/\/+$/, '') + '/';
  const lj = docOf(`${dir}language.json`);
  const font = fontOf(lj);
  const read = (p) => {
    const v = docOf(p);
    return v === undefined ? null : { value: v };
  };
  const out = { name: lj && typeof lj.name === 'string' ? lj.name : '', locale: lj && typeof lj.locale === 'string' ? lj.locale : '',
    coverage: {}, tooLong: [], errors: [], warnings: [], memory: null };
  if (!font) return out;
  const bytesOf = opts.bytesOf || (() => null);
  const fontFile = typeof lj.font === 'string' ? dir + lj.font : '';
  if (!fontFile || bytesOf(fontFile)) {
    const f = fontReport(lj, fontFile ? bytesOf(fontFile) : null, fontFile, `${dir}language.json`);
    out.errors.push(...f.problems);
    out.warnings.push(...f.warnings);
  }
  out.warnings.push(...keyboardWarnings(lj, `${dir}language.json`));
  if (out.locale === 'xx') out.warnings.push({ file: `${dir}language.json`, message: '"locale" is still xx. Write your language\'s code, like "ru" or "pl"' });
  if (typeof manifest.id === 'string' && manifest.id.startsWith('yourname.')) out.warnings.push({ file: 'mod.json', message: `"id" is still ${JSON.stringify(manifest.id)}. Write your own name before the dot: the id can never change once you share the pack` });
  out.coverage = mods.languageProblems(dir, names, read).coverage || {};
  const docs = {};
  for (const set of Object.keys(mods.LANG_SETS)) {
    const file = dir + set;
    if (!names.includes(file)) continue;
    const doc = docOf(file);
    if (!doc || typeof doc !== 'object' || Array.isArray(doc)) continue;
    docs[set] = doc;
    const cap = mods.LANG_SETS[set];
    for (const key of Object.keys(doc)) {
      const e = mods.langEncode(doc[key], font.glyphs, font);
      if (e.bytes > cap) out.tooLong.push({ file, key, bytes: e.bytes, cap });
    }
    for (const w of widthWarnings(file, set, doc, font)) out.warnings.push(w);
    const tdoc = opts.template && opts.template.sets[set];
    if (set === 'message.json' && !tdoc) out.warnings.push(...worstWarnings(file, doc, font));
    if (tdoc) for (const w of templateWarnings(file, set, doc, tdoc, font)) (w.error ? out.errors : out.warnings).push({ file: w.file, key: w.key, message: w.message });
  }
  const rewrites = names.includes(`${dir}rewrites.json`) ? docOf(`${dir}rewrites.json`) : null;
  out.rules = rewrites && Array.isArray(rewrites.rules) ? rewrites.rules.length : 0;
  out.warnings.push(...replyWarnings(docs, font, opts.template, dir));
  if (rewrites) out.warnings.push(...rewriteWarnings(rewrites, font, `${dir}rewrites.json`));
  if (opts.template) {
    const ui = names.includes(`${dir}ui.json`) ? docOf(`${dir}ui.json`) : undefined;
    const same = untranslated({ ...docs, ...(ui ? { 'ui.json': ui } : {}) }, opts.template, dir);
    (opts.packing ? out.errors : out.warnings).push(...same.map(({ file, message }) => ({ file, message })));
  }
  out.memory = textMemory(docs, font, opts.template, opts.budget);
  if (out.memory.bytes > out.memory.budget) {
    out.warnings.push({ file: `${dir}language.json`, message: `the game's text archives would come to about ${out.memory.bytes} bytes with this pack${out.memory.partial ? ' (counting only the entries it gives; run check --template for the rest)' : ''}, over the ${out.memory.budget} bytes the game has for them. The game then keeps the disc's text and uses only the pack's font and item names` });
  }
  return out;
}

/* A problem of mods.js's with a file of the pack, in plainer words (lang-lint). */
export function plainLanguage(manifest, docOf, p) {
  const dir = String(manifest.content.language).replace(/\/+$/, '') + '/';
  if (typeof p.file !== 'string' || !p.file.startsWith(dir)) return p.message;
  return plainer(p, dir, docOf(p.file), fontOf(docOf(`${dir}language.json`)));
}

/* The lines check prints for a language pack, after the problems and warnings. */
export function formatLanguage(L) {
  if (!L) return '';
  const lines = [`language ${L.name || '(no name)'}${L.locale ? ` (${L.locale})` : ''}`];
  const sets = Object.keys(L.coverage);
  if (!sets.length && !L.rules) lines.push('    no text sets: the game keeps all of its own text');
  if (L.rules) lines.push(`    rewrites: ${L.rules} word rule${L.rules === 1 ? '' : 's'} for the game's own text`);
  for (const set of sets) lines.push(`    ${set.replace(/\.json$/, '')}: ${L.coverage[set]} key${L.coverage[set] === 1 ? '' : 's'}`);
  if (L.memory && !L.memory.partial) lines.push(`    text archives: about ${L.memory.bytes} of ${L.memory.budget} bytes`);
  else if (L.memory) lines.push('    text archives: check --template <the game\'s exported text> estimates their size');
  if (L.tooLong.length) {
    lines.push(`too long: the game refuses ${L.tooLong.length === 1 ? 'this entry' : `these ${L.tooLong.length} entries`} (bytes in the game's code, over the set's cap)`);
    const w = Math.max(...L.tooLong.map((t) => t.file.length));
    const kw = Math.max(...L.tooLong.map((t) => t.key.length));
    for (const t of L.tooLong) lines.push(`    ${t.file.padEnd(w)}  key ${t.key.padEnd(kw)}  ${String(t.bytes).padStart(5)} bytes  cap ${t.cap}`);
  }
  return lines.join('\n');
}
