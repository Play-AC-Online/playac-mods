// @ts-nocheck: plain JS the frontend imports (svelte-check reads .mjs it imports)
/* help.mjs - every command, its arguments and its options, as data.
 *
 * ONE list feeds the help text, the option parser (an option not listed for
 * the command is refused by name) and the command page on the docs site.
 * No Node imports, so a web page can import it.
 *
 * An option is [flag, what]. "--port <number>" takes a value, "--json" does
 * not. A flag ending in "..." may be given more than once. */

export const DOCS_URL = 'https://playaconline.com/modding/';
export const CLI_DOCS_URL = 'https://playaconline.com/modding/cli/';
export const ERRORS_URL = 'https://playaconline.com/modding/errors/';

export const GLOBAL_OPTIONS = [
  ['--help', 'Show the command\'s options. Short: -h.'],
  ['--version', 'Print the version. Short: -v.'],
];

const NO_LUA = ['--no-lua', 'Skip the Lua syntax check.'];
const JSON_OUT = ['--json', 'Print the result as JSON.'];
const TEMPLATE = ['--template <folder | file.zip>', 'A language pack: the language-template.zip the game\'s Export button saved, to compare against. It is also looked for beside the mod\'s folder.'];
const FOLDER = ['[folder]', 'The mod\'s folder. Default: the current folder.'];

export const COMMANDS = [
  {
    /* a newcomer's first command */
    name: 'new',
    usage: 'playac-mod new [kind] <folder> [options]',
    summary: 'Start a mod: a small one that works, ready to change.',
    about: [
      'Makes the folder and writes a mod that passes check: mod.json, and talk.json for lines, main.lua for a script, buildings.json for a building, villagers.json for a villager or a language/ folder for a language pack.',
      'A building is the building kit: a shop on the tailor\'s shell with its palette, sign, room pictures and map icon in art/, a keeper\'s greeting in messages.json and main.lua for what the keeper says. A villager is the villager kit: Clover, her body, eyes and mouths in look/, and her lines in talk.json. Both are world mods ("scope": "world"), with an id of at most 40 characters.',
      'A language pack replaces the game\'s own text: language/language.json names the language, and an empty message.json waits for the dialogue. With --font cyrillic it starts as a Russian pack, with a Cyrillic font, its letters and the on-screen keyboard. Its README.md says how to get the game\'s own text (developer mode\'s Export button) and check against it.',
      'It also writes .vscode/settings.json, which gives VS Code completion for mod.json and the data files, and for a script or a building the Lua types in .playac/playac.lua. pack leaves both out.',
      'The folder must be new or empty. Nothing is downloaded.',
    ],
    args: [
      ['[kind]', 'lines (villagers say your lines, no code), script (a Lua script), building (a building to place in the map editor), villager (a new villager) or language (a language pack). Default: lines.'],
      ['<folder>', 'The folder to make.'],
    ],
    options: [['--id <author.name>', 'The mod\'s id. Default: yourname. and the folder\'s name.'], ['--font <cyrillic>', 'A language pack: start with this font. The only one is cyrillic.']],
    examples: ['playac-mod new my-lines', 'playac-mod new script my-script --id bean.my-script', 'playac-mod new building my-shop', 'playac-mod new villager my-villager', 'playac-mod new language my-language', 'playac-mod new language ru-pack --font cyrillic'],
  },
  {
    name: 'check',
    usage: 'playac-mod check [folder | file.zip] [options]',
    summary: 'List every problem the game would find.',
    about: [
      'Applies the game\'s rules and lists problems per file. Lua syntax is checked by the game\'s own parser.',
      'Each .glb model in a folder is converted to the game\'s .acm mesh first, as pack does, and checked as that .acm: what in it the game cannot draw, a building\'s door, a villager\'s rig. A .glb in source/ is not converted.',
      'For a language pack it also prints how many entries each text set gives, lists the entries too long for the game, warns about a line wider than its window (the talk window 192 px and 4 lines a page, a letter 192 px and 6 lines) and estimates the game\'s text memory. With --template it fails where an entry\'s steering codes (choices, next messages, demo codes and the rest) or its end differ from the game\'s own, or where the entry can outgrow the talk window once its names are put in: the game skips that entry. It also warns about entries that are still the game\'s own text.',
      'It warns about a letter the font has no drawing for, a keyboard letter with no "fallback", a picture in textures/sym/ with a wrong name or size, and a word rule that never runs. An exported language-template inside the mod is an error: it is the game\'s own text, and it must stay out of what you share.',
    ],
    args: [['[folder | file.zip]', 'A mod\'s folder or a mod ZIP. Default: the current folder.']],
    options: [['--verbose', 'Also list the files pack leaves out.'], TEMPLATE, JSON_OUT, NO_LUA],
    examples: ['playac-mod check', 'playac-mod check ../yourname.my-mod-1.0.0.zip', 'playac-mod check my-language --template language-template.zip'],
  },
  {
    name: 'pack',
    usage: 'playac-mod pack [folder] [options]',
    summary: 'Write the mod\'s ZIP.',
    about: [
      'Checks the mod, then writes <id>-<version>.zip beside the folder. The same files always give the same ZIP.',
      'The ZIP holds every file of a type a mod may hold: .json .lua .dds .png .txt .md .acm. Each .glb goes in as the .acm beside its path (model/shop.glb becomes model/shop.acm); the .glb itself never does.',
      'With --template, a language pack is not packed while an entry is still the game\'s own text.',
      'Left out: any name starting with a dot (.git, .vscode, .playac), __MACOSX, Thumbs.db and node_modules anywhere, and at the top README.md, CHANGELOG.md, LICENSE (any extension) and the media/ and source/ folders. source/ is for your working files, a .blend or a .glb the game never reads. check --verbose lists what is left out.',
    ],
    args: [FOLDER],
    options: [['--out <file.zip>', 'Write the ZIP here instead.'], TEMPLATE, JSON_OUT, NO_LUA],
    examples: ['playac-mod pack'],
  },
  {
    name: 'dev',
    usage: 'playac-mod dev [folder] [options]',
    summary: 'Serve the folder to the game and reload on edits.',
    about: [
      'Open the game with ?moddev=1, go to Settings, Mods, Developer, Load a mod you are making, press Connect, then Restart now once.',
      'It prints a line when the game connects, loads the mod, reloads a file, and disconnects.',
      'Listens on this computer only. Ctrl+C stops it.',
    ],
    args: [FOLDER],
    options: [
      ['--port <number>', 'Port to listen on. Default: 2604, or the next free one.'],
      ['--origin <url>...', 'Also allow a game page at this address.'],
      NO_LUA,
    ],
    examples: ['playac-mod dev'],
  },
];

