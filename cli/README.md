# playac-mod

Check, pack and try mods for [Play AC Online](https://playaconline.com).
Needs Node.js 18.17 or newer.

Install it with the line on https://playaconline.com/modding/cli/#install. That
line names one release by its address and gives its SHA-256.

```bash
playac-mod new my-mod         # start a mod that works: lines, script, building or villager
playac-mod check              # every rule the game applies, problems per file
playac-mod check ../mod.zip   # a ZIP, as the Mods tab reads it
playac-mod dev                # serve the folder to the game, reload on edits
playac-mod pack               # ../<id>-<version>.zip beside the folder
```

`playac-mod <command> --help` shows a command's options.

Start a mod with `playac-mod new`, or from an example repository or a starter
kit: https://playaconline.com/modding/. Share it from the website.

## new

```bash
playac-mod new my-lines                          # villagers say your lines, no code
playac-mod new script my-script                  # a Lua script with one handler
playac-mod new building my-shop                  # a building to place in the map editor
playac-mod new villager my-villager --id bean.clover
```

Makes the folder (it must be new or empty) and writes a small mod of that kind
that passes `check`, then prints the next three steps. Nothing is downloaded.

- `lines`: `talk.json`, the lines villagers say.
- `script`: `main.lua`, one handler for `day_started`.
- `building`: the building kit. `buildings.json` puts a shop on the tailor's
  shell, with its palette, sign, room pictures and map icon in `art/`, a
  keeper and hours; `messages.json` holds the keeper's greeting and `main.lua`
  answers `keeper_talked`. Its key is the mod id, a colon and `shop`, and
  `main.lua` compares it, so change both when you change the id.
- `villager`: the villager kit. `villagers.json` is Clover, a dog standing in
  for Daisy, her body, eyes and mouths in `look/` (one set of at most 16
  colours), and `talk.json` her lines.

A building or villager is a world mod (`"scope": "world"`) and its id is at
most 40 characters. `--id author.name` sets the id; without it the id is
`yourname.` and the folder's name. Every kind also gets
`.vscode/settings.json` for completion in VS Code, and a script or building
the Lua types in `.playac/playac.lua`: `pack` leaves both out.

For a building or villager of your own 3D model, start from the building
model kit or the villager model kit on the website.

## check and pack

Both run the game's own rules, so a mod that passes installs. `check` also
fails a script the game would stop: a Lua syntax error, an `on()` for an event
not in `scripts.events`, or a call to `math.random`. It warns about things the
game accepts that you probably did not mean.

`pack` writes the same bytes every time and prints the content hash. Every
`.json .lua .dds .png .txt .md .acm` file goes in, except repository files:
any name that starts with `.` (`.git`, `.vscode`, `.playac`), `__MACOSX`,
`Thumbs.db` and `node_modules` anywhere, and at the top `README.md`,
`CHANGELOG.md`, `LICENSE` (any extension) and the `media/` and `source/`
folders. `check --verbose` lists what is left out.

## Models: .glb to .acm

The game draws models as `.acm` meshes. Keep your model as a `.glb` (glTF,
from Blender or any tool that writes it) where the mod names its `.acm`:
`check` and `pack` convert `model/shop.glb` to `model/shop.acm`, and say what
in it the game cannot draw. The ZIP holds the `.acm`, never the `.glb`.
`dev` sends the game the same `.acm`. Do not keep both a `.glb` and its
`.acm` in the folder: `check` refuses that.

- A building's model can have a door that opens: an object named `door`,
  modelled closed in the doorway. `check` says when it is not where
  `buildings.json` puts the door.
- A villager's model is rigged to the skeleton every villager shares, one
  bone per part. Export with Animation off: the animations are the game's.
- A material named `disc:<texture>` uses one of the game's own textures from
  the player's disc.

`source/` is for your working files, a `.blend` or a `.glb` the game never
reads: like `media/`, `pack` leaves it out, and `check` converts no `.glb` in
it.

## dev

Serves on port 2604, or the next free one. Then, in the game:

1. Open it with `?moddev=1`, for example https://playaconline.com/play/?moddev=1
2. Go to Settings, Mods, Developer, Load a mod you are making.
3. Press Connect beside "playac-mod dev address", then Restart now once.

Edits then show as you save. A change to `mod.json` waits for Restart now.
Press Connect again after you reload the page.

The terminal prints one line for each thing that happens:

```
connected: https://playaconline.com
sent to the game: my.mod 1.0.0. Press Restart now to run it
loaded in the game: my.mod 1.0.0
changed main.lua
reloaded main.lua
disconnected: https://playaconline.com
```

`loaded in the game` and `reloaded` come from the game page, so they say what
the game did, not only what the server sent. `disconnected` comes a few seconds
after the page closes.

## Licence

MIT, see [LICENSE](LICENSE). Notices for the files it carries from other
projects are in `vendor/LICENSE`.
