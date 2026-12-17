/* new.mjs - `playac-mod new`: a small mod that works, to start from.
 *
 * A newcomer used to copy a kit by hand and learn the editor setup from its
 * README. This writes the least a mod needs, of one kind, and the editor
 * files the kits carry:
 *
 *   mod.json                 "$schema" and the rest; api is the newest level
 *   talk.json | main.lua     lines: the lines villagers say; script: one handler
 *   buildings.json ...       building: the building kit, The Thimble on
 *                            the tailor's shell, its art/, messages.json and a
 *                            main.lua for the keeper
 *   villagers.json ...       villager: the villager kit, Clover, her
 *                            look/ and a talk.json of her own lines
 *   language/ ...            language: a language pack, language.json
 *                            with no glyphs yet (--font cyrillic: the starter kit's
 *                            font, letters and keyboard), an empty message.json,
 *                            a README.md naming developer mode's Export button
 *                            and a .gitignore for what that button saves
 *   .vscode/settings.json    the JSON schemas for every data file (as the kits'),
 *                            and for a script the Lua settings naming
 *   .playac/playac.lua       the API's LuaLS types (api-gen), from the
 *                            checkout or the package's vendor/api
 *
 * Hidden folders are repository files (mods.js isRepoFile), so pack leaves
 * the editor files out. No network: the types and the pictures (new-art.mjs)
 * come with the package. The result is held to checkEntries in the tests, and
 * each kind is a case in the contract's test cases, so every layer (mods.js,
 * the registry's Go validators, the game engine) accepts what `new` writes. The
 * names it uses (day_started, keeper_talked) are the API's own. */
import fs from 'node:fs';
import path from 'node:path';
import { CHECKOUT } from './checkout.mjs';
import { mods, VENDOR } from './contract.mjs';
import { FONTS, KIT } from './lang-lint.mjs';
import { BUILDING_ART, VILLAGER_ART } from './new-art.mjs';

export const KINDS = ['lines', 'script', 'building', 'villager', 'language'];
/* Kinds that change the town: "scope": "world", an id of at most 40 bytes
 * (mods.js DEF_MOD_ID_MAX, a building or villager key's mod part) */
const WORLD_KINDS = ['building', 'villager'];
const WORLD_ID_MAX = 40;
/* A kind with a script: the Lua settings and types */
const SCRIPTED = ['script', 'building'];
export const SITE_SCHEMAS = 'https://playaconline.com/schemas';
/* The data files a mod may have, by their usual names, and their schemas
 * (the kits' .vscode/settings.json says the same) */
/* A language pack's text sets (mods.js LANG_SETS) */
const LANG_TEXT_SETS = ['message', 'string', 'select', 'super', 'superz', 'ps', 'psz', 'mail', 'maila', 'mailb', 'mailc', 'npc_name', 'item'];
const SCHEMAS = [
  ['mod.json', 'mod.schema.json'], ['shops.json', 'shops.schema.json'], ['messages.json', 'messages.schema.json'],
  ['items.json', 'mod-items.schema.json'], ['letters.json', 'letters.schema.json'], ['calendar.json', 'calendar.schema.json'],
  ['talk.json', 'talk.schema.json'], ['buildings.json', 'buildings.schema.json'], ['villagers.json', 'villagers.schema.json'],
  /* a language pack's folder, as `new language` names it */
  ['language/language.json', 'language.schema.json'], ['language/ui.json', 'language-ui.schema.json'],
  ['language/rewrites.json', 'language-rewrites.schema.json'],
  [LANG_TEXT_SETS.map((set) => `language/${set}.json`), 'language-text.schema.json'],
];
const ID_RE = /^[a-z0-9][a-z0-9-]{0,31}\.[a-z0-9][a-z0-9-]{0,47}$/;

/* The path of the API's Lua types, or null: the checkout's generated outputs, then vendor/api. */
export function findLuaTypes() {
  const list = [...(CHECKOUT ? CHECKOUT.api : []), path.join(VENDOR, 'api')].map((d) => path.join(d, 'playac.lua'));
  return list.find((f) => fs.existsSync(f)) || null;
}

/* "my cool_mod!" -> "my-cool-mod" (an id's second half) */
export function slug(name) {
  return String(name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48) || 'my-mod';
}

/* "my-cool-mod" -> "My Cool Mod" */
const title = (s) => s.split('-').filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join(' ') || 'My Mod';

const json = (v) => `${JSON.stringify(v, null, 2)}\n`;
const list = (a) => (a.length > 1 ? `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}` : a.join(''));
const bytes = (b64) => new Uint8Array(Buffer.from(b64, 'base64'));

