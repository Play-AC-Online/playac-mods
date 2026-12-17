# playac-mod changelog

Every release of the tool, newest first. `playac-mod --version` prints the
version and the build you have.

A version is MAJOR.MINOR.PATCH. The middle number goes up when the rules, the
API level or a command changes. The last number goes up for fixes. A release
never changes after it is listed.

## 1.3.0

- `check` reads mod API 1.3. A mod that uses the names below still says
  `"api": 1`. `playac-mod --version` names it: `API level 1.3`.
- `cmd.hold_tool(tool)` takes a tool from your pockets into your hand:
  `"axe"`, `"net"`, `"rod"`, `"shovel"` or `"umbrella"`. With nothing, it puts
  the tool away. It needs the `hold_tool` permission.
- `game.pockets()` names each tool the player can take out, in a `tool` field.
- A mod can be a language pack: `content.language` names a folder that
  replaces the game's own text (dialogue, letters, choices, villager names,
  item names) and brings the font cells its letters need. It needs scope
  `client`, may carry only `textures` and `textures_hd` beside it, and only one
  runs at a time. `check` holds its files to the game's own rules: the language
  file, each text set's size, the grammar codes and the plural forms of its
  locale.
- `playac-mod new language my-language` starts one: `language/language.json`,
  an empty `message.json`, and a README.md that says how to export the game's
  own text from developer mode and check against it. With `--font cyrillic` it
  starts from a Cyrillic font, its letters and the on-screen keyboard.
- `new language` with no folder name is refused, as for every other kind.
- A language pack can carry `language/rewrites.json`: word rules the game
  applies to the disc's own text, so a pack can change how everyone talks and
  hold none of the game's script. `check` holds the file to the game's rules.
- For a language pack, `check` prints how many entries each text set gives,
  lists the entries too long for the game in one table, and warns about a line
  wider than its window (the talk window is 192 px and 4 lines a page, a
  letter 192 px and 6 lines). The widths come from the game's font table, and
  a letter the pack adds counts its own width.
- For a language pack, `check` also warns about a page that draws more than 300
  letters, a villager's reply too long for its letter, a letter the font has no
  drawing for, a keyboard letter with no `fallback`, a picture in
  `textures/sym/` with a wrong name or size, a word rule that never runs, and a
  `locale` or id still to fill in.
- `check` refuses a pack with a `language-template` folder or ZIP in it: that is
  the game's own text.
- `check` reads a PNG's image data, not only its header: a font the game cannot
  read is an error, a texture a warning.
- `check --template <export>` compares a pack with the game's own text, as
  developer mode's Export button writes it (the folder or
  `language-template.zip`). It fails where an entry's steering codes (choices,
  next messages, demo codes and the rest) differ from the game's, or where the
  entry ends another way than the game's: the game skips that entry and keeps
  its own text. It names the entries that are still the game's own text, and
  `pack --template` does not pack while there is one. The export is also found
  beside the mod's folder.
- `check` refuses a `{BUTTON}`, `{BUTTON2}`, `{CLEAR}` or `{CONTINUE}` inside a
  `GENDER` or `PLURAL` form, and a `{BUTTON}` or `{BUTTON2}` in messages 2638,
  4937 and 11115: the game takes no button press while it shows those, so the
  player could never go on.
- `check` counts how long a message can get once its names are put in. Past the
  talk window's 1536 bytes the game skips the entry unless its own is as long:
  an error with `--template`, a warning without it.
- `check` estimates the game's text memory for the pack against the game's
  budget, plural entries included. Without `--template` the estimate is a
  floor.
- A pack's pictures by symbol (`sym/<symbol>.png` in its textures) are not
  warned about as misnamed textures.
- `dev` says to restart the game when a language pack's file changes: a pack
  loads at boot, so nothing reloads live.

## 1.2.1

- `check` takes up to 32 building kinds across your mods, up from 8. The two
  shops built into the game take two of them, so your mods share 30. A town
  stands at most 30 buildings, one per acre.

## 1.2.0

- `check` reads mod API 1.2. A mod that uses the names below still says
  `"api": 1`. `playac-mod --version` names it: `API level 1.2`.
