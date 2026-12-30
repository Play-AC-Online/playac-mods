# Mod rules: the ONE contract

Every layer (the game page's mods.js, the registry's validator on the server, the
game engine, the docs) must implement exactly this. Where a layer cannot check a rule
(e.g. JS/Go cannot know which items have shelf models) it says so in a comment.

## ZIP
- Repository files are DROPPED silently before anything else. The list is the
  API spec's rule `repo_files`, and every name in it matches in any letter case:
  - at any depth: a HIDDEN segment (one starting `.`, other than `.` and `..`,
    which stay refused as unsafe), so `.DS_Store`, `._*`, `.git/`,
    `.gitignore`, `.gitattributes`, `.github/`, `.vscode/`, `.playac/`,
    `.claude/`; and a segment `__MACOSX`, `Thumbs.db` or `node_modules`.
  - at the top of the mod (inside the one top folder, when the ZIP has one):
    `README.md`, `CHANGELOG.md`, a file named `LICENSE` or `LICENCE` with or
    without an extension (`LICENSE.md`, `license.txt`), and everything in the
    `media/` folder (the README's pictures, film and `media.json`).
  A repository file is never unpacked, stored, hashed or counted toward a
  limit, so a Finder or Explorer ZIP of a whole mod repository installs and
  uploads. `playac-mod pack` leaves out exactly these files. Below the top the
  same names are ordinary files (`docs/README.md` is packed, `docs/LICENSE` is
  refused for its type). A content key naming a repository file finds nothing.
  The engine's texture scan skips `.` names too. Folder entries (names ending
  `/`) are ignored and never counted.
- Top folder: if `mod.json` is at the root, the root is the mod. Otherwise, if every
  remaining file sits under ONE top folder and that folder holds `mod.json`, strip
  that folder. Otherwise refuse "There is no mod.json at the top of the ZIP".
  Entry ORDER must not matter. The folder's name is never kept, so the path
  rules below do not apply to it: `Café Mod/`, a name with a colon or a
  space, a name over 160 bytes are all stripped. Only `.` and `..` are not.
- Paths (after stripping): relative; split on `/`; no empty segment, no `.` or `..`
  segment; no `\`, no `:`, no NUL or control char (< 0x20, 0x7f); no leading `/`;
  ASCII only; at most 160 bytes. Two paths equal ignoring ASCII case: refuse.
  A path that is also a folder of another path, compared ignoring ASCII case
  (`a.json` and `a.json/b.json`, or `tex.png` and `TEX.png/a.png`): refuse.
- Extensions (case-insensitive): .json .lua .dds .png .txt .md .acm. Anything else: refuse.
  An `.acm` is a model the playac-mod tool converts from a `.glb` when it packs
  the mod (a `.glb` itself is refused). Each `.acm` is at most 1 MiB and all of a
  mod's `.acm` files together at most 4 MiB (`acm-too-big`), whether or not a
  file names them.
- A `.lua` or `.json` file with a carriage return not followed by a line feed (a
  lone CR) is refused, `file-lone-cr`: Lua ends a line, and a `--`
  comment, at a lone CR, but a review's diff breaks lines at LF only, so code can
  hide in what reads as a comment. The words are the registry's: `"main.lua" has
  a carriage return with no line feed after it. Save it with LF or CRLF line
  endings`. mods.js refuses it at install (`readZip`), so `playac-mod check` does
  too; the engine refuses such a `scripts.main` before Lua reads it; the registry
  refuses it in `Inspect` (`loneCR`), the stage the contract cases
  drive, so all three refuse at the same step. A `.lua` that is not text (a
  picture under a script's name) is left to the image scan and refused for its
  name after it. CRLF and LF load; a `.txt` or `.md` is not judged.
- Limits: at most 2000 files; 16 MiB zipped; 64 MiB unpacked total;
  `mod.json` at most 64 KiB; any other `.json` at most 384 KiB; any `.lua` at most 512 KiB.
  Every file a `content` key names as JSON (`shops`, `messages`, `items`,
  `letters`, `calendar`, `talk`) is read as JSON
  whatever its extension, so it is held to the 384 KiB cap too (`shops.txt` of
  400 KiB: refuse).

## Images (registry only,)
The registry decodes images and refuses an upload that
breaks these rules; mods.js does not read images. The engine skips a .dds it
cannot read, and decodes a .png texture itself: one it cannot
read, over 2048x2048, or past the decoded-pixel budget (all mods' PNGs
together at most 96 MiB of RGBA, 24 MiB on a phone, the same numbers as the
unpacked caps) is left out and named in the mod's error on the Mods tab.
Mods' DDS files have the same budget of their own (api limits
`textures.dds_bytes` / `_phone`): the level-0 bytes of every mod DDS together, as
the upload hands them to the graphics card, at most 96 MiB, 24 MiB on a phone; one
past it is left out and named on its mod's row. The HD pack is not counted. A mod's
DDS or PNG is read by the frame pump after its first draw, never inside the draw
(the game's own texture shows until it is ready), unless the boot preload loaded it.
Which file is drawn when several name one texture: a mod's file for one exact
palette beats any mod's `$` (every palette) file, then the later mod in load order
beats the earlier, and any mod's file beats the HD pack's.
- Every `.dds` must be what pc_texderive_dds_format reads: BC7, BC1/DXT1,
  BC3/DXT5 (legacy FourCC or DX10), DX10 R8G8B8A8 or B8G8R8A8, or legacy
  uncompressed 32 bits a pixel; 1..16384 a side; exactly level 0 and nothing
  after it (no stored mips: the game reads level 0 only). A legacy uncompressed
  file whose masks say A8R8G8B8 (red 0x00ff0000, blue 0x000000ff) is read as
  BGRA, any other masks as RGBA, in the engine and modimage alike.
- A `$` (any palette) name is one GL texture for every palette it matches:
  `pc_texpack_pick` / `pc_texpack_loaded_tlut` key the preload and the lookup the
  same way. A mod's exact-palette file beats any `$` file for that
  palette; a mod's `$` file beats the HD pack's exact one.
- Every `.png` must decode and be at most 2048x2048 pixels.
- An image whose level-0 pixels equal (same size, every pixel) an image in a
  reference list (the game's textures, the HD pack) is refused, naming the file.
- Every image is checked against known abuse imagery when a scanner is
  configured; a match is refused without a reason.

## Texture file names (every layer)
These hold for the files under `content.textures` (subfolders too) and in an
item's own `textures` folder.
- A name is `tex1_<w>x<h>_<texels>[_<palette>|_$]_<fmt>` and `.dds` or `.png`
  in any case. A `.dds` or `.png` file with another name is no texture: the
  engine leaves it out and says so on the mod's row (an item's folder refuses
  it, `item-textures-name`).
- A name may carry a LABEL in front: `<label>_tex1_...`, where `<label>` is 1 to
  40 (api limit `textures.label_chars`) of `a-z`, `0-9` and `-`, then ONE
  underscore, then the unchanged name. `bookshelf-top_tex1_32x32_626709d910129694_$_8.png`
  is the same texture as `tex1_32x32_626709d910129694_$_8.png`. Every layer
  matches on the `tex1_` part only. A name that starts `tex1_` has no label.
- The `tex1_` part starts at the LAST `_tex1_` of the name. When what is before it
  breaks the label rule (a capital letter, a space, an underscore of its own,
  nothing, more than 40 characters) and the rest is a texture name, the mod is
  refused (`texture-label`, naming the file and the label); the engine leaves
  such a file out and says why on the mod's row. When the rest is no texture name,
  the file is no texture, as above.
- Two files in one folder are the SAME texture when their `tex1_` parts give
  the same size, texels, palette (`$`, or the hash; no palette part is
  palette 0) and format: hex in any case, `08` is `8`, `.png` or `.dds`, any
  subfolder. When either of them has a label, the mod is refused
  (`texture-label-twice`, naming both): the game would draw only one. Two plain
  names for one texture (a `.png` and a `.dds`) are what they were before
  labels: the mod installs, the game uses the first it scans, and
  `playac-mod check` warns (`texture-twice`).
- Without a label, every name behaves exactly as before labels. The HD pack's
  names are never read for a label.

## JSON (all files)
These rules hold for every `.json` file of a mod and for every file a content
key names, in every layer. The contract cases' `json-cases.json` holds one file a case,
as text or as bytes, and mods.js, the registry and the engine each read it. Add a case there for any number, encoding or nesting edge.
- Encoding: UTF-8, no byte order mark. A byte sequence that is not UTF-8 (a
  Latin-1 letter, a character cut short, an overlong form, a surrogate written
  as bytes, anything past U+10FFFF) is refused, `json-invalid`. No layer may
  turn it into U+FFFD: the layers do not agree on how many. The engine's JSON reader alone
  reads past a byte order mark, because it also reads files that are not mods;
  mods.js decides what the engine sees.
- Numbers: RFC 8259's grammar, at any length. A number that does not fit a
  double (`1e999`, 400 nines) is refused, `json-invalid`, wherever it is, also
  in a file no content key names. One too small to hold (`1e-999`) is 0.
- `\uD800` to `\uDFFF` escapes: a high half followed by a low half is one
  character. A half alone is U+FFFD, so `"\ud800"` and `"\udc00"` are the same
  key.
- Duplicate object keys anywhere: refuse. `\u0000` anywhere: refuse.
- Nesting: the top value is level 0; any value deeper than level 32 (the engine's
  `PC_JSON_MAX_DEPTH`) is refused, so 33 nested empty arrays pass and 34 do not.
- Keys are matched case-sensitively (Go must not use encoding/json's case folding).

## mod.json
- `schema`: a number equal to 1.
- `api`: required, a whole JSON number (`1.0` counts as 1; `"1"`, `null`,
  `1.5` refused): the mod API level the mod was written for. The game reads the
  range API_MIN..API_MAX, today 1..1. Level 1 is the first release whole (the
  API was never public before it). A level only changes for a breaking change.
  Names added with nothing removed or changed are a minor version of the level
  (api.json `api.minor`, mods.js `API_MINOR`, Go `APIMinor`; today 1.6, and an
  entry's `since_minor`): a mod that uses them still says `"api": 1`, and the
  playac-mod CLI, which knows the API version it was built for, says a name it
  does not know may be newer than the tool. The range is held in four
  places that change together: api.json `api.min`/`api.max`, mods.js
  `API_MIN`/`API_MAX`, Go `APIMin`/`APIMax`, and the engine's
  `PC_MOD_API_MIN`/`MAX`, which is generated from api.json, never typed. A drift
  test holds all four equal. Each level has its own manifest rules
  and a mod is checked by its OWN level's rules, at install and at every boot.
  Below the range: refused as "made for an older game"; above it: "needs a newer
  game". At boot an installed mod outside the range (or with no `api`) is not read
  at all: it is skipped with that reason on its Mods
  tab row (`skipped[].api` = `"older"` / `"newer"`), never a raw rule error. The
  examples and the docs' samples say the newest level (the game's build checks them).
  The engine's mod loader does not read `api`: mods.js keeps a mod it cannot read out of
  index.json. The engine's script host does: it does not start a script whose mod.json
  has no whole-number `api` in PC_MOD_API_MIN..MAX, and the mod's log says
  `mod.json needs "api": 1` (the newest level).
- `game`, `save` at the top level: refused ("is not built yet", code
  `manifest-unbuilt-key`), even when null, until each is built. `depends` and
  `conflicts` are ordinary built keys (below).
- `id`: `^[a-z0-9][a-z0-9-]{0,31}\.[a-z0-9][a-z0-9-]{0,47}$` (max 81 chars). C buffers
  hold at least 96 bytes. The registry additionally reserves the author parts
  `playaconline`, `official`, `admin`, `example`. A file install may use them on
  purpose: the examples are `example.*`, and a file install is the player's own
  browser, never shown to anyone as the site's mod. cases.json marks such a
  registry-only refusal with `"go_ok": false` beside `"ok": true`.
  The registry also refuses an author part that passes for a reserved one: the same
  letters once dashes and digits are dropped or read as leet, a reserved word as one
  dash-separated part, a longer word starting or ending with one of 5 letters or
  more, or (for a reserved word of 7 letters or more) one edit away (`official-`, `examples`, `playaconline-official`,
  `0fficial`). That check needs no case here: it runs at upload, after the pack is
  valid.
- `name`: string, trimmed length 1..60 Unicode code points. The registry additionally
  refuses a trimmed name that holds a control character (a line break, a tab, the C1
  block), U+2028, U+2029, or a text-direction control (U+202A..U+202E, U+2066..U+2069,
  U+200E, U+200F, U+061C): the public list must show what the name holds. Registry-only,
  like the reserved author parts (`"go_ok": false`); the same rule holds for each
  `authors` entry.
- `version`: `x.y.z`, each part 1..9 digits, no leading zeros unless the part is `0`.
- `authors`: array of 1..8 strings, each trimmed 1..40 code points.
- `description`: optional; if present a string of at most 500 code points (null refused).
- `tags`: optional; if present an array of at most 5 different strings, each
  one of `textures clothing furniture scenery villagers dialogue shops seasonal
  holidays quality-of-life humor accessibility scripts buildings` (case-sensitive;
  `buildings` since API 1.2;
  `[]` is fine, `null` refused). Only the storefront reads them (mods.js `TAGS`, Go
  `Tags`). `tags` was an unknown key and ignored.
- `scope`: `"client"` or `"world"`.
- `content`: optional object; only keys `textures`, `textures_hd`, `messages`, `shops`, `items`,
  `letters`, `calendar`, `talk`, `buildings`, `villagers`, `language`, `containers`,
  `wearables` and `scenery` (any other key
  refused; acres are NOT supported and are refused; see "Mod items", the
  typed targets and "buildings.json and villagers.json" below; `buildings` and
  `villagers` arrived in API 1.2, `language` in API 1.3, `containers` and `wearables` in
  API 1.5: "containers.json" and "wearables.json" below, `scenery` in API 1.6:
  "scenery.json" below). Each value a
  non-empty path string that exists in the ZIP (`textures` names a folder that holds at
  least one file). `content.translations` was dropped before release and is refused
  like any other key the game does not read (`content-unknown`); a `content.messages`
  that names a folder is refused (`content-missing`).
- `language` names a folder, requires `scope: "client"` and may stand beside only
  `textures` and `textures_hd`.
- `shops` requires `scope: "world"`. A `calendar` file with a `board` notice requires
  `scope: "world"` (checked on the calendar file, see below). `letters` and `talk` are
  allowed in either scope. `buildings` and `villagers` require `scope: "world"`
  (`defs-need-world`) and a mod `id` of at most 40 bytes (`defs-mod-id`): every
  building kind and villager is saved by its key, `<mod id>:<name>`, at most 64
  bytes.
- `scripts`: optional; if present an object with `main` (path ending lowercase `.lua`,
  must exist) and `events` (non-empty array, no duplicates, each one of
  `villager_talked`, `day_started`, `item_picked_up`, `scene_entered`,
  `data_migrated`, `hour_changed`, `item_bought`, `item_sold`, `fish_caught`,
  `bug_caught`, `letter_read`, `villager_moved_in`, `visitor_arrived`,
  `command_finished`, `question_answered`, `timer_fired`, `villager_answered`,
  `button_pressed`, `button_released`, `player_acted`, `keeper_talked`,
  `keeper_answered`, `furniture_used`, `picker_changed`, `container_opened`,
  `container_closed`, `present_opened`: every event api.json lists;
  `data_migrated` needs a `data_version`). Unknown keys inside `scripts` refused.
  In all three layers an unknown `scripts.*` or `content.*` key refuses the
  WHOLE mod (the engine only said so, loaded the content and ran the
  script; it now sets the mod aside as for an unknown top-level key, and
  the engine's contract test judges those codes by `pc_mod_refused`, not by text).
- `permissions`: optional; if present a non-empty array, no duplicates,
  each one of `send_letter`, `give_item`, `show_line`, `ask`, `take_item`,
  `take_bells`, `save`, `set_weather`, `play_sound`, `set_shop_goods`, `set_shop_open`,
  `set_hat`, `set_shirt`, `react`, `hold_tool`, `set_back`, `open_container`, `sell`,
  `seat_player`, `set_camera`, `keeper_say`, `show_picker`, `set_look` and
  `close_building` (api.json `permissions` lists them), and the manifest must have `scripts`. Matched case-sensitively (`Permissions` is an
  unknown key, refused). The engine's mod loader does
  not check the shape (mods.js keeps a mod with a bad list out of index.json); the
  engine's script host grants only the known names and refuses every command a
  mod did not list.
- `exports`: optional; an object
  of at most 32 remote function names (remote.add's: `^[a-z0-9_]{1,32}$`), each
  mapped to a description of 1..120 characters with no control character (one
  line), and the manifest must have `scripts`. mods.js and Go refuse a mod that
  breaks it; the engine (`read_exports`) says a broken list in the
  mod log and ignores it. Declared, `remote.add` of a name it does not list is a
  script error, and a listed name the main chunk never offered is said in the
  mod log.
- `assets_original`: must be `true`.
- Unknown keys are REFUSED, in mod.json's top level and in each content
  file's top level (shops, items, letters, calendar, talk; NOT messages, whose
  keys are the lines), and in each shop block, good, `when`, letter, calendar day and
  talk pool, and in a calendar day's `date` (`month`, `day`, `week`,
  `weekday`; said as `calendar: day 1: date: unknown key "yaer"`. mods.js and Go
  refuse it. The engine reads the date keys it knows and does not look for
  another, so it does not check this one). The message is identical in mods.js, Go and the engine:
  `<file>: unknown key "<key>"` plus ` (did you mean "<known>"?)` when one is
  close, e.g. `mod.json: unknown key "permisions" (did you mean "permissions"?)`,
  `shops.json: unknown key "shop" (did you mean "shops"?)`,
  `shops.json: flower: unknown key "chanse"`. `<file>` is the path as the layer
  names files in its other errors. Code `unknown-key`. The closest key is the
  smallest Levenshtein distance over the known keys in spec order (the first
  wins a tie), suggested only at distance <= 2, or <= 3 for a key of 8 or more
  characters; a key equal after lowercasing A to Z (no other letter) is always
  suggested. Nested objects
  that refused unknown keys before keep their codes (`content-unknown`,
  `scripts-unknown-key`, item and setting entries).
- `$schema`: optional, the JSON Schema an editor checks the file against
  (`https://playaconline.com/schemas/mod.schema.json`). It is a known key that
  every layer skips; a contract case pins that. shops.json and the other data
  files may carry one too. A
  messages file may NOT: every key there is a line, and `$schema` is not a line key.