export const EXIT_CODES = [
  ['0', 'It worked.'],
  ['1', 'The mod has problems.'],
  ['2', 'The command line was wrong.'],
];

/* help and version are commands too, so `playac-mod help version`
 * answers. The docs page lists COMMANDS; the overview names these as well. */
export const BUILTINS = [
  {
    name: 'help', usage: 'playac-mod help [command]', summary: 'Show a command\'s options.',
    about: ['With no command, lists the commands. With one, shows its arguments and options, as <command> --help does.'],
    args: [['[command]', 'The command to explain.']], options: [], examples: ['playac-mod help check'],
  },
  {
    name: 'version', usage: 'playac-mod version', summary: 'Print the version.',
    about: ['Prints the version, the build and the mod API level this tool knows. Same as --version or -v.'],
    args: [], options: [], examples: ['playac-mod version'],
  },
];

export const commandHelp = (name) => COMMANDS.find((c) => c.name === name) || BUILTINS.find((c) => c.name === name) || null;

const flagName = (flag) => flag.replace(/^--/, '').split(/[ .]/)[0];
const takesValue = (flag) => flag.includes('<');
const isMulti = (flag) => flag.includes('...');

/* What the parser needs for one command: { bool, value, multi } sets of names. */
export function optionSpec(name) {
  const spec = { bool: new Set(), value: new Set(), multi: new Set() };
  const cmd = commandHelp(name);
  for (const [flag] of [...GLOBAL_OPTIONS, ...(cmd ? cmd.options : [])]) {
    const n = flagName(flag);
    (takesValue(flag) ? spec.value : spec.bool).add(n);
    if (isMulti(flag)) spec.multi.add(n);
  }
  return spec;
}

function rows(pairs, indent = '  ') {
  const w = Math.max(...pairs.map(([a]) => a.length));
  return pairs.map(([a, b]) => `${indent}${a.padEnd(w)}  ${b}`).join('\n');
}

/* `playac-mod help`: one line per command. */
export function overview(version) {
  return `playac-mod ${version}

${rows([...COMMANDS, ...BUILTINS].map((c) => [c.usage.replace(/^playac-mod /, '').replace(/ \[options\]$/, ''), c.summary]))}

Docs: ${CLI_DOCS_URL}
`;
}

/* `playac-mod <command> --help`. */
export function commandText(name) {
  const c = commandHelp(name);
  if (!c) return null;
  const parts = [`Usage: ${c.usage}`, c.about.join('\n')];
  if (c.args.length) parts.push(`Arguments:\n${rows(c.args)}`);
  parts.push(`Options:\n${rows([...c.options, ...GLOBAL_OPTIONS])}`);
  if (c.examples.length) parts.push(`Examples:\n${c.examples.map((e) => `  ${e}`).join('\n')}`);
  return `${parts.join('\n\n')}\n`;
}