- A mod can add buildings: `content.buildings` names a `buildings.json`. Each
  building has a kind, a body (the tailor's shell with your own sign and
  palette, or a model of your own), a door, hours, a keeper, a room with its
  own wallpaper, carpet and furniture, a map label and layouts. A layout is one
  spot, its `anchor`: to offer other spots, add more layouts. `check` holds
  every field to the game's own limits, and refuses a picture whose size or
  colours the game cannot draw. A model's door faces south: `check` refuses
  `"facing"` west, north or east, as the game does.
- A mod can add villagers: `content.villagers` names a `villagers.json`. Each
  villager has a name, a catchphrase, a species, a personality, the retail
  villager it stands in for (`base`), a look (textures, or a model), a house,
  clothes and an umbrella, and whether it moves in. `voice_of` gives it a
  retail villager's voice. Clothes, umbrella, wallpaper and carpet must be
  items of that kind.
- A villager's look can be a model of your own, rigged to the skeleton every
  species shares. The model viewer's Save rig gives that skeleton, in the pose
  the game binds a model in, with the villager's body as a guide. Give each
  part one bone, export a `.glb`, and `check` converts it.
- The rig also carries every animation villagers play, to watch a model move
  in Blender before the game does. `check` warns when a `.glb` carries
  animations: they are the game's, so export with Animation off.
- Models come in as glTF: put a `.glb` in the mod and `check` and `pack`
  convert it to the game's `.acm` mesh, and say what in it the game cannot
  draw. A material named `disc:<texture>` uses one of the game's own textures
  from the player's disc.
- Scripts can run a building's room: the events `keeper_talked`,
  `keeper_answered`, `furniture_used` and `picker_changed`, `scene_entered`'s
  `building`, the commands `sell`, `seat_player`, `set_camera`, `keeper_say`,
  `show_picker`, `set_look` and `close_building`, and `game.can_pay`,
  `game.item_price`, `game.shop` and `game.event_active` are known to the Lua
  types.
- Every villager table a script sees carries `key`: a mod villager's
  `<mod id>:<villager>`, nil for a retail one. A talk pool may name a mod
  villager by that key.
- A mod's `source/` folder is for your working files, a `.blend` or a `.glb`:
  like `media/`, the game and `pack` leave it out, and `check` converts no
  `.glb` in it.
- The manifest tag `buildings` is known.
- A mod with buildings or villagers is a world mod: it needs `"scope":
  "world"` and an id of at most 40 characters, and a visitor needs the same
  mods.
- `playac-mod new [lines | script | building | villager] <folder> [--id
  author.name]` starts a mod: a small one that passes `check`,
  `.vscode/settings.json` for completion in VS Code, the Lua types in
  `.playac/playac.lua` for a script or a building, and the next three steps.
  Nothing is downloaded.
- `new building` writes the building kit: a shop on the tailor's shell with
  its palette, sign, room pictures and map icon in `art/`, a keeper, hours, a
  greeting in `messages.json` and a `main.lua` that answers `keeper_talked`
  for the building's own key. `new villager` writes the villager kit: Clover,
  a dog standing in for Daisy, with her body, eyes and mouths in `look/` and
  her lines in `talk.json`. Both are world mods, and their id is at most 40
  characters.
- `--help` for `check` and `pack`, and the README, say how a `.glb` becomes
  the `.acm` the game draws, that `source/` is left out, and every file type
  `pack` keeps, `.acm` among them.
- A script that calls a command the game does not have, or one missing from
  `"permissions"`, now fails `check` (it was a warning): the first stops the
  script, the second never works. `pack` still goes on, since the script scan
  reads text and can be wrong. A script with its own `cmd` table is left alone.
- A misspelt name gets the close one: an event in `"scripts.events"` or in
  `on()`, a command in `"permissions"` or in a call, a `content` key, a field
  of a data file (also one that only sounds the same, like `lite`), a keeper,
  a villager and a shell. The whole list of names is printed only when no name
  is close, and "the tool is out of date" only for a name no known one is
  close to.