## mod.json: dependencies, data, settings
- `depends`, `optional_depends`, `conflicts`: optional objects of mod id
  -> version range, at most 16 each. Each key matches the id rule and is not the
  mod's own id; one id may be in only ONE of the three. A range is `*` (any), or 1 to 4 comparators split by ONE space, each
  an optional `>=`, `<=`, `>`, `<`, `=` and an `x.y.z` version (no op means `=`),
  at most 64 bytes. `^` and `~` are not ranges.
- `data_version`: optional whole number 1..1000000, the version of the data the
  mod's scripts keep. `scripts.events` may list `data_migrated`, and then needs it.
- `settings`: optional list of at most 16 objects. Each: `name`
  `^[a-z][a-z0-9_]{0,31}$`, unique; `type` `bool` | `number` | `choice` | `text`;
  `label` trimmed 1..60 code points; optional `description` at most 200 code
  points. Neither holds a character a reader cannot see (in mods.js,
  the registry and `playac-mod check`): a control
  character (a description may break lines with LF), U+2028, U+2029, any
  format character (Unicode Cf: text-direction controls and marks, zero width
  space and joiners, word joiner, soft hyphen, a byte order mark inside), or a
  blank filler (U+115F, U+1160, U+3164, U+FFA0, U+2800). The label's words:
  `"label" must be 1 to 60 characters on one line, with no invisible,
  text-direction or control character`. And per type (no other keys):
  - `bool`: `default` true or false.
  - `number`: `min`, `max`, `default` whole numbers within -1e9..1e9, `min < max`,
    `min <= default <= max`.
  - `choice`: `choices` 2..16 different strings, each 1..40 code points with no
    control character; `default` one of them.
  - `text`: `max_length` whole 1..200; `default` a string of at most that many
    code points with no control character (one line).
  - any type: optional `scope`, `"world"` (the default) or `"client"`.
    See "A setting's scope" below.
- `content.messages`: ONE `.json` file. A path that names a folder
  is refused (`content-missing`). Its rules are under "The messages file" below.

## Letters a mod mailed
- `letter_read`'s `letter` is found by what the save holds of a letter the
  engine mailed: its words (body and sign-off), the sender name in the
  mailbox list and the paper, and only when the game stamped the letter itself
  (`mMl_NAME_TYPE_MUSEUM`, which every mod letter gets; a letter a resident
  wrote by hand carries their own id and is never named). The remaining limit:
  two letters with the same words, sender and paper are one to the match (the
  first in load order), whichever mod mailed it, and a letter mailed before its
  mod changed any of the three stops being named.

## Settings values
The player's values live on the installed row (mods.js `row.settings`, only the
ones that differ from the default) and change only through `setSetting`, which
refuses a value the declaration does not allow. At boot every declared setting's
EFFECTIVE value (the stored one when still allowed, else the default) goes to
the engine in index.json (`mods[].settings`); C hands a script booleans, whole
numbers and one-line texts (at most 800 bytes) and reports anything else.