/* The id new gives a folder with no --id: yourname.<the folder's name>, cut
 * to 40 bytes for a building or villager. */
export function defaultId(kind, folder) {
  const prefix = 'yourname.';
  if (!WORLD_KINDS.includes(kind)) return prefix + slug(folder);
  return prefix + (slug(folder).slice(0, WORLD_ID_MAX - prefix.length).replace(/-+$/, '') || 'my-mod');
}

const DESCRIPTIONS = {
  lines: 'Villagers say my lines as their small talk.',
  script: 'My first script.',
  building: 'A sewing shop a player places in the map editor: the tailor\'s shell in my own colours and sign, a room of my own, and a keeper who greets you by name.',
  villager: 'A new villager: Clover, a cream dog with brown patches who says "woofles". Without the mod, the save shows Daisy in her place.',
  language: 'The game\'s own text in another language.',
};

/* A path as a shell takes it */
const q = (p) => (/[\s"'$`\\]/.test(p) ? JSON.stringify(p) : p);

/* the language pack's README (a repository file: pack leaves it out).
 * folder: the mod's folder as the commands name it; font: FONTS or '' */
export const languageReadme = (folder, font) => [
  '# My language pack',
  '',
  'This folder turns the game\'s text into your language. You do not need to',
  'write code.',
  '',
  'The guide: https://playaconline.com/modding/guides/language-packs/',
  '',
  '## What is here',
  '',
  ...(font ? [
    '- `language/language.json`: the language\'s name, the letters the font adds',
    '  and the on-screen keyboard. It is set up for Russian. Change "locale" and',
    '  "name" for Ukrainian, Belarusian or another language in Cyrillic.',
    '- `language/font.png`: a Cyrillic font you may use and change.',
  ] : [
    '- `language/language.json`: the language\'s name. Change "locale" from `xx`',
    '  to your language\'s code, and "name" to its name. It has no font yet. The',
    '  game already draws many letters, like é, ü and ñ. If yours are missing,',
    '  make a font: https://playaconline.com/modding/guides/language-packs/fonts/',
  ]),
  '- `language/message.json`: the dialogue, empty for now. Each line is an entry\'s',
  '  number and your text. An entry you leave out keeps the game\'s own text.',
  '- `mod.json`: the mod\'s name and id.',
  '',
  '## Get the game\'s text',
  '',
  '1. Open https://playaconline.com/play/?moddev=1 and load your town.',
  '2. Go to Settings, Mods, Developer and press **Export the game\'s text**.',
  '3. Put the `language-template.zip` it saves next to this folder, not inside it.',
  '',
  'That file is the game\'s own text. It belongs to Nintendo, so never put it in',
  'your pack and never share it. Copy over only the entries you translate.',
  '',
  '## Check your work',
  '',
  'Open a terminal in the folder that holds both, and run:',
  '',
  `    playac-mod check ${q(folder)} --template language-template.zip`,
  '',
  'Text and font load when the game starts, so restart the game after an edit.',
  '',
].join('\n');

/* The files of a new mod: { path: text or Uint8Array }. kind: KINDS; id:
 * author.name. opts (a language pack): font, FONTS or ''; folder, the mod's
 * folder as its README names it. */
export function newModFiles(kind, id, luaTypes = null, opts = {}) {
  if (!KINDS.includes(kind)) throw new Error(`there is no kind ${JSON.stringify(kind)}: the kinds are ${list(KINDS)}.`);
  if (!ID_RE.test(id)) throw new Error(`--id ${JSON.stringify(id)} must look like author.mod-name: lowercase letters, digits and dashes, one dot.`);
  const world = WORLD_KINDS.includes(kind);
  if (world && id.length > WORLD_ID_MAX) throw new Error(`--id ${JSON.stringify(id)} is ${id.length} characters: a mod with a ${kind} has an id of at most ${WORLD_ID_MAX}.`);
  const author = id.slice(0, id.indexOf('.'));
  const name = title(id.slice(id.indexOf('.') + 1));
  const manifest = {
    $schema: `${SITE_SCHEMAS}/mod.schema.json`,
    schema: 1,
    api: mods.API_MAX,
    id,
    name,
    version: '1.0.0',
    authors: [author],
    description: DESCRIPTIONS[kind],
    scope: world ? 'world' : 'client',
  };
  const files = {};
  const settings = {
    'json.schemas': SCHEMAS.map(([file, schema]) => ({ fileMatch: [file].flat().map((f) => `/${f}`), url: `${SITE_SCHEMAS}/${schema}` })),
  };
  if (kind === 'lines') {
    manifest.content = { talk: 'talk.json' };
    files['talk.json'] = json({
      $schema: `${SITE_SCHEMAS}/talk.schema.json`,
      pools: [{ place: 'topic', lines: ['I found the shiniest pebble today. Want to see it?', 'Have you ever counted the clouds? I got to twelve.'] }],
    });
  } else if (kind === 'script') {
    manifest.scripts = { main: 'main.lua', events: ['day_started'] };
    files['main.lua'] = [
      `-- ${name}: your script. It runs once when the game starts; register`,
      '-- handlers here with on(). Every event you handle is listed in mod.json',
      '-- under "scripts" > "events". log() lines show in Settings, Mods, under',
      '-- For mod authors, and in the browser console.',
      'log("loaded")',
      '',
      '-- A new day in the game. Every handler gets one table, e.',
      'on("day_started", function(e)',
      '  log("a new day:", e.year, e.month, e.day)',
      'end)',
      '',
    ].join('\n');
  } else if (kind === 'building') {
    /* The building kit (playac-mods templates/building-kit), its key made from the id */
    manifest.tags = ['buildings'];
    manifest.content = { buildings: 'buildings.json', messages: 'messages.json' };
    manifest.scripts = { main: 'main.lua', events: ['keeper_talked'] };
    files['buildings.json'] = json({
      $schema: `${SITE_SCHEMAS}/buildings.schema.json`,
      buildings: {
        shop: {
          name: 'The Thimble',
          body: { shell: 'tailor', palette: 'art/palette.png', sign: 'art/sign.png' },
          layouts: [{ name: 'plain', ground: 'plain', anchor: [8, 11] }],
          hours: { open: 9, close: 20, closed_days: ['wednesday'] },
          keeper: { npc: 'Goldie', x: 180, z: 100 },
          interior: {
            floor: 'art/floor.png',
            wall: 'art/wall.png',
            furniture: [{ item: '0x12A4', x: 2, z: 1 }, { item: '0x1084', x: 4, z: 1 }, { item: '0x10B4', x: 6, z: 2, dir: 3 }],
            bgm: 'shop',
            light: 'warm',
          },
          map: { label: 'Thimble', icon: 'art/map-icon.png' },
          lines: 'shop',
        },
      },
    });
    files['messages.json'] = json({ 'shop.greeting': 'Welcome to The Thimble! Mind the pins on the floor.' });
    files['main.lua'] = [
      `-- ${name}: what the keeper says.`,
      '--',
      '-- The building itself (its colours, sign, room, keeper and hours) is',
      '-- buildings.json. What the keeper says is this script, on keeper_talked:',
      '-- the player pressed A on the keeper. Return a line, { line = { ... } } for',
      '-- several windows, or { line = ..., ask = { text, choices } } for a question',
      '-- (keeper_answered then gets the answer, and cmd.sell can take Bells',
      '-- there). Return nil and the keeper says "shop.greeting" from',
      '-- messages.json, as they do with no script at all.',
      '',
      '-- The building\'s key is your mod id, a colon and the kind\'s name in',
      '-- buildings.json. The room events go to every mod, so compare it. Change',
      '-- it when you change "id" in mod.json.',
      `local SHOP = "${id}:shop"`,
      '',
      'on("keeper_talked", function(e)',
      '  if e.building ~= SHOP then return nil end',
      '  local p = game.player()',
      '  local name = p and p.name or "there"',
      '  if game.time().hour >= 18 then',
      '    return { line = { "Evening, " .. name .. "!", "I\'m just tidying the thread. Come back tomorrow for a fitting." } }',
      '  end',
      '  return "Hello, " .. name .. "! Every button in here was sewn on by hand."',
      'end)',
      '',
    ].join('\n');
    for (const [rel, b64] of Object.entries(BUILDING_ART)) files[rel] = bytes(b64);
  } else if (kind === 'villager') {
    /* The villager kit (playac-mods templates/villager-kit) */
    manifest.tags = ['villagers', 'dialogue'];
    manifest.content = { villagers: 'villagers.json', talk: 'talk.json' };
    files['villagers.json'] = json({
      $schema: `${SITE_SCHEMAS}/villagers.schema.json`,
      villagers: {
        clover: {
          name: 'Clover',
          catchphrase: 'woofles',
          species: 'dog',
          personality: 'normal',
          base: 'Daisy',
          look: {
            textures: {
              body: 'look/body.png',
              eyes: ['look/eye0.png', 'look/eye1.png', 'look/eye2.png'],
              mouths: ['look/mouth0.png', 'look/mouth1.png'],
            },
          },
        },
      },
    });
    files['talk.json'] = json({
      $schema: `${SITE_SCHEMAS}/talk.schema.json`,
      pools: [
        {
          place: 'topic',
          villager: 'Clover',
          lines: [
            'I counted my spots this morning. Still seven! I was worried one had wandered off, woofles.',
            'Do you ever bury something and then forget where? Asking for a friend. The friend is me.',
            'The breeze smells like apples today. Or maybe that\'s just you, woofles!',
          ],
        },
        { place: 'hello', villager: 'Clover', season: 'winter', lines: ['Brr! My patches are the only warm part of me, woofles.'] },
      ],
    });
    for (const [rel, b64] of Object.entries(VILLAGER_ART)) files[rel] = bytes(b64);
  } else if (kind === 'language') {
    /* a language pack: client only, nothing but the language folder */
    manifest.content = { language: 'language' };
    if (opts.font) {
      const kit = path.join(KIT, opts.font);
      files['language/language.json'] = fs.readFileSync(path.join(kit, 'language.json'), 'utf8');
      files['language/font.png'] = new Uint8Array(fs.readFileSync(path.join(kit, 'font.png')));
    } else files['language/language.json'] = json({ locale: 'xx', name: name.slice(0, 40), glyphs: {} });
    files['language/message.json'] = json({});
    files['README.md'] = languageReadme(opts.folder || id.slice(id.indexOf('.') + 1), opts.font || '');
    /* the export, should it land in here anyway */
    files['.gitignore'] = 'language-template*\n';
  }
  if (SCRIPTED.includes(kind)) {
    Object.assign(settings, {
      'Lua.runtime.version': 'Lua 5.4',
      'Lua.runtime.builtin': { io: 'disable', os: 'disable', debug: 'disable', package: 'disable' },
      'Lua.diagnostics.disable': ['lowercase-global'],
    });
    if (luaTypes) {
      settings['Lua.workspace.library'] = ['.playac/playac.lua'];
      files['.playac/playac.lua'] = luaTypes;
    }
  }
  manifest.assets_original = true;
  files['mod.json'] = json(manifest);
  files['.vscode/settings.json'] = json(settings);
  if (SCRIPTED.includes(kind)) files['.vscode/extensions.json'] = json({ recommendations: ['sumneko.lua'] });
  return files;
}

/* Write a new mod into dir (new or empty). shown: the folder as the steps
 * name it. Returns { files: [paths], noTypes, steps: [lines] }. */
export function writeNewMod(dir, kind, id, shown = dir, font = '') {
  if (fs.existsSync(dir)) {
    if (!fs.statSync(dir).isDirectory()) throw new Error(`${shown} is a file. Name a new folder.`);
    if (fs.readdirSync(dir).length) throw new Error(`${shown} is not empty, and new never writes over files. Name a new folder.`);
  }
  const lua = SCRIPTED.includes(kind) ? findLuaTypes() : null;
  const files = newModFiles(kind, id, lua ? fs.readFileSync(lua, 'utf8') : null, { font, folder: path.basename(dir) });
  for (const [rel, text] of Object.entries(files)) {
    const out = path.join(dir, ...rel.split('/'));
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, text);
  }
  const edit = {
    lines: 'talk.json, the lines villagers say',
    script: 'main.lua, the script',
    building: 'buildings.json, the building, its pictures in art/, and main.lua, what the keeper says',
    villager: 'villagers.json, who she is, her pictures in look/ (one set of at most 16 colours), and talk.json, her lines',
    language: font ? 'language/message.json, the dialogue. README.md says how to get the game\'s own text' : 'language/language.json, your language\'s "locale" and "name". README.md says how to get the game\'s own text',
  }[kind];
  const rename = kind === 'building'
    ? ' Put your name in mod.json "id" and "authors", and in main.lua\'s SHOP line.'
    : ' Put your name in mod.json "id" and "authors".';
  const where = { building: ' Then place it in the map editor\'s Buildings tab.', villager: ' Then swap her into a house in the map editor.' }[kind] || '';
  return {
    files: Object.keys(files),
    noTypes: SCRIPTED.includes(kind) && !lua,
    steps: [
      `1. Open the folder in your editor and change ${edit}.${id.startsWith('yourname.') ? rename : ''}`,
      `2. Run playac-mod dev ${q(shown)} and load it in the game: open the game with ?moddev=1, then Settings, Mods, Developer, Load a mod you are making.${where}`,
      `3. When it works, run playac-mod pack ${q(shown)}: it checks the mod and writes the ZIP to share.`,
    ],
  };
}