- A problem in `buildings.json`, `villagers.json` or `talk.json` gives its
  line, and the value when the words do not say it: `"hours.open" is "9"`, a
  pool's bad line by its number.
- `check` warns when `main.lua` compares a building with a key that is none of
  the mod's own (`<mod id>:<kind>`), the trap after renaming the building
  kit's id, and names the right key. It warns about `cmd.sell` with values in
  a row instead of one table, and a price under what Nook pays for the item.
- A missing `"api"` no longer hides the other problems in `mod.json`. A
  command that needs `"scope": "world"` links its own errors entry. `help
  version` and `help help` answer. `pack --out` into a folder that cannot be
  made, and a `mod.json` that is a folder, say so in words.
- HD-only textures: `content.textures_hd` names a folder of pictures
  the game reads only while an HD texture pack is on, where they beat the same
  name in `textures/` and in the pack. Its own folder, never inside
  `textures/`. For a model of your own, name a picture after its material,
  `<folder>/<material>.png`: `pack` (and developer mode) gives it the
  texture's name, and `check` says when it names no material, is not a power
  of two a side, is over 2048, or is not bigger than the texture it replaces.
- A building's own model can have a door that opens: an object named
  `door` in the model is the door leaf. Model it closed, in the doorway in the
  front wall. The game swings it open about its right-hand edge as the player
  walks in and shuts it behind them. `check` says, with the numbers, when the
  leaf is not in the doorway `buildings.json` declares, not in the front wall,
  too narrow to turn, or much smaller than the game's doors, which are about
  40 wide and 60 tall (one tile, and a tile and a half): it warns under 30 by
  45. A model without one is drawn as before.

## 1.1.0

- `check` reads mod API 1.1. A minor version adds names and changes nothing
  else, so a mod that uses the names below still says `"api": 1`.
  `playac-mod --version` names it: `API level 1.1`.
- When `check` meets a command or event it does not know, it also says which
  API version the tool knows and that a newer name needs a newer playac-mod.
- `check` knows the permission `set_hat`, for `cmd.set_hat`: a mod puts a
  32 x 32 picture from its own files on the player's hat.
- `check` knows the permission `set_shirt`, for `cmd.set_shirt`: the same, on
  the player's shirt.
- With `set_hat` or `set_shirt` in its permissions, a mod's 32 x 32 PNG files
  are not called unused: the script names them, not `mod.json`. A PNG of any
  other size still is, and `check` says those two commands take only 32 x 32.
- `check` knows the permission `react`, for `cmd.react`: a mod plays one of
  the reactions bar's reactions on the player's own character. It knows the
  event `player_acted` too.
- A script may list `button_pressed` and `button_released`: the player
  pressed or let go of a button. A keyboard key, a controller button and the
  touch pad are the same button, so one handler covers them all.
- `game.input()` is known to the Lua types, at every level: the buttons held now and the main
  stick, each from -1 to 1.
- A mod's `permissions` may list `save`, and a script may call `cmd.save()`:
  it asks the game to save the town where the player could save at Gyroid.
  `check` knows the command, its permission and its refusal codes
  (`command-indoors`, `command-busy`, `command-dream`, `command-not-ready`,
  `command-too-soon`, `command-save-failed`).
- `game.weather()` and `game.place()` are known to the Lua types, at every
  level. The
  weather where the player is (clear, rain or snow, and how hard), and where
  they are: the scene and, outdoors, the acre as the town map names it and
  the square inside it.
- A mod's `permissions` may list `play_sound`, and a script may call
  `cmd.play_sound(name)`: it plays one of the game's own sound effects, by its
  name in `sounds.json`, for the mod's own player. `check` knows the command,
  its permission and its refusal codes (`command-sound-cap`,
  `command-no-sound`), and warns about a sound name `sounds.json` does not have.
- A mod's `permissions` may list `set_weather`, and a script may call
  `cmd.set_weather(kind, intensity)`: it sets the town's weather for the rest
  of the game day. `check` knows the command, its permission, that it needs
  `"scope": "world"` and its refusal code `command-weather`, and warns when a
  script that reads a client setting also sets the weather.