## Load order and dependencies
Enabled mods load in the player's order, moved only as far as dependencies
need (dependencies first; of the mods whose dependencies are placed, the
earliest in the player's order goes next). A mod is not loaded, with the reason
on its Mods tab row, when: a mod it depends on is not installed, is off, is
outside the range, or itself does not load; it is in a dependency cycle; or it
declares a conflict with a mod that loads in a matching version (the DECLARING
mod stays off; a conflict with a mod that does not load itself, say for its own
conflict, switches nothing off; in a conflict cycle the earliest declaring mod
in the player's order stays off). The 32-mod and size caps apply to that order, and a mod whose
dependency the caps or a failed unpack left out does not load either. The
modset hash uses the resolved order. The engine checks `depends` again at
start (defence in depth): a mod whose dependency is not listed before
it in index.json, did not load itself, or is outside the range is not loaded
at all (no content, no script), with the reason on its row. `conflicts` is the
page's alone.

### Optional dependencies
`optional_depends` never stops a mod from loading. For each entry:
- PRESENT: the named mod is installed, on, loads (it is not skipped for its own
  reasons) and its version is inside the range. A present one is ordered like a
  needed one: it loads first.
- ABSENT: anything else, a version outside the range included. Nothing waits
  for it and the mod loads in the player's order.
- CYCLES. Needed edges are resolved first, as before: a cycle of needed edges
  refuses its mods. Then the order is built over the needed edges and the
  PRESENT optional ones. When every mod left waits for another, the cycle runs
  through an optional edge, and that edge gives way: the earliest mod in the
  player's order whose NEEDED dependencies are all placed goes next, before the
  optional dependencies it waited for. They load after it and are still present.
  mods.js `resolveLoad` reports `optional[mod][dep]` as `present`, `absent`,
  `range` or `late` (present, but placed after). A dependency that is in a
  cycle of needed edges never loads, so it is `absent`, never `late`.
- The engine keeps both lists per mod (it reads mod.json) and answers when
  asked, so a `late` dependency is present once it loaded:
  `remote.version(id)` returns the version, or `nil, message, code` with
  `dependency-absent` (not loaded, or no running script for a call),
  `dependency-version` (loaded, outside the range) or `dependency-undeclared`
  (not in `depends` or `optional_depends`). `remote.call` to an OPTIONAL
  dependency that is not present returns the same three and calls nothing; to
  any other mod it keeps its old meaning (an error when no such script runs).
- Visits: an optional dependency is a mod like any other. When it is a World mod
  that counts, it is in the modset and in the named list, and installing it
  changes what a visit compares.
- LENT ORDER. A visit's lent mods load in the HOST's order, as the
  list gives them. The order is part of the set (the hash is of it) and a
  visitor cannot work it out again: on the host it may come from the cycle rule
  through a mod that is not lent, a client mod say, which the visitor does not
  have. So `resolveLoad` treats the lent rows as PINNED: each waits for the
  lent row before it, an optional edge between two lent mods orders nothing
  (`present` when the host loads the dependency first, `late` when it does
  not), and the visitor's own mods are placed around them. Needed edges still
  bind. `lend` refuses (`visit-lend-wont-load`) a host list that has a mod
  before one it needs, and a set that cannot keep the host's order beside one
  of the visitor's own mods (a needed edge through it runs the other way): the
  message names that mod. A visitor's own mods are never blamed for an order
  the lent rows alone would give. The City's curated set is not pinned.

## A setting's scope
A setting is `world` (the default) or `client`.
- WORLD: part of the town. It is in the settings hash, its value is in the named
  list, and a visitor lent the mod runs the HOST's value.
- CLIENT: the player's own. Never hashed, never in a list, never sent. A lent
  mod runs the visitor's own value: the one set on their installed copy of that
  mod when they have it (and the mod still allows it), else the default.
  `lend` refuses a list entry that carries a client setting, and so does the
  accept (`LentSettingsProblem`): such a list is not the host's world settings.
- What a client setting may decide: only what its own player sees or hears. It
  may not decide what the town gets. ENFORCED per script run: `settings.get` of
  a client setting marks the run, and in a marked run a command that changes the
  town or what the player has (`send_letter`, `give_item`, `take_item`,
  `take_bells`, `set_weather`: api.json rule `settings_scope`, the engine's `changes_town`) is
  refused at once with `command-client-setting`. `show_line` and `ask` are not.
  `timer.after` is not either: a timer that shows its player a line later is a
  proper use of a client setting, and refusing it would take that away. A run is
  one event handler call (or the main chunk); the next starts clean.
- NOT enforced, the modder's to avoid: a client value kept in a variable, in
  `store` or in a timer's `data` and used in a later run, or handed to another
  mod through `remote.call`. Nothing fails loudly. The host's town gets what the HOST's
  value says, since only the town owner's game changes a town; a visitor's copy
  of the mod runs the VISITOR's value and can say something that does not match.
  `playac-mod check` warns when a script reads a client setting and also calls
  a town command anywhere.
- On a Just you mod the scope changes nothing a visit can see (the mod never
  counts); the per-run rule holds all the same.

## Per-town data
A script's `store` is per TOWN; `store.client` is per browser; `store.player`
is per town per player (below). The engine keeps one file per town, `/save/mods/towns/<key>.dat`,
`<key>` = land id (4 hex) `-` town name bytes (16 hex) from the save's
land_info. Format: `acmods-town 1\n`, then per mod `@<id> <data version> <byte
length>\n` and that many bytes of store lines. 8 KB per mod per town, at most 16
town files (the least recently written other town's file goes first). Never
inside the vanilla .gci: cloud saves and backups carry it (they hold all of
/save), and the shell's importer keeps every /save/mods file a bundle does not
carry. A town exported "with mod data" is an ACSV bundle of exactly the card_a
.gci and that town's file; import checks the key matches the .gci. On a visit
or in the City the store lives in memory only. `data_migrated` (`{ from, to }`)
runs once per town when the part's version differs from `data_version`, as the
town loads: the scene_entered seam binds the town (town_bind) even when
no mod handles `scene_entered`, so it runs before any other event in that town,
not at boot. A failure stops the script and leaves the version.
- Players: a town has up to 4 residents (PLAYER_NUM 4), each playing
  the same town from their own save slot. `game.player` is `{ name, id }`, `id`
  = `((slot + 1) << 16) | player_ID.player_id` (slot 0..3), stable for that
  resident in that town; on a visit it is the visitor's own number (slot taken
  as 4), never equal to a resident's. The game draws `player_id` from 253
  values and avoids only the residents who exist, so a new resident in a freed
  slot CAN have the deleted one's id (the contract said it could not).
  What keeps their data apart is the reset: `pc_mod_lua_resident_reset(slot)`
  drops every `store.player` entry of that slot in this town, from every mod's
  part of the town file (a mod not running now included) and from the running
  scripts' tables, when a resident is deleted (the player select room) and
  again before a new one is made in the slot. The room goes back to the mod's
  8 KB. A new resident never inherits. `store.player.get/set` is per mod, per town, per
  player, by `store`'s key and value rules, INSIDE the mod's town part and its
  8 KB (store.bytes): reserved entries `"\x01p<id decimal>\x01<key>"` in the
  town store table. `store.get/set` and `store.client.get/set` refuse a key that
  starts with a byte under 0x20 (`store.set: a key cannot start with a control
  character`), so a mod cannot reach the reserved entries; store_parse accepts
  reserved keys up to PC_MOD_STORE_KEY_MAX + 24 bytes. With no town,
  `store.player.get` answers nil and `set` raises as `store.set` does. With a
  town and no player, `get` answers nil and `set` raises `store.player.set: no
  player is in the game yet (game.player is nil): ...` (code
  `script-store-no-player`). On a
  visit: memory only, as `store`.
- rng: `rng` is seeded by (mod id, town, game day, n), n = how many
  numbers this mod has drawn in this town on this game day. The count is a
  reserved entry in the mod's town part (key `"\x01rng"`, value
  `<yyyymmdd>:<count>`), written once at the end of a run that drew numbers:
  the outermost run, for the script and for every library it called with
  `remote.call` (the callee's was written after every call, uncharged).
  A run that ends in an error or a budget stop writes it too, so a script
  cannot draw, act on the number and stop itself to draw it again. A
  new day resets it. So calls in a day differ and a reload cannot reroll (if the
  tab dies before the write the same numbers come again, never new ones). Away
  from home, for a lent mod and before a town loads it is memory only. A
  `remote.call` callee draws from ITS OWN count. `math.random` and
  `math.randomseed` raise `math.random is not available: use rng (seeded, so a
  reload cannot reroll)` (code `script-sandbox`).
- When a store is written (one statement for every doc): every
  `store.set` / `store.player.set` / `store.client.set` writes the mod's file in
  the save folder before it returns; the browser keeps the save folder in
  IndexedDB at the game's next save sync (a game save, and a mod-data upload at
  most every 15 minutes for the cloud). A tab closed before that sync loses the
  last sets. Daily command counts and the rng count are written the same way.
Removing a mod with "delete its data" lists it in index.json `wipe`: the engine
deletes its client store and its part of every town file before any script runs.

## shops.json
Every shop by its id, with one block shape: each field means the same on every
shop, and a field a shop does not have is left out by one rule.
- `{ "shops": { "<shop id>": BLOCK or [BLOCK, ...] } }`. `shops` is an object of
  1 or more keys (`shops-file`: `"shops" must be an object of shop ids`). A mod
  changes a shop with one key, so a shop cannot be listed twice.
- A key is a shop id from the shop table (api.json `files.shops.shop_table`, the
  one table; the schema and every layer's checks are generated from it). Any other
  key is refused (`shop-id`), with "did you mean" when one is close: page
  `shops: there is no shop "flowr" (did you mean "flower"?): the shops are nook,
  flower, redd, saharah, fireworks, able, barber, dream, katrina`.

  | id | words | fields | goods |
  |---|---|---|---|
  | `nook` | Nook's store | `when`, `open`, `own_goods`, `goods`, `price_percent`, `buy_back_percent` | 1..16 (nook.stock) |
  | `flower` | the flower shop | `when`, `open`, `own_goods`, `goods`, `price_percent`, `name`, `lines` (`greeting`, `stock`) | 1..6 (shops.stock) |
  | `redd` | Crazy Redd's tent | `when`, `own_goods`, `goods`, `price_percent` | 1..6 (visitors.stock) |
  | `saharah` | Saharah | `when`, `own_goods`, `goods`, `price_percent` | 1..6 (visitors.stock) |
  | `fireworks` | the fireworks stall | `when`, `own_goods`, `goods`, `price_percent` | 1..6 (visitors.stock) |
  | `able` | Able Sisters | `when`, `services` (`design`) | |
  | `barber` | the barber shop | `when`, `open`, `services` (`haircut`) | |
  | `dream` | the Dream Suite | `when`, `services` (`dream`) | |
  | `katrina` | Katrina's tent | `when`, `services` (`fortune`) | |

  The table is read from the game itself: a shop has a field exactly where the
  game's code honours it.
- A value is one BLOCK (an object, `shop-not-object`) or a list of 1..8 BLOCKs
  (shops.blocks, `shop-blocks`).
- BLOCK keys, in this order: `when`, `open`, `own_goods`, `goods`,
  `price_percent`, `buy_back_percent`, `services`, `name`, `lines`. Unknown keys are
  refused as everywhere (`unknown_keys`). A block needs at least one key besides
  `when` (`shop-block-empty`).
- A known key the shop does not have (not in its row's fields) is NOT refused
  (rule `shop_fields`): the page and the registry accept it, the engine leaves
  that key out, the rest of the block applies, and the mod's row says so
  (`shop-field-ignored`): game `shops: Nook's store has no "name", so it is left
  out`. Nook's store and Able Sisters have no lines: their keepers speak only the
  disc's own words.
- `when` (optional object, 1 or more keys): the block applies only while ALL of
  its keys hold. Absent: always. Unknown keys refused (`unknown_keys`); any bad
  value `shop-when`, a bad hours shape `shop-hours`.
  - `hours`: `{ "from": "HH:MM", "to": "HH:MM" }`, strict two-digit 00..23 /
    00..59, nothing trailing. from == to refused (`shop-hours-same`). `to` may be
    past midnight (from 15:00, to 01:00). Holds while from <= now < to, wrapping.
  - `time`: `"morning"` (5-12), `"day"` (12-17), `"evening"` (17-24), `"night"`
    (0-5), as talk pools.
  - `season`: `"spring"`, `"summer"`, `"fall"`, `"winter"`, as talk pools.
  - `weather`: `"clear"`, `"rain"`, `"snow"`, as talk pools (blossom and leaves
    are clear).
  - `weekday`: a list of 1..7 distinct of `"monday"` .. `"sunday"`.
  - `month`: a list of 1..12 distinct whole numbers 1..12.
  - `setting`: the name of one of this mod's own settings of type bool with scope
    world (the default scope). Holds while it is on. Anything else is refused
    (`shop-when-setting`).
- `open` (boolean, `shop-flag`): `true`, the shop is open while the block
  applies, also when its own hours have it shut; `false`, it is shut while the
  block applies. Absent: the shop's own hours. Where `true` cannot open a shop is
  the row's `opens`: the flower shop opens through its 02:00-07:00 shut, except
  while its keeper is out on her Sunday turnip round; Nook's when shut for the
  night (after closing, before 6:00), as when he is knocked awake, but not in the
  hour before its morning opening, on a renovation day or in a sale's hours.
- `own_goods` (boolean, default true, `shop-flag`): `true`, per kind the applying
  blocks list, their goods in at most half (rounded up) of the spots of that
  kind; the shop's own goods keep the rest, and a good the shop keeps in another
  spot is not doubled. `false`: the goods of the applying blocks are the shop's
  WHOLE stock: each spot of a kind they list holds one of their goods, every other
  spot is bare (at Nook's the rare spot and the plant spots too). A kind the shop
  has no spot for that day is left alone. More goods of a kind than spots: the
  date, the town and the shop pick which, a new set each day. The flower shop's
  six bench spots are one kind, so `true` takes at most three.
- `goods`: an array of 1 to the row's goods limit (`shop-stock`), entries
  `{ "item": "0x" + exactly 4 hex digits (string), "price": optional integer
  1..99999 (shops.price_max), "when": optional }`. No item twice in a block
  (`shop-item-twice`, compared as numbers, so `"0x10aa"` = `"0x10AA"`). A good's
  `when` adds to its block's.
- `price_percent` (1..1000, shops.percent_max, `shop-percent`): while the block
  applies the shop asks this percent of its own price for every good with no
  price of its own. 100 is the game's. Never below the buy-back.
- `buy_back_percent` (1..1000, `shop-percent`): Nook pays this percent of what he
  would pay, never more than he would charge for the item at that moment. Not
  turnips.
- `services` (object, 1 or more keys): a service name from the row to Bells,
  1..99999. A name the shop does not have is refused (`shop-service`), listing
  the shop's own.
- `name` (string, 1..40 code points, shops.name_chars) on ONE line (no `\n`: the
  engine would drop the whole shop over a line break, so every layer refuses it,
  `shop-name`). The shop's name where the game shows it: the flower shop's door
  sign while shut, followed by the hours of the first block with `"open": true`
  and `when.hours`, or the shop's own 7:00 AM to 2:00 AM.
- `lines` (object, 1 or more keys): a slot from the row to one line or a list of
  1..8 lines (shops.lines); each 1..160 characters (shops.line_chars), at most 3
  newlines (shops.line_newlines, `shop-text`). A slot the shop does not have is
  refused (`shop-line-slot`), listing its slots. One line of a list is picked
  each time the keeper says it. The flower shop: `greeting`, the keeper's hello
  before her menu; `stock`, her answer to "What's in stock?".
- A piece of furniture the game has no model for (it draws a placeholder sign
  that says "dummy", such as the kadomatsu 0x1220) is refused as a good at every
  shop, by every layer (`shop-item-no-model`). The list is read from the game's
  own furniture table.
- Only C knows the item tables: C refuses items with no shelf model, money bags,
  turnips, tickets, fossils, reserve/dummy ids (0xF000-0xFFFF band), and any
  non ITEM1/FTR name type, reporting the error on the Mods tab (`shop-item-refused`,
  naming the shop). At Nook's a good also needs a spot of its kind: furniture,
  stationery and diaries, clothing, carpets, wallpaper, tools, umbrellas,
  paint, saplings, flower bags (fruit and the signboard have none); a good of a
  kind the shop goods table draws (all but furniture, umbrellas, paint and
  diaries) needs a shelf model there too. C clamps a mod price up to at least the
  game's own buy-back (sell-to-Nook) price for that item.
- Lua: `set_shop_goods(shop, goods)` (goods: a list of `{ item = <int | "0x...." |
  "author.mod:thing">, price = <int?> }`, 1 to the shop's goods limit, or
  `{ goods = <list>, own_goods = false }`, or nil to clear) and
  `set_shop_open(shop, on)` (true, false, or nil to clear). Permissions
  `set_shop_goods`, `set_shop_open`; scope world (as `set_weather`). Each adds one block after the
  mod's JSON blocks for that shop, from the next frame until the game day changes
  (or a restart). Refused (`nil, message, code`) when the shop is not in the
  table, does not have the field, or a mod later in load order has the shop.
- Lua: `react(name)`, permission `react` (api 2), any scope: one of the reactions bar's
  nine (`hooray`, `dance`, `hug`, `thanks`, `ouch`, `trip`, `spin`, `hide`,
  `pose`) on the player's own character, through the bar's own request (no
  write to the actor). Set at the call: `true`, or `nil, message, code`:
  `command-args` (not one of the nine), `command-minute-cap`
  (`commands.reacts_per_minute` per mod per game-clock minute; refused calls do
  not count), `command-busy` (the player is not free: the same gate as the
  queue, which also holds during an action just started and a reaction
  playing), `command-cannot-react` (the game refused: only from standing,
  walking or running). Allowed on a visit and in The City; in visit_scope.
- Lua: `hold_tool(tool)`, permission `hold_tool` (api 3), any scope: `tool` is
  `axe`, `net`, `rod`, `shovel`, `umbrella` or nil. The pocket menu's own change:
  the equipment and the first NORMAL pocket slot of that kind trade places (nil:
  the first empty slot), and the player actor's own item change loads it. Set at
  the call: `true`, or `nil, message, code`: `command-args` (another word),
  `command-busy` (not free, or not standing, walking or running, or the pockets
  could not open now), `command-indoors` (the scene keeps tools in the pockets),
  `command-not-held` (no such tool in the pockets), `command-no-room` (nil with
  full pockets). Refused in The City (`command-city`), allowed on a visit (the
  pockets are the visitor's own); in visit_scope. A lent mod is refused at home,
  at the call (`command-lent-home`). `game.pockets()` entries add `tool` (api 3),
  the word `game.player().tool` uses, nil for a wrapped present or an errand's
  item, which `hold_tool` never takes.
- Lua: `set_back(look, design)`, permission `set_back` (api 1.5), any scope: `look`
  is `saharah_pack` or nil (off), `design` is a whole number 1 to 8 (the player's
  own designs, in the shop's order) or nil (the leather). The shape is drawn from
  the player's disc, so a mod ships no model. Every rule of `set_hat` holds: set at
  the call, the later mod in load order wins, kept by player and home town, nothing
  saved. Returns `true`, or `nil, message, code`:
  `command-args` (another look or design, no player yet), `command-permission`.
  Allowed on a visit and in The City; in visit_scope. Who sees it: "Shared looks"
  below.
- Player: `game.player` adds `x, y, z` (world units), `angle` (degrees, 0
  south, 90 east), `acre { x, z }` (town only), `scene` (scenes.json name),
  `tool` (axe, net, rod, shovel, umbrella or nil) and `state` (standing,
  walking, running, sitting, lying, wading, busy), each nil while the scene
  is being built. `player_acted { action, item?, reaction? }` (api 2) fires from the one
  line the player actor's action changes, the local player only, for an
  allowlist of actions (api.json lists them); never walk, run or wait.

## The hat
- Lua: `set_hat(picture)` puts a picture from the mod's own files on the hat of
  the player playing now; `set_hat(nil)` takes it off. Permission `set_hat`
  (api 2); any scope. Set at the call (no queue, no daily cap, no `command_finished`), from
  the next frame. `picture` is a path inside the mod (the ZIP path rules) of a
  PNG of exactly 32 x 32 pixels, every pixel opaque, at most 16 colours: an
  Able Sisters design's size. Refused `command-args` for a path that breaks the
  rules or no player loaded, `command-picture` for a file that is missing or not
  such a PNG (more than 64 KB, another size, more colours, a see-through pixel).
- The picture becomes the hat's 32x32 CI4 texture and 16 colour palette, the
  same pair a design on the hat binds. A mod's hat beats a design, which beats
  the shirt. Between mods the one later in load order wins.
- The hat belongs to the player who set it, by their own identity and home town
  (the save's player id, name and home town), never the town loaded: a hat set
  at home stays on for a visit and in The City. Only their own screen draws it:
  no other player sees it, and nothing is saved. A script keeps the pick in
  `store.player` and sets it again from `scene_entered`; away from home
  `store.player` starts empty, so a nil there is no reason to take it off. It
  is gone when the game restarts. A developer-mode reload of the same mod keeps
  it; a different mod taking the slot drops it.

## The shirt
- Lua: `set_shirt(picture)` puts a picture from the mod's own files on the
  shirt of the player playing now; `set_shirt(nil)` takes it off. Permission
  `set_shirt` (api 2); any scope. Every rule of `set_hat` holds: set at the call,
  the same picture rules and refusals (`command-args`, `command-picture`), later
  in load order wins, the player who set it wherever they go, nothing saved.
- The picture becomes the shirt's 32x32 CI4 texture and 16 colour palette, the
  pair a design worn as clothing binds, so it wraps the body and sleeves the way
  a design does. It beats the clothes the player wears: a change of clothes
  changes what is underneath, and the save keeps the real clothes.
- The hat matches the shirt the player draws: with no design and no mod hat on
  it, the hat wears the shirt picture too.

## Shared looks (API 1.5)
A look follows its mod's scope, with no opt-in. A `client` mod's hat, shirt or
pack is drawn only on its own player's screen. A `world` mod's is drawn too by the
other players (a visit, The City) who run that mod; a player without it draws the
game's own look. The look never makes a mod count for visits (visit_scope).
- The pack: the sender's game tells the others the mod, the look and the design
  slot (the design travels as the player's own designs do). A receiver draws it when
  it runs that mod as `world`, any version (the shape is the game's own), in the
  design unless it hides that player's designs ("Show designs from").
- Hats and shirts: `content.wearables` names a path to a JSON file
  `{ "wearables": { "<name>": "<path>" } }`, 1 to `wearables.max` (16) entries, each
  name `^[a-z0-9_]{1,32}$` (`wearables.name_bytes`), each value the path of a PNG in
  the mod that `set_hat` takes (32 x 32, opaque, at most 16 colours; the hat's
  picture rules and refusals). No other key. Either scope; read once at start
  (dev_reload_restart). When `set_hat` or `set_shirt` puts on a picture by a path the
  file names, the others are told the mod, the name and the sender's content sha,
  never the picture or its path. A receiver draws it only from its own copy of a
  mod with the SAME content sha (a reviewed registry version matches itself, a
  sideloaded copy only an identical file) that it runs as `world`, through the same
  picture loader as `set_hat`. Anything else, a `client` mod's picture and a path
  the file does not name stay on the sender's screen. Nothing is saved.

## scenery.json (API 1.6)
The mod's own meshes in place of the game's models, or after them, and a depth
for the game's own furniture and rooms. Pictures only: nothing in the save, no
collision, either scope, and each player draws only their own mods' models.
- `content.scenery`: a path to a JSON file with any of `replace`, `add` and
  `thicken`, one at least. No other key.
- `replace`: 1 to `scenery.replace_max` (1024) `{ "model", "mesh" }`. `model` is
  one of the game's names in the `model` enum of `scenery.schema.json`, once in a
  mod; `mesh` an `.acm` of the mod, drawn in the space of the model it replaces.
- `add`: 1 to 256 `{ "after", "mesh" }`. `after` is a building or house
  (`aBLD3D_SHOP1`), an acre (`grd_s_t_st1_1_model`) or a room
  (`rom_myhome1_wall_model`) from the `after` enum, once in a mod. A room's mesh
  is drawn only with a `ceiling` for that room.
- `thicken`: 1 to `scenery.thicken_max` (1024) `{ "model", "parts" }`, `parts` 1 to
  `scenery.parts_max` (32), each with `faces`, 1 to `scenery.faces_max` (256)
  triangle numbers of 0 to 1023, and one kind: a depth (`depth`, `slices`,
  `sides`), a turn (`turn` 90, 180 or 270, `at`, `door`) or a ceiling (`ceiling`,
  `color`, `light`). The game makes the geometry from the player's own disc.
- An entry of `thicken` makes at most `scenery.made_max` (6000) faces, and a mod's
  entries `scenery.made_mod_max` (65536) together (`scenery-made`). A depth makes
  its faces once a slice; a turn once, or `scenery.door_faces` (8) times with a
  `door`; a ceiling is `scenery.ceiling_faces` (136). Sides are not counted.
- A mesh a scenery file names is static with no blend material, and a replacing
  one's materials are all the game's (`extras.acm.retail`) or none of them
  (`scenery-mesh`). An added one never uses the game's (`scenery-add-mesh`). A
  building or villager model never does either (`def-model-retail`).
- A bad row is dropped and the rest of the mod loads. Two mods on one model: the
  later in load order wins.
- While any mod replaces a model, the leaves of the ground's bushes lie low.
- Read once at start (dev_reload_restart). Never in visit_scope_content.

## containers.json (API 1.5)
Storage a mod gives the player or puts in one of its furniture pieces, kept in
the HOME save (never a sidecar), opened in the game's own storage window.
- `content.containers`: a path to a JSON file `{ "containers": { "<name>": { ... } } }`,
  1 to `containers.per_mod` (4) entries. The name is `^[a-z0-9][a-z0-9-]{0,31}$`
  (`containers.name_chars`); the key `<mod id>:<name>` is what the save holds
  (rule `container_keys`). Renaming is removing one and adding another: the save keeps
  the old key's items, unused, until a mod with that key is back.
- Each container: `owner` `"player"` or `"piece"`, `slots` 1 to `containers.slots`
  (120, paged 15 at a time), `title` 1 to `containers.title_chars` (16) printable
  ASCII, and `open` (owner piece only) a non-empty array of `"placed"` and
  `"pocket"` without duplicates, both when left out. No other key. Either scope;
  never in visit_scope_content; read once at start (dev_reload_restart).
- What it takes: anything a pocket slot holds, a letter included, except a
  container, a piece of one or storage furniture. A wrapped present stays wrapped.
  Raising `slots` keeps what it holds; lowering it never cuts off a filled slot.
- Removing or switching off the mod keeps every entry untouched until it is back.
- The save holds at most 64 containers, 160 KB together. A save that holds them in
  a form this game cannot write (a newer game's, or one that did not read whole) is
  KEPT: nothing opens and nothing is changed.
- Lua: `open_container(name)`, permission `open_container`, any scope, queued (an
  id, or `nil, message, code` at the call): it waits until the player is free, then
  opens; `command_finished` `via = "opened"`, then `container_opened`, and
  `container_closed` when the window shuts. At the call: `command-permission`,
  `command-no-container` (not in the file, or an owner piece name),
  `command-not-home` (no town, or a trip that did not take the containers),
  `command-container-kept`, `command-in-use` (a window is open or an open waits). In
  `command_finished`: `command-container-full` (no room for a new one). Each
  player of the town has their own, made empty at the first open. It opens at home,
  on the home island, and on a visit, in The City and in a dream, where the
  player's own containers travel with them and come home with what they hold. It
  is in visit_scope: the storage is the player's own.
- Lua: `game.container(name)`, no permission: `{ owner, instance, slots, count,
  items }`, `items[slot] = { item, cond, mod_item, letter }` for filled slots only
  (`cond` `normal`, `present` or `quest`; a letter's slot has `item` 0 and
  `letter = true`, its `mod_item` the letter's present's). nil before the first open,
  for a name not in the file, and when the containers are not with the player. For a
  piece container: the piece open in the window, nil when none is. A script never
  moves an item in or out.
- Events `container_opened` and `container_closed { container, owner, instance }`:
  a player's to the mod that opened it, a piece's to every script of the piece's
  mod. `instance` is the container's number in the save, 0 for a player's container
  not yet written; a piece keeps its number wherever it goes.
- Pieces: an items.json item may name `"container"`, a container of the same file
  with owner `piece` (any other is refused). Each placed or carried piece of it has
  its own, made in memory at the open and written only when something went in;
  the last item out ends it. It follows the piece only through the game's own moves
  (room, pockets, ground, hand) and never re-binds to a lookalike. It opens from
  the piece (`open`), in the home town or its island only; no script opens it. A
  piece never goes into another container, and into storage furniture only empty.
- The lost and found: a full piece that leaves the player (sold, given, donated,
  mailed, taken by a mod) or whose place no longer holds it at a home save is
  spilled: its items stay in the save as the player's lost and found, opened only
  by the Porter at the station, and the player is told. A piece never travels: away
  from home a full piece cannot be put down; a host refuses a visitor's pickup of a
  `client` mod's full piece, and a `world` mod's full piece taken or moved on a
  visit spills to the host player's lost and found. A deleted player's containers go
  to the lost and found for any resident.

## Mod items
New furniture a mod names, piloted on house furniture. In the save a mod item is
its `base`, a real furniture id, so vanilla code, visitors without the mod, the
save scrub and the map editor all see an ordinary piece; a sidecar beside the save
(`/save/card_a/mod-items.json`, never inside the save bytes) says which pieces,
placed, carried, on the ground or in storage, are which mod item. Removing the mod leaves the plain base piece;
reinstalling restores the name.
- The sidecar is ONE save's: its `town` object carries `save`, the stamp of
  the save file it was written beside (the .gci header's time, new at every write,
  different in every backup). Read beside a save of the same town with another stamp
  (a backup put back, an older town file imported) NONE of it is used: the cells it
  names describe a town that save does not hold, and a plain piece of the same base
  standing in one would become the mod item. The next save writes the list that save
  really has. A file from before the stamp, and a save with no stamp yet (a new town),
  are taken as they are. A friend's town on a visit (card_b) is not held to a stamp.
  The cost: the backup's own mod pieces come back as plain base pieces, since only
  the newest sidecar is kept.
- `content.items`: a path to a JSON file `{ "items": [ ... ] }`, 1..64 entries.
- `id`: `^[a-z0-9][a-z0-9-]{0,31}$`, unique in the file. The item's full id is
  `<mod id>:<id>` (at most 114 characters).
- `name`: 1..16 characters (the game's item name box), each a letter, digit, space
  or one of `' . , ! & -`; starts with a letter or digit, does not end with a space.
- `base`: a STRING `"0x"` + 4 hex digits, a furniture id facing south: in
  0x1000..0x1FFC or 0x3000..0x33C4 and a multiple of 4. Only C knows the
  furniture tables: it refuses (on the Mods tab) a base with no model, a fossil, a
  gyroid, clothing, a mannequin or umbrella for a design, and a piece that turns
  into a pocket item (every umbrella, fish, bug, tool, balloon, fan, pinwheel and
  diary). The site's item list filters the pieces that can be a base.
- `price`: optional whole number 1..99999, what a shop asks when the good
  sets no price.
- `textures`: optional, a folder inside the mod (a trailing `/` is allowed)
  holding the item's own pictures: 1..16 files counting subfolders (api limit
  `items.texture_files`), each a `.png` or `.dds` named like a texture mod's
  file (`tex1_<w>x<h>_<texels>[_<palette>|_$]_<fmt>`, with an optional label
  in front: "Texture file names" above). The folder may not be
  `content.textures`, inside it, or hold it: there its files would be read as a
  texture mod's and change every copy of the base. mods.js and the registry
  refuse a mod that breaks any of these (`item-textures`, `item-textures-count`,
  `item-textures-name`, `item-textures-overlap`). The engine leaves out the
  item's pictures (the item still loads, with its base's look) for a path that is
  not a folder or overlaps `content.textures`, and when reading the folder
  leaves out the files past 16 and any misnamed file, each said on the mod's row.
- `icon` (API 1.6): optional, a PNG in the mod of 32 by 32 pixels with at most 16
  colors, all clear pixels counting as one, and a pixel under half opaque drawn
  clear. mods.js, the registry and the CLI refuse a path that is no file of the
  mod or not a `.png`, another size and a file over the size of a script's
  picture (`item-icon`); the engine also counts the colors, and an item whose
  icon it cannot use keeps the leaf, said on the mod's row. It is the item's
  picture in the pockets, in the hand that moves items, in storage and in a
  container's window. A wrapped present keeps the present's picture, and an
  item on the ground, on a shop's table and in the catalog the leaf.
- The pictures replace the base's textures on that item ALONE, matched by
  texels and palette as in a texture mod (an exact palette before a `$` file); a
  texture of the base with no picture keeps its own look, and a name the base
  never draws does nothing. Every other copy of the base, a texture mod's
  pictures for it included, keeps its look. Where an item draws them: a house
  room (by the sidecar's record), and on Nook's floor, every piece of a base he
  sells as that item (goods are known by base). On the flower shop's bench a
  furniture good is the furniture leaf, never the piece (the game never stands
  furniture on a shop table). Everywhere else it looks like the base: a piece
  outside (which keeps its name, see below), a plain base piece kept without the
  mod, the catalog and, without an `icon`, the pockets (leaf icons). A visitor draws the host's items with the
  visitor's own copy of the mod: a World mod always matches on a visit, and an
  item of a mod the visitor does not have is the plain base. Drawing only:
  nothing of the pictures is in the save or the sidecar.
- The pictures count toward the mod's PNG and DDS budgets and pass the image
  checks above (any picture in the ZIP, whatever its folder): an unchanged copy
  of a game texture is refused, a near one shown to the reviewer.
- No other key in an item.
- `renames` (mod.json): optional object of at most 64 entries,
  `"<old full id>": "<full id of an item in this mod's items.json>"`, needs
  `content.items`; a key is in this mod's own namespace too (`<this mod's id>:<old name>`)
  and may not equal its value. Each rename runs once per save
  (the sidecar records it).
- shops.json: a good's `item` may also be a full id of an item in the SAME
  mod's items.json (`shop-mod-item-unknown` otherwise), at `nook` and `flower`
  only: at any other shop the engine refuses it (`shop-item-refused`, "is a mod
  item, which only Nook's and the flower shop sell"). Two goods of one block may
  not share a base (`shop-furniture-shared`; a vanilla good's id is its base). A
  good with no price takes the item's price.
- The City never has mod items: the flower shop is off there and the engine
  neither names nor records mod items while the City lock is on.
- Where a mod item stays itself: a house room, the pockets (moved slot to slot
  too) and a letter, as its present (attached, kept, moved between the pockets,
  a mailbox and the post office, rewritten, taken out again). A letter is
  recognised by what it says, so two letters alike to the byte with the same
  base as present share one name. Outside in the player's own town too (dropped,
  placed, pushed, buried, and picked up or dug up again), and inside storage
  furniture (put in, taken out, and carried along when that furniture is picked
  up). The sidecar keeps at most 1024 pieces outside and in storage. Given or
  mailed to a villager it is the plain base piece.
- A trip away from home (The City, a friend's town, a dream) keeps it too
 : a mod item in the pockets or as a pocket letter's present is still
  itself when the player comes home, wherever it moved in the pockets. Away it
  is shown and sold as its base. Put down, sold, given or mailed away from home,
  it is the plain base piece from then on, and a piece bought or picked up away
  is never a mod item. When the game cannot tell what happened on the trip (a
  closed tab whose record does not match the pockets that came home), the
  player's carried mod items become their plain bases, never another mod item.
## shops.json: how each shop applies it
- Which blocks apply: inside the mod that has a shop, every block whose `when`
  holds at that moment (the game's own date, time of day and weather). Their
  goods apply together (a good in two blocks: the later block's price). For a
  single value (`open`, `own_goods`, a percent, a service, a line slot) the LAST
  applying block that sets it counts. `name`: the last applying block's, else the
  last block's with a name. A Lua block comes after the JSON ones.
- The flower shop: when its room is set out, its six bench spots take the
  applying blocks' goods by `own_goods` (`false`: the goods in order, spare spots
  bare; `true`: up to three of them, the day's own goods in the rest).
- Nook's, a block with no `when` on it or on any of its goods: when Nook's
  restocks for a new day (the first play on a day at or after 6:00 AM) the block
  is applied to the day's roll by `own_goods`, every store size alike (`false`
  leaves the kinds it does not list bare). Changes show from the next restock
  (the next day), not the day a mod is installed.
- Nook's, a block with a `when` (on it or on a good): the goods never enter the
  day's roll. While it holds the shop's list is built from the day's goods by
  `own_goods` into memory of its own (a spot already sold that day counts as its
  kind's) and never written to the save, so the day's stock is back as it was
  when it stops holding. Only goods (or `own_goods` false) from a block or good
  with a `when` make that list: a block of only `open`, prices or lines does not.
  With `own_goods` true, a good of the day's own bought inside it is sold in the
  day's list too, a mod good with no `when` included (it is in the day's roll).
  A good of the block's own bought inside it stays sold out until the game
  restarts; a restart sets the goods out again. A sale's goods beat the mod's.
- Nook's, the game's event days: no mod changes the kind of day. The grab bag
  sale's bags fill the spots of the kinds that day has none of, and Halloween's
  candy the flower spots, also with `own_goods` false; the raffle takes the whole
  shop on its day (the last of the month), whatever the mod. The kind of day is
  that of the day's roll, not the clock's: open after midnight, the shop is the
  day before's until Nook restocks at 6 AM. Grab bags and candy keep the game's
  price, whatever `price_percent` says.
- Price: the mod's price for a good it lists, raised to at least what any Nook
  pays back for it; no price is the shop's own, times `price_percent` when one
  applies. At Nook's only for goods bought off the floor (a catalog order pays
  retail). Inside a `when` only: the same good from the shop's own stock sells at
  its own price outside it.
- World content: off in the City (the game's own goods and prices there).
- Two mods, one shop (decided): for each shop id the LAST mod in load order with
  that key has the shop whole, all its blocks. Nothing is merged between mods,
  because (1) a good is known on the shelf by its game item id alone, so two
  mods' items on the same base furniture could not be told apart at the sale
  (whose item, whose price); (2) a shop's name, opening and lines are written for
  its own goods, and `"own_goods": false` means every spot; (3) the shelves are
  few, so a merge would cut each mod's goods by what else is installed, which its
  author cannot test. Two mods on different shops both apply. The engine says so
  on the EARLIER mod's row, once, naming the later mod (`shop-replaced`):
  `shops: a later mod changes the flower shop too, so this mod's change to it is
  not used: <id>` (with the row's words for every shop). mods.js and Go judge one
  mod at a time and cannot see it.

## letters.json
- `{ "letters": [ ... ] }`, 1..32 letters. Each: `id` `^[a-z0-9_.-]{1,48}$`, not used
  twice in the file; `header`, `body`, `footer` required; `sender`, `item`, `paper` optional.
- Letter text is PLAIN: printable ASCII (0x20..0x7E) only, no `{` or `}` except where
  `{player}` is allowed. The letter font has no other letters; `$ * ^ | \` show as `?`.
- `header`: 1..24 characters besides at most one `{player}` (where the player's name
  goes, the game's header_back_start), no line break.
- `body`: 1..192 characters on at most 6 lines (`\n` breaks a line). C additionally
  wraps it at the letter paper's width (192 px in the game's font, words kept whole)
  and refuses a body that then needs more than 6 lines.
- `footer`: 1..32 characters, no line break (the sign-off, "Tom Nook").
- `sender`: 1..8 characters, no line break: the name in the mailbox list,
  whose sender slot is 8 characters (PLAYER_NAME_LEN). Without it the list shows
  the footer's first 8 characters; the letter keeps the whole footer.
- `item`: `"0x"` + 4 hex, a present; C refuses money, turnips, tickets, grab bags,
  fossils and anything not a pocket item or furniture (no shelf model needed).
- `paper`: whole number 0..63, the stationery (default 0).
- A letter is only data: it is sent by the `send_letter` command (Phase 2), which
  names it `"<mod id>:<letter id>"` (or its bare id inside the same mod). Either
  scope. A refused letter is left out; the other letters load.

## calendar.json (`content.calendar`)
The word "event" means only a Lua event. The dated days file is the calendar;
an entry is a "day". The game's own festivals are "the game's festivals".
- `{ "days": [ ... ] }`, 1..16 days. Each: `id` (as letters, unique in the file),
  `date`, and optionally `board` and `letter`. A day with neither is a date
  that talk.json pools name (their `day`); a `talk` key is unknown
  (`unknown-key`): a day's villager lines are pools.
- `date`: `{ "month": 1..12, "day": 1..days in that month (Feb 29 allowed) }` or
  `{ "month", "week": 1..4 or "last", "weekday": 0 (Sunday)..6 }` (the Nth, or the
  last, weekday of the month). Not both forms.
- `board`: plain text as a letter `body` (1..192 characters, at most 6 lines, C checks
  it fits a board page). Posted on the town bulletin board on the day, once
  (a page already up today with the same words is not posted again), only in the
  player's OWN town, never as a visitor or in the City. Changes the town, so the mod
  needs `scope: "world"`; refused in a client mod by every layer.
- `letter`: the `id` of a letter in the SAME mod's letters.json (a key like
  any id; every layer refuses one the letters file does not hold, or a mod with no
  letters file). On the day the game mails it once per town: the first
  time the player is free in their OWN town (never as a visitor, never in the
  City), through the command queue with send_letter's rules (the mailbox, refused
  when it is full; counted against the mod's daily letter cap). No `permissions` and
  no script needed; no script is told, the mod log says what happened. Sent marks
  live in `/save/mods/<id>.fx` with the day's counts (`<day bits> <town seed>`
  after the counts), so a reload the same day sends nothing. Either scope. The
  mod log line is `calendar day <id>: letter ...`.
- `game.calendar_today`: the ids of the CALLING mod's calendar days whose
  date is the town's date, in file order; `{}` when none or no town.
- No decorations: the game's decorations belong to its own festivals' actors and
  schedule (m_event_schedule.c_inc, the festival map NPCs); there is no data seam for a
  mod to add one, so none is offered.

## talk.json
- `{ "pools": [ ... ] }`, 1..32 pools. Each: `lines` (1..32 lines; a line is a
  page, 1..160 characters with at most 3 newlines, UTF-8 allowed, or a list of
  1..8 such pages; the game wraps a page and starts each page of a list on a
  clean window), `place` (required, no default: `before`, `hello`, `topic`,
  `after`, `conversation`; missing `talk-no-place`, anything else
  `talk-place`), optionally
  `topics` (only with `topic`, else `talk-topics`: `"any"` or a list of 1..6
  different names from `small_talk`, `trade`, `letter`, `memory`, `hint`,
  `news`; default `small_talk`), and optionally ONE of `personality`
  (`normal`, `peppy`, `lazy`, `jock`, `cranky`, `snooty`) or `villager` (a
  name, 1..8 plain characters, matched ignoring case; or, since API 1.2, a mod
  villager's key `<mod id>:<name>`, matched exactly, by the key rule of
  villagers.json, else `talk-villager`); neither means every villager. Optionally kept to a moment, each the game's own: `season`
  (`spring` March..May, `summer` June..August, `fall` September..November,
  `winter` December..February), `time` (`morning` 5..12, `day` 12..17,
  `evening` 17..24, `night` 0..5, the hours of the talk code's own time
  kinds), `weather` (`clear`, `rain`, `snow`; cherry blossom and falling
  leaves are `clear`). Any other value is refused by every layer
  (`talk-when`). `day`: the id of a day in the SAME mod's calendar.json
  (`talk-day` otherwise, in every layer; a cross-file rule like a calendar
  day's `letter`). `chance`: whole number 1..100, in how many talks in 100
  the pool's line is said when it fits (default 100).
- The talk: a villager's ordinary talk is their hello (ends CONTINUE), then a
  menu (an errand answer, a chat answer such as "I'm bored!", never mind).
  The chat answer has the game pick a topic: small talk (plain chat, the time
  of day, the weather, the month; a happy villager's chat and weather-and-time
  too), a trade (a happy villager's gift offers too), a letter they got, a
  memory, a hint, news (a calendar event or a visitor). The first-job tips,
  the birthday question and "should I move?" are no kind: no line replaces
  them and no after line follows them.
- The places: `before` is a message chained in front of the hello (the hello
  and all after it play). `hello` replaces the hello only when the game picked
  the everyday greeting (a normal or happy villager's); a hello with news (a
  bug or fish collection, a bee sting, angry, sad, sleepy or annoyed, the
  unpopular player, thanks for a shirt, the harvest festival, a first meeting)
  is kept and the line is not said. It ends in CONTINUE like the hello, so the
  menu follows. `topic` replaces the picked topic when its kind is in
  `topics`; the line ends LAST, so the talk ends (a replaced trade does not
  happen). `after` is said when the topic's last message reaches its LAST: the
  game's own idling hold (`mMsg_Set_idling_req`) keeps the window, which goes
  on to the line. `conversation` is the whole talk: no hello, no menu, no
  topic. The menu itself is never a place (its answers are read by index).
- Which talks: the same ordinary talks a `villager_talked` handler gets (not a first
  meeting, an errand, delivery or contest going with the player, a villager moving
  out, the first-job errands, a pitfall or bee chase, an islander, Kamakura, summer
  camp). Topic and after only on a chat answer, and not while the player has not
  had all ten first-job tips (`mPr_CheckFirstJobHint`).
- Precedence, per talk: each place holds one line. Scripts first: every mod's
  `villager_talked` runs in load order and the first claim on a place takes it;
  a `conversation` claim needs every place free and stops the event. Then the
  data files fill each place no script took, at the hello (`conversation`,
  `before`, `hello`) and when the topic is picked (`topic`, `after`). A
  `conversation` pool is rolled first and only when no script claimed
  anything. The most specific pools of that place that FIT decide: those
  naming today's calendar `day` first (their villager, personality or
  everyone in that order), then this villager's, else this personality's,
  else everyone's, where a
  pool fits when the season, time, weather and day it names are the ones now
  (and, for `topic`, the picked kind is in its `topics`). Each fitting pool
  rolls its `chance` on this talk; the lines of those that pass, from every
  mod, are put together and one is picked, never the one this villager said
  last when another is there. When the most specific pools all roll no, that
  place stays the game's.
- A line that does not fit the message window's 1600-byte buffer is not said;
  the game's own part is, and the log says so.
- Nothing is saved: no record of who said what (the game keeps none for its own
  topics either). The last line a villager said is held in memory, for the no-repeat
  rule only.
- Client scope allowed (only the player hears it); runs in the City too.

## buildings.json and villagers.json (API 1.2)
Mod buildings and mod villagers. Every layer checks the same rules in the same
words (the page and the registry say the entry first, `buildings: salon: ...`;
the game says it last, `buildings: ...: salon`), each refusal with its code. A
whole file the page or the registry refuses is refused; the game leaves an
entry with a problem out and loads the rest, saying why on the mod's row.

Identity. A building kind is `<mod id>:<kind>`, a villager `<mod id>:<name>`.
The mod part is the mod's own `id` (one dot), at most 40 bytes; the local part
is `[a-z0-9-]`, 1..23 bytes, starting with a letter or digit (`building-kind`,
`villager-key`); so a key is ASCII
`^[a-z0-9][a-z0-9-]*\.[a-z0-9][a-z0-9-]*:[a-z0-9][a-z0-9-]*$`, at most 64 bytes.
The save holds the key. Renaming a kind or villager is removing it and adding
another: a town that holds the old key keeps it, unused, until the mod is back.

Slots. The game holds 32 building kinds and 17 mod villagers across every
enabled mod, given out in load order. A file may name up to 32 kinds or 17
villagers (`buildings-file`, `villagers-file`); one past the game's slots is
left out with `buildings-too-many` / `villagers-too-many` on its row (the game
alone: only it sees every mod).

Files an entry names (every layer): a path inside the mod (`def-file-missing`
for a path that breaks the ZIP path rules or names nothing), ending `.png` for
a picture and `.acm` for a model (`def-file-type`), and a picture of exactly its
size, read from the PNG's IHDR (`def-png-size`, also for a file that is not a
PNG or one no layer can decode). The sizes: a shell palette 16x2 (row 0 summer,
row 1 winter), a sign 64x64, a map icon 16x16, a wall 64x128 (the upper half
first), a floor 128x128, a villager body 64x32, an eye or mouth 32x16. A sign,
wall and floor are decoded and use at most 16 colours, every fully see-through
pixel counting as one (the transparent one): the game uses a picture's colours
as its palette as they are. A map icon is grey, every visible pixel with
r = g = b (`def-png-colors`). 16-bit samples count by their high byte.

Items are `"0x"` and 4 hex digits as a string (`building-item`,
`villager-item`). Only the game knows the item tables: it also refuses one it
will not place (money, tickets, fossils and the rest of the shops' list), in
the same code.

`buildings.json`: `{ "buildings": { "<kind>": { ... } } }`, 1..32 kinds, each an
object (`building-not-object`) of:
- `name` (required): 1..24 characters on one line (`building-name`).
- `body` (required, `building-body`): exactly one of
  `{ "shell": "tailor", "palette"?, "sign"? }` (the tailor's shell; its footprint
  is the shell's own, 12 tiles plus the doorstep) or
  `{ "model": "<.acm>", "collision": { "cells", "door" } }`. `palette` and
  `sign` go only with a shell, `collision` only with a model.
  `collision.cells`: 1..15 tiles `[dx, dz]`, each -4..4 from the anchor, each
  once, `[0, 0]` among them. `collision.door`: `{ dx, dz, facing }`, dx and dz
  -4..4, facing `south` (`west`, `north` and `east` are refused,
  `building-door-facing`: the game opens a model's door only on its south
  side): not one of the cells, and the tile north of it is one
  (`building-collision`). The
  game runs the acre checks it runs for its own buildings at placement.
- `layouts` (required): 1..8, each `{ name, ground, anchor, decor? }`
  (`building-layouts`): `name` as a key's local part, unique in the kind;
  `ground` `plain` (the acre's own grass), `paved` (the museum acre's ground,
  its cobble pad under the door) or `flat` (a level acre with a paved yard,
  clearing the acre when placed); `anchor` (required) one tile `[x, z]` of the
  acre, 0..15, where the building stands: a town keeps only the layout's
  index, so a layout is one spot, and other spots are other layouts;
  `decor` 1..16
  `{ item, dx, dz }`, dx and dz -4..4. The save holds a layout by its index:
  add new ones at the end.
- `hours`: `{ open 0..23, close 1..24 and after open, closed_days }`, each
  optional, `closed_days` up to 6 different weekday names `sunday`..`saturday`
  (`building-hours`). Absent: always open.
- `keeper`: `{ npc, cloth?, x, z }` (`building-keeper`): `npc` is `joan` or a
  villager's name from the villagers list, any case; `cloth` an item, only for
  a villager; `x`, `z` 0..640 in the room (40 a tile).
- `interior` (required, an object, `building-interior`): `room` (an `.acm`),
  `floor`, `wall` (PNGs, sizes above), `furniture` 1..32 `{ item, x, z, dir? }` with x and z
  0..15 and dir 0..3, `bgm` `shop` | `house` | `quiet`, `light` `warm` | `day` |
  `dim`.
- `pole`: an item planted by the door once.
- `map`: `{ label?, icon? }` (`building-map`), the label 1..16 characters on one
  line (`building-name`).
- `lines`: a messages key prefix (`[a-z0-9_.-]{1,48}`); the mod needs
  `content.messages` (`building-lines`). `<lines>.greeting` is what the keeper
  says when no script takes the talk.
- The sign is drawn upright: rows 0..30 the board, rows 32..59 of columns
  0..29 the shingle; fully see-through pixels stay clear.
- `handbill`: `{ open?, letter? }`, at least one, each 1..192 characters
  (`building-handbill`).
There is no `behaviour` field: what a keeper does is the mod's script. The
Dream Suite is the game's own building and is not offered to mods.

`villagers.json`: `{ "villagers": { "<name>": { ... } } }`, 1..17 villagers,
each an object (`villager-not-object`) of:
- `name` 1..8 and `catchphrase` 1..10 characters on one line, both required
  (`villager-name`).
- `species` (required): one of the game's 32 (`villager-species`).
- `personality` (required): `normal`, `peppy`, `lazy`, `jock`, `cranky`,
  `snooty` (`villager-personality`).
- `voice_of`: a villager from the villagers list, any case, of ANY species,
  whose voice this one speaks with (`villager-voice`); absent: the base's. There
  is no `voice` (`unknown-key`): the game's voices are one per villager, not a
  pitch.
- `base` (required): a villager from the villagers list, any case, of the SAME
  species (`villager-base`). The save holds the base in this villager's place,
  so a player without the mod, or a GameCube, meets the base villager.
- `look` (required, `villager-look`): exactly one of
  `{ "textures": { body?, eyes?, mouths? } }` (at least one; `eyes` 1..8,
  `mouths` 1..6 PNGs; a frame past the list uses its first) or
  `{ "model": "<.acm>" }` (rigged to the species' skeleton).
- `house`: `{ wall?, floor?, furniture? }`, furniture 1..16 items
  (`villager-house`); `wall` a wallpaper `0x2700`..`0x2742`, `floor` a carpet
  `0x2600`..`0x2642` (`villager-item`, every layer).
- `clothes` a shirt `0x2400`..`0x24FE`, `umbrella` an umbrella
  `0x2204`..`0x222B` (`villager-item`, every layer). `moves_in`: true (default) or false
  (`villager-moves-in`).
Talk pools find a mod villager by its name, as they find any villager, or by
its key (`"villager": "bean.pepper-town:pepper"`), which no other villager
shares.

Both files: `$schema` is a known key; any other unknown key is refused with the
closest known key, as everywhere. Both count for visits (Visit scope) and need
a restart in developer mode.

## Texts show as written
- Every text a mod has shows as written: the messages file, letters.json,
  calendar.json, talk.json, shop and item names, settings and the mod's own
  name and description. Letters and board notices are plain ASCII (the letter
  font).

## The messages file
- One file, named by `content.messages`. The kits and examples call it
  `messages.json` and keep it at the top of the mod. Any `.json` path works.
- An object of string -> string. Keys `^[a-z0-9_.-]{1,48}$`. At most 256 keys per messages file.
  Values 1..400 bytes. Lines wrap by pixel width,
  not by a character count: 180 px of the game's font to a line (about 24
  letters; `PCMW_LINE_PX` in the engine), 4 lines a page.

## Visit scope: which mods a visitor must render
- A `client` mod never counts. A `world` mod COUNTS (is in the modset below)
  unless all it can do is make vanilla state or show its own player something:
  - its `content` has no `textures`, no `shops`, no `items`, no `buildings` and
    no `villagers` (a visitor walks into the host's buildings and meets its
    villagers; a world mod's
    items must look the same to a visitor; a client mod's are vanilla bases to
    one), and
  - `permissions` (the Phase 2 command list) is absent, or an array whose every
    entry is one of `send_letter`, `give_item`, `show_line`, `ask`, `take_item`,
    `take_bells`, `save`, `set_weather`, `play_sound` (a letter or item is vanilla save state,
    a line or a question is read only by its player and the answer goes back to
    the mod; a take and a save are refused on a visit and in The City, so a
    visitor never meets one; the weather is the game's own, which a visitor's
    game takes from the host's with or without the mod; a sound is heard only
    by its own player). api.json `visit_scope` lists the same nine; the drift test holds
    mods.js `VANILLA_OUTPUT_COMMANDS` and Go `VanillaOutputCommands` to it.
  - So a world mod with ONLY `messages`, `letters`, `calendar` or `talk` content
    and such commands does not count, and one with `textures`, `shops`,
    `items`, `buildings` or `villagers` always does.
- Anything else counts: a `permissions` value that is not an array of strings,
  or any command not in that list (a command this rule has not judged yet blocks
  visits until it is added here). Host-only commands are the command layer's
  rule, not this one: a mod that changes the town only on its owner's game still
  produces vanilla state for the visitor.
- mods.js `countsForVisits`, Go `CountsForVisits`;
  cases.json cases may carry `"visits": true|false` (an accepted mod that does,
  or does not, count) and every layer that computes a modset checks it.

## Modset hash (what a friend visit compares)
- Lines, one per ENABLED mod that COUNTS (Visit scope above), in LOAD ORDER
  (not sorted): `<id>@<version>#<contentsha>`, and for a mod that declares
  settings `<id>@<version>#<contentsha>+<settingssha>`: `<settingssha>` =
  sha256 hex of one `name=value\n` line per declared setting, sorted by name (byte
  order), value its EFFECTIVE value: `true`/`false`, a whole number in decimal
  (`-5`), or the text itself. A mod without settings keeps the plain line. Only
  WORLD settings are in the hash ("A setting's scope" below): a setting
  whose `scope` is `client` is left out, a mod with only client settings keeps the
  plain line, and a mod with no client setting hashes as it did before scopes.
  mods.js `modsetHash`/`settingsSha`, Go `ModsetHash`
  the contract cases' `modset-cases.json` pin both.
- `<contentsha>` = sha256 hex of the UTF-8 text made of one line per mod file after
  normalisation (junk dropped, top folder stripped), sorted by path (byte order):
  `<sha256 hex of file bytes> <path>\n`. So the same mod hashes the same whether it
  came from the author's ZIP or the registry's rebuilt ZIP.
- Modset = sha256 hex of the lines joined with `\n`. `""` when there are none.
- The content hash is what NAMES a mod across copies: the registry stores
  it per version (`mods.content_sha`), its denylist and `POST /api/mods/status`
  match on it, and mods.js stores it on every installed row (`contentSha`). The
  ZIP sha256 differs between the author's ZIP and the registry's rebuilt one, so
  it never identifies a mod. Go's copy is pinned to
  mods.js by a shared known value.
- `""` against a non-empty hash is a MISMATCH (refused). Only `""` vs `""` or equal
  hashes match.
- Only the first 32 enabled mods load (C cap); mods.js refuses to enable a 33rd.
  When index.json lists more anyway, the engine reports each mod past the cap on its
  OWN row (`only the first 32 mods load; not loaded`), never on the 32nd's.
- The named list: beside the hash a client sends one entry per line, in
  the same order, `{ id, version, name, content_sha }` (`name` the manifest
  name, trimmed). A mod that declares world settings adds `settings_sha` (the
  `<settingssha>` of its line) and `settings` (its EFFECTIVE values, every
  declared WORLD name: true/false, a whole number, or text; never a client
  setting), so the backend rebuilds
  the very lines the hash was made of; without them a settings mod's list never
  matched its hash (third review). The backend refuses (400) a malformed list or
  settings that do not hash to `settings_sha`; a well-formed list that does not
  hash to the hash it came with is DROPPED, never stored, and the hash alone
  gates (a developer-mode marker beside the real list is refused as a mismatch,
  not a 400). It decides `registry` itself (an approved registry version with
  that id, version and content hash, not on the denylist); a client's own
  `registry` claim is ignored. A refused visit names the difference from the
  two lists, "same mod, different settings" included. At most 32 entries.
  The contract cases' `modset-cases.json` pin each case's `list` too: mods.js makes
  it, Go (`visit.ModsetHashOf`, `NormalizeModsetList`) hashes it to the case's hash.

## City
- Only world-scope SHOPS (every shop id of shops.json) and calendar BOARD notices switch
  off in The City (other players there don't have them; the City is not the player's
  town). Textures, lines (talk pools) and scripts keep running
  there for the player who has them, with two limits: every mod command is refused
  (below), and mod items are not recorded (the flower shop is off and
  the engine holds the City lock, see "Mod items"); one the player carries from home
  keeps its name and icon in the pockets. Docs must say exactly this.
- Mod commands (cmd.*) but `set_hat`, `set_shirt`, `set_back`, `react` and `open_container`
  are refused in The City (`nil, message, "command-city"`). The first four change only the
  player's own character, the last opens the player's own storage, and all five run there and on a visit. `hold_tool` is refused
  in The City and runs on a visit. Visiting a friend's town, the commands that change a
  town or a save (`send_letter`, `give_item`, `take_item`, `take_bells`, `save`, `set_weather`) are refused (`command-visiting`); only the town owner's game runs them.
- Giving a present (API 1.6): `cmd.give_item{ item, from?, present = true }` puts the
  item in the pockets as the game's own wrapped present. With full pockets it is
  the present of a letter, a mod's own item too, which keeps its identity; a
  mod's own item without `present` needs a free pocket (`command-no-room`).
  `present_opened { item, mod_item, slot }` fires for every present the player
  opens, once the wrapping is off, `slot` counted from 1 as `game.pockets()`
  counts, whose entries say `present = true` for a wrapped one.
- `button_pressed` carries `free` (API 1.6): whether the player can act, false in a
  menu, a talk and a cutscene.
- Taking: `cmd.take_item{ item, count?, ask? }` and `cmd.take_bells{ amount }`
  never take on the script's word, with one exception (API 1.6): `ask = false` on an
  item of the mod's OWN items.json takes it with no question. Any other item is
  refused that way (`command-item`). It is held, counted and refused as below,
  and the mod's log says what it took back. For the rest the ENGINE writes the question
  (`pc_mod_fx_take_text`: `Give <count> x <the item's own name> to the mod "<the
  mod's name, cut to 40 characters>"?` or `Pay <amount> Bells to the mod "<name>"?`).
  The mod's name stands between double quotes, and a double quote of any kind
  inside it is drawn as a single one, so a name written like a sentence stays a
  name. The name and a mod item's name are the ones the Mods tab and the
  pockets show. The question comes with
  the answers `No, keep it` (first, where the cursor starts) and `Yes, give` /
  `Yes, pay`, in the same thought window `ask` uses. Nothing the script passes is
  shown. Only "yes" takes, and only what the question said; no, and a window
  closed with no pick, take nothing (`command-declined`). Held is checked when the
  command is queued, when it is applied and after "yes" (`command-not-held`): only
  pocket slots in the NORMAL condition count (never a wrapped present, never an
  errand's item), a plain item number never matches a slot that carries a mod
  item, and the errand goods (0x2500 to 0x250C) and everything `give_item`
  refuses are refused by number (`command-item`). Bells come from the wallet
  only, never the bank or a money bag, and never below zero. Per take: 1 to 15
  pieces, 1 to 99999 Bells. Per mod per game day per town: 6 `take_item` and 6
  `take_bells`, counted when the question is SHOWN, whatever the answer; one that
  cannot be drawn (`command-not-shown`) was not shown and does not count, and the
  same holds for `show_line` and `ask`. Refused
  on a visit and in The City; a lent mod acts only on a visit, so it never takes.
  A take sends no `question_answered`; its one result is `command_finished` with
  `via = "taken"` or a code. Each take that happened is a line in the Mod log.
- Saving: `cmd.save()` (no arguments) asks the game for the save the Autosave
  setting makes: the game's own gate and its settled writer, never a new save
  path. It writes only where the player could save at Gyroid: a resident (not a
  visitor), outdoors in the town field (never a house, whose storage furniture
  holds its items outside the save while the player is in it, a shop or the
  train), in free control (walking or standing, no menu, talk, demo, door or
  scene change), not a dream, a save loaded, and not while the page is
  replacing the save. It settles a COPY of the field grid and puts the live grid
  back byte-identical, so it never restores an item twice, however often it
  runs; after a live restore in the same scene that did not end the scene it is
  refused until the next scene. Refusals, in `command_finished`:
  `command-indoors`, `command-busy`, `command-dream`, `command-not-ready`,
  `command-save-failed` (the write failed; the town in play is unchanged), and at
  the call `command-visiting` and `command-city`. Results: `via = "saved"`, or
  `via = "unchanged"` when nothing changed since the last home write (nothing is
  written). Backups rotate by the Autosave's rule, at most every half hour.
  Per mod per game day per town: 32 saves, counted only when the game wrote the
  town. Two saves by mods, all mods together, are at least 10 seconds apart on
  the real clock, and one of a mod's saves waits at a time: sooner is
  `command-too-soon` at the call (a refused save does not start the wait; an
  unchanged or failed one does). A save is not in the client-setting rule: it
  decides nothing about what the town gets. Each save that wrote is a Mod log
  line.
- Weather: `cmd.set_weather(kind, intensity?)`, kind `clear`, `rain` or `snow`,
  intensity `light` (nil) or `heavy` for rain and snow, nil or `none` for clear;
  anything else is `command-args` at the call. A queued command, applied at the
  frame boundary the way the game's own hourly roll changes the weather: the
  save's weather byte (type << 4 | intensity, which the next weather actor is born
  from and a reload the same day keeps), the WEATHER renewal flag turned off so a
  roll not yet run today cannot undo it, then the weather actor's own change
  request (the last drops fall, then the new weather fades in and sets the shared
  weather the sky, the light, villagers, fish, bugs and the music read). Nothing
  else: no rainbow or gyroid on the spot (the next day's roll sees the mod's rain
  as yesterday's, as after any rainy day). While a change of weather is under way
  the command waits. Allowed only for weather the game's own date table could
  roll that day: clear always; rain when the day's term gives rain or a
  thunderstorm any chance (February 25 to November 15, but not April 1 to 8,
  April 20 or October 31); snow when it gives snow or a blizzard any chance
  (November 1 to February 24, but not December 31 or January 1 to 7). On a day
  whose event fixes the weather, only that kind; on the first job's day, no rain.
  Those refusals are `command-weather`, at the call and again when applied.
  Results: `via = "set"`, or `via = "unchanged"` when the town already has that
  weather. Per mod per game day per town: 4, counted only when the weather
  changed. Needs scope world (api.json `world_scope`). Refused on a visit and in
  The City; a visitor already in the town sees the host's change through the
  game's weather relay, which asks the visitor's weather actor too. Each change
  is a Mod log line.
- Sounds: `cmd.play_sound(name)` plays one of the game's own sound effects by
  its name in `sounds.json` (the engine's one sound table; a name
  never changes, a number is never accepted). Every listed sound is a one-shot
  the game starts with its own system sound call and that ends on its own: never
  a looping (level) sound, never one a scene's state machine starts and stops.
  Only the game that runs the mod plays it (the system sound call is not one of
  the sounds sent to peers), so it is allowed on a visit and heard only by the
  visitor; it is refused in The City. It changes nothing, so it does not wait
  for free control: every sound waiting when a frame's boundary begins plays at
  that boundary, in a talk or a menu, and never waits behind a line. Caps: 2 per
  event (inside the 4 commands), 10 per mod in any 60 seconds of the real clock
  (the waiting ones counted; `command-sound-cap`), no daily cap and nothing in
  the day file. While an NES game holds the sound engine it is refused with
  `command-no-sound`, uncounted. A wrong name or argument is `command-args`.
  Result: `via = "played"`.
- Timers: `timer.after(minutes, name, data?)` returns an id or
  `nil, message, code` (api.json `timer_codes`: timer-args, timer-limit,
  timer-no-town, timer-no-clock, timer-store-full); `timer.cancel(id)` answers true or false;
  the event is `timer_fired{ id, name, data }`, to that mod only. The clock is the
  game's (what `game.time` reads), in whole game minutes, 1 to 10080. A waiting
  timer is an entry of the mod's TOWN store under an engine key, so it is saved,
  exported and capped (the store's 8 KB) with the town data, survives a reload,
  and lives in memory only on a visit, in The City and for a lent mod. At most 16
  wait per mod per town. A due timer is removed from the store before its event
  is sent (it can be lost with a crash, never repeated). `timer_fired` is an
  ordinary event: the per-event instruction budget, the 4 ms frame cap (it waits,
  it is never dropped) and the per-event and per-day command caps all hold; at
  most one timer per mod fires per frame, and the shortest wait is one game
  minute. A clock set back never strands a timer more than 10080 minutes ahead.
  A clock that reads a date before 2000 is no clock: `timer.after` is refused
  (`timer-no-clock`) and no timer is looked at.
- The player's own game only (api.json rule `own_game_only`). Nothing of
  a mod runs at the title screen, in the title demo, at player select or in the
  intro: no event, no timer, no bound town (so no `data_migrated`), no applied
  command, no calendar letter, no boot-health frame. The title demo plays in the
  real save with the clock scripted to a date in 2001 (`mTM_demotime_set`), and before this rule every waiting timer was rewritten
  against that date and fired at the start of play. ONE definition, the game's
  (the engine's `fx_in_game`: a play scene, not the title demo or the logo,
  the real clock adopted, not a player select or intro scene), asked through
  `pc_mod_fx_in_game` by every entry point. A script's main chunk still runs
  at boot and on a developer reload, before any town.
- The Mod log's caps hold for every line a script can cause again and again
 : `log`, a `cmd.*` or `timer.*` call refused when the script made it,
  a command refused when it was applied, a talk line that cannot be shown. 20 a
  run, 500 a session per mod; a script's stop is always written. The page's log
  keeps 400 lines and drops the oldest line of the mod that holds the most, so
  one mod cannot push out another's.
- Refusals carry a stable code: `cmd.<name>(...)` returns `id` or
  `nil, message, code`, and a failed `command_finished` has `code` + `message`.
  A refusal when the command is APPLIED is also written to the Mod log
 , kind "refused": `cmd.<name> #<id> refused (<code>): <message>`,
  inside the log's 500 lines a session. A script with no `command_finished`
  handler sees it there.
- Event fields: a text the game has none of is absent (nil), never
  `""`. `fields_fill` drops an empty text for every event. A name (a villager
  in `villager_talked` and `villager_moved_in`, `letter_read`'s sender) is
  converted by the one function `game.villagers` and `game.player` use
  (`pcmw_from_font`: the font's letters as UTF-8).
  The codes and each one's `retry` ("never", "next-event", "later", "tomorrow")
  are api.json `command_codes`, from the errors catalogue: command-permission,
  command-args, command-item, command-event-cap, command-queue-full,
  command-day-cap, command-city, command-visiting, command-lent-home,
  command-no-room, command-not-shown, command-not-held, command-declined. The engine passes the code as a C string
  constant at every refusal site (no regex over prose). The mod log line stays
  `<event>: cmd.<name> refused: <message>`. Daily caps are PER TOWN on purpose (a
  safety limit, not a game rule).
- The curated City set: the site's `city-mods.json`, pinned in the
  build like the City bundle (changed only by a redeploy), `{ schema: 1, mods: [{ id,
  version, content_sha, blob_sha256 }] }`, at most 8. A City mod holds only `textures`
  and `messages`: no `shops`, no `scripts`, no non-empty `permissions` (mods.js
  `cityProblem`). While the set is EMPTY the rule above stands unchanged. Once it
  holds mods, a City trip loads exactly that set for everyone (each ZIP fetched by
  `GET /api/mods/blob/<blob_sha256>` and checked by content hash) and every mod of the player's
  own stays off until they are home; the plaza lock still keeps world shops and
  commands off.

## Visit with the host's mods
- A request may say `borrow_mods: true` (a game that can load mods for one visit).
  When the host accepts on another set and EVERY entry of the host's named list is
  a reviewed registry version (the server's mark: approved, not denylisted, same
  id, version and content hash), the accept lends the set instead of refusing: in
  the accept's own transaction it sets `mods_lent` and stores the host's set as the
  row's lent set (`visitor_lent_modset_hash`), leaving the visitor's own set as the
  request stored it, so a failed accept lends nothing. The host's named list is
  written by that same UPDATE: a row that reads accepted and lent always carries
  the list the visitor loads from. The host's inbox row says `visitor_borrows_mods`,
  and the host's page snapshots and uploads its town before such an accept as before
  any other, since it may be lent rather than refused.
- A host with no World mods that count lends the EMPTY set the same way: nothing
  to look up or download. `mods_lent` is set, the lent set is empty and the host's
  list is absent. The visitor's page asks to turn their own World mods off for the
  visit, then calls `lend` with `modset: ''` and `mods: []`. The visit's boot loads
  only the player's mods that do not count for visits, and leaving brings the rest
  back.
- The visitor's page asks the player first, fetches each ZIP from
  `GET /api/mods/blob/<blob_sha256>` (the stored ZIP's hash, which the backend
  adds to each reviewed entry; a yanked version stays fetchable), and
  mods.js `lend` checks each against the named id, version and content hash, and
  the whole set, WITH the host's settings from its named list, against the host's
  modset hash: the visit runs the host's WORLD settings (a list entry's `settings`
  go into the lent row and index.json) beside the visitor's own client ones.
- The host's settings travel on the visit record, in the host's named
  list, never over the room. The accept lends only when each entry's values are
  exactly the settings its reviewed mod.json declares, each one it allows,
  hashing to the entry's `settings_sha`, and each `text` setting off its default
  passes the word checks a host's save names get on a visit (profanity, contact
  details) plus the board's risky-phrase rule; otherwise the visit is refused as
  a mismatch (a masked text would no longer be the host's set). `lend` checks
  the same against the ZIP's mod.json ("the friend's settings for <id> are not
  ones that mod takes", `visit-lend-failed`). The values go only on the lent
  row (its own database), never on the visitor's installed copy, and never
  change the host's. A list's `settings` values are sent back only to an
  accepted or active lent visit (the host's list); a refusal, the host's inbox
  and a 409 carry each entry's `settings_sha` alone.
- `lend` then runs the boot's own load plan
  (dependencies, conflicts, the 32-mod cap and this device's size cap, beside the
  player's own mods that stay on) and refuses, before any restart, a set that
  would not load whole ("the friend's mods would not all load here: ...",
  `visit-lend-wont-load`). Lent ZIPs live in a database of their own PER LEND
  (`acweb-mods-lent-<ms>-<8 hex>`, its name in the tab's mark and in localStorage
  `acweb.mods.lentdbs`), never the installed mods; a sessionStorage mark
  (`acweb.mods.lent`, 12 hours at most, dropped by a fresh page) makes only this
  tab's boots run them. A lent database is dropped by its own tab (leaving, or
  the next lend) or by any boot once its name is over 12 hours old, never by
  another tab's boot. Such a boot loads the player's mods that do not count for
  visits, then the lent ones in the host's order; a lent mod's index.json entry
  says `temp_store: true` and pc_mod_lua keeps its store in MEMFS (empty, never
  saved). Every boot asks `POST /api/mods/status` about the lent mods too (by id,
  version and content hash): a removed one does not load, and the kill switch
  stops the whole lent or City set, for a player with no mods of their own as
  well. The backend lends nothing while the kill switch is on. Leaving the visit
  clears the mark; the next boot runs the player's own set.
- A lent mod acts only in the host's town. At home, before the trip and
  after it, the engine treats it as inert where the visitor's own town or save
  would change: no shop (`pc_mod_shop`), no Nook goods, no board notice, no
  rename, no mod item bought or given, and every command refused ("a friend's
  mod lent for a visit acts only in their town"). Its per-day command counts live
  in MEMFS beside its store (`PC_MOD_TEMP_ROOT`). Textures, lines and talk still
  show. In the host's town (a foreigner) it runs as any visitor's mod does.
- Every way the visit ends before or without arrival (refused, ended, cancelled,
  an install that failed, a lent set that did not load whole, the player choosing
  "Back to my own mods") clears the mark and restarts the game on the player's
  own set once they are home. A "Load and visit" answer re-reads the visit and
  refuses unless it is still accepted.
- The host's visit copy carries `card_a` only: never `/save/mods` (the host's
  mod stores, per-town data and command counts are theirs).

## API spec and versioning
- `api/api.json` describes every manifest key, file format, limit, Lua global,
  event and command a mod may use. Nothing outside it is promised. the game's
  drift test fails when
  the engine, mods.js or the registry's validator disagree with it; schemas, Lua types,
  items.json, the reference pages and llms.txt are generated from it. A new rule
  here goes into api.json too.
- Every number a layer checks is an api.json limit, and its constant is GENERATED
  by the game's build: the engine's limits header, the
  registry's limits file and the "generated limits" region of mods.js, each
  name from the limit's `sources`. No layer defines one itself or writes the number
  in a rule or a message (C: `PC_MOD_STR`); the drift test fails on a stale
  generation, on a definition elsewhere, on a spec value written as a literal (its
  allowlist says why each lookalike is not a limit), on a schema number that is not
  its limit's, and on a permission or tag list that differs from api.json.
- Every mod names its api level; the game reads API_MIN..API_MAX and checks a mod
  by its own level's rules. A purely additive change stays in the current level; a
  change to an existing key's rules, a removal or a rename is a new level.
- The policy's numbers live ONCE, in api.json `api.policy`
  (`level_support_months`, `deprecation_levels`, `deprecation_days`), and
  validateApi enforces them: a level is read for at least `level_support_months`
  after the next level ships, and anything removed is deprecated first for at
  least `deprecation_levels` more levels AND at least `deprecation_days` days,
  whichever is later. Docs print them from the spec, never typed. While a level that still had it is supported, a Lua shim keeps it working
  for that level's mods and logs a deprecation once (api.json `shims`, applied by
  the game engine).
- Raising API_MIN drops a level: the registry refuses uploads for it, and an
  installed mod for it is skipped with "made for an older game" on its Mods tab
  row. The game's API notes hold the full policy.

## The shared cases (the contract's test cases)
- One case a line: `name`, `files` (path to text, or to `{ "hex": "..." }` for
  bytes such as a PNG, in ZIP order), `ok`, and for a
  refusal `error` (a part of mods.js's wording), `go_error` (of Go's) and `code`,
  REQUIRED: the errors catalogue code every layer must name the refusal by.
  `go_code` / `c_code` only where that layer's wording is another (coarser) code
  on purpose: the engine reports a malformed item as one problem (`item-malformed`).
- `go_ok` only where the registry answers differently ON PURPOSE (a registry-only
  rule). mods.js runs every case by `ok`, Go by `go_ok` when present, else `ok`.
- The engine runs them too: the game's build lays each case out as
  mods.js would unpack it and
  the engine's contract test loads each through `pc_mod_init`. Every `ok` case
  must load with no error on the mod, except the few in its `k_engine_stricter`
  (rules only C can check, said at the rule: the letter font, the item tables).
  A refusal is judged when its `code` is one the engine checks (`k_engine_codes`:
  JSON, content paths, shops, messages, letters, calendar, talk, items, buildings,
  villagers); the rest
  (ZIP, paths, mod.json's top level, api levels, scripts) are mods.js's, since
  bootLoad keeps such a mod out of index.json. `k_left_to_mods_js` names the cases
  of an engine code whose rule the engine does not see (a .json no content key
  names, a BOM, an api-level rule). Both lists fail the run when they go stale.
  the engine's own words for every refusal it judges are run through the
  errors catalogue (in the game's build): one of its
  problems, or a problem's cause after "could not be read: ", must carry the
  case's `code` (or `c_code`). So a refusal's code is checked in all three layers.
  `k_engine_codes` gained `file-too-big` and `content-missing` (every file the
  engine opens is read under its cap; a content file it needs and cannot open is
  an error on the row); their cases the engine never meets (a .lua or .json no
  content key names, a textures folder) are in `k_left_to_mods_js`. A case whose
  outcome depends on the test machine's disk (path case) is in `k_disk_decides`.