## 1.0.1

Fixes, no rule changes.

- Carries the game's newer rules file, which talks to the page through its
  bridge. What `check` accepts and refuses is unchanged.
- The API notes for `show_line` and `ask` now say what the player sees: a
  message box with no one speaking, like the game's own "My pockets are full!".

## 1.0.0

First release.

- Three commands: `check`, `dev` and `pack`. `playac-mod help` lists them, and
  `playac-mod <command> --help` shows a command's options, one per line. An
  option a command does not have is refused by name.
- `check` reads a mod folder by the game's own rules, from the tool's own
  folder only: mod.json, every data file, `optional_depends`, settings and
  their `scope`, `renames`, calendar dates, an items file's `textures` folder
  (up to 16 `.png` or `.dds` files named after the base's textures, outside
  `content.textures`), and the events and permissions a script names.
- `check` reads a talk file's pools by the game's rules, `season` (spring,
  summer, fall, winter), `time` (morning, day, evening, night) and `weather`
  (clear, rain, snow) included, and refuses any other value (`talk-when`).
  It reads each pool's `place` (`talk-place`), `topics` (`talk-topics`) and
  `day`, which must be a day of the mod's calendar file (`talk-day`), and a
  line that is a list of up to 8 pages. A script may list
  `villager_answered`.
- `check` reads a texture name with or without a label in front, as in
  `bookshelf-top_tex1_32x32_626709d910129694_$_8.png`: 1 to 40 lowercase
  letters, digits and dashes, then one underscore. The game matches on the
  `tex1_` part only. `check` refuses a label that breaks that rule, and a
  labelled file that is the same texture as another file in the same folder.
- `check` reads `shops.json` by shop id: each shop in the shop table takes one
  block or a list of blocks, with `when`, `open`, `own_goods`, `goods`,
  `price_percent`, `buy_back_percent`, `services`, `name` and `lines`. It warns
  about a good a shop's spots cannot hold and a price the game raises to its
  floor, refuses furniture the game has no model for (`shop-item-no-model`),
  and knows the permissions `set_shop_goods` and `set_shop_open`.
- `check` refuses what the game and the site refuse: a JSON file that is not
  UTF-8, a `.lua` or `.json` file with a carriage return no line feed follows
  (`file-lone-cr`), an unknown key in a calendar date, a setting label or
  description with a character a reader cannot see, a `renames` entry whose
  old id is not this mod's own, `content.translations`, and a
  `content.messages` that names a folder.
- `check` reads a script the way Lua does: line ends, string escapes, `on`
  with spaces around the dot, and a script that defines its own `on`. It warns
  when a script calls `timer.after` without `timer_fired` in `scripts.events`,
  when a script that reads a client setting also sends a letter, gives an item
  or takes an item or Bells, and says an unknown `cmd.` name stops the script
  for the session.
- `dev` serves a folder to the game and prints the steps that load it: open
  the game with `?moddev=1`, go to Settings, Mods, press Connect, then Restart
  now once. It answers game pages at playaconline.com, its dev site and
  `http://localhost:5173`. `--origin` adds another. A page it refuses reads
  why, and the terminal prints the `--origin` to add.
- `dev` prints a line when a game page connects (`connected:`), when a boot
  runs the mod (`loaded in the game:`), when the game takes a saved file live
  (`reloaded <file>`), and when the page goes away (`disconnected:`).
- `pack` leaves out a mod repository's own files, the same list the game
  ignores in any ZIP: hidden files and folders, and at the top `README.md`,
  `CHANGELOG.md`, `LICENSE` and the `media/` folder. `check` does not warn
  about them.
- `pack` prints one hash, the content hash. The ZIP's own SHA-256 is in
  `pack --json`. `--version` prints the build as well as the version.
- Start a mod from an example repository or a starter kit, and share it from
  the website, by upload or "Import from GitHub". The editor types are
  `api/playac.lua` in the public mods repository.
- The tool's releases are files of GitHub releases of the playac-mods
  repository. The package carries its licence and this changelog.
