# Mod API reference

Generated from https://playaconline.com/schemas/api.json, the mod API spec. Do not edit by hand.

This game reads mod API level 1, at minor version 1.3 (a minor version only adds names, so a mod made for 1.0 still says 1). Put `"api": 1` in mod.json: a mod.json without "api" is refused.

Versioning: A level is read for at least 12 months after the next level ships. A deprecated name keeps working for at least two more levels and at least 90 days, whichever is later.

- Level 1 (2026-11-16): The first level. Content is textures (a file may carry a readable label before its name), lines (a messages file), shops (each by its id in the shop table, from Nook's store and the flower shop to Katrina's tent, one block shape for every shop, each block applying while its when holds), new furniture on a vanilla base with pictures of its own (an items file, renames), letter templates, calendar days and villager line pools. Scripts get the events in the events list, each handed one table. They also get log, message, the game queries, a store per town with a part per player and one per browser, settings, remote calls between mods, a seeded rng and timers on the game clock. Eight commands are declared in permissions: six (cmd.send_letter, give_item, show_line, ask, take_item, take_bells) are applied at the end of a frame's update, and two (cmd.set_shop_goods, set_shop_open) are set at the call. Mods also have depends and conflicts with version ranges, and data_version with the data_migrated event. Mods can name optional_depends, and a setting can be world or client.

## mod.json

| key | required | what | example |
|---|---|---|---|
| `$schema` | no | Optional. The JSON Schema an editor checks mod.json against, for autocomplete and errors as you type. The game ignores it. since api 1 | `"https://playaconline.com/schemas/mod.schema.json"` |
| `schema` | yes | The manifest format. Always 1. since api 1 | `1` |
| `api` | yes | The mod API level the mod is made for. The game checks a mod by the rules of its own level. It runs an older level through shims while that level is supported. A level only changes for a breaking change; new names arrive as a minor version of the level (API 1.1), and a mod made for 1.0 still says 1. Use the newest level. since api 1 | `1` |
| `id` | yes | author.mod-name, in lowercase letters, digits and dashes, with one dot. The author parts playaconline, official, admin and example are reserved for the site's own mods in the mod list. The mod list also refuses an author part that passes for one of them (official-, examples, playaconline-official). since api 1 | `"yourname.tea-stall"` |
| `name` | yes | The name players see, 1 to 60 characters after trimming spaces. The mod list also refuses a name with a line break, another control character or a hidden text-direction character. since api 1 | `"Tea Stall"` |
| `version` | yes | x.y.z, each part 1 to 9 digits with no leading zero. Every upload needs a version number this mod has not used yet. The number of a refused upload can be used again. since api 1 | `"1.0.0"` |
| `authors` | yes | 1 to 8 names, each 1 to 40 characters. The mod list also refuses a name with a line break, another control character or a hidden text-direction character. since api 1 | `["Your Name"]` |
| `description` | no | Optional text of at most 500 characters. null is refused. Leave the key out instead. since api 1 | `"The flower shop becomes a tea stall in the evening."` |
| `tags` | no | Optional. The mod list's filters: at most 5 different tags from a fixed list, lower case. Players filter the mod list by them. The game never reads them. Anything else is refused (manifest-tags). since api 1 | `["textures","seasonal"]` |
| `scope` | yes | client is a Just you mod, which only you see. world is a World mod, which changes what a visitor to your town would see. Only a World mod may hold a shop (content.shops) or a calendar file with a board notice. A friend visit needs the same World mods that count (see visit_scope) on both sides. since api 1 | `"client"` |
| `content` | no | What the mod adds, each a path inside the mod: textures, textures_hd, messages, shops, items, letters, calendar, talk, buildings, villagers and language. Anything else is refused. textures, textures_hd and language name a folder, and every other key names one file. Every text shows as written. since api 1 | `{"messages":"messages.json"}` |
| `scripts` | no | A Lua script and the events it listens to. events may list data_migrated only with a data_version. since api 1 | `{"main":"main.lua","events":["villager_talked","day_started"]}` |
| `permissions` | no | The commands the mod's script may queue, each once. The game refuses any command the list leaves out. The Mods tab and the moderators' review show what the list lets the mod do. take_item and take_bells let the mod ask the player for items or Bells. The game itself shows the question with the true item and amount, and nothing is taken unless the player says yes. save lets the mod save the town where the player could save at Gyroid. play_sound lets the mod play the game's own sound effects, heard only by its own player. set_weather sets the town's weather for the day, and set_shop_goods and set_shop_open change a shop for the day. The three need scope world. set_hat and set_shirt change only how the player's hat or shirt looks on their own screen and work in any mod. react plays one of the reactions on the player's own character and works in any mod. hold_tool takes a tool from the player's own pockets into their hand, or puts it away, and works in any mod. The interior commands script a mod building's keeper and room: sell and close_building need scope world; seat_player, set_camera, keeper_say, show_picker and set_look change only the player and their own screen. Needs scripts. since api 1 | `["send_letter"]` |
| `exports` | no | A library's remote functions by name, each with a one-line description. These are what other mods may remote.call. At most 32 names, each 1 to 32 of a-z 0-9 _. Each description is 1 to 120 characters on one line. When exports is declared, the game lets remote.add offer only these names. The Mod log says when a listed name was never offered. Needs scripts. since api 1 | `{"count_pieces":"How many workshop pieces the player bought, as a whole number."}` |
| `assets_original` | yes | Must be true. It is your promise that the mod holds only work its authors made, never files taken from the game. since api 1 | `true` |
| `renames` | no | Maps an old full item id of this mod to the full id of an item in this mod's items file. At most 64. Needs content.items. Each rename runs once per save, and mod-items.json records it. A renamed item already in a house therefore keeps working. since api 1 | `{"yourname.tea-stall:old-cup":"yourname.tea-stall:cup"}` |
| `depends` | no | Mods this one needs, as mod id to version range. A range is "*", or up to 4 comparisons (>= <= > < = and a version) split by one space. At most 16. This mod loads after them. It does not load when one is missing, off, out of range or not loading. The game checks again when it starts: a mod whose dependency is not loaded before it, in range, is not loaded at all. since api 1 | `{"yourname.tea-lib":">=1.0.0 <2.0.0"}` |
| `optional_depends` | no | Mods this one can use but does not need, as mod id to version range. Ranges are written as in depends. At most 16. This mod always loads. An optional dependency is present when it is installed, switched on, loading and inside the range. A present one loads before this mod. One that is missing, off, not loading or outside the range is absent, and nothing waits for it. A script asks with remote.version(id). remote.call to an absent one returns nil, a message and a code. It is not an error. A mod id may be in only one of depends, optional_depends and conflicts. since api 1 | `{"yourname.tea-lib":">=1.0.0 <2.0.0"}` |
| `conflicts` | no | Mods this one cannot run with, as mod id to version range. At most 16. A mod id may be in only one of depends, optional_depends and conflicts. This mod stays off while a matching one is on. since api 1 | `{"someone.other-shop":"*"}` |
| `data_version` | no | A whole number 1 to 1000000 for the shape of what the scripts save. When it changes, the data_migrated event runs once per town. Listing data_migrated in scripts.events needs it. since api 1 | `1` |
| `settings` | no | At most 16 settings the player sets on the Mods tab and scripts read with settings.get. The types are bool, number (whole, with min and max), choice (2 to 16 choices) and text (max_length 1 to 200). A setting may say "scope". "world" is the default: the value is part of the town, a friend visit compares it, and a visitor lent the mod runs the host's value. "client" is the player's own: it is never compared or sent, and each player keeps theirs on a visit. Use client for a choice that only changes what its own player sees or hears. since api 1 | `[{"name":"greet","type":"bool","label":"Say hello","default":true,"scope":"client"}]` |

Reserved keys, refused: `game`, `save`. Top-level keys reserved for planned features. Each is refused, even when null, so no mod carries one a later game would start obeying. Any other key mod.json does not list above is refused too (unknown-key), and the message names the known key it is closest to.

### Rules across keys

- content.shops requires scope world.
- Every shop takes the same block, and each field means the same on every shop. The shop table (files.shops.shop_table) lists the fields each shop has, and it is read from the game itself. A field a shop does not have is left out, not refused: the rest of the block applies and the mod's row in the Mods tab names the shop and the field (code shop-field-ignored). Nook's store and Able Sisters have no lines, because their keepers speak only the disc's own words.
- A key the game does not know is refused. This applies at the top of mod.json, at the top of the shops, items, letters, calendar and talk files, and in each of their entries (a shop block, a good, a "when" and its hours, an item, a letter, a calendar day, a talk pool). The messages file is the exception, because its keys are the lines. The message is <file>: unknown key "<key>", followed by (did you mean "<known>"?) when a known key is close. $schema is known wherever a file may carry it. Keys are case-sensitive.
- Duplicate keys and \u0000 are refused in every JSON file.
- A mod may hold only these file types (case-insensitive). An .acm is a model the playac-mod tool converts from a .glb when it packs the mod: a .glb itself is not allowed in a mod.
- Files a mod repository holds for people, not for the game. playac-mod pack leaves them out, and the game and the mod list ignore them in any ZIP: they are dropped before any other rule, never unpacked or stored, and counted toward no limit. So a ZIP made by hand of a whole mod repository installs. They are any part of a path that starts with a dot (.git, .github, .gitignore, .vscode, .playac, .DS_Store), any part named in any_parts, and at the top of the mod (inside the one top folder, when the ZIP has one) a file named in top_files, a file whose name before its extension is in top_stems (LICENSE, LICENSE.md, license.txt), and everything in a folder named in top_folders (media/, for the README's pictures, film and media.json; source/, for the author's working files, a .blend or a .glb the game never reads). Names match in any letter case.
- All mods share 4 ms of Lua time a frame. Past it, every game event without an answer (day_started, item_picked_up, scene_entered and the others) waits for the next frame. Events wait in order for each mod, at most 64 at a time, and one past that is dropped. villager_talked is skipped for the rest of that frame, so the villager says their own greeting. A mod with events still waiting is not asked for a villager_talked line until they have run. The next mod is asked instead. Each mod therefore sees its own events in the order they happened. A remote.call into a mod is not one of its events. It runs at once, inside the caller's event. command_finished and question_answered wait too, but are never dropped or skipped. villager_answered runs at once: the player is waiting on it. A command queued by a command_finished handler is applied at the next frame boundary, not the one that delivered the result. data_migrated runs as a town loads, outside the limit.
- scripts.events may list data_migrated only with a data_version.
- A mod id may be in only one of depends, optional_depends and conflicts. None of them may name the mod itself.
- A World mod that declares world settings adds a hash of their values to its entry in the list of mods a friend visit compares. The entry gains +<sha256 of "name=value\n" per world setting, sorted>. The visit's list of mods carries that hash and the values too, so two towns on one mod with different settings are told "same mod, different settings". A setting whose scope is client is not in the hash, and its value is never in the list. A mod with only client settings adds no hash. A mod with no client setting hashes as it did before scopes existed.
- Which mods a friend visit compares. A Just you mod never counts. A World mod counts if its content has textures, textures_hd, shops, items, buildings or villagers (visit_scope_content), if its permissions name set_shop_goods or set_shop_open (they change a shop), or if its permissions are not a list of strings. Every other World mod does not count. That covers a mod with only lines, letters, calendar days or talk pools. No command makes a mod count. send_letter, give_item, take_item, take_bells, save and set_weather are refused on a visit, show_line, ask and play_sound reach only their own player, set_hat and set_shirt change only how the player's hat or shirt looks on their own screen, react moves only the player's own character, hold_tool moves a tool between the player's own pockets and hand, and seat_player, set_camera, keeper_say, show_picker and set_look change only the player and their own screen. A visitor sees the host's weather through the game itself, with or without the mod that set it. Only mods that count must match between the two towns. An optional dependency is a mod like any other here. When it is a World mod that counts, it is in the list, and installing it changes what a visit compares.
- The content keys that make a World mod count for visits, whatever its permissions. They are what a visitor must draw or meet in the town.
- What needs scope world, because it changes the town a visitor sees: a shops file (content.shops), a buildings file (content.buildings), a villagers file (content.villagers), a calendar file with a board notice, and the permissions set_weather, set_shop_goods, set_shop_open, sell and close_building. Everything else may be client (only you see it) or world.
- When two mods change the same thing, the last in load order wins it whole. For a shop that is per shop id: the later mod's blocks are that shop, and the earlier mod's change to it is not used. Two mods that change different shops both apply. The earlier mod's row in the Mods tab names the shop and the mod that has it. Inside the mod that has a shop, all its blocks for it apply. For a texture, the kind of file comes first. A file for one exact palette (tex1_..._<tlut>_<fmt>) beats any mod's every-palette file (tex1_..._$_<fmt>) for the same texture, whatever the order. Between two files of the same kind, the later mod's is drawn. A mod's texture of either kind beats the HD pack's.
- A villager's talk has five places for a mod's words: before, hello, topic, after and conversation. Each takes one line per talk, and every line names its place. Every mod's villager_talked handler runs, in load order, and the first line a handler returns for a place takes it. A conversation takes the whole talk, so it needs every place free; once one is taken, the event stops. Lines a script did not take a place with come from talk files, which are not first-wins: every mod's fitting pools of that place are put together and one line is picked from all of them, fresh on every talk.
- Developer mode reloads these while you play, with no restart: the content files named here, any .lua script ("scripts") and the files under content.textures and content.textures_hd (the second only while an HD pack is on). Developer mode means a mod loaded from a folder or from playac-mod dev. Each value is a content key, or "scripts".
- Developer mode loads a change to these only when the game restarts: mod.json and the content files named here. mod.json is read once at start, and so is a file added or removed. The buildings and villagers files are read once too: the game gives out building slots and villager ids at start. So is a language folder: the game builds its text archives once, at start. Each value is "mod.json" or a content key.
- Visiting with the host's mods. When every World mod of the host that counts is a reviewed version from the mod list, a visitor can load them for that visit only, after agreeing. They run with the host's world settings. Each mod's world values travel with the visit, are checked against what its mod.json allows, and are never kept on the visitor's game. A text setting the host changed from its default must pass the site's word checks (no rude words, contact details or risky phrases). If it does not, the visit is refused instead of lent. A client setting is the visitor's own. It keeps the value the visitor set on their installed copy of the mod, and it is the default when the visitor does not have the mod. Nothing is installed. The game restarts with the lent mods, and their scripts start with an empty store that is never saved. A lent mod acts only in the host's town. At home, in the restart before the trip and the one after it, its shop, Nook goods, board notices, items, renames and commands do nothing. It therefore never changes the visitor's own town or save. A mod installed from a file cannot be lent. Nothing is lent while mods are switched off for everyone. A set that would not load whole on the visitor's game, in the host's order, with the visitor's own Just you mods and under the same limits, is refused before the restart.
- The City's own mod set is a short list chosen by the site and changed only with a release. A City mod may hold only textures and messages. It has no shops, no scripts and no permissions.
- A calendar file with a board notice requires scope world. The board is the town's, and a visitor reads it.
- A calendar day's "letter" goes out once per day per town. It goes out only in the player's own town, not on a visit and not in The City. It counts against the mod's daily send_letter limit. A refusal is written to the Mod log, never to a script.
- The characters the game's font draws in a mod's lines (messages, talk lines, shop greetings, show_line and ask). Every printable ASCII character is drawn, except $ * ^ | \ which are each drawn as ?. The characters # + / ; are drawn by the font's own signs. [ ] { } are drawn as ( ), ` as ' and ~ as the villagers' wavy tilde. The letters and signs listed here are drawn too. Curly quotes, dashes, the ellipsis and a no-break space become their ASCII spelling. Any other character is drawn as ?. Letters and board notices take plain ASCII only. values holds the extra characters, from the font's own table.
- permissions requires scripts, because only a script can use a command.
- exports requires scripts, because only a script offers functions.
- Nothing of a mod runs outside the player's own game. At the title screen, at player select and in the intro no event fires, no timer fires, no command is applied, no calendar letter goes out and no town data is loaded, so data_migrated does not run there either. The title screen plays a demo in the player's own save with the clock set to a date in 2001. A script never sees that date. Whatever was waiting keeps waiting and carries on when play starts: a timer that came due fires then, and a command queued before a save and quit is applied then. The one part of a script that runs outside the game is its main chunk, at start, before a town loads.
- An event handler never changes the game. Each cmd.* call queues a command. The game applies the queue at one point in each frame: at the end of the game's update, after the world moves and before that frame is drawn. It applies commands only while the player is free, which means not in a talk, menu, cutscene, door or scene change. A sound (play_sound) is the one exception: it changes nothing, so it plays at the next point in a frame wherever the player is, and never waits behind a line. A command's result comes back as a command_finished event to the mod that queued it.
- Every command but set_hat, set_shirt and react is refused in The City. On a visit to a friend's town, send_letter, give_item, take_item, take_bells, save, set_weather and close_building are refused, because only the town owner's game changes a town, its weather, its buildings or a player's save. show_line, ask, play_sound, set_hat, set_shirt, react and hold_tool still run, for the visitor only, and so do the interior commands sell (the visitor pays from their own wallet into their own pockets), seat_player, set_camera, keeper_say, show_picker and set_look, which change only the visitor and their own screen. set_hat, set_shirt and react change only the player's own character and nothing saved.
- A letter's present and a given item follow the shop's item rules: no money, turnips, tickets, grab bags, fossils or reserve ids. give_item also takes this mod's own new item by its full id. Full pockets refuse a mod item, because a letter cannot carry its identity. A plain item comes by letter instead.
- In Lua an id is always a number, never a hex string. That holds for an item, a villager and a scene. JSON data files write an item as a string, "0x2800". The commands take an item as a number, as "0x2800", or as the mod's own "author.mod:thing".
- A setting is world or client. A world setting is part of the town. A friend visit compares it, and a visitor lent the mod runs the host's value. A client setting is the player's own. It is never compared and never sent, and on a visit each player runs their own value. A client setting may decide only what its own player sees or hears: a line, a question, a display choice. It may not decide what the town gets or gives up. The game checks this where it can. In an event that read a client setting with settings.get, a command that changes the town is refused with the code command-client-setting. Those commands are the values of this rule. The check covers one event. A value kept in a variable, in store or in a timer's data and used in a later event is not caught, and neither is a value passed through remote.call. timer.after is not refused after a client setting was read, because a timer that only shows its player a line later is a proper use. Those cases are the modder's to avoid. Their failure is silent: the host's town gets what the host's value says, while a visitor's copy of the mod runs the visitor's value and can show a line that does not match.
- Load order with optional dependencies. A present optional dependency loads before the mod that names it, exactly as a needed one does. An absent one changes nothing. Present means installed, switched on, loading and inside the range. A mod whose optional dependency is outside the range still loads, and that dependency counts as absent for it.
- A cycle through an optional dependency never stops a mod from loading. When every mod left to place waits for another, the earliest of them in the player's order whose needed dependencies are all placed loads next. It loads before the optional dependencies it was waiting for, and they load after it. Such a dependency is still present. remote.version and remote.call work in events. Only the promise that it loads first is dropped for that one mod, so its main chunk must not count on the dependency. A cycle made only of needed dependencies is still refused.
- content.buildings and content.villagers require scope world, and a mod id of at most 40 characters (defs.mod_id_bytes).
- A building kind or a villager is named by its key, <mod id>:<name>, which is what the save holds. The name is lowercase letters, digits and dashes, starting with a letter or digit, at most 23 characters, unique in its file. Renaming one is removing it and adding another: a town that held the old key keeps it, unused, until the mod with that key is back.
- The game holds 32 building kinds and 17 mod villagers across every enabled mod. Two of the building kinds are the shops built into the game, which load first, so players' mods share 30. A town stands at most 30 buildings, one per acre. They are given out in load order: a kind or villager past the last is left out, named on its mod's row, and a town that holds it keeps it, unused.
- A mod with content.language is a language pack. It needs scope client (it changes only the player's own screen and never counts for visits), and it may carry only textures and textures_hd beside it: no other content key and no scripts. At most one language pack runs: the game takes the first one switched on in load order and skips any other, saying why on its row.
- A language pack holds the game's own text, translated, so the site never stores or serves its files. The mod list refuses an upload that names content.language, by any route. Its author keeps it on GitHub, and a player installs it from a file or a GitHub link, which the player's browser fetches from GitHub itself. Account sync remembers it as a file install, without its files, and a visit never lends one.
- The files a language folder may hold, and nothing else: language.json (required), the font PNG it names, ui.json (menus, warnings and labels), rewrites.json (word rules for the disc's own text), and the text sets, each optional.
- How a language pack's text is written. UTF-8, one character to one font byte. A line break is \n. A glyph of language.json is drawn by its cell, before anything else. Otherwise a character is drawn only if the font draws it as itself: printable ASCII but $ * ^ | \ ` [ ] { }, the font's own # + / ; and ~, and the letters of font_characters. Any other character is refused, never replaced with ?, so a translator sees it. {NAME} or {NAME xx xx} is a control code by its name in language_tokens, with exactly that many argument bytes in two-digit hex, either case. {cell N} is the font cell N (0 to 255, never 127, 128 or 205). {CASE form}, {GENDER who a|b} and {PLURAL slot a|b} are the grammar codes of rule language_grammar. Any other { or } is refused. A key is an entry number in decimal with no leading zeros, and in item.json the item number as 4 lowercase hex digits. A key the file leaves out keeps the disc's text. Each entry, encoded, must fit its set's limit (language.<set>_bytes). Only the game knows how many entries a set has: it skips an index past the end, and says so in the mod log.
- The control codes a language pack's text may name, read from the game's own font code: each name, its code and how many argument bytes it takes. A token {NAME xx ...} encodes as 0x7F, the code, then the arguments. "insert" is the most bytes a name, number or letter put in by the code can add to a message beside the code itself: a message.json entry that could pass language.message_bytes that way keeps the game's own text, unless the game's own entry is as long.
- Grammar codes a language pack's text may use, read by the game, never by a disc without a pack. {CASE form} picks the form of the next inserted name: forms lists them, and an item or villager name gives them as an object (rule language_names); a missing form is the nom. {GENDER who masc|fem} or {GENDER who masc|fem|neut} picks text by gender: who is the player, the villager talking, or an inserted string (its name's "gender"). {PLURAL slot form|form...} picks text by the number in a string slot, with the plural forms of the pack's locale in plurals (CLDR order: zero one two few many other, only those the locale uses; a locale not listed has one|other). Text inside the choices follows rule language_text, with no CASE, GENDER or PLURAL inside and no code that rule language_steering lists. Encoded, CASE is 3 bytes and GENDER or PLURAL 4 bytes plus each choice and a byte for its length: the whole code counts against the cap. item.json, npc_name.json and ui.json take none of these, and no control code at all.
- The control codes that steer the game rather than shape the text: the end of the message, cancel, demo orders, a choice and its strings, the next message, the player's destiny, the speaker's mood, the music, the pocket, the GBA check, and the pair that stops the player from hurrying the text. Read from the game. A translated entry must hold the same steering codes, with the same argument bytes and in the same order, as the disc's entry it replaces: the game compares them and skips an entry that differs, keeping the disc's text. No GENDER or PLURAL form may hold one, since only one form runs, nor a code that ends or waits for a page (breaks): the game shortens some messages at their first {BUTTON}. values and breaks list them by their name in language_tokens.
- An item.json or npc_name.json value is text, or an object of the name's forms for {CASE}: nom (required) and any of the forms of rule language_grammar, each text with no control code, and optionally "gender" (m, f or n) for {GENDER}. Each form must fit the set's cap on its own.
- What each text set takes, as the game reads it. "sets": each set's entry count (a key must be below it) and which control codes its reader handles: all (message), letter (the letter and board readers: the codes of code_classes.letter), choice (the choice list: code_classes.choice) or none (plain text: string, npc_name, item). The grammar codes are allowed wherever any code is. A code outside its set's class is refused, since that reader never stops on a code it has no handler for. "item_ranges": the item numbers that name a record, [first, last, step]; an item.json key must be one. "aram": the bytes the two text archives share on the US disc (budget_us) and what the disc's own text uses (text_us), for a size estimate. "locked": the messages the game shows without taking A until the text is at its {CONTINUE}; a code of locked.codes there would wait for ever, so it is refused. Each set's longest entry is language.<set>_bytes. Read from the game itself.
- rewrites.json: word rules the game applies to the disc's own text when it starts, so a pack can change how everyone talks without holding a line of the game's script. "rules" is a list. At each place in an entry the first rule that matches and fits is used, and its text is not read again by another rule. "match" and "with" are plain text in the font, with no {CODE} and no line break. "whole_word": true matches only where no letter or digit stands on either side. "case": "keep" matches any case and writes "with" in the case it found: You gives Ye, YOU gives YE. Without it the case must be the same. A rule sees only the letters between two control codes, and never changes a code. It does not apply where its text would pass the entry's limit (with the names the game puts in), or make a line wider than its window or than the disc had it. A message whose rewritten page would pass the letters the talk window draws at once keeps the disc's text whole, unless the disc's own page is as long. "line_end" is a list of texts put before the . ! or ? that ends an entry's last sentence, in message.json, mail.json and mailc.json: entry n takes the text n modulo the list's length, so it is the same every time, and an empty text adds nothing. Rules apply to dialogue, letters, choices and strings, where a string is never made longer. They never apply to villager or item names, or to ui.json. An entry a set file gives is the pack's own and is not rewritten.
- ui.json: the strings built into the game's code (menus, warnings, labels, the port's own menus). The key set is closed: a key is one of "keys", <object>/<symbol> as the game names it (m_warning_ovl.o/wr_You_cant_hold), <object>/<symbol>/<row> for one row of a list, or pc/<file>/<id> for the port's own menus, and developer mode's export writes every one with its current text. A value is one line of plain letters in the text grammar: no control or grammar code and no \n, {cell N} allowed but not {cell 0} in a pc/ key. Encoded, it must fit its key's cap in "keys", never over language.ui_bytes. "keys" is read from the game's registry of these strings.
- A language pack's textures folder may name a picture by its symbol in the game instead of its Dolphin hash name: sym/<symbol>.png, so one pack fits every disc revision. A symbol is letters, digits and underscores, not starting with a digit. Which symbols the game draws only the game knows: a name it does not have is left out at boot, and the mod log says so. The text textures worth redrawing are listed in the language kit's textures.json.

## Files

### shops (`content.shops`)

Changes shops, each by its id: "nook", "flower", "redd" and the rest of the shop table. A shop takes one block, or a list of blocks. A block says what changes (goods, open, own_goods, prices, services, name, lines) and, with "when", when. Every field means the same on every shop. The shop table says which fields each shop has; a field a shop does not have is left out and the mod's row says so (rule shop_fields). While a block applies its goods join the shop's own, in at most half the spots of their kind (rounded up), or with "own_goods": false they are the whole stock. When several blocks apply at once their goods are sold together, and for a single value the last of them counts. The game itself, not the page or the mod list, refuses goods with no shelf model, money, turnips, tickets, grab bags, fossils and reserve ids, and raises a price below the item's buy-back to the buy-back. items.json lists what may be stocked. A good may be an item of the same mod, by its full id, at Nook's and the flower shop. Without a price a good takes the shop's own price. Shops are off in The City. When two switched-on mods change the same shop, the one later in the load order has that shop whole and the other's change to it is not used (rule load_order_last_wins). The earlier mod's row says so. (since api 1)

Schema:

```json
{
  "type": "object",
  "required": [
    "shops"
  ],
  "additionalProperties": false,
  "$defs": {
    "block": {
      "type": "object",
      "additionalProperties": false,
      "minProperties": 1,
      "not": {
        "required": [
          "when"
        ],
        "maxProperties": 1,
        "description": "A block needs at least one field besides \"when\"."
      },
      "description": "One change to a shop. It needs at least one field besides \"when\".",
      "properties": {
        "when": {
          "$ref": "#/$defs/when"
        },
        "open": {
          "type": "boolean",
          "description": "true: the shop is open while the block applies, also when its own hours have it shut. false: it is shut while the block applies. Leave it out for the shop's own hours."
        },
        "own_goods": {
          "type": "boolean",
          "description": "false: while the block applies the shop sells only the goods of the blocks that apply, and every spot of a kind they do not list is bare. true (the default): the goods join the shop's own, in at most half the spots of their kind, rounded up."
        },
        "goods": {
          "type": "array",
          "minItems": 1,
          "maxItems": 16,
          "description": "The goods. Each stands in a spot of its own kind. The shop table gives each shop's most goods in a block.",
          "items": {
            "type": "object",
            "required": [
              "item"
            ],
            "additionalProperties": false,
            "properties": {
              "item": {
                "type": "string",
                "description": "The item id as a string, \"0x\" and 4 hex digits, or the full id of an item in this mod's items file (author.mod:thing), at Nook's and the flower shop. Each item is listed at most once in a block. Two mod items may not share a base.",
                "anyOf": [
                  {
                    "pattern": "^0x[0-9a-fA-F]{4}$"
                  },
                  {
                    "pattern": "^([a-z0-9][a-z0-9-]{0,31}\\.[a-z0-9][a-z0-9-]{0,47}):([a-z0-9][a-z0-9-]{0,31})$"
                  }
                ]
              },
              "price": {
                "type": "integer",
                "minimum": 1,
                "maximum": 99999,
                "description": "The price in Bells. Leave it out for the shop's own price."
              },
              "when": {
                "$ref": "#/$defs/when"
              }
            }
          }
        },
        "price_percent": {
          "type": "integer",
          "minimum": 1,
          "maximum": 1000,
          "description": "While the block applies the shop asks this percent of its own price for every good with no price of its own. 100 is the game's price. Never below the buy-back."
        },
        "buy_back_percent": {
          "type": "integer",
          "minimum": 1,
          "maximum": 1000,
          "description": "While the block applies the shop pays this percent of what it would pay for what the player sells, never more than it asks for the item. Not turnips."
        },
        "services": {
          "type": "object",
          "minProperties": 1,
          "additionalProperties": {
            "type": "integer",
            "minimum": 1,
            "maximum": 99999,
            "description": "The service's price in Bells, 1 to 99999."
          },
          "description": "A service's price in Bells, by the service's name in the shop table (a haircut, a design, a dream, a fortune)."
        },
        "name": {
          "type": "string",
          "minLength": 1,
          "maxLength": 40,
          "pattern": "^[^\\n]*$",
          "description": "The shop's name where the game shows it: the flower shop's door sign while the shop is shut. One line."
        },
        "lines": {
          "type": "object",
          "minProperties": 1,
          "additionalProperties": {
            "anyOf": [
              {
                "type": "string",
                "minLength": 1,
                "maxLength": 160,
                "description": "1 to 160 characters, at most 3 line breaks."
              },
              {
                "type": "array",
                "minItems": 1,
                "maxItems": 8,
                "items": {
                  "type": "string",
                  "minLength": 1,
                  "maxLength": 160,
                  "description": "1 to 160 characters, at most 3 line breaks."
                }
              }
            ],
            "description": "One line, or a list of 1 to 8 lines the keeper picks from."
          },
          "description": "What the keeper says, by slot (the shop table lists each shop's). A slot is one line, or a list of 1 to 8 the keeper picks from each time."
        }
      }
    },
    "when": {
      "type": "object",
      "additionalProperties": false,
      "minProperties": 1,
      "description": "When the block or the good applies: while every key here holds. Leave it out for always.",
      "properties": {
        "hours": {
          "type": "object",
          "required": [
            "from",
            "to"
          ],
          "additionalProperties": false,
          "properties": {
            "from": {
              "type": "string",
              "pattern": "^([01][0-9]|2[0-3]):[0-5][0-9]$",
              "description": "From this time, on a 24-hour clock."
            },
            "to": {
              "type": "string",
              "pattern": "^([01][0-9]|2[0-3]):[0-5][0-9]$",
              "description": "Up to this time, on a 24-hour clock. It may be past midnight."
            }
          },
          "description": "HH:MM to HH:MM. From and to must differ."
        },
        "time": {
          "enum": [
            "morning",
            "day",
            "evening",
            "night"
          ],
          "description": "The game's four times of day: morning 5 to 12, day 12 to 17, evening 17 to midnight, night midnight to 5."
        },
        "season": {
          "enum": [
            "spring",
            "summer",
            "fall",
            "winter"
          ],
          "description": "Spring is March to May, summer June to August, fall September to November, winter December to February."
        },
        "weather": {
          "enum": [
            "clear",
            "rain",
            "snow"
          ],
          "description": "Cherry blossom and falling leaves count as clear."
        },
        "weekday": {
          "type": "array",
          "minItems": 1,
          "maxItems": 7,
          "uniqueItems": true,
          "items": {
            "enum": [
              "monday",
              "tuesday",
              "wednesday",
              "thursday",
              "friday",
              "saturday",
              "sunday"
            ],
            "description": "A day of the week, monday to sunday, in lowercase."
          },
          "description": "Only on these days of the week."
        },
        "month": {
          "type": "array",
          "minItems": 1,
          "maxItems": 12,
          "uniqueItems": true,
          "items": {
            "type": "integer",
            "minimum": 1,
            "maximum": 12,
            "description": "A month, 1 (January) to 12."
          },
          "description": "Only in these months, 1 (January) to 12."
        },
        "setting": {
          "type": "string",
          "pattern": "^[a-z][a-z0-9_]{0,31}$",
          "description": "The name of one of this mod's settings of type bool with scope world. Holds while it is on."
        }
      }
    }
  },
  "properties": {
    "$schema": {
      "type": "string"
    },
    "shops": {
      "type": "object",
      "minProperties": 1,
      "additionalProperties": false,
      "properties": {},
      "description": "The shops this file changes, by id. Each takes one block or a list of blocks."
    }
  }
}
```

### messages (`content.messages`)

Lines a script or another mod can use, by key. A script reads its own with message("key") and another mod's with message("author.mod:key"). This file cannot carry a $schema key, because every key is a line. Point your editor at messages.schema.json in its settings instead. (since api 1)

Schema:

```json
{
  "type": "object",
  "maxProperties": 256,
  "propertyNames": {
    "pattern": "^[a-z0-9_.-]{1,48}$"
  },
  "additionalProperties": {
    "type": "string",
    "minLength": 1,
    "description": "1 to 400 UTF-8 bytes. Lines wrap by width, not by a count of characters. A row holds 180 pixels of the game's font, which is about 24 letters. Narrow letters like i and l take less room, and wide ones like W and m take more. A page holds 4 rows."
  }
}
```

### textures (`content.textures`)

A folder of replacement textures, named the way Dolphin names a custom texture. A mod's texture beats the HD pack. Among mods, the one lower in the list wins. The exception is that a file for one exact palette beats any mod's "$" (every palette) file for the same texture (rule load_order_last_wins). All mods' DDS textures together may take 96 MB on the graphics card, or 24 MB on a phone. Their PNGs may take 96 MB of pixels, or 24 MB on a phone. A texture past its limit is left out and named on its mod's row. A mod's texture is read a little each frame after it is first drawn, so the game's own texture shows for a moment before it. Find a texture's name in the model viewer (/viewer/). (since api 1)

### textures_hd (`content.textures_hd`)

A folder of replacement textures that the game reads only while an HD pack is on, as the game's own HD art. The files are named exactly as in the textures folder, by the same rules, with the same refusals and the same limits. With an HD pack on, a file here beats the same name in any mod's textures folder and in the HD pack. With it off, the folder is never opened: its pictures take no pixels of the PNG and DDS limits and no graphics memory. Among mods, the one lower in the list wins. It is a folder of its own: not inside the textures folder, and not holding it. A picture for a mod's own model: name it after the model's material (front.png for the material front) and playac-mod pack names it for you. (since api 1)

### scripts (`scripts.main`)

Lua 5.4 source text, run once when the game starts. Bytecode is refused. The script registers handlers with on() and returns nothing. Each mod has its own Lua state, and mods cannot see each other's globals. (since api 1)

### items (`content.items`)

New furniture, each on a vanilla base piece. The game also refuses a base with no model, fossils, gyroids, clothing, design pieces and pieces a player carries as an item: umbrellas, fish, bugs, tools, balloons, fans, pinwheels and diaries. In the save, a mod item is its base piece. A file beside the save (mod-items.json) maps it back. Removing the mod therefore leaves the base piece behind, and reinstalling restores the mod item. That file belongs to the save it was written beside. Next to another save of the same town, such as a backup put back or an older town file imported, it is not used. Those pieces are then plain base pieces again. An item may carry its own pictures ("textures"). They replace the base piece's textures on that item alone, in a house and on Nook's floor. On the flower shop's bench a furniture good is a leaf. Every other copy of the base keeps its look. (since api 1)

Schema:

```json
{
  "type": "object",
  "required": [
    "items"
  ],
  "additionalProperties": false,
  "properties": {
    "$schema": {
      "type": "string"
    },
    "items": {
      "type": "array",
      "minItems": 1,
      "maxItems": 64,
      "items": {
        "type": "object",
        "required": [
          "id",
          "name",
          "base"
        ],
        "additionalProperties": false,
        "properties": {
          "id": {
            "type": "string",
            "pattern": "^[a-z0-9][a-z0-9-]{0,31}$",
            "description": "The item's own id. Its full id is <mod id>:<id>."
          },
          "name": {
            "type": "string",
            "pattern": "^[A-Za-z0-9](?:[A-Za-z0-9 '.,!&-]{0,14}[A-Za-z0-9'.,!&-])?$",
            "description": "1 to 16 characters: letters, digits, space and ' . , ! & -. It starts with a letter or digit and does not end with a space."
          },
          "base": {
            "type": "string",
            "pattern": "^0x[0-9a-fA-F]{4}$",
            "description": "A south-facing furniture id: 0x1000 to 0x1FFC or 0x3000 to 0x33C0, a multiple of 4."
          },
          "price": {
            "type": "integer",
            "minimum": 1,
            "maximum": 99999,
            "description": "The price in Bells. Leave it out for the base piece's price."
          },
          "textures": {
            "type": "string",
            "minLength": 1,
            "description": "A folder inside the mod with this item's own pictures: 1 to 16 .png or .dds files named like a texture mod's files, with the base piece's texture names. Only this item draws them. The folder may not be inside content.textures or hold it."
          }
        }
      },
      "description": "The new items. Each one stands on a base piece of the game's own furniture."
    }
  }
}
```

### mod-items sidecar (`none (engine-owned)`)

/save/card_a/mod-items.json. The game writes it beside the home save, and a mod never reads or writes it. It records which placed or carried base pieces are which mod item, and which renames have run. It rides in the cloud save and in a friend visit's town copy. (since api 1)

### letters (`content.letters`)

Letter templates that a mod command (send_letter) mails through the mailbox, named "<mod id>:<letter id>". The game wraps the body at the paper's width in its own font and refuses one that needs more than 6 lines. It also refuses a present that is money, turnips, a ticket, a grab bag, a fossil or not an item. Either scope. (since api 1)

Schema:

```json
{
  "type": "object",
  "required": [
    "letters"
  ],
  "additionalProperties": false,
  "properties": {
    "$schema": {
      "type": "string"
    },
    "letters": {
      "type": "array",
      "minItems": 1,
      "maxItems": 32,
      "items": {
        "type": "object",
        "required": [
          "id",
          "header",
          "body",
          "footer"
        ],
        "additionalProperties": false,
        "properties": {
          "id": {
            "type": "string",
            "pattern": "^[a-z0-9_.-]{1,48}$",
            "description": "Unique in the file."
          },
          "header": {
            "type": "string",
            "minLength": 1,
            "maxLength": 32,
            "description": "1 to 24 characters besides at most one {player}, where the name goes. No line break. Plain text: printable ASCII, no { or }."
          },
          "body": {
            "type": "string",
            "minLength": 1,
            "maxLength": 192,
            "description": "1 to 192 characters on at most 6 lines. Plain text: printable ASCII, no { or }."
          },
          "footer": {
            "type": "string",
            "minLength": 1,
            "maxLength": 32,
            "description": "The sign-off at the foot of the letter, 1 to 32 characters. Plain text: printable ASCII, no { or }. The mailbox list shows only its first 8 characters unless the letter has a sender."
          },
          "sender": {
            "type": "string",
            "minLength": 1,
            "maxLength": 8,
            "description": "Optional. The name in the mailbox list, 1 to 8 characters, which is all the list has room for. Without it the list shows the footer's first 8 characters, so \"The Lantern Keepers\" reads \"The Lant\". The letter itself always signs with the whole footer. Plain text: printable ASCII, no { or }."
          },
          "item": {
            "type": "string",
            "pattern": "^0x[0-9a-fA-F]{4}$",
            "description": "A present, optional."
          },
          "paper": {
            "type": "integer",
            "minimum": 0,
            "maximum": 63,
            "description": "The stationery, default 0."
          }
        }
      },
      "description": "The letter templates. A script mails one with cmd.send_letter, and a calendar day can name one."
    }
  }
}
```

### calendar (`content.calendar`)

Calendar days: dated days with safe effects only, and no script. A day can have a notice on the town bulletin board. The notice is posted once on the day in the player's own town, never on a visit or in The City, and needs scope world. A day can have villager lines: talk.json pools that name the day's id as their "day", in any place of the talk. A day with no notice and no letter is a date for those pools. A day can have a letter from the same mod's letters file. The letter is mailed once on the day to the player's mailbox in their own town, never on a visit or in The City, and counts against the mod's daily letter limit. A day cannot add decorations, because the game has no data format for them. (since api 1)

Schema:

```json
{
  "type": "object",
  "required": [
    "days"
  ],
  "additionalProperties": false,
  "properties": {
    "$schema": {
      "type": "string"
    },
    "days": {
      "type": "array",
      "minItems": 1,
      "maxItems": 16,
      "items": {
        "type": "object",
        "required": [
          "id",
          "date"
        ],
        "additionalProperties": false,
        "properties": {
          "id": {
            "type": "string",
            "pattern": "^[a-z0-9_.-]{1,48}$",
            "description": "Unique in the file."
          },
          "date": {
            "type": "object",
            "additionalProperties": false,
            "required": [
              "month"
            ],
            "description": "{month, day} (February 29 works) or {month, week 1 to 4 or \"last\", weekday 0 Sunday to 6}.",
            "properties": {
              "month": {
                "type": "integer",
                "minimum": 1,
                "maximum": 12,
                "description": "1 for January to 12 for December."
              },
              "day": {
                "type": "integer",
                "minimum": 1,
                "maximum": 31,
                "description": "The day of the month. Not with week or weekday."
              },
              "week": {
                "anyOf": [
                  {
                    "type": "integer",
                    "minimum": 1,
                    "maximum": 4
                  },
                  {
                    "enum": [
                      "last"
                    ]
                  }
                ],
                "description": "The week of the month: 1 to 4, or \"last\". Needs weekday."
              },
              "weekday": {
                "type": "integer",
                "minimum": 0,
                "maximum": 6,
                "description": "0 for Sunday to 6 for Saturday. Needs week."
              }
            }
          },
          "board": {
            "type": "string",
            "minLength": 1,
            "maxLength": 192,
            "description": "A bulletin board notice: 1 to 192 characters on at most 6 lines. Plain text: printable ASCII, no { or }. Needs scope world."
          },
          "letter": {
            "type": "string",
            "pattern": "^[a-z0-9_.-]{1,48}$",
            "description": "The id of a letter in this mod's letters file, mailed on the day. It is mailed once per town per day, the first time the player is free in their own town. It follows the same rules as cmd.send_letter: it goes to the mailbox or else the post office, and counts against the daily letter limit. No permission or script is needed."
          }
        }
      },
      "description": "The dated days."
    }
  }
}
```

### talk (`content.talk`)

Villager lines placed in a villager's talk. A talk is the hello, which ends in a menu (an errand, a chat, never mind); when the player chats, the game picks a topic, fresh every time: small talk (plain chat, the time of day, the weather, the month), a trade, a letter they got, a memory, a hint, or news of an event. Every pool's "place" says where its line goes; there is no default: "before" the hello (the hello and everything after it still play), as the "hello" (the menu and the topic still play; only an everyday greeting is replaced, never a hello with news such as a bee sting or a collection finished), as the "topic" (instead of the topic the game picked when it is one of the pool's "topics", small talk when it names none; the talk ends after it, as small talk does), "after" the topic (one more message before a chat ends), or the whole "conversation" (no hello, no menu, no topic: the pool's pages, then the talk ends). A line is one page or a list of pages. A special talk (a first meeting, an errand, a villager moving out, the first-job errands) never uses a pool, nor do a new player's first ten chats, whose topics are tips. For each place, the most specific pools that fit are used: this villager, else this personality, else everyone. A pool fits when its season, time, weather and calendar day, if it names them, are the ones now. Each pool that fits rolls its chance; the lines of the pools that pass are put together, from every mod, and one is picked, never the one this villager said last when there is another. When the most specific pools all roll no, that place stays the game's. A script's villager_talked line takes its place first. A pool kept to a calendar "day" speaks only on that day, in its place, like any other pool. A conversation pool is used only when no script took any place. Nothing is saved. Either scope. Pools run in The City too. (since api 1)

Schema:

```json
{
  "type": "object",
  "required": [
    "pools"
  ],
  "additionalProperties": false,
  "properties": {
    "$schema": {
      "type": "string"
    },
    "pools": {
      "type": "array",
      "minItems": 1,
      "maxItems": 32,
      "items": {
        "type": "object",
        "required": [
          "place",
          "lines"
        ],
        "additionalProperties": false,
        "properties": {
          "place": {
            "enum": [
              "before",
              "hello",
              "topic",
              "after",
              "conversation"
            ],
            "description": "Required: where the line goes in the talk. before: ahead of the hello. hello: instead of an everyday hello. topic: instead of the topic the game picked after a chat answer. after: after the topic, before a chat ends. conversation: the whole talk."
          },
          "topics": {
            "anyOf": [
              {
                "const": "any"
              },
              {
                "type": "array",
                "minItems": 1,
                "maxItems": 6,
                "uniqueItems": true,
                "items": {
                  "enum": [
                    "small_talk",
                    "trade",
                    "letter",
                    "memory",
                    "hint",
                    "news"
                  ]
                }
              }
            ],
            "description": "Only with \"place\": \"topic\": the topics the line may stand in for. Default small_talk. \"any\" is all six. A first-job tip, the birthday question and \"should I move?\" are never replaced."
          },
          "personality": {
            "enum": [
              "normal",
              "peppy",
              "lazy",
              "jock",
              "cranky",
              "snooty"
            ],
            "description": "Not with villager."
          },
          "villager": {
            "anyOf": [
              {
                "type": "string",
                "minLength": 1,
                "maxLength": 8,
                "pattern": "^[^:]*$",
                "description": "A villager's name, any case."
              },
              {
                "type": "string",
                "maxLength": 64,
                "pattern": "^[a-z0-9][a-z0-9-]*\\.[a-z0-9][a-z0-9-]*:[a-z0-9][a-z0-9-]{0,22}$",
                "description": "A mod villager's key: its mod's id, a colon and its name in villagers.json (API 1.2)."
              }
            ],
            "description": "A villager's name, any case, or a mod villager's key. Not with personality."
          },
          "season": {
            "enum": [
              "spring",
              "summer",
              "fall",
              "winter"
            ],
            "description": "Only in this season: spring is March to May, summer June to August, fall September to November, winter December to February."
          },
          "time": {
            "enum": [
              "morning",
              "day",
              "evening",
              "night"
            ],
            "description": "Only at this time of day, the game's own four: morning 5 to 12, day 12 to 17, evening 17 to midnight, night midnight to 5."
          },
          "weather": {
            "enum": [
              "clear",
              "rain",
              "snow"
            ],
            "description": "Only in this weather. Cherry blossom and falling leaves count as clear."
          },
          "day": {
            "type": "string",
            "pattern": "^[a-z0-9_.-]{1,48}$",
            "description": "Only on this day: the id of a day in the same mod's calendar file. This is how a calendar day gets villager lines, in any place."
          },
          "chance": {
            "type": "integer",
            "minimum": 1,
            "maximum": 100,
            "description": "Talks in 100 where this pool's line is said, when the pool fits. Default 100: every talk it fits."
          },
          "lines": {
            "type": "array",
            "minItems": 1,
            "maxItems": 32,
            "items": {
              "anyOf": [
                {
                  "type": "string",
                  "minLength": 1,
                  "maxLength": 160,
                  "description": "A page: 1 to 160 characters, at most 3 line breaks."
                },
                {
                  "type": "array",
                  "minItems": 1,
                  "maxItems": 8,
                  "items": {
                    "type": "string",
                    "minLength": 1,
                    "maxLength": 160,
                    "description": "A page: 1 to 160 characters, at most 3 line breaks."
                  },
                  "description": "A line of 1 to 8 pages, each starting on a clean window."
                }
              ],
              "description": "A villager line: one page, or a list of 1 to 8 pages."
            },
            "description": "The pool's lines. The game picks one each time."
          }
        }
      },
      "description": "The pools. A pool has a place in the talk, speaks for everyone, for one personality or for one villager, and can be kept to a season, a time of day, the weather or a calendar day."
    }
  }
}
```

### buildings (`content.buildings`)

New buildings a player places in the map editor, each a kind named by its key, <mod id>:<kind>. A body is the tailor's shell with your colors and sign, or your own model with its own footprint. A building has layouts (how it stands in an acre, each at its anchor tile), hours, a keeper, a room with furniture, a map label and an opening notice. What the keeper says and does is the mod's script. Needs scope world: a visitor meets the building, so the mod counts for visits. The game holds 32 kinds across all mods, in load order, and the two shops built into the game take 2 of them first, so players' mods share 30. A town stands at most 30, one per acre. Every file a building names must be in the mod. A town keeps a placed building whose mod is gone, unused, until the mod is back. (since api 1)

Schema:

```json
{
  "type": "object",
  "required": [
    "buildings"
  ],
  "additionalProperties": false,
  "properties": {
    "$schema": {
      "type": "string"
    },
    "buildings": {
      "type": "object",
      "minProperties": 1,
      "maxProperties": 8,
      "propertyNames": {
        "pattern": "^[a-z0-9][a-z0-9-]{0,22}$"
      },
      "additionalProperties": {
        "type": "object",
        "required": [
          "name",
          "body",
          "layouts",
          "interior"
        ],
        "additionalProperties": false,
        "properties": {
          "name": {
            "type": "string",
            "minLength": 1,
            "maxLength": 24,
            "description": "Required: the building's name, 1 to 24 characters on one line. The sign, the map and the editor show it."
          },
          "body": {
            "type": "object",
            "additionalProperties": false,
            "description": "Required: what the building looks like outside. Either a shell the game ships, reskinned ({ \"shell\", \"palette\", \"sign\" }), or the mod's own model ({ \"model\", \"collision\" }), never both.",
            "properties": {
              "shell": {
                "enum": [
                  "tailor"
                ],
                "description": "The shell: tailor is the tailor's body, Able's shop with your colors and sign. Its footprint is the shell's own."
              },
              "palette": {
                "type": "string",
                "pattern": "^[^#]+\\.[Pp][Nn][Gg]$",
                "description": "A shell's colors: a PNG 16 pixels wide and 2 tall, summer on the top row and winter below, each pixel one of the shell's 16 colors in order, used as they are. Without it the shell keeps its own."
              },
              "sign": {
                "type": "string",
                "pattern": "^[^#]+\\.[Pp][Nn][Gg]$",
                "description": "A shell's sign: a PNG 64 pixels square of at most 16 colors, used as its palette as they are, drawn upright: rows 0 to 30 are the board, and rows 32 to 59 of columns 0 to 29 the shingle. Fully see-through pixels are left clear. Without it the shell keeps its own."
              },
              "model": {
                "type": "string",
                "pattern": "^[^#]+\\.[Aa][Cc][Mm]$",
                "description": "A custom body: the .acm model the playac-mod tool makes from your .glb. Since API 1.2, an object named door in the model is its door leaf, made closed in the doorway: it swings open about its right-hand edge as the player walks in and shuts behind them. Without one the door is part of the walls and does not move."
              },
              "collision": {
                "type": "object",
                "required": [
                  "cells",
                  "door"
                ],
                "additionalProperties": false,
                "description": "Required with a model: the tiles the building stands on and its door.",
                "properties": {
                  "cells": {
                    "type": "array",
                    "minItems": 1,
                    "maxItems": 15,
                    "items": {
                      "type": "array",
                      "minItems": 2,
                      "maxItems": 2,
                      "items": {
                        "type": "integer",
                        "minimum": -4,
                        "maximum": 4,
                        "description": "dx, then dz: tiles from the anchor, -4 to 4."
                      },
                      "description": "[dx, dz]: tiles east (dx) and south (dz) of the anchor, -4 to 4."
                    },
                    "description": "Every tile the building covers, [dx, dz] from the anchor, the anchor [0, 0] among them, each once. 1 to 15 tiles, all within 4 of the anchor."
                  },
                  "door": {
                    "type": "object",
                    "required": [
                      "dx",
                      "dz",
                      "facing"
                    ],
                    "additionalProperties": false,
                    "description": "The doorstep: a tile next to the building, not one of its cells, that the player walks up to.",
                    "properties": {
                      "dx": {
                        "type": "integer",
                        "minimum": -4,
                        "maximum": 4,
                        "description": "Tiles east of the anchor."
                      },
                      "dz": {
                        "type": "integer",
                        "minimum": -4,
                        "maximum": 4,
                        "description": "Tiles south of the anchor."
                      },
                      "facing": {
                        "enum": [
                          "south"
                        ],
                        "description": "The side of the building the door is on: south, the only side the game opens a model's door on. The tile north of the doorstep must be one of the cells."
                      }
                    }
                  }
                }
              },
              "sign_hd": {
                "type": "string",
                "pattern": "^[^#]+\\.[Pp][Nn][Gg]$",
                "description": "Optional, only with shell and sign: the sign for an HD pack, a PNG 512 pixels square drawn upright like sign, in any colors. Without it an HD pack shows sign."
              }
            }
          },
          "layouts": {
            "type": "array",
            "minItems": 1,
            "maxItems": 8,
            "description": "Required: 1 to 8 ways the building can stand in an acre, each at its own anchor tile. The map editor offers each that fits; the save holds its index, so add a new layout at the end and never move one.",
            "items": {
              "type": "object",
              "required": [
                "name",
                "ground",
                "anchor"
              ],
              "additionalProperties": false,
              "properties": {
                "name": {
                  "type": "string",
                  "pattern": "^[a-z0-9][a-z0-9-]{0,22}$",
                  "description": "Required: lowercase letters, digits and dashes, 1 to 23, unique in the building."
                },
                "ground": {
                  "enum": [
                    "plain",
                    "paved",
                    "flat"
                  ],
                  "description": "Required: plain is the acre's own grass. paved is the museum acre's ground, its cobble pad under the door. flat is a level acre with a paved yard round the building, clearing the acre once when placed."
                },
                "anchor": {
                  "type": "array",
                  "minItems": 2,
                  "maxItems": 2,
                  "items": {
                    "type": "integer",
                    "minimum": 0,
                    "maximum": 15,
                    "description": "x, then z: 0 to 15."
                  },
                  "description": "Required: the tile [x, z] of the acre (0 to 15) the building stands at. A town keeps only which layout it holds, so a layout is one spot: to offer other spots, add more layouts."
                },
                "decor": {
                  "type": "array",
                  "minItems": 1,
                  "maxItems": 24,
                  "description": "Optional: up to 24 pieces planted once when the building is placed, each a flower, a tree or a furniture piece, anywhere in the acre.",
                  "items": {
                    "type": "object",
                    "required": [
                      "item",
                      "dx",
                      "dz"
                    ],
                    "additionalProperties": false,
                    "properties": {
                      "item": {
                        "type": "string",
                        "pattern": "^0x[0-9A-Fa-f]{4}$",
                        "description": "A flower, a tree or a furniture piece, \"0x\" and 4 hex digits: 0x0800 to 0x0869 (the field's flowers and trees, like 0x084B a red tulip or 0x0804 a tree), 0x1000 to 0x1FFF or 0x3000 to 0x33C7."
                      },
                      "dx": {
                        "type": "integer",
                        "minimum": -15,
                        "maximum": 15,
                        "description": "Tiles east of the anchor, -15 to 15: the piece must land inside the acre (the anchor's tile plus it is 0 to 15)."
                      },
                      "dz": {
                        "type": "integer",
                        "minimum": -15,
                        "maximum": 15,
                        "description": "Tiles south of the anchor, -15 to 15: the piece must land inside the acre (the anchor's tile plus it is 0 to 15)."
                      }
                    },
                    "description": "A piece: its item and where it stands from the anchor."
                  }
                }
              },
              "description": "A layout: how and where the building stands in an acre."
            }
          },
          "hours": {
            "type": "object",
            "additionalProperties": false,
            "description": "Optional: when the door opens. Without it the building is always open.",
            "properties": {
              "open": {
                "type": "integer",
                "minimum": 0,
                "maximum": 23,
                "description": "The hour it opens, 0 to 23."
              },
              "close": {
                "type": "integer",
                "minimum": 1,
                "maximum": 24,
                "description": "The hour it shuts, 1 to 24, not open's. At or before open it shuts past midnight: open 7 and close 2 is 7:00 to 2:00."
              },
              "closed_days": {
                "type": "array",
                "maxItems": 6,
                "uniqueItems": true,
                "items": {
                  "enum": [
                    "sunday",
                    "monday",
                    "tuesday",
                    "wednesday",
                    "thursday",
                    "friday",
                    "saturday"
                  ],
                  "description": "A weekday, sunday to saturday."
                },
                "description": "Weekdays it stays shut all day."
              }
            }
          },
          "keeper": {
            "type": "object",
            "required": [
              "npc",
              "x",
              "z"
            ],
            "additionalProperties": false,
            "description": "Optional: who stands inside. What they say and do is the mod's script (the keeper_talked event).",
            "properties": {
              "npc": {
                "type": "string",
                "minLength": 1,
                "maxLength": 8,
                "description": "joan, or a villager's name from the villagers list (/schemas/villagers.json), any case. A villager wears cloth."
              },
              "cloth": {
                "type": "string",
                "pattern": "^0x[0-9A-Fa-f]{4}$",
                "description": "Optional, only for a villager: the shirt they wear, \"0x\" and 4 hex digits. Without it, their own."
              },
              "x": {
                "type": "integer",
                "minimum": 0,
                "maximum": 640,
                "description": "Where they stand in the room, in the game's units (40 a tile), 0 to 640."
              },
              "z": {
                "type": "integer",
                "minimum": 0,
                "maximum": 640,
                "description": "The same, front to back."
              },
              "floor": {
                "type": "array",
                "minItems": 4,
                "maxItems": 4,
                "items": {
                  "type": "integer",
                  "minimum": 0,
                  "maximum": 640,
                  "description": "In the game's units, 0 to 640."
                },
                "description": "Optional: the box [x0, z0, x1, z1] of the room the keeper walks in: she follows the customer round it as Nook does, to the point of it nearest them, and walks over when the player points at a good from far. x0 at most x1, z0 at most z1, each 0 to 640. Without it the keeper stands at x, z and only turns."
              }
            }
          },
          "interior": {
            "type": "object",
            "additionalProperties": false,
            "description": "Required: the room inside.",
            "properties": {
              "room": {
                "type": "string",
                "pattern": "^[^#]+\\.[Aa][Cc][Mm]$",
                "description": "Optional: the room's own .acm model. Without it the shell's room."
              },
              "floor": {
                "type": "string",
                "pattern": "^[^#]+\\.[Pp][Nn][Gg]$",
                "description": "Optional: the floor picture, a PNG 128 pixels square of at most 16 colors."
              },
              "wall": {
                "type": "string",
                "pattern": "^[^#]+\\.[Pp][Nn][Gg]$",
                "description": "Optional: the wall picture, a PNG 64 pixels wide and 128 tall (the upper half first) of at most 16 colors."
              },
              "furniture": {
                "type": "array",
                "minItems": 1,
                "maxItems": 32,
                "description": "Optional: up to 32 pieces set in the room.",
                "items": {
                  "type": "object",
                  "required": [
                    "item",
                    "x",
                    "z"
                  ],
                  "additionalProperties": false,
                  "properties": {
                    "item": {
                      "type": "string",
                      "pattern": "^0x[0-9A-Fa-f]{4}$",
                      "description": "A furniture piece, \"0x\" and 4 hex digits."
                    },
                    "x": {
                      "type": "integer",
                      "minimum": 0,
                      "maximum": 15,
                      "description": "Tile from the west wall, 0 to 15."
                    },
                    "z": {
                      "type": "integer",
                      "minimum": 0,
                      "maximum": 15,
                      "description": "Tile from the back wall, 0 to 15."
                    },
                    "dir": {
                      "type": "integer",
                      "minimum": 0,
                      "maximum": 3,
                      "description": "Optional: 0 south (default), 1 east, 2 north, 3 west."
                    },
                    "top": {
                      "type": "boolean",
                      "description": "Optional: true stands the piece on the one below it, on the room's second layer (a vase on a table). false (default) stands it on the floor."
                    }
                  },
                  "description": "A piece: its item, its tile and the way it faces."
                }
              },
              "bgm": {
                "enum": [
                  "shop",
                  "house",
                  "quiet"
                ],
                "description": "Optional: the music. shop (default), house, or quiet."
              },
              "light": {
                "enum": [
                  "warm",
                  "day",
                  "dim"
                ],
                "description": "Optional: the light. warm (default), day or dim."
              },
              "wallpaper": {
                "type": "string",
                "pattern": "^0x[0-9A-Fa-f]{4}$",
                "description": "Optional: a wallpaper off the disc for the walls, \"0x\" and 4 hex digits, 0x2700 to 0x2742. Not with wall."
              },
              "carpet": {
                "type": "string",
                "pattern": "^0x[0-9A-Fa-f]{4}$",
                "description": "Optional: a carpet off the disc for the floor, \"0x\" and 4 hex digits, 0x2600 to 0x2642. Not with floor."
              },
              "models": {
                "type": "array",
                "minItems": 1,
                "maxItems": 8,
                "description": "Optional: up to 8 pieces of furniture the room draws with your own model while it is up. Each furniture item at most once.",
                "items": {
                  "type": "object",
                  "required": [
                    "item",
                    "model"
                  ],
                  "additionalProperties": false,
                  "description": "A model: the furniture it stands in for and the .acm it draws.",
                  "properties": {
                    "item": {
                      "type": "string",
                      "pattern": "^0x[0-9A-Fa-f]{4}$",
                      "description": "The furniture piece, \"0x\" and 4 hex digits, any facing: every piece of it in the room draws as model."
                    },
                    "model": {
                      "type": "string",
                      "pattern": "^[^#]+\\.[Aa][Cc][Mm]$",
                      "description": "The .acm model the playac-mod tool makes from your .glb."
                    },
                    "height": {
                      "type": "integer",
                      "minimum": 0,
                      "maximum": 60,
                      "description": "Optional: how high the seat is, in the game's units, 0 (default) to 60."
                    },
                    "sit": {
                      "type": "boolean",
                      "description": "Optional: true lets the player sit in it like a chair. false (default): it is not a seat."
                    }
                  }
                }
              },
              "music": {
                "type": "object",
                "required": [
                  "stereo",
                  "disc"
                ],
                "additionalProperties": false,
                "description": "Optional: a K.K. song playing on a stereo in the room. The stereo must be one of furniture's pieces.",
                "properties": {
                  "stereo": {
                    "type": "string",
                    "pattern": "^0x[0-9A-Fa-f]{4}$",
                    "description": "The stereo, a piece of furniture's list, \"0x\" and 4 hex digits, any facing."
                  },
                  "disc": {
                    "type": "string",
                    "pattern": "^0x[0-9A-Fa-f]{4}$",
                    "description": "The K.K. song, \"0x\" and 4 hex digits, 0x2A00 to 0x2A36."
                  }
                }
              },
              "goods": {
                "type": "array",
                "minItems": 1,
                "maxItems": 8,
                "description": "Optional: 1 to 8 tiles of the room's second layer where the shop's goods stand, set out from shop's goods each time the room is built. A on one is furniture_used with top true.",
                "items": {
                  "type": "array",
                  "minItems": 2,
                  "maxItems": 2,
                  "items": {
                    "type": "integer",
                    "minimum": 0,
                    "maximum": 15,
                    "description": "x, then z: 0 to 15."
                  },
                  "description": "A tile [x, z] of the room, each 0 to 15, each tile once."
                }
              }
            }
          },
          "pole": {
            "type": "string",
            "pattern": "^0x[0-9A-Fa-f]{4}$",
            "description": "Optional: a furniture piece planted by the door once, the building's trade sign."
          },
          "map": {
            "type": "object",
            "additionalProperties": false,
            "description": "Optional: how the town map shows it: its label, an icon, and the pictures it draws over the acre.",
            "properties": {
              "label": {
                "type": "string",
                "minLength": 1,
                "maxLength": 16,
                "description": "1 to 16 characters. Without it, the name."
              },
              "icon": {
                "type": "string",
                "pattern": "^[^#]+\\.[Pp][Nn][Gg]$",
                "description": "A grey PNG 16 pixels square: every pixel black, white or a grey between. Without it, a plain mark."
              },
              "picture": {
                "type": "string",
                "pattern": "^[^#]+\\.[Pp][Nn][Gg]$",
                "description": "The picture the town map draws over the acre: a PNG 16 pixels square of at most 3 colors (clear, the outline, the fill; fully see-through pixels count as one)."
              },
              "picture_small": {
                "type": "string",
                "pattern": "^[^#]+\\.[Pp][Nn][Gg]$",
                "description": "The same for the compact map: a PNG 16 pixels square of at most 3 colors."
              },
              "picture_hd": {
                "type": "string",
                "pattern": "^[^#]+\\.[Pp][Nn][Gg]$",
                "description": "Only with picture: picture for an HD pack, a PNG 128 pixels square in any colors."
              },
              "picture_small_hd": {
                "type": "string",
                "pattern": "^[^#]+\\.[Pp][Nn][Gg]$",
                "description": "Only with picture_small: picture_small for an HD pack, a PNG 128 pixels square in any colors."
              }
            }
          },
          "lines": {
            "type": "string",
            "pattern": "^[a-z0-9_.-]{1,48}$",
            "description": "Optional: a prefix of keys in this mod's messages file (content.messages, which it then needs). The keeper's lines are the keys that start with it and a dot: <lines>.greeting is what the keeper says when no script takes the talk."
          },
          "handbill": {
            "type": "object",
            "additionalProperties": false,
            "description": "Optional: what a town gets the first day the building stands.",
            "properties": {
              "open": {
                "type": "string",
                "minLength": 1,
                "maxLength": 192,
                "description": "The notice on the board, 1 to 192 characters. {acre} in it becomes the acre's name, like B-3."
              },
              "letter": {
                "type": "string",
                "minLength": 1,
                "maxLength": 192,
                "description": "A letter to every player, 1 to 192 characters. {acre} in it becomes the acre's name, like B-3."
              },
              "from": {
                "type": "string",
                "minLength": 1,
                "maxLength": 15,
                "description": "The letter's signature, 1 to 15 characters on one line."
              },
              "paper": {
                "type": "integer",
                "minimum": 0,
                "maximum": 63,
                "description": "The letter's stationery, 0 to 63. Without it, the game's own."
              }
            }
          },
          "shop": {
            "enum": [
              "flower",
              "barber"
            ],
            "description": "Optional: a shop of the shop table that is a building (flower or barber). Its blocks in shops.json open, shut, name and stock this building. Two buildings may not name the same shop."
          }
        },
        "description": "A building kind, by its name: the key is <mod id>:<name>."
      },
      "description": "Required: 1 to 32 building kinds by name (lowercase letters, digits and dashes, 1 to 23)."
    }
  }
}
```

### villagers (`content.villagers`)

New villagers, each named by its key, <mod id>:<name>, who move in like any other. A villager stands in for a villager of the game of the same species: the save holds that villager in its place, its base when the base is not already in the town or standing in for another mod villager there, otherwise another of the species, so a player without the mod, or a GameCube, meets that villager with this one's memories. A look is pictures over the species' body or a model rigged to its skeleton. Talk pools (talk.json) find a mod villager by its name or its key. Needs scope world: a visitor meets the villager, so the mod counts for visits. The game holds 17 mod villagers across all mods, in load order. (since api 1)

Schema:

```json
{
  "type": "object",
  "required": [
    "villagers"
  ],
  "additionalProperties": false,
  "properties": {
    "$schema": {
      "type": "string"
    },
    "villagers": {
      "type": "object",
      "minProperties": 1,
      "maxProperties": 17,
      "propertyNames": {
        "pattern": "^[a-z0-9][a-z0-9-]{0,22}$"
      },
      "additionalProperties": {
        "type": "object",
        "required": [
          "name",
          "catchphrase",
          "species",
          "personality",
          "base",
          "look"
        ],
        "additionalProperties": false,
        "properties": {
          "name": {
            "type": "string",
            "minLength": 1,
            "maxLength": 8,
            "description": "Required: 1 to 8 characters the game's font has."
          },
          "catchphrase": {
            "type": "string",
            "minLength": 1,
            "maxLength": 10,
            "description": "Required: 1 to 10 characters the game's font has."
          },
          "species": {
            "enum": [
              "alligator",
              "anteater",
              "bear",
              "bird",
              "bull",
              "cat",
              "chicken",
              "cow",
              "cub",
              "dog",
              "duck",
              "eagle",
              "elephant",
              "frog",
              "goat",
              "gorilla",
              "hippo",
              "horse",
              "kangaroo",
              "koala",
              "lion",
              "mouse",
              "octopus",
              "ostrich",
              "penguin",
              "pig",
              "rabbit",
              "rhino",
              "sheep",
              "squirrel",
              "tiger",
              "wolf"
            ],
            "description": "Required: the species, whose body and skeleton the villager uses."
          },
          "personality": {
            "enum": [
              "normal",
              "peppy",
              "lazy",
              "jock",
              "cranky",
              "snooty"
            ],
            "description": "Required: the personality."
          },
          "base": {
            "type": "string",
            "minLength": 1,
            "maxLength": 8,
            "description": "Required: a villager of the same species from the villagers list (/schemas/villagers.json), any case. The save holds them in this villager's place, so a player without the mod (or a GameCube) meets them instead."
          },
          "voice_of": {
            "type": "string",
            "minLength": 1,
            "maxLength": 8,
            "description": "Optional: a villager from the villagers list (/schemas/villagers.json), any case, of any species, whose voice this one speaks with. Without it, the base villager's voice."
          },
          "look": {
            "type": "object",
            "additionalProperties": false,
            "description": "Required: either pictures over the species' own body ({ \"textures\" }) or a model rigged to its skeleton ({ \"model\" }), never both.",
            "properties": {
              "textures": {
                "type": "object",
                "minProperties": 1,
                "additionalProperties": false,
                "description": "The pictures, any of them. What is left out stays the base villager's.",
                "properties": {
                  "body": {
                    "type": "string",
                    "pattern": "^[^#]+\\.[Pp][Nn][Gg]$",
                    "description": "A PNG 64 by 32 pixels: the body sheet as the model viewer exports it."
                  },
                  "eyes": {
                    "type": "array",
                    "minItems": 1,
                    "maxItems": 8,
                    "items": {
                      "type": "string",
                      "pattern": "^[^#]+\\.[Pp][Nn][Gg]$",
                      "description": "A PNG 32 by 16 pixels."
                    },
                    "description": "1 to 8 eye pictures, in the game's blink order. Past the last, the first is used."
                  },
                  "mouths": {
                    "type": "array",
                    "minItems": 1,
                    "maxItems": 6,
                    "items": {
                      "type": "string",
                      "pattern": "^[^#]+\\.[Pp][Nn][Gg]$",
                      "description": "A PNG 32 by 16 pixels."
                    },
                    "description": "1 to 6 mouth pictures, in the game's talk order. Past the last, the first is used."
                  }
                }
              },
              "model": {
                "type": "string",
                "pattern": "^[^#]+\\.[Aa][Cc][Mm]$",
                "description": "A model rigged to the species' skeleton: the .acm the playac-mod tool makes from your .glb."
              }
            }
          },
          "house": {
            "type": "object",
            "additionalProperties": false,
            "description": "Optional: their house. What is left out is the base villager's.",
            "properties": {
              "wall": {
                "type": "string",
                "pattern": "^0x[0-9A-Fa-f]{4}$",
                "description": "Wallpaper, \"0x\" and 4 hex digits, 0x2700 to 0x2742."
              },
              "floor": {
                "type": "string",
                "pattern": "^0x[0-9A-Fa-f]{4}$",
                "description": "A carpet, \"0x\" and 4 hex digits, 0x2600 to 0x2642."
              },
              "furniture": {
                "type": "array",
                "minItems": 1,
                "maxItems": 16,
                "items": {
                  "type": "string",
                  "pattern": "^0x[0-9A-Fa-f]{4}$",
                  "description": "A furniture piece."
                },
                "description": "1 to 16 pieces."
              }
            }
          },
          "clothes": {
            "type": "string",
            "pattern": "^0x[0-9A-Fa-f]{4}$",
            "description": "Optional: the shirt they wear, \"0x\" and 4 hex digits, 0x2400 to 0x24FE. Without it, the base villager's."
          },
          "umbrella": {
            "type": "string",
            "pattern": "^0x[0-9A-Fa-f]{4}$",
            "description": "Optional: the umbrella they carry, 0x2204 to 0x222B. Without it, the base villager's."
          },
          "moves_in": {
            "type": "boolean",
            "description": "Optional: true (default) puts them among the villagers who may move in. false: only a script or the map editor brings them."
          }
        },
        "description": "A villager, by its key name: the key is <mod id>:<name>."
      },
      "description": "Required: 1 to 17 villagers by name in the key (lowercase letters, digits and dashes, 1 to 23)."
    }
  }
}
```

### language (`content.language`)

A language pack: the game's own text in another language, and the font cells it needs. The folder holds language.json, optionally the font PNG it names, and any of the text sets: message.json (dialogue), string.json, select.json, super.json, superz.json, ps.json, psz.json, mail.json, maila.json, mailb.json, mailc.json, npc_name.json (villager names) and item.json (item names). rewrites.json, if present, gives word rules for the entries no set file names. Any other file is refused. A text set maps entry numbers to text, and a number the set leaves out keeps the disc's text. Developer mode exports the player's own disc text as a complete folder to start from. Needs scope client, and the site never hosts one. (since api 1)

### language-json (`content.language`)

What the language is and the font cells it adds. glyphs maps one character to a font cell: no two glyphs share a cell. font names the whole font atlas, a PNG beside language.json: a 16 by 16 grid of 12 by 16 cells, 192 by 256 pixels or 2 or 4 times that, the glyphs drawn in its alpha. Cell n is row n / 16, column n % 16. (since api 1)

Schema:

```json
{
  "type": "object",
  "required": [
    "locale",
    "name"
  ],
  "additionalProperties": false,
  "properties": {
    "locale": {
      "type": "string",
      "pattern": "^[a-z]{2,3}(-[A-Z]{2})?$",
      "description": "The language code, like ru or pt-BR."
    },
    "name": {
      "type": "string",
      "minLength": 1,
      "maxLength": 40,
      "description": "The language's own name for itself, 1 to 40 characters."
    },
    "font": {
      "type": "string",
      "pattern": "^[A-Za-z0-9_-][A-Za-z0-9_.-]*\\.png$",
      "description": "Optional. The font atlas, a .png file in the language folder."
    },
    "glyphs": {
      "type": "object",
      "maxProperties": 160,
      "description": "At most 160 glyphs. A key is one character, not ASCII and not a control character.",
      "additionalProperties": {
        "type": "object",
        "required": [
          "cell"
        ],
        "additionalProperties": false,
        "properties": {
          "cell": {
            "type": "integer",
            "minimum": 1,
            "maximum": 255,
            "not": {
              "enum": [
                127,
                128,
                205
              ],
              "description": "cells 127, 128 and 205 are the escapes and the line break"
            },
            "description": "The font cell, 1 to 255, never 127, 128 or 205."
          },
          "width": {
            "type": "integer",
            "minimum": 1,
            "maximum": 12,
            "description": "Optional. How far the glyph advances, in pixels. Default: the game's width for that cell."
          },
          "upper": {
            "type": "string",
            "minLength": 1,
            "maxLength": 1,
            "description": "Optional. The capital the game's CAPITAL_LETTER code turns this letter into: a glyph key or a character the font draws."
          },
          "fallback": {
            "type": "string",
            "minLength": 1,
            "maxLength": 3,
            "description": "Optional. 1 to 3 characters the font draws on its own, shown for this glyph by a game without the pack (a friend's, in a visit). Default: the letter, digit or sign that cell has in the game's font, or ? when it has none."
          }
        }
      }
    },
    "keyboard": {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "lower",
        "upper"
      ],
      "description": "Optional. The in-game keyboard's letter pages: lower and upper, each 4 rows, every row text that encodes to exactly 10 keys, each a glyph or a character the font draws (no control code). \"\\n\" is the Enter key: row 3's last key, and nowhere else.",
      "properties": {
        "lower": {
          "type": "array",
          "minItems": 4,
          "maxItems": 4,
          "items": {
            "type": "string",
            "minLength": 1,
            "description": "One row: text that encodes to exactly 10 keys."
          },
          "description": "The small letters page, 4 rows."
        },
        "upper": {
          "type": "array",
          "minItems": 4,
          "maxItems": 4,
          "items": {
            "type": "string",
            "minLength": 1,
            "description": "One row: text that encodes to exactly 10 keys."
          },
          "description": "The capital letters page, 4 rows."
        }
      }
    }
  }
}
```

### language-text (`content.language`)

One text set of a language pack: message.json, string.json, select.json, super.json, superz.json, ps.json, psz.json, mail.json, maila.json, mailb.json, mailc.json, npc_name.json or item.json. An object of entry number to text. Keys are decimal with no leading zeros, and in item.json the item number as 4 lowercase hex digits. The text follows rule language_text; an item or villager name may be an object of its forms (rule language_names). (since api 1)

Schema:

```json
{
  "type": "object",
  "propertyNames": {
    "type": "string",
    "pattern": "^(0|[1-9][0-9]{0,8}|[0-9a-f]{4})$",
    "description": "The entry number, below the set's count (rule language_set_limits). In item.json the item id as 4 hex digits, inside one of the item records."
  },
  "additionalProperties": {
    "oneOf": [
      {
        "type": "string",
        "description": "The entry's text in the language pack's grammar (rule language_text)."
      },
      {
        "type": "object",
        "required": [
          "nom"
        ],
        "additionalProperties": false,
        "description": "item.json and npc_name.json only: the name's forms (rule language_names).",
        "properties": {
          "nom": {
            "type": "string",
            "description": "The nom form."
          },
          "gen": {
            "type": "string",
            "description": "The gen form."
          },
          "dat": {
            "type": "string",
            "description": "The dat form."
          },
          "acc": {
            "type": "string",
            "description": "The acc form."
          },
          "ins": {
            "type": "string",
            "description": "The ins form."
          },
          "pre": {
            "type": "string",
            "description": "The pre form."
          },
          "loc": {
            "type": "string",
            "description": "The loc form."
          },
          "voc": {
            "type": "string",
            "description": "The voc form."
          },
          "gender": {
            "type": "string",
            "enum": [
              "m",
              "f",
              "n"
            ],
            "description": "The name's gender, for {GENDER}."
          }
        }
      }
    ],
    "description": "One entry, keyed by its number: its text, or in item.json and npc_name.json the name's forms."
  }
}
```

### language-ui (`content.language`)

The strings built into the game's code, by the symbol the game names them with (rule language_ui). (since api 1)

Schema:

```json
{
  "type": "object",
  "propertyNames": {
    "type": "string",
    "pattern": "^(?:[A-Za-z0-9_]+\\.o/[A-Za-z_][A-Za-z0-9_]*(?:/(?:0|[1-9][0-9]{0,3}))?|pc/[A-Za-z0-9_]+/[A-Za-z0-9_.-]+)$",
    "description": "A string the game names: <object>/<symbol>, <object>/<symbol>/<row> or pc/<file>/<id>. Only the keys developer mode's export writes are taken."
  },
  "additionalProperties": {
    "type": "string",
    "description": "The string, in the language pack's grammar with no control code."
  }
}
```

### language-rewrites (`content.language`)

Word rules for the disc's own text (rule language_rewrites). (since api 1)

Schema:

```json
{
  "type": "object",
  "required": [
    "rules"
  ],
  "additionalProperties": false,
  "properties": {
    "rules": {
      "type": "array",
      "minItems": 1,
      "maxItems": 256,
      "description": "1 to 256 rules, tried in this order: put a longer phrase before the words in it.",
      "items": {
        "type": "object",
        "required": [
          "match",
          "with"
        ],
        "additionalProperties": false,
        "description": "One rule.",
        "properties": {
          "match": {
            "type": "string",
            "minLength": 1,
            "maxLength": 40,
            "description": "The text to look for: 1 to 40 letters of the font."
          },
          "with": {
            "type": "string",
            "maxLength": 40,
            "description": "The text to put there, at most 40 letters. \"\" takes the match out."
          },
          "whole_word": {
            "type": "boolean",
            "description": "Optional. true: only where no letter or digit stands on either side. Default: false."
          },
          "case": {
            "type": "string",
            "enum": [
              "keep"
            ],
            "description": "Optional. \"keep\": match any case, and write \"with\" in the case found. Default: the case must be the same."
          }
        }
      }
    },
    "line_end": {
      "type": "array",
      "minItems": 1,
      "maxItems": 16,
      "description": "Optional. 1 to 16 texts, one of them put before the end of an entry's last sentence. Entry n takes number n modulo the list's length.",
      "items": {
        "type": "string",
        "maxLength": 40,
        "description": "One text, at most 40 letters. \"\" adds nothing."
      }
    }
  }
}
```

## Lua globals

| name | params | returns | what |
|---|---|---|---|
| `on` | event: string, fn: function | nil | Registers a handler for an event. Call it while the mod's own script loads, not from inside a handler and not from a function another mod calls with remote.call. The event must be in mod.json's scripts.events. At most 16 handlers per event. A handler gets one table, e, holding the event's fields. since api 1 |
| `log` | ...: any | nil | Writes a line to the Mods tab's Mod log and the browser console as "[Mods] <id>: ...". Arguments are joined with spaces. A line is cut at 299 bytes. At most 20 lines per event and 500 per session. A refused cmd.* or timer.* call writes a line of its own, and those lines count toward the same two limits. A script error or stop is written to the Mod log too, with a Lua traceback, whatever the limits. The log keeps the newest 400 lines of all mods. When it is full, the oldest line of the mod with the most lines goes first, so one mod cannot push out another mod's lines. since api 1 |
| `message` | key: string | string\|nil | A line from a messages file. "key" reads this mod's own line, and "author.mod:key" reads another mod's. Returns nil when there is no such line. since api 1 |
| `game` |  |  | Read-only facts about the game. since api 1 |
| `store` |  |  | A small saved table per mod, per town. It holds strings, numbers and booleans, up to 8 KB per mod per town. It travels with the town (cloud save, backups, Export with mod data). No town is loaded while the main chunk runs, so get answers nil and set raises an error there. On a visit or in The City it lives in memory only. store.player is this player's part of it. store.client is a separate store per browser. A key cannot start with a control character (a byte under 0x20). Every store.set, store.player.set and store.client.set writes the mod's file in the save folder before it returns. The browser keeps the save folder in IndexedDB at the game's next save sync. That sync happens at a game save, and for the cloud at a mod-data upload at most every 2 minutes. A tab closed before that sync loses the last sets. Daily command counts and the rng counter are written the same way. since api 1 |
| `settings` |  |  | The mod's settings from mod.json "settings", as the player set them on the Mods tab. They are read when the game starts. since api 1 |
| `remote` |  |  | Calls between mods. One mod offers named functions and another calls them. Values are deep copies of nil, booleans, numbers, strings and tables of them, within 64 KB, 16 levels, 4096 values and 8 results. The called function runs on the caller's budget and clock, and going over stops the caller. Its commands count toward the caller's per-event limit. Its rng draws from its own counter. A call into a mod that is already running is refused. since api 1 |
| `cmd` |  |  | The commands, each named in mod.json permissions. Most queue an effect that the game applies at the end of a frame's update, before the frame is drawn: the call returns the command's id, and command_finished says how it ended. The rest are set at the call and return true: set_shop_goods, set_shop_open, set_hat, set_shirt, react and hold_tool, and the interior commands sell, set_camera, set_look and close_building. cmd.show_picker returns its panel's id, and its moves come back as picker_changed. When a command is refused at once, it returns nil, a message and a code (command_codes). In The City every command but set_hat, set_shirt and react is refused at once. On a visit send_letter, give_item, take_item, take_bells, save, set_weather and close_building are refused at once; the rest run, for the visitor only (rule commands_host_only). A command refused at once counts against no daily limit. A command queued at home and applied after the player left comes back as a failed command_finished, and its count is given back. since api 1 |
| `rng` | m: integer\|nil, n: integer\|nil | number\|integer | Seeded random numbers. rng() gives a number in [0,1), rng(n) a whole number 1..n and rng(m, n) a whole number m..n. The seed is the mod, the town, the game day and how many numbers this mod has drawn in this town on this game day. Each call in a day therefore gives another number, and a reload cannot reroll. The count is saved with the town store at the end of a run that drew numbers, and a reload carries on from it. If the tab closes before that write, the same numbers come again, never new ones. A new game day starts the count at 0, and changing the game's clock gives other numbers. The count is kept in memory only away from home, for a lent mod and before a town loads. Inside a remote.call, the called mod draws from its own counter. math.random and math.randomseed are not available. Use rng(). since api 1 |
| `timer` |  |  | Timers. A script asks to be called later, and the game sends it a timer_fired event. Time is counted on the game's clock in whole game minutes, so a timer keeps counting while the game is closed and fires at the first chance after it is due. A timer never fires at the title screen or at player select. It fires once play has started (the rule own_game_only). Timers belong to the town. They are kept in this mod's town store, count toward its store.bytes and survive a save and a reload. On a visit, in The City and for a lent mod they live in memory only and are gone when the town changes. Scene changes do not touch them. A mod may have timers.per_mod waiting in one town. since api 1 |

- `game.time`(): The game's clock now.
- `game.day_number`(): The game clock's day as one whole number: days since 2000-01-01. It goes up by one each game day, so it tells one day from the next without date maths.
- `game.pockets`(): The items the player holds, in slot order: { { slot, item, mod_item, tool }, ... }. Only held items are listed, so an empty slot has no entry. Returns {} when the pockets are empty or before a town is loaded.
- `game.bells`(): The wallet, or nil before a town is loaded.
- `game.town`(): The town: { name, id, year, month, day, hour, minute, weekday, season }, or nil before a town is loaded. season is spring, summer, fall or winter, the word talk pools and shops use.
- `game.villagers`(): The town's villagers: { { id, name, species, personality, key }, ... }. Returns {} before a town is loaded.
- `game.player`(): The player playing this game: who they are, where they stand, what they hold and what they are doing, or nil before a town is loaded. A town has up to 4 residents, each playing it from their own save slot. Every call reads the game as it is now, so it is cheap to call from any event, such as button_pressed or timer_fired. On a visit it is the visitor, standing in the host's town. Where the player stands and what they do (every field after id) is nil while the scene is still being built, such as in day_started as the game starts.
- `game.calendar_today`(): The ids of this mod's own calendar days that fall on the town's date today, in file order. Returns {} when there are none, or before a town is loaded. Only the calling mod's days are listed.
- `game.weather`(): The weather where the player is now: { kind, intensity }, or nil before a town is loaded. kind is clear, rain or snow, the words shops and talk pools use: cherry blossom petals and falling leaves count as clear. Indoors it is the weather outside, on the island it is the island's, and on a visit it is the weather of the town being visited. Reading it changes nothing and needs no permission.
- `game.place`(): Where the player is now: { scene, name, island, acre, acre_x, acre_z, unit_x, unit_z }, or nil before a town is loaded. scene and name are the scene, as scene_entered gives them. The acre fields are there only outdoors in the town or on the island, standing in an acre the town map shows. It names the acre and the square inside it, one of the 16 by 16 squares of an acre, the way the town map does; game.player() gives the exact position. Both are only ever the player's own: a mod never sees where another player is. On a visit it is the place in the town being visited, the same town game.town() names. Reading it changes nothing and needs no permission.
- `game.input`(): The player's game inputs right now: { a, b, x, y, z, l, r, start, dpad_up, dpad_down, dpad_left, dpad_right, c_up, c_down, c_left, c_right, stick_x, stick_y }. Each button is true while held. The player's game inputs are the controller the game itself reads, so a keyboard key, a controller button and the on-screen touch pad are all the same button here, with the player's own key and button settings applied. A mod never sees which key was typed: the keyboard reaches it only through the buttons it plays, and nothing reaches it while the game's text editor is open (writing a letter or a name, by keyboard or by controller). It is nil while the text editor is open. Use it for a stick or a combination, such as L held while A is pressed; use button_pressed for a single press. It reads the controller when it is called, which in a button event that waited for a busy frame is a frame or two after the press.
- `game.can_pay`(price: integer): true when the player can pay that many Bells at a shop: the wallet and the Bell bags in the pockets together, the check cmd.sell makes. nil before a town is loaded. Reading it changes nothing and needs no permission.
- `game.shop`(id: string): What shops.json blocks and scripts say of a shop now, for a mod whose script keeps that shop (a building's keeper): nil when nothing applies. { name, open, price_percent, services = { <service> = Bells }, lines = { <slot> = a line, one of a list picked each time }, goods = { [item] = price } } with every mod's blocks in, the view the game's own shops read. The Pampered Paw honours "barber" with it, the flower shop "flower". Reading it changes nothing and needs no permission.
- `game.event_active`(name: string): true while a retail event runs in this town, false when it does not, nil for a name the game does not know. The one name today is turnip_seller: the turnip seller's Sunday morning, which can run past noon while she is still in town. Reading it changes nothing and needs no permission.
- `game.item_price`(item: integer|string): The game's own price for an item in this town, the number Nook's store and the flower shop start from: a town's own fruit costs less than a fruit from away. A mod item by its full id answers its base piece's price. nil for a number that is no item, or before a town is loaded. Reading it changes nothing and needs no permission.
- `store.get`(key: string): A value this mod saved in this town, or nil. It is nil while the main chunk runs. Integers come back as integers.
- `store.set`(key: string, value: string|number|boolean|nil): Saves a string, number or boolean under a key in this town. nil deletes the key. Keys are up to 64 bytes and strings up to 1024. A set that would take this town's store over 8 KB raises an error and changes nothing. So does a set before a town is loaded, in the main chunk.
- `store.town`(): Which town the store is for now, as an opaque text that changes when the town does ("v:..." away from home). nil before a town is loaded. Compare it to reload what you keep in locals when the player moves to another town.
- `store.client`: The per-browser store. It has the same get, set and limits, with one store per mod per browser whatever town is loaded.
- `store.player`: This player's part of the town store. It has the same get and set, per mod, per town, per player (game.player().id). It lives inside the mod's town store and shares its 8 KB. Before a town is loaded, get answers nil and set raises an error. With a town but no player in the game yet, get answers nil and set raises its own error (no player is in the game yet). When a resident is deleted, everything mods saved for them here is deleted too and its room is given back. A new resident in that save slot starts with nothing. On a visit it lives in memory only.
- `settings.get`(name: string): A setting's value: the player's, else the default. It is a boolean, an integer or a string. nil for a name the mod does not declare.
- `remote.add`(name: string, fn: function): Offers a function to other mods, while the script loads. Names are 1 to 32 of a-z 0-9 _, at most 32 per mod. With mod.json "exports", only the names it lists.
- `remote.call`(mod: string, name: string, ...: any): Calls a function another running mod offers. Its errors come back as yours, and it keeps running. When the mod is one of this mod's optional_depends and it is absent, nothing is called and nothing is raised: the call returns nil, a message and a code from dependency_codes.
- `remote.has`(mod: string, name: string): Whether a running mod offers that function.
- `remote.version`(mod: string): Whether a mod this one names in depends or optional_depends is present, and at what version. Returns its version, such as "1.2.0", when it loaded inside the range. Returns nil, a message and a code from dependency_codes when it did not. Ask in an event. In the main chunk an optional dependency that the cycle rule placed after this mod has loaded no script yet.
- `cmd.send_letter`(t: table): Queues a letter in the player's own mailbox. The post office keeps it when the mailbox is full. The save holds an ordinary letter, so it loads without the mod.
- `cmd.give_item`(item: integer|string|table): Queues an item into the first empty pocket. With full pockets it comes by letter. Also takes this mod's own new item by its full id (author.mod:thing). A mod item is given with its identity, as a shop sells it, and full pockets refuse it.
- `cmd.show_line`(text: string): Queues a line shown in a message box with no one speaking, like the game's own "My pockets are full!", once the player is free. One line or question at a time.
- `cmd.ask`(t: table): Queues a question with 2 to 4 answers in that same speakerless message box. The pick comes back as a question_answered event.
- `cmd.take_item`(t: table): Asks the player to hand over items from their pockets. The game shows its own question, which names the item, the count and this mod. The mod's name stands between quotes, and a mod item is named as the pockets show it. A script cannot change that text. On yes the items leave the pockets and command_finished says via taken. On no, or when the window closes with no pick, nothing is taken and command_finished carries command-declined. It is refused with command-not-held when the pockets do not hold that many. Only plain pocket slots count. A wrapped present or an item held for a villager's errand is never taken. Items a command cannot give cannot be taken either (money bags, turnips, tickets, grab bags, fossils). It is refused on a visit and in The City, so a lent mod can never take anything.
- `cmd.take_bells`(t: table): Asks the player to pay Bells from their wallet. The game shows its own question, which names the amount and this mod. The mod's name stands between quotes. A script cannot change that text. On yes the Bells leave the wallet and command_finished says via taken. On no, or when the window closes with no pick, nothing is taken and command_finished carries command-declined. It is refused with command-not-held when the wallet holds less than the amount, so the wallet never goes below zero. The bank account and money bags in the pockets are never touched. It is refused on a visit and in The City, so a lent mod can never take anything.
- `cmd.save`(): Asks the game to save the town, as the Autosave setting does, for a mod such as a save-anywhere button. The game writes the home save only where the player could save at Gyroid: outdoors in their own town, in free control, with no menu, talk or scene change. It writes a settled copy of the town and never changes the town being played, so nothing is lost or doubled however often it runs. command_finished says via saved, or via unchanged when nothing changed since the last save (nothing is written). It is refused with command-indoors inside a house, a shop or any place that is not the town outdoors, command-busy when the player is not in free control, command-dream in a dream, command-not-ready before a save is loaded or while the page is replacing the save, command-too-soon within commands.save_spacing_seconds of any mod's last save, and command-save-failed when the write itself fails. It is refused on a visit and in The City, because a visitor's game does not hold the town it stands in. It does not run what Gyroid's save does on top: a villager's mood and clothes reach the save at the next change of scene or Gyroid save.
- `cmd.set_weather`(kind: string, intensity: string|nil): Sets the town's weather for the rest of the game day: kind "clear", "rain" or "snow", and for rain or snow an intensity, "light" (when left out) or "heavy". Heavy rain is a storm, with lightning in June to August, and heavy snow is a blizzard. The game changes it as its own weather changes: the last drops or flakes fall, then the new weather fades in with its light and sound. Villagers, fish, bugs and the rain sound follow it as they follow any rainy or snowy day. The next game day the game rolls its own weather again, and a day after rain or snow can bring a rainbow and a gyroid, as after a real rainy day. A reload the same day keeps it. Only weather the game itself could roll on that date is allowed. Clear is always allowed. Rain is allowed from February 25 to November 15, and snow from November 1 to February 24, but neither on the days the game keeps clear: January 1 to 7, April 1 to 8 (the cherry blossoms), April 20, October 31 and December 31. On an event day the event's weather holds, and the player's first day of work for Nook stays dry. Those are refused with command-weather. command_finished says via set, or via unchanged when the town already has that weather as game.weather() reads it: cherry blossom petals and falling leaves count as clear, so on those days "clear" is unchanged and the petals or leaves stay, and putting back the weather a mod read changes nothing. While a change of weather is under way the command waits for it to end. It is refused on a visit and in The City, because the host's game decides the weather and a visitor sees the host's. Needs scope world.
- `cmd.play_sound`(name: string): Plays one of the game's own sound effects, by its name in sounds.json: a jingle, a menu tick, a page turn. Only this player hears it: in a visit the friend does not, and nothing reaches the town or the save. Every sound in the list is one the game plays once and stops on its own, never a sound that loops. A sound changes nothing, so it does not wait for the player to be free: it plays at the end of the next frame's update, in a talk or a menu too. command_finished says via played. At most commands.sounds_per_event in one event and commands.sounds_per_minute in any minute for each mod (command-event-cap, command-sound-cap). A name not in sounds.json is refused with command-args. While an NES game is being played the game's sound is the NES game's, and a sound is refused with command-no-sound. It is refused in The City.
- `cmd.set_shop_goods`(shop: string, goods: table|nil): Sets a shop's goods for the rest of the game day, as one more block after the mod's shops.json blocks for that shop. It is set at the call, with no queue, no daily cap and no command_finished, and applies from the next frame, also when the shop is shut, and is gone when the day changes or the game restarts, so set it again in day_started. nil clears it. Only for a shop with goods in the shop table, and refused when a mod later in the load order changes that shop. Needs scope world.
- `cmd.set_shop_open`(shop: string, open: boolean|nil): Opens or shuts a shop for the rest of the game day, as one more block after the mod's shops.json blocks for that shop. true opens it, false shuts it, nil clears it. It is set at the call, with no queue, no daily cap and no command_finished, and applies from the next frame and is gone when the day changes or the game restarts. Only for a shop with open in the shop table, and refused when a mod later in the load order changes that shop. Needs scope world.
- `cmd.set_hat`(picture: string|nil): Puts a picture from the mod's own files on the hat of the player playing this game, in place of the design or the shirt the hat wears. nil takes it off. It is set at the call, with no queue, no daily cap and no command_finished, and shows from the next frame. The picture is the path of a PNG inside the mod, like "hats/stripes.png": exactly 32 x 32 pixels, every pixel opaque, at most 16 colours, as an Able Sisters design. Keep it outside the mod's textures folder. A mod's hat beats a design on the hat. When two mods set one, the mod later in the load order wins. The hat is this player's own, by who they are and their home town, so a hat set at home stays on when they visit a friend or go to The City. Only this player's own screen draws it: friends on a visit and players in The City see the hat as the game would draw it. Nothing is saved: the hat is gone when the game restarts. A reload of the mod's script in developer mode keeps it. Keep the player's pick in store.player and set it again from scene_entered. Away from home store.player starts empty, so set the hat only when the store holds a pick: a nil there is no reason to take it off. It changes only how the player looks, so it works in a Just you mod, on a visit and in The City.
- `cmd.set_shirt`(picture: string|nil): Puts a picture from the mod's own files on the shirt of the player playing this game, in place of the clothes they wear. nil takes it off. It is set at the call, with no queue, no daily cap and no command_finished, and shows from the next frame. The picture is the path of a PNG inside the mod, like "shirts/stripes.png": exactly 32 x 32 pixels, every pixel opaque, at most 16 colours, as an Able Sisters design, and it wraps the body and the sleeves the way a design does. Keep it outside the mod's textures folder. It beats the clothes the player wears: putting on other clothes changes what is underneath, and the picture stays on top until the mod takes it off. The hat matches the shirt, as in the game, so with no design or mod hat on the hat it wears the picture too. When two mods set one, the mod later in the load order wins. The shirt is this player's own, by who they are and their home town, so a shirt set at home stays on when they visit a friend or go to The City. Only this player's own screen draws it: friends on a visit and players in The City see the clothes the player wears. Nothing is saved: the shirt is gone when the game restarts, and the save keeps the clothes the player wears. A reload of the mod's script in developer mode keeps it. Keep the player's pick in store.player and set it again from scene_entered. Away from home store.player starts empty, so set the shirt only when the store holds a pick: a nil there is no reason to take it off. It changes only how the player looks, so it works in a Just you mod, on a visit and in The City.
- `cmd.react`(name: string): Plays one of the reactions from the reactions bar on the player's own character: "hooray", "dance", "hug", "thanks", "ouch", "trip", "spin", "hide" or "pose". It is the same reaction the bar plays, so friends on a visit and players in The City see it as they see one from the bar. It is set at the call, with no queue, no daily cap and no command_finished: the game is asked there and then, and the reaction plays from the next frame for at most 1.5 seconds; any move from 0.3 seconds on walks out of it. Only from standing, walking or running, and only while the player is free: refused (command-busy) during a menu, a talk, a message, a door, a cutscene or a scene change, and refused (command-cannot-react) when the game says no, such as while sitting, swinging a tool or holding furniture. One reaction at a time: once one is taken the player is in it, so another call in the same moment, or in a player_acted handler (the player is in the action that just started), is refused with command-busy. React from a later moment, such as a timer. At most commands.reacts_per_minute a minute for each mod (command-minute-cap). It moves only the player's own body and changes nothing saved, so it works in a Just you mod, on a visit and in The City. When it plays, player_acted fires with reacted.
- `cmd.hold_tool`(tool: string|nil): Takes a tool from the player's own pockets into their hand, or puts the tool in hand away, as the pocket menu's Equip and Put Away do: the tool and the pocket slot trade places, and the player takes it out from the next frame, with its sparkle. tool is one of game.player().tool's words, "axe", "net", "rod", "shovel" or "umbrella", and a golden tool counts as its kind. The first pocket slot holding one is taken; a wrapped present or an item held for a villager's errand never is. nil puts the tool in hand into the first empty pocket. It is true at once when the hand already holds that kind, or nothing for nil. It is set at the call, with no queue, no daily cap and no command_finished. Only when the player could open the pockets now, standing, walking or running: refused (command-busy) during a menu, a talk, a message, a door, a cutscene or a scene change, and while swinging a tool, sitting or carrying something. Refused (command-indoors) where tools stay in the pockets, such as inside a building, (command-not-held) when the pockets hold no such tool, and (command-no-room) for nil with full pockets. The pockets are the player's own and are saved with them, so it works in a Just you mod and on a visit, and like every command it is refused in The City (command-city). A mod lent for a visit may use it only on that visit (command-lent-home).
- `cmd.sell`(sale: table): The shop's till, inside a talk with a mod building's keeper (keeper_talked, keeper_answered or a furniture_used check). In one go: the player's money is checked, the wallet and Bell bags in the pockets as at every shop; a free pocket is found; the item goes in (a mod item keeps its identity); the Bells are taken, breaking a bag when the wallet is short; then item_bought fires with shop set to the building's key. With no item it is a service, like a haircut: only the Bells. It is set at the call, with no queue, no daily cap and no command_finished, so the handler knows at once which line to say. An item's price may not be below what Nook pays for it (command-price). Needs scope world. A service may also be settled while this mod's own fitting is open (set_look with fitting), the salon's till after the chair. Refused outside those (command-no-talk) and in The City. On a visit the player pays from their own wallet into their own pockets.
- `cmd.seat_player`(seat: table): Walks the player to the tile in front of the seat at unit (x, z) of this mod building's room, gives them their legs back and sits them down, the way the salon seats a customer. It starts once no talk holds the player. command_finished says via = "seated" once they are settled in the seat, or code command-not-seated when the seat is not there or something took the player away. One seat walk at a time (command-in-use). Only inside a mod building.
- `cmd.set_camera`(preset: string): Holds a camera shot in this mod building's room until it is changed or the player leaves: chair frames the face of the player (the salon's mirror shot), counter frames the keeper, default gives the room its own camera back. It is set at the call, with no queue, no daily cap and no command_finished. Only this player's screen.
- `cmd.keeper_say`(line: string): The keeper of this mod building says a line, with their name plate, outside any talk, and a seated player hears it without standing up: the salon's sign-off from the chair. It waits for any talk that is up to end. command_finished says via = "said" once the player closed it.
- `cmd.show_picker`(panel: table|nil): Opens a picker panel over the game, which the page draws: a title, one to commands.picker_groups groups of one to commands.picker_options options, a confirm and a cancel button. Each option has a label and may have a picture: a PNG in the mod ("faces/curly.png"), or face:<n> (0 to 7) and tone:<n> (0 to 8), which the page draws from the player's own disc in the player's colours. The player's pad drives the panel while it is up. Each move of the cursor and the close come back as picker_changed events to this mod. One panel at a time (command-in-use). cmd.show_picker(nil) closes this mod's own panel with no picker_changed event, and returns its id, or nil when none was open.
- `cmd.set_look`(look: table): Sets the player's face (0 to 7: in this game the face is the hair colour and the eyes) and skin tone (0 to 8, kept from fading). It is set at the call, with no queue, no daily cap and no command_finished. With fitting = true the look is tried on: the game keeps the look the player walked in with and puts it back on every way out the script did not settle, leaving the room, the scene ending or a visit being saved, so a look nobody paid for is never kept. { keep = true } settles the fitting, { undo = true } puts the look back now. It changes the player's own look, so it works in a Just you mod and on a visit.
- `cmd.close_building`(shut: table): Shuts the door of one of this mod's own buildings (another mod's is command-permission), with a sign the player reads when they knock, and sends its keeper away, until a number of game minutes has passed or until an hour of the clock: a keeper's day off, or Joan out on her Sunday round. It is set at the call, with no queue, no daily cap and no command_finished, and it is held in memory: set it again from day_started or hour_changed after a restart. Needs scope world. Refused on a visit.
- `timer.after`(minutes: integer, name: string, data: string|number|boolean|nil): Sets a timer that fires once, at least that many game minutes from now. It returns the timer's id. When it is refused it returns nil, a message and a code (timer_codes). Setting a timer rewrites the town store, so it is charged to the event's budget like store.set.
- `timer.cancel`(id: integer): Cancels a waiting timer of this mod in this town. It answers true when there was one. A timer that already fired, or an id from another town, answers false.
## Events (scripts.events)

List each event a script handles in mod.json `scripts.events`. Every handler gets ONE table, `e`: `on("day_started", function(e) ... end)`. A field marked `?` is nil when there is nothing to say.

| event | e | return | when |
|---|---|---|---|
| `villager_talked` | { villager { id, name, species?, personality?, key? } } | table\|nil | The player starts an ordinary talk with a villager. Return where your words go in it: nil to stay quiet, a talk table { place, line, topics, ask }, or a list of talk tables, one a place. Every line names its place: a plain string is refused and logged, with nothing said. place is "before" (ahead of the hello), "hello" (instead of an everyday hello; a hello with news is kept), "topic" (instead of the topic the game picks when the player chats, if it is one of topics, small_talk when you name none, "any" for all), "after" (after the topic, before a chat ends) or "conversation" (the whole talk: no hello, no menu, no topic). line is a page of 1 to 400 bytes or a list of 1 to 8 pages. ask = { text, choices } (2 to 4 answers) goes only with "conversation": its last page asks the question, and the player's pick goes to villager_answered. Every mod's handler is called, in load order. The first line returned for a place takes it; a later one for that place is logged and not said. A conversation needs every place free and ends the event. Lines are said only when that part of the talk comes: topic and after only when the player chats. A table that is not right is logged and nothing of it is said. Special talks never reach mods. These are a first meeting, a villager moving out, one with an errand, delivery or contest going with you, a complaint, a pitfall or a bee chase, an islander, Kamakura and summer camp. No handler is called for a special talk. The villager's next ordinary talk calls it as usual, so a line a script is keeping for "the next talk" waits for that one. since api 1 |
| `day_started` | { year, month, day, weekday } | nil | A new day begins in the game. It fires once per day, also when the game starts on a new day. It does not fire again when the game restarts later on a day the town already saw, because the save holds the day it last began. If the game was not saved since that day began, the save still holds the day before, so the next start fires it again. Count days by storing the last date you saw, not by counting calls. Its handler sees the whole day, the first day of a session included: game.calendar_today() lists today's calendar days, game.town() has the date, and game.player() and store.player have the player. A command queued here is applied once the player is free in the town. since api 1 |
| `item_picked_up` | { item, mod_item? } | nil | The player got an item. They picked it up, outdoors or off a room's floor, caught it with the net or the rod, or dug it up with the shovel. It fires once the item is in their pockets, or in the wallet for Bells. It does not fire for anything bought. A fish or a bug that goes into the pockets fires this event and then fish_caught or bug_caught, so a script that counts both counts that catch twice. It does not fire when the pockets were full. Outdoors the game then offers to swap the item for one in the pockets, and no event is sent whatever the player chooses. Indoors a full pocket refuses the pickup. since api 1 |
| `scene_entered` | { scene, name?, building? } | nil | A scene starts, such as the town, a house or a shop. Not in the title demo, at player select or in the intro (the rule own_game_only). since api 1 |
| `data_migrated` | { from, to } | nil | Fires once per town, when mod.json "data_version" differs from the version the town's data was written at. It runs as the town loads, before any other event's handlers run in that town. from is 0 for data from before data_version. If the handler errors, the script stops and the version stays, so the next start tries again. Migrations run in load order. A remote.call from a data_migrated handler into a mod whose own data_migrated has not run in that town yet is refused. Needs data_version. since api 1 |
| `hour_changed` | { year, month, day, hour } | nil | The game's clock reached a new hour. This is the game's own hourly update, midnight included. since api 1 |
| `item_bought` | { item, mod_item?, price, shop, ordered } | nil | The player bought a good for Bells at any counter in the game. It fires as the seller takes the price. shop says which counter: "nook" (Nook's in every size, The City's Nookington's too), "flower" (the flower shop), "redd" (Crazy Redd), "saharah" (her carpet, swapped for one of yours and Bells), "joan" (turnips), "fireworks" (the fireworks show's stall), "shrine" (the New Year fortune slip), "gyroid" (what another player put up at their gyroid) or "villager" (a villager selling you something). Test e.shop == "nook" to keep to Nook's. price is the Bells paid. ordered is true for a Nook's catalog order, which is paid now and mailed tomorrow, so it is not in the pockets yet. Only Nook's and the flower shop sell mod items. A visitor buying in a friend's town gets a plain piece, so mod_item is nil there. Paid services that hand over no good are not purchases and do not fire it. These are the barber, Katrina, the Dream Suite and an Able Sisters design. since api 1 |
| `item_sold` | { item, mod_item?, count, bells, shop } | nil | The player sold for Bells. It fires once the wallet is credited. shop says to whom: "nook" (Nook's in every size, The City's Nookington's too) or "villager" (a villager buying something from your pockets). Nobody else in the game buys. item is the first good, count is how many went and bells is what they fetched. mod_item is the first good's full id when it is a mod item. What another player buys at your gyroid does not fire it. The gyroid hands you the takings later as one sum, with no record of what sold. since api 1 |
| `fish_caught` | { item, pocketed } | nil | A fish was landed. pocketed says whether it went into the pockets. There is no size or length, because the game keeps none for a caught fish. Each kind has one fixed shadow size. Only the fishing tourney makes up a length, when the fish is shown to its host. When pocketed is true, item_picked_up fired for the same catch just before this event. since api 1 |
| `bug_caught` | { item, pocketed } | nil | A bug was netted. pocketed says whether it went into the pockets. When pocketed is true, item_picked_up fired for the same catch just before this event. since api 1 |
| `letter_read` | { sender?, item?, mod_item?, first_time, letter? } | nil | The player chose Read on a letter. item is the present, nil when the letter carries none. letter names the letters file letter it is, when a mod sent it. since api 1 |
| `villager_moved_in` | { villager { id, name, species?, personality?, key? } } | nil | A villager with no house was given one. It fires at the game start after a move-in. A brand-new town fires it for its first villagers. since api 1 |
| `visitor_arrived` | { kind } | nil | A friend is riding into this player's own town. This is a friend visit, on the host's side. kind is "friend". since api 1 |
| `command_finished` | { id, command, ok, via?, code?, message? } | nil | A command this mod queued was applied or refused. When applied, ok is true and via says how (mailbox, post_office, pockets, mail, shown, taken, saved, set, unchanged, played, seated or said). When refused, ok is false, with a code (command_codes) and a message. Sent only to that mod. The commands set at the call (set_shop_goods, set_shop_open, set_hat, set_shirt, react, hold_tool, sell, set_camera, set_look and close_building) answer at once and never come back here; cmd.show_picker's panel comes back as picker_changed. since api 1 |
| `question_answered` | { id, choice?, text? } | nil | The player answered this mod's ask, or closed it. choice counts from 1 and text is the answer picked. Both are nil when the window closed with no pick. Sent only to that mod. since api 1 |
| `timer_fired` | { id, name, data? } | nil | A timer this mod set with timer.after is due. It fires once, at the end of a frame's update, in whatever scene the player is in, and the timer is gone before the handler runs. It is an event like any other. Its handlers share one instruction budget, it waits for a later frame when the frame's time is spent, and the commands it queues count against the per-event and per-day caps. At most one timer per mod fires in a frame. A timer that came due while the game was closed fires soon after the town loads. Sent only to that mod. since api 1 |
| `villager_answered` | { villager { id, name, species?, personality?, key? }, choice, text } | string\|table\|nil | The player answered the question this mod's conversation asked (villager_talked returned place = "conversation" with an ask). Sent only to that mod, while the window waits. Return what the villager says next, in the same conversation: a line, or { line, ask } to ask again. Return nil and the talk ends. A reply that is not right is logged and the talk ends. since api 1 |
| `button_pressed` | { button } | nil | A button on the player's controller was pressed. The player's game inputs are the controller the game itself reads, so a keyboard key, a controller button and the on-screen touch pad are all the same button here, with the player's own key and button settings applied. A mod never sees which key was typed: the keyboard reaches it only through the buttons it plays, and nothing reaches it while the game's text editor is open (writing a letter or a name, by keyboard or by controller). Events come once a frame, only while the player's own game is running: releases first, then presses, each in button order. A button already held when play starts, or held through a change of scene or the text editor, is not a press. The C stick is the four c_ buttons. To read the stick, or several buttons held at once, call game.input(). A handler runs at the frame it was sent in unless the frame is already busy, when it can run a frame or two later: game.input() then reads the controller as it is when the handler runs, so a combination is safest tracked from the events themselves. since api 1 |
| `button_released` | { button } | nil | A button on the player's controller was let go. The player's game inputs are the controller the game itself reads, so a keyboard key, a controller button and the on-screen touch pad are all the same button here, with the player's own key and button settings applied. A mod never sees which key was typed: the keyboard reaches it only through the buttons it plays, and nothing reaches it while the game's text editor is open (writing a letter or a name, by keyboard or by controller). Events come once a frame, only while the player's own game is running: releases first, then presses, each in button order. A button already held when play starts, or held through a change of scene or the text editor, is not a press. The C stick is the four c_ buttons. To read the stick, or several buttons held at once, call game.input(). A handler runs at the frame it was sent in unless the frame is already busy, when it can run a frame or two later: game.input() then reads the controller as it is when the handler runs, so a combination is safest tracked from the events themselves. since api 1 |
| `player_acted` | { action, item?, reaction? } | nil | The player started one of the actions below. Only these, never standing, walking or running: poll game.player().state for those. Only the player playing this game: a friend on a visit or another player in The City does not send it. It is the action starting, not its result: axe_swung fires for every swing, and the tree falls or not afterwards. It fires on a visit too, where the player acts in the host's town, and in The City. It changes nothing, so it needs no permission. since api 1 |
| `keeper_talked` | { building, keeper { name? } } | string\|table\|nil | The player pressed A on a mod building's keeper. Every mod's handler is asked, in load order, until one returns something: return what the keeper says, a line, or { line, ask } to ask a question. The keeper says it in their own talk window, with their voice, name plate and talk camera. A question's answer comes back as keeper_answered, to the mod that asked. Return nil and the next mod is asked; when none says anything, the keeper says their own greeting. cmd.sell works inside this talk. since api 1 |
| `keeper_answered` | { building, choice, text } | string\|table\|nil | The player answered the question this mod's keeper asked (keeper_talked, a furniture_used check or an earlier keeper_answered returned an ask). Sent only to that mod, while the window waits. Return what the keeper says next: a line, or { line, ask } to ask again. Return nil and the talk ends. This is where a shop sells: call cmd.sell, then say the line its answer calls for. since api 1 |
| `furniture_used` | { building, how, item, mod_item?, name?, x, z, top } | string\|table\|nil | The player pressed A facing a piece of furniture inside a mod building, or facing a good standing on it (a flower on a bench). how is check. A handler may return a line or { line, ask }: the keeper walks over when far and says it, as a shopkeeper offers the good the player points at, and the answer comes back as keeper_answered. Every mod is asked in load order until one returns something. The player sitting down is player_acted, with action sat_down. since api 1 |
| `picker_changed` | { id, group, choice, done } | table\|nil | The player moved the cursor in this mod's cmd.show_picker panel (done is false: try the option on, as a salon shows a look) or closed it (done is true; choice is 0 when they cancelled). Sent only to the mod whose panel it is, at the end of the frame the page answered in. Return { ok = "label" } to change the confirm button's words (1 to commands.picker_button_chars characters), as the salon's says the price only while the look differs, or nil. since api 1 |

## Commands

Call them as `cmd.<name>(...)` inside an event handler. Each needs its name in mod.json `permissions`. A call returns the command's id, or, when it is refused at once, nil, a message and a code (also logged). The outcome comes back as a `command_finished` event: `e.ok` true with `e.via`, or `e.ok` false with `e.code` and `e.message`.

### cmd.send_letter(t)

Queues a letter in the player's own mailbox. The post office keeps it when the mailbox is full. The save holds an ordinary letter, so it loads without the mod. (since api 1; permission `send_letter`)

| argument | type | what |
|---|---|---|
| `t` | table | { text, item?, from?, paper? } or { template }. text is 1 to 192 characters fitting 6 lines. item is a number or "0x" and four hex digits. from is 1 to 8 characters on one line ("A friend" when left out). paper is 0 to 63. template is one of this mod's own letters.json letters, by its id or "<this mod's id>:<id>". The header, body, sign-off, present and paper then all come from the template. |

Returns integer|nil: The command's id. When it is refused at once: nil, then a message and a code.

### cmd.give_item(item)

Queues an item into the first empty pocket. With full pockets it comes by letter. Also takes this mod's own new item by its full id (author.mod:thing). A mod item is given with its identity, as a shop sells it, and full pockets refuse it. (since api 1; permission `give_item`)

| argument | type | what |
|---|---|---|
| `item` | integer\|string\|table | An item number, "0x" and four hex digits, this mod's "author.mod:thing", or { item, from? }. |

Returns integer|nil: The command's id. When it is refused at once: nil, then a message and a code.

### cmd.show_line(text)

Queues a line shown in a message box with no one speaking, like the game's own "My pockets are full!", once the player is free. One line or question at a time. (since api 1; permission `show_line`)

| argument | type | what |
|---|---|---|
| `text` | string | 1 to 400 bytes. |

Returns integer|nil: The command's id. When it is refused at once: nil, then a message and a code.

### cmd.ask(t)

Queues a question with 2 to 4 answers in that same speakerless message box. The pick comes back as a question_answered event. (since api 1; permission `ask`)

| argument | type | what |
|---|---|---|
| `t` | table | { text, choices }. text is 1 to 120 characters. choices is 2 to 4 answers of 1 to 16 characters. |

Returns integer|nil: The command's id. When it is refused at once: nil, then a message and a code.

### cmd.take_item(t)

Asks the player to hand over items from their pockets. The game shows its own question, which names the item, the count and this mod. The mod's name stands between quotes, and a mod item is named as the pockets show it. A script cannot change that text. On yes the items leave the pockets and command_finished says via taken. On no, or when the window closes with no pick, nothing is taken and command_finished carries command-declined. It is refused with command-not-held when the pockets do not hold that many. Only plain pocket slots count. A wrapped present or an item held for a villager's errand is never taken. Items a command cannot give cannot be taken either (money bags, turnips, tickets, grab bags, fossils). It is refused on a visit and in The City, so a lent mod can never take anything. (since api 1; permission `take_item`)

| argument | type | what |
|---|---|---|
| `t` | table | { item, count? }. item is an item number, "0x" and four hex digits, or this mod's own "author.mod:thing". count is 1 to 15 and is 1 when left out. An item number matches plain pieces only, never a mod item standing on that piece. |

Returns integer|nil: The command's id. When it is refused at once: nil, then a message and a code.

### cmd.take_bells(t)

Asks the player to pay Bells from their wallet. The game shows its own question, which names the amount and this mod. The mod's name stands between quotes. A script cannot change that text. On yes the Bells leave the wallet and command_finished says via taken. On no, or when the window closes with no pick, nothing is taken and command_finished carries command-declined. It is refused with command-not-held when the wallet holds less than the amount, so the wallet never goes below zero. The bank account and money bags in the pockets are never touched. It is refused on a visit and in The City, so a lent mod can never take anything. (since api 1; permission `take_bells`)

| argument | type | what |
|---|---|---|
| `t` | table | { amount }. amount is a whole number of Bells, 1 to 99999. |

Returns integer|nil: The command's id. When it is refused at once: nil, then a message and a code.

### cmd.save()

Asks the game to save the town, as the Autosave setting does, for a mod such as a save-anywhere button. The game writes the home save only where the player could save at Gyroid: outdoors in their own town, in free control, with no menu, talk or scene change. It writes a settled copy of the town and never changes the town being played, so nothing is lost or doubled however often it runs. command_finished says via saved, or via unchanged when nothing changed since the last save (nothing is written). It is refused with command-indoors inside a house, a shop or any place that is not the town outdoors, command-busy when the player is not in free control, command-dream in a dream, command-not-ready before a save is loaded or while the page is replacing the save, command-too-soon within commands.save_spacing_seconds of any mod's last save, and command-save-failed when the write itself fails. It is refused on a visit and in The City, because a visitor's game does not hold the town it stands in. It does not run what Gyroid's save does on top: a villager's mood and clothes reach the save at the next change of scene or Gyroid save. (since api 1; permission `save`)

Returns integer|nil: The command's id. When it is refused at once: nil, then a message and a code.

### cmd.set_weather(kind, intensity)

Sets the town's weather for the rest of the game day: kind "clear", "rain" or "snow", and for rain or snow an intensity, "light" (when left out) or "heavy". Heavy rain is a storm, with lightning in June to August, and heavy snow is a blizzard. The game changes it as its own weather changes: the last drops or flakes fall, then the new weather fades in with its light and sound. Villagers, fish, bugs and the rain sound follow it as they follow any rainy or snowy day. The next game day the game rolls its own weather again, and a day after rain or snow can bring a rainbow and a gyroid, as after a real rainy day. A reload the same day keeps it. Only weather the game itself could roll on that date is allowed. Clear is always allowed. Rain is allowed from February 25 to November 15, and snow from November 1 to February 24, but neither on the days the game keeps clear: January 1 to 7, April 1 to 8 (the cherry blossoms), April 20, October 31 and December 31. On an event day the event's weather holds, and the player's first day of work for Nook stays dry. Those are refused with command-weather. command_finished says via set, or via unchanged when the town already has that weather as game.weather() reads it: cherry blossom petals and falling leaves count as clear, so on those days "clear" is unchanged and the petals or leaves stay, and putting back the weather a mod read changes nothing. While a change of weather is under way the command waits for it to end. It is refused on a visit and in The City, because the host's game decides the weather and a visitor sees the host's. Needs scope world. (since api 1; permission `set_weather`)

| argument | type | what |
|---|---|---|
| `kind` | string | "clear", "rain" or "snow". |
| `intensity` | string\|nil | For rain or snow, "light" or "heavy". nil is light. For clear, nil or "none". |

Returns integer|nil: The command's id. When it is refused at once: nil, then a message and a code.

### cmd.play_sound(name)

Plays one of the game's own sound effects, by its name in sounds.json: a jingle, a menu tick, a page turn. Only this player hears it: in a visit the friend does not, and nothing reaches the town or the save. Every sound in the list is one the game plays once and stops on its own, never a sound that loops. A sound changes nothing, so it does not wait for the player to be free: it plays at the end of the next frame's update, in a talk or a menu too. command_finished says via played. At most commands.sounds_per_event in one event and commands.sounds_per_minute in any minute for each mod (command-event-cap, command-sound-cap). A name not in sounds.json is refused with command-args. While an NES game is being played the game's sound is the NES game's, and a sound is refused with command-no-sound. It is refused in The City. (since api 1; permission `play_sound`)

| argument | type | what |
|---|---|---|
| `name` | string | A sound's name from sounds.json, like "item_get". |

Returns integer|nil: The command's id. When it is refused at once: nil, then a message and a code.

### cmd.set_shop_goods(shop, goods)

Sets a shop's goods for the rest of the game day, as one more block after the mod's shops.json blocks for that shop. It is set at the call, with no queue, no daily cap and no command_finished, and applies from the next frame, also when the shop is shut, and is gone when the day changes or the game restarts, so set it again in day_started. nil clears it. Only for a shop with goods in the shop table, and refused when a mod later in the load order changes that shop. Needs scope world. (since api 1; permission `set_shop_goods`)

| argument | type | what |
|---|---|---|
| `shop` | string | A shop id from the shop table, like "nook" or "redd". |
| `goods` | table\|nil | A list of { item, price? } (item: an item number, "0x" and four hex digits, or this mod's "author.mod:thing"), as many as the shop takes in a block. Or { goods = <that list>, own_goods = false } to make them the whole stock. nil clears. |

Returns boolean|nil: true when it is set. When it is refused: nil, then a message and a code.

### cmd.set_shop_open(shop, open)

Opens or shuts a shop for the rest of the game day, as one more block after the mod's shops.json blocks for that shop. true opens it, false shuts it, nil clears it. It is set at the call, with no queue, no daily cap and no command_finished, and applies from the next frame and is gone when the day changes or the game restarts. Only for a shop with open in the shop table, and refused when a mod later in the load order changes that shop. Needs scope world. (since api 1; permission `set_shop_open`)

| argument | type | what |
|---|---|---|
| `shop` | string | A shop id from the shop table, like "flower" or "barber". |
| `open` | boolean\|nil | true opens it, false shuts it, nil clears. |

Returns boolean|nil: true when it is set. When it is refused: nil, then a message and a code.

### cmd.set_hat(picture)

Puts a picture from the mod's own files on the hat of the player playing this game, in place of the design or the shirt the hat wears. nil takes it off. It is set at the call, with no queue, no daily cap and no command_finished, and shows from the next frame. The picture is the path of a PNG inside the mod, like "hats/stripes.png": exactly 32 x 32 pixels, every pixel opaque, at most 16 colours, as an Able Sisters design. Keep it outside the mod's textures folder. A mod's hat beats a design on the hat. When two mods set one, the mod later in the load order wins. The hat is this player's own, by who they are and their home town, so a hat set at home stays on when they visit a friend or go to The City. Only this player's own screen draws it: friends on a visit and players in The City see the hat as the game would draw it. Nothing is saved: the hat is gone when the game restarts. A reload of the mod's script in developer mode keeps it. Keep the player's pick in store.player and set it again from scene_entered. Away from home store.player starts empty, so set the hat only when the store holds a pick: a nil there is no reason to take it off. It changes only how the player looks, so it works in a Just you mod, on a visit and in The City. (since api 1; permission `set_hat`)

| argument | type | what |
|---|---|---|
| `picture` | string\|nil | The path of a 32 x 32 PNG in this mod, like "hats/stripes.png", or nil to take the hat off. |

Returns boolean|nil: true when it is set. When it is refused: nil, then a message and a code.

### cmd.set_shirt(picture)

Puts a picture from the mod's own files on the shirt of the player playing this game, in place of the clothes they wear. nil takes it off. It is set at the call, with no queue, no daily cap and no command_finished, and shows from the next frame. The picture is the path of a PNG inside the mod, like "shirts/stripes.png": exactly 32 x 32 pixels, every pixel opaque, at most 16 colours, as an Able Sisters design, and it wraps the body and the sleeves the way a design does. Keep it outside the mod's textures folder. It beats the clothes the player wears: putting on other clothes changes what is underneath, and the picture stays on top until the mod takes it off. The hat matches the shirt, as in the game, so with no design or mod hat on the hat it wears the picture too. When two mods set one, the mod later in the load order wins. The shirt is this player's own, by who they are and their home town, so a shirt set at home stays on when they visit a friend or go to The City. Only this player's own screen draws it: friends on a visit and players in The City see the clothes the player wears. Nothing is saved: the shirt is gone when the game restarts, and the save keeps the clothes the player wears. A reload of the mod's script in developer mode keeps it. Keep the player's pick in store.player and set it again from scene_entered. Away from home store.player starts empty, so set the shirt only when the store holds a pick: a nil there is no reason to take it off. It changes only how the player looks, so it works in a Just you mod, on a visit and in The City. (since api 1; permission `set_shirt`)

| argument | type | what |
|---|---|---|
| `picture` | string\|nil | The path of a 32 x 32 PNG in this mod, like "shirts/stripes.png", or nil to take the shirt off. |

Returns boolean|nil: true when it is set. When it is refused: nil, then a message and a code.

### cmd.react(name)

Plays one of the reactions from the reactions bar on the player's own character: "hooray", "dance", "hug", "thanks", "ouch", "trip", "spin", "hide" or "pose". It is the same reaction the bar plays, so friends on a visit and players in The City see it as they see one from the bar. It is set at the call, with no queue, no daily cap and no command_finished: the game is asked there and then, and the reaction plays from the next frame for at most 1.5 seconds; any move from 0.3 seconds on walks out of it. Only from standing, walking or running, and only while the player is free: refused (command-busy) during a menu, a talk, a message, a door, a cutscene or a scene change, and refused (command-cannot-react) when the game says no, such as while sitting, swinging a tool or holding furniture. One reaction at a time: once one is taken the player is in it, so another call in the same moment, or in a player_acted handler (the player is in the action that just started), is refused with command-busy. React from a later moment, such as a timer. At most commands.reacts_per_minute a minute for each mod (command-minute-cap). It moves only the player's own body and changes nothing saved, so it works in a Just you mod, on a visit and in The City. When it plays, player_acted fires with reacted. (since api 1; permission `react`)

| argument | type | what |
|---|---|---|
| `name` | string | Which reaction: hooray, dance, hug, thanks, ouch, trip, spin, hide or pose. |

Returns boolean|nil: true when the game took it. When it is refused: nil, then a message and a code.

### cmd.hold_tool(tool)

Takes a tool from the player's own pockets into their hand, or puts the tool in hand away, as the pocket menu's Equip and Put Away do: the tool and the pocket slot trade places, and the player takes it out from the next frame, with its sparkle. tool is one of game.player().tool's words, "axe", "net", "rod", "shovel" or "umbrella", and a golden tool counts as its kind. The first pocket slot holding one is taken; a wrapped present or an item held for a villager's errand never is. nil puts the tool in hand into the first empty pocket. It is true at once when the hand already holds that kind, or nothing for nil. It is set at the call, with no queue, no daily cap and no command_finished. Only when the player could open the pockets now, standing, walking or running: refused (command-busy) during a menu, a talk, a message, a door, a cutscene or a scene change, and while swinging a tool, sitting or carrying something. Refused (command-indoors) where tools stay in the pockets, such as inside a building, (command-not-held) when the pockets hold no such tool, and (command-no-room) for nil with full pockets. The pockets are the player's own and are saved with them, so it works in a Just you mod and on a visit, and like every command it is refused in The City (command-city). A mod lent for a visit may use it only on that visit (command-lent-home). (since api 1; permission `hold_tool`)

| argument | type | what |
|---|---|---|
| `tool` | string\|nil | Which tool: axe, net, rod, shovel or umbrella, or nil to put the tool in hand away. |

Returns boolean|nil: true when it is done, or the hand already held it. When it is refused: nil, then a message and a code.

### cmd.sell(sale)

The shop's till, inside a talk with a mod building's keeper (keeper_talked, keeper_answered or a furniture_used check). In one go: the player's money is checked, the wallet and Bell bags in the pockets as at every shop; a free pocket is found; the item goes in (a mod item keeps its identity); the Bells are taken, breaking a bag when the wallet is short; then item_bought fires with shop set to the building's key. With no item it is a service, like a haircut: only the Bells. It is set at the call, with no queue, no daily cap and no command_finished, so the handler knows at once which line to say. An item's price may not be below what Nook pays for it (command-price). Needs scope world. A service may also be settled while this mod's own fitting is open (set_look with fitting), the salon's till after the chair. Refused outside those (command-no-talk) and in The City. On a visit the player pays from their own wallet into their own pockets. (since api 1; permission `sell`)

| argument | type | what |
|---|---|---|
| `sale` | table | { item?, price }: item an item number, "0x" and four hex digits or this mod's "author.mod:thing"; price 1 to shops.price_max Bells. |

Returns boolean|nil: true when it is set. When it is refused: nil, then a message and a code.

### cmd.seat_player(seat)

Walks the player to the tile in front of the seat at unit (x, z) of this mod building's room, gives them their legs back and sits them down, the way the salon seats a customer. It starts once no talk holds the player. command_finished says via = "seated" once they are settled in the seat, or code command-not-seated when the seat is not there or something took the player away. One seat walk at a time (command-in-use). Only inside a mod building. (since api 1; permission `seat_player`)

| argument | type | what |
|---|---|---|
| `seat` | table | { x, z, facing }: the seat's unit in the room (0 to 15 each) and the way it faces, south (the default), north, east or west. |

Returns integer|nil: The command's id. When it is refused at once: nil, then a message and a code.

### cmd.set_camera(preset)

Holds a camera shot in this mod building's room until it is changed or the player leaves: chair frames the face of the player (the salon's mirror shot), counter frames the keeper, default gives the room its own camera back. It is set at the call, with no queue, no daily cap and no command_finished. Only this player's screen. (since api 1; permission `set_camera`)

| argument | type | what |
|---|---|---|
| `preset` | string | chair, counter or default. |

Returns boolean|nil: true when it is set. When it is refused: nil, then a message and a code.

### cmd.keeper_say(line)

The keeper of this mod building says a line, with their name plate, outside any talk, and a seated player hears it without standing up: the salon's sign-off from the chair. It waits for any talk that is up to end. command_finished says via = "said" once the player closed it. (since api 1; permission `keeper_say`)

| argument | type | what |
|---|---|---|
| `line` | string | The line, 1 to messages.text_bytes bytes. |

Returns integer|nil: The command's id. When it is refused at once: nil, then a message and a code.

### cmd.show_picker(panel)

Opens a picker panel over the game, which the page draws: a title, one to commands.picker_groups groups of one to commands.picker_options options, a confirm and a cancel button. Each option has a label and may have a picture: a PNG in the mod ("faces/curly.png"), or face:<n> (0 to 7) and tone:<n> (0 to 8), which the page draws from the player's own disc in the player's colours. The player's pad drives the panel while it is up. Each move of the cursor and the close come back as picker_changed events to this mod. One panel at a time (command-in-use). cmd.show_picker(nil) closes this mod's own panel with no picker_changed event, and returns its id, or nil when none was open. (since api 1; permission `show_picker`)

| argument | type | what |
|---|---|---|
| `panel` | table\|nil | { title, groups = { { label, options = { { label, image? } }, selected? } }, ok?, cancel? }: a title of 1 to commands.picker_title_chars characters; 1 to commands.picker_groups groups of 1 to commands.picker_options options; a group's and an option's label 1 to commands.picker_label_chars characters; ok and cancel 1 to commands.picker_button_chars characters ("OK" and "Cancel" when left out); image a path in the mod of up to zip.path_bytes bytes. nil closes this mod's panel. |

Returns integer|nil: The command's id. When it is refused at once: nil, then a message and a code.

### cmd.set_look(look)

Sets the player's face (0 to 7: in this game the face is the hair colour and the eyes) and skin tone (0 to 8, kept from fading). It is set at the call, with no queue, no daily cap and no command_finished. With fitting = true the look is tried on: the game keeps the look the player walked in with and puts it back on every way out the script did not settle, leaving the room, the scene ending or a visit being saved, so a look nobody paid for is never kept. { keep = true } settles the fitting, { undo = true } puts the look back now. It changes the player's own look, so it works in a Just you mod and on a visit. (since api 1; permission `set_look`)

| argument | type | what |
|---|---|---|
| `look` | table | { face?, tone?, fitting? }, { keep = true } or { undo = true }. |

Returns boolean|nil: true when it is set. When it is refused: nil, then a message and a code.

### cmd.close_building(shut)

Shuts the door of one of this mod's own buildings (another mod's is command-permission), with a sign the player reads when they knock, and sends its keeper away, until a number of game minutes has passed or until an hour of the clock: a keeper's day off, or Joan out on her Sunday round. It is set at the call, with no queue, no daily cap and no command_finished, and it is held in memory: set it again from day_started or hour_changed after a restart. Needs scope world. Refused on a visit. (since api 1; permission `close_building`)

| argument | type | what |
|---|---|---|
| `shut` | table | { building, minutes or until_hour, sign }: the building's key, which starts with this mod's id; 1 to commands.close_building_minutes game minutes or an hour 0 to 23; and the sign's text, 1 to commands.close_building_sign bytes. |

Returns boolean|nil: true when it is set. When it is refused: nil, then a message and a code.

### Refusal codes

A refusal carries a stable code: the third value `cmd.<name>` returns, and `e.code` of a failed `command_finished`. Branch on the code, never on the message. "retry" says when the same call can work.

| code | retry | when |
|---|---|---|
| `command-shop` | never | A shop command the shop cannot take: the shop is not in the shop table, it has no goods or no open, or a mod later in the load order changes that shop. |
| `command-permission` | never | The command is not in mod.json permissions. The interior commands sell and close_building are also refused with it in a mod without scope world, and close_building of another mod's building. |
| `command-args` | never | Wrong arguments, such as their shape, a length, the paper or the choices. |
| `command-item` | never | An item the command cannot hand out, or an unknown item or letter id of the mod's own. Also sent in command_finished when the mod's item or letter was gone by the time the game applied the command. |
| `command-event-cap` | next-event | More than commands.per_event commands in one event. |
| `command-queue-full` | later | The mod's queue, or the game's, is full. |
| `command-day-cap` | tomorrow | The per-day limit for this command in this town is used up. |
| `command-city` | later | Commands are off in The City. |
| `command-visiting` | later | On a visit, only the town owner's game changes the town. |
| `command-lent-home` | never | A lent mod acting outside the host's town. It arrives in command_finished for a queued command. cmd.hold_tool returns it at the call. |
| `command-no-room` | later | No room now. The mailbox and the post office are full, or the pockets are full for a mod item. The command still counts against the day's cap, so do not try again in a loop. cmd.hold_tool(nil) with full pockets too: it has no cap, and the tool stays in hand. |
| `command-not-shown` | never | The line or question cannot be drawn in the window, because the text has too many pages. The command still counts against the day's cap. |
| `command-not-held` | later | A take the player cannot meet. The pockets do not hold that many of the item in plain slots, or the wallet holds fewer Bells. Also cmd.hold_tool when no plain pocket slot holds that tool. |
| `command-declined` | later | The player said no to a take's question, or closed it with no pick. Nothing was taken. |
| `command-client-setting` | never | The event read a client setting, and a client setting cannot decide what the town gets or gives up. Make the setting world, or do not read it in an event that sends a letter, gives an item, or takes an item or Bells. |
| `command-not-ready` | later | A save before the player's save has loaded, or while the page is replacing or restoring the save. |
| `command-indoors` | later | A save anywhere but the town outdoors: a house, a shop, a museum, the train. Inside a house the furniture still holds the items kept in it, so the game would save the house with its storage empty. Also cmd.hold_tool where tools stay in the pockets, such as inside a building. |
| `command-picture` | never | cmd.set_hat's or cmd.set_shirt's picture is not in the mod, or is not a 32 x 32 PNG with opaque pixels and at most 16 colours. |
| `command-busy` | later | The player is not free now: a menu, a talk, a message window, a door, a cutscene, a tool swing or a scene change has them. For cmd.save, also right after the game itself settled this scene for a save that did not finish, until the next change of scene. For cmd.react, also an action they just started (as in a player_acted handler) or a reaction already playing. Try again from a later moment. |
| `command-dream` | later | A save in a dream town. A dream is never written to the player's save. |
| `command-too-soon` | later | A save within commands.save_spacing_seconds of the last save by any mod, or a second save while this mod's last one is still waiting. |
| `command-save-failed` | later | The game could not write the save file. The town in play is unchanged. |
| `command-weather` | later | A weather the game would not have today: snow outside the months it snows, rain outside the months it rains, any weather but the event's on an event day, or rain on the player's first day of work for Nook. The date decides, so the next day may allow it. |
| `command-sound-cap` | later | A sound when this mod already played commands.sounds_per_minute sounds in the last minute, counting the ones still waiting. Wait and play it later. |
| `command-no-sound` | later | A sound while an NES game is being played: the game's sound belongs to the NES game until it ends. |
| `command-cannot-react` | later | cmd.react: the game did not take the reaction. It plays only while the player stands, walks or runs, so not while sitting, lying, swinging a tool or holding furniture, and something more important (a talk, a door, a bee) outranks it. |
| `command-minute-cap` | later | cmd.react: the mod already played commands.reacts_per_minute reactions this minute of the game clock. Try again next minute. |
| `command-not-mod-room` | never | An interior command outside a mod building's room (sell, seat_player, set_camera and keeper_say need the player inside one), or a room left while a seat walk or a keeper line was still going. |
| `command-no-talk` | never | cmd.sell outside a talk with a mod building's keeper: call it from keeper_talked, keeper_answered or a furniture_used check, or while this mod's own fitting is open. |
| `command-cannot-pay` | later | cmd.sell: the wallet and the Bell bags in the pockets fall short of the price. Nothing was taken. |
| `command-price` | never | cmd.sell: the price is below what Nook pays for the item, which would let a player make Bells by buying and selling. |
| `command-sale-failed` | later | cmd.sell: the till could not finish the sale, as when no player is up or a mod item could not go into the pockets. Nothing was taken and nothing was given. |
| `command-not-seated` | later | cmd.seat_player: no seat stands at that unit, or the player did not end up in it (something took them away first). |
| `command-in-use` | later | One seat walk, one keeper line, one picker panel and one fitting at a time: the one before has not finished, or another mod has a fitting open. Also close_building with eight doors shut already. |


### Dependency codes

`remote.version(mod)` returns the version of a mod named in `depends` or `optional_depends`, or nil, a message and one of these codes. `remote.call` to an absent optional dependency returns the same three and raises nothing.

| code | when |
|---|---|
| `dependency-absent` | The mod is not installed, is switched off, did not load, or has no running script. |
| `dependency-version` | The mod loaded, but its version is outside the range this mod names. |
| `dependency-undeclared` | The mod is not in this mod's depends or optional_depends. |

## Timer refusal codes

`timer.after` returns the timer's id, or nil, a message and one of these codes. Branch on the code, never on the message.

| code | retry | when |
|---|---|---|
| `timer-args` | never | Wrong arguments, such as the minutes, the name or the data. Also when the script has no timer_fired handler. |
| `timer-limit` | later | The mod already has timers.per_mod timers waiting in this town. |
| `timer-no-town` | later | No town is loaded yet. The script's main chunk runs before the save loads. |
| `timer-no-clock` | later | The game clock is not set. It reads a date before the year 2000, so there is no minute to count from. |
| `timer-store-full` | later | The timer does not fit in this mod's town store (store.bytes), or the store could not be written. |

## Reference lists

Generated from the game's own tables. Fetch one when you need its rows.

- https://playaconline.com/schemas/scenes.json: Every scene a player can be in, from the game's own scene table. Each has the number scene_entered hands a script (e.scene), its stable name (e.name) and a title in plain words. Fields: `scene`, `name`, `title`.
- https://playaconline.com/schemas/villagers.json: Every villager the game has. Each has the id a script sees (villager.id), the name, the species and the personality they start with. Species and personality are from the game's own villager tables. A name is the villager's name in the game, read from the running game's own name table, with its space or punctuation ("Wart Jr", "Sue E", "T-Bone", "O'Hare"). In a talk pool's "villager", write the name as the game shows it. Fields: `id`, `name`, `species`, `personality`.
- https://playaconline.com/schemas/sounds.json: Every sound cmd.play_sound can play, from the game's own sound effects. Each is a sound the game plays once and stops on its own. None loops, and none is one a scene starts and stops itself. A name, once listed, never changes. Fields: `name`, `title`.

## Sandbox

Each mod runs in its own Lua 5.4 state with only these standard libraries. It takes source text only, no bytecode. The libraries are read-only. Assigning to string.<name>, rawset on a library or setmetatable on a library raises "string.<name> is read-only". getmetatable of a library or a string is the string "locked". The built-in globals (the base functions, the libraries, on, log, message, game, store) cannot be assigned, set to nil or rawset. A local may shadow one, and a mod's own globals are writable as usual. pairs(_G) lists only the mod's own globals. Work the instruction count cannot see is charged to the budget. That covers patterns (per step, and per 16 bytes of a [...] set or of a gsub replacement), comparing long strings and allocations. The run's clock is read every 100 instructions, and a run past its deadline stops. A weak-keyed table (__mode "k" without "v") keeps its keys, because weak-keyed tables made one garbage collection cost the square of their size. Weak values work as usual.

- libraries: `base` Lua's base functions, without the removed ones below. pcall, xpcall and setmetatable are wrapped., `string` Without string.dump. Pattern matching is charged against the budget, and string.pack, packsize and unpack per 4 bytes of their format. Read-only., `table` insert, remove, sort, concat, move and unpack are charged per element. insert, remove, sort and concat refuse a table with a __len metamethod. Read-only., `math` The math library without random and randomseed (see removed). Use rng(). Read-only., `utf8` codepoint, len and offset are charged per byte. Read-only., `coroutine` resume and close are wrapped like pcall. Read-only.
- removed: `dofile` Reaches files., `loadfile` Reaches files., `load` Loads code past the text-only loader., `collectgarbage` Controls memory the sandbox manages., `print` Use log()., `string.dump` Hands out bytecode., `math.random` Still a function, but calling it raises an error: use rng(), which is seeded so a reload cannot reroll., `math.randomseed` Still a function, but calling it raises an error: use rng(), which is seeded so a reload cannot reroll.
- absent libraries: `io`, `os`, `package`, `debug`
- wrapped: `pcall` Cannot catch a budget stop. Once the budget is gone it raises again., `xpcall` As pcall. The message handler is skipped after a budget stop., `coroutine.resume` As pcall., `coroutine.close` As pcall., `setmetatable` Refuses a __gc field, because finalizers could never be stopped., `table.insert` Charged per element., `table.remove` Charged per element., `table.sort` Charged n log n., `table.concat` Charged per element., `table.move` Charged per element., `table.unpack` Charged per result., `string.byte` Charged per result., `utf8.codepoint` Charged per result., `utf8.len` Charged per 64 bytes., `utf8.offset` Charged per 64 bytes., `string.pack` Charged per 4 bytes of the format., `string.packsize` Charged per 4 bytes of the format., `string.unpack` Charged per 4 bytes of the format., `string.format` Charged per 64 bytes of its string arguments., `tonumber` Charged per 64 bytes of a string argument. A string over 200 bytes is never a number, here or in arithmetic.

## Limits

| limit | value | what |
|---|---|---|
| `zip.bytes` | 16 MB | The largest mod ZIP, compressed. |
| `zip.unpacked_bytes` | 64 MB | What every file in one mod adds up to, unpacked. |
| `zip.files` | 2,000 files | The most files one mod may hold. Folder entries and repository files (rule repo_files: hidden names starting with a dot, __MACOSX, Thumbs.db, node_modules, and at the top README.md, CHANGELOG.md, LICENSE and the media and source folders) are dropped first and not counted. |
| `zip.path_bytes` | 160 bytes | The longest path inside a mod, after the one top folder is stripped. ASCII only. |
| `file.manifest_bytes` | 64 KB | The largest mod.json. |
| `file.json_bytes` | 256 KB | The largest .json file other than mod.json. |
| `file.lua_bytes` | 512 KB | The largest .lua file. |
| `json.depth` | 32 levels | How deep JSON may nest. The top value is depth 0, and nothing may sit deeper than 32. |
| `mods.enabled` | 32 mods | The most mods switched on at once. |
| `mods.enabled_unpacked_bytes` | 96 MB | Every switched-on mod together, unpacked, on a computer. |
| `mods.enabled_unpacked_bytes_phone` | 24 MB | Every switched-on mod together, unpacked, on a phone or a low-memory device. |
| `messages.lines` | 256 lines | The most lines in one mod's messages file. |
| `messages.key_bytes` | 48 bytes | The longest line key. |
| `messages.text_bytes` | 400 bytes | The longest line, in UTF-8 bytes. Lines wrap by width, not by a count of characters. A row holds 180 pixels of the game's font, which is about 24 letters. Narrow letters like i and l take less room, and wide ones like W and m take more. A page holds 4 rows. |
| `shops.stock` | 6 goods | The most goods in one block for the flower shop: one per bench spot. |
| `shops.blocks` | 8 blocks | The most blocks in the list one shop takes in shops.json. |
| `shops.lines` | 8 lines | The most lines in one slot of a block's "lines". The keeper says one of them each time. |
| `shops.percent_max` | 1,000 percent | The highest price_percent or buy_back_percent. |
| `shops.name_chars` | 40 characters | The longest shop name (the flower shop's door sign), in Unicode code points. |
| `shops.line_chars` | 160 characters | The longest shop line (a slot of "lines"), in Unicode code points. |
| `shops.line_newlines` | 3 newlines | The most line breaks in one shop line. |
| `shops.price_max` | 99,999 Bells | The highest price a mod shop may ask. The game raises a price below its own buy-back to the buy-back. The buy-back is what Nook pays for the item. |
| `lua.memory_bytes` | 4 MB | Memory one mod's script may use. Over it, the script stops for the session. |
| `lua.memory_total_bytes` | 16 MB | Memory every mod's script together may use. |
| `lua.budget` | 200,000 instructions | Instructions one mod may run per event, counting all its handlers for that event together. The main chunk gets its own count. Library work is charged too: every 64 bytes allocated, every 4 pattern-matching steps and every element a table function touches. An allocation the memory limit refuses is charged too: one instruction for every 64 bytes the script holds. Over the limit, the script stops for the session. |
| `lua.deadline_ms` | 250 milliseconds | Wall-clock backstop on a script's main chunk, for time the instruction count cannot see: one long call into C, or a garbage collection. The instruction budget is what stops a main chunk that does too much. On a slow device it is stretched by the device's pace (lua.pace_frame_ms). |
| `lua.handlers_per_event` | 16 handlers | The most handlers one mod may register for one event. |
| `lua.log_per_event` | 20 lines | Mod log lines kept per event for one mod: its log() lines and the refusals written when it called cmd.* or timer.*. The rest are dropped, and the log says so once. |
| `lua.log_per_session` | 500 lines | Mod log lines kept per mod per session: log() lines and every refusal of its commands and timers. A script stop is always written. |
| `store.bytes` | 8 KB | The whole store of one mod in one town, store.player's values included. The whole store.client of one mod has the same limit. A set that would go over is refused and changes nothing. |
| `store.key_bytes` | 64 bytes | The longest store key. |
| `store.value_bytes` | 1 KB | The longest string a store value may be. |
| `items.per_mod` | 64 items | Items in one mod's items file. |
| `items.total` | 512 items | Mod items across every switched-on mod. |
| `items.renames` | 64 renames | Entries in one mod.json "renames". |
| `items.texture_files` | 16 files | Pictures in one mod item's own textures folder (its "textures" setting), counting the files in its subfolders. |
| `lua.event_deadline_ms` | 125 milliseconds | Wall-clock backstop on one event run, for time the instruction count cannot see: one long call into C, or a garbage collection. The instruction budget is what stops an event run that does too much, and it counts the same on every device. On a slow device it is stretched by the device's pace (lua.pace_frame_ms). A busy device does not stop a mod that stays inside its budget. |
| `lua.frame_budget_ms` | 4 milliseconds | Lua time all mods together get per frame. Once it is spent, every game event without an answer waits for the next frame, and villager_talked is skipped for the rest of that frame. command_finished and question_answered always run. It never stops or strikes a mod. At least one waiting event runs each frame, so on a slow device events wait longer but still run. |
| `lua.slow_run_ms` | 8 milliseconds | An event run longer than this is a strike. On a slow device it is stretched by the device's pace (lua.pace_frame_ms). |
| `lua.slow_runs` | 3 strikes | Strikes in a row before the script is stopped ("kept the game waiting"). A run under the limit clears the strikes. |
| `lua.pace_frame_ms` | 4 milliseconds | The game's own work per frame that counts as full speed. Mods' Lua time is left out of it. When the game's recent frames take longer (a slow phone, a busy machine), the wall-clock limits are stretched. The stretch is recent frame work divided by this, from 1 up to lua.pace_stretch_max. It applies to lua.deadline_ms, lua.event_deadline_ms and lua.slow_run_ms. The frame cap and the instruction budget are never stretched. |
| `lua.pace_stretch_max` | 8 times | The most a slow device stretches the wall-clock limits. At this stretch an event run's backstop is 1 second and a strike is a run over 64 ms. |
| `lua.deferred_events` | 64 events | Events waiting for a later frame. Past that, an event is dropped and logged. |
| `textures.label_chars` | 40 characters | The longest label before a texture name in a mod, as in bookshelf-top_tex1_32x32_626709d910129694_$_8.png. A label is lowercase letters, digits and dashes, then one underscore. |
| `textures.png_side` | 2,048 pixels | The longest side of a PNG texture. |
| `textures.png_decoded_bytes` | 96 MB | Decoded pixels of every mod's PNG textures together, on a computer. A PNG past it is left out and named on its mod's row. |
| `textures.png_decoded_bytes_phone` | 24 MB | The same on a phone or low-memory device. |
| `textures.dds_bytes` | 96 MB | Image bytes of every mod's DDS textures together on a computer, as the graphics card holds them. Only the first mip level counts: 1 byte a pixel for BC7 and DXT5, half a byte for DXT1 and 4 bytes uncompressed. A DDS past the limit is left out and named on its mod's row. The HD pack does not count. |
| `textures.dds_bytes_phone` | 24 MB | The same on a phone or low-memory device. |
| `settings.per_mod` | 16 settings | Settings one mod declares. |
| `depends.per_mod` | 16 mods | Mods in depends, in optional_depends and in conflicts, each. |
| `data_version.max` | 1,000,000 version | The largest data_version. |
| `store.towns` | 16 towns | Towns whose mod data one browser keeps. Writing a 17th drops the file of the least recently written other town. |
| `remote.copy_bytes` | 64 KB | Data a remote.call copies each way. |
| `remote.functions` | 32 functions | Functions one mod offers with remote.add. |
| `exports.per_mod` | 32 functions | Remote functions one mod.json "exports" lists. It is also the most that remote.add offers. |
| `exports.description_chars` | 120 characters | One "exports" description, on one line. |
| `nook.stock` | 16 goods | The most goods in one block for Nook's store. |
| `visitors.stock` | 6 goods | The most goods in one block for a visiting seller (Crazy Redd, Saharah, the fireworks stall). |
| `letters.per_file` | 32 letters | Letters in one letters file. |
| `letters.header_chars` | 24 characters | A letter header, not counting {player}. |
| `letters.body_chars` | 192 characters | A letter body or a board notice. |
| `letters.body_lines` | 6 lines | Lines on the letter paper or a board page. |
| `letters.footer_chars` | 32 characters | A letter footer. |
| `letters.sender_chars` | 8 characters | A letter's name in the mailbox list. It is the letter's optional sender. Without a sender, it is the footer's first 8 characters. |
| `calendar.per_file` | 16 days | Days in one calendar file. |
| `talk.pools` | 32 pools | Pools in one talk file. |
| `talk.lines_per_pool` | 32 lines | Lines in one pool. |
| `talk.line_chars` | 160 characters | A page of a villager line (a pool's or a script's), in Unicode code points. It may have at most 3 line breaks. A line that is one string is one page, wrapped to as many windows as it needs. |
| `commands.per_event` | 4 commands | Commands one mod may queue in one event. |
| `commands.sounds_per_event` | 2 commands | play_sound calls one mod may make in one event. They count toward commands.per_event too. |
| `commands.sounds_per_minute` | 10 commands | Sounds one mod may play in any 60 seconds of the player's real clock, the ones waiting to play included. A sound counts when the game plays it. One refused does not count. A sound has no daily limit. |
| `commands.waiting` | 32 commands | Commands waiting, all mods together. |
| `commands.waiting_per_mod` | 8 commands | Commands one mod may have waiting. |
| `commands.close_building_minutes` | 1,440 minutes | The longest close_building may shut a door for, in game minutes: a day. |
| `commands.close_building_sign` | 400 bytes | The sign close_building puts on a shut door, in bytes of UTF-8. |
| `commands.picker_groups` | 2 groups | The groups of options a cmd.show_picker panel shows. |
| `commands.picker_options` | 12 options | The options in one group of a cmd.show_picker panel. |
| `commands.picker_title_chars` | 32 characters | A cmd.show_picker panel's title, in characters, on one line. |
| `commands.picker_label_chars` | 16 characters | A group's or an option's label in a cmd.show_picker panel, in characters, on one line. |
| `commands.picker_button_chars` | 32 characters | The confirm or the cancel button of a cmd.show_picker panel, in characters, on one line, also when picker_changed relabels the confirm button. |
| `commands.letters_per_day` | 3 commands | send_letter per mod per game day in each town. The count is per town and shared by its residents, not per player. It is a safety limit, not a game rule. A command counts when the game applies it, and the count is kept across a reload. A command lost with a closed tab before then never counts. The limit check adds the commands still waiting. A command refused for where the player is (The City, a visit) does not count. |
| `commands.items_per_day` | 5 commands | give_item per mod per game day in each town. The count is per town and shared by its residents, not per player. It is a safety limit, not a game rule. |
| `commands.lines_per_day` | 20 commands | show_line per mod per game day in each town. One that cannot be drawn (command-not-shown) does not count. The count is per town and shared by its residents, not per player. It is a safety limit, not a game rule. |
| `commands.asks_per_day` | 10 commands | ask per mod per game day in each town. One that cannot be drawn (command-not-shown) does not count. The count is per town and shared by its residents, not per player. It is a safety limit, not a game rule. |
| `commands.take_items_per_day` | 6 commands | take_item per mod per game day in each town. A take counts when its question is shown, whatever the player answers. One that cannot be drawn (command-not-shown) does not count. The count is per town and shared by its residents, not per player. It is a safety limit, not a game rule. |
| `commands.take_bells_per_day` | 6 commands | take_bells per mod per game day in each town. A take counts when its question is shown, whatever the player answers. One that cannot be drawn (command-not-shown) does not count. The count is per town and shared by its residents, not per player. It is a safety limit, not a game rule. |
| `commands.take_item_count` | 15 items | The most pieces of one item a single take_item may ask for. It is the number of pockets. |
| `commands.take_bells_amount` | 99,999 Bells | The most Bells a single take_bells may ask for. It is the most a wallet holds. |
| `commands.weather_per_day` | 4 commands | set_weather per mod per game day in each town. A change counts when the game changes the weather. One refused, or one that found the town already in that weather (via unchanged), does not count. The count is per town and shared by its residents, not per player. It is a safety limit, not a game rule: a sky that changes every few minutes is no weather. |
| `commands.saves_per_day` | 32 commands | save per mod per game day in each town. A save counts when the game writes the town. One refused, or one that found nothing changed (via unchanged), does not count. The count is per town and shared by its residents, not per player. It is a safety limit, not a game rule: every save also uploads the town to the cloud. |
| `commands.save_spacing_seconds` | 10 seconds | The least time between two saves by mods, all mods together, on the player's real clock. A save asked for sooner is refused with command-too-soon. A refused save does not start the wait; one that found nothing changed does. |
| `timers.per_mod` | 16 timers | The most timers one mod may have waiting in one town. |
| `timers.minutes_max` | 10,080 minutes | The longest a timer may wait, in game minutes. It is 7 game days. A timer never waits longer than this from any moment, so a clock set back cannot strand one. |
| `timers.name_bytes` | 40 bytes | The longest timer name. A name is letters, digits, _, - and . only. |
| `timers.data_bytes` | 240 bytes | The longest text a timer's data may be. |
| `commands.letter_chars` | 192 characters | A letter's text. It must also fit the letter's 6 lines of 192 pixels. |
| `commands.letter_from_chars` | 8 characters | A letter's signature, also the mailbox list's sender. It is one line. A line break or another control character is refused. |
| `commands.line_bytes` | 400 bytes | A show_line text. |
| `commands.ask_chars` | 120 characters | An ask question. |
| `commands.choice_chars` | 16 characters | One answer of an ask. |
| `commands.choices_min` | 2 answers | The fewest answers an ask may offer. |
| `commands.choices_max` | 4 answers | The most answers an ask may offer. |
| `commands.papers` | 64 papers | Letter papers, numbered 0 to 63. |
| `commands.hat_side` | 32 pixels | The width and the height of a picture cmd.set_hat puts on the hat or cmd.set_shirt on the shirt. It must be exactly this size, the size of an Able Sisters design. |
| `commands.hat_colors` | 16 colours | The most colours a hat or shirt picture may have, as a design. Every pixel must be opaque. Colours are kept at 5 bits a channel, as the game keeps a design's. |
| `commands.hat_file_bytes` | 64 KB | The largest PNG file cmd.set_hat or cmd.set_shirt reads. A 32 x 32 picture is far smaller. |
| `calendar.board_per_day` | 3 notices | Board notices that go up on one day across every mod. The first ones in load order go up. On a full board, a mod notice first takes the place of an earlier day's mod notice. It never pushes off a page dated today. |
| `store.towns_bytes` | 1536 KB | What every town's mod data in one browser adds up to. Writing past it drops the least recently written other towns' files first. Mod data therefore never pushes a save over the cloud's 5 MB. |
| `talk.line_newlines` | 3 newlines | The most line breaks in a page of a villager line (a pool's or a script's). |
| `talk.pages` | 8 pages | Pages in one villager line, when the line is a list of pages (a pool line, or a line a script returns). Each page starts on a clean window. |
| `talk.villager_chars` | 8 characters | A pool's "villager" name, as the game spells it. |
| `items.price_max` | 99,999 Bells | The highest price an item in a mod's items file may have. |
| `manifest.name_chars` | 60 characters | The longest mod "name", in Unicode code points, spaces at the ends not counted. |
| `manifest.authors` | 8 names | The most names in "authors". |
| `manifest.author_chars` | 40 characters | The longest name in "authors", spaces at the ends not counted. |
| `manifest.description_chars` | 500 characters | The longest "description". |
| `manifest.tags` | 5 tags | The most different tags in "tags". |
| `settings.label_chars` | 60 characters | A setting's "label", spaces at the ends not counted. |
| `settings.description_chars` | 200 characters | A setting's "description". |
| `settings.choices_min` | 2 choices | The fewest "choices" a choice setting lists. |
| `settings.choices` | 16 choices | The most "choices" a choice setting lists. |
| `settings.choice_chars` | 40 characters | One choice of a choice setting, on one line. |
| `settings.text_chars` | 200 characters | The largest "max_length" a text setting may ask for. |
| `settings.number_max` | 1,000,000,000 number | A number setting's "min" and "max" lie within minus this and this. |
| `depends.range_bytes` | 64 bytes | The longest version range in depends or conflicts. |
| `depends.range_parts` | 4 comparisons | The most comparisons in one version range, like ">=1.0.0 <2.0.0" (two). |
| `commands.reacts_per_minute` | 10 commands | cmd.react per mod per minute of the game clock. A reaction the game refused does not count. It is a safety limit, so a mod cannot keep a player reacting in a friend's town or The City. |
| `defs.mod_id_bytes` | 40 bytes | The longest mod id a mod with buildings or villagers may have: its id is the first part of every key it owns. |
| `defs.local_bytes` | 23 bytes | The longest building kind or villager name inside a mod (the part of the key after the colon). |
| `defs.key_bytes` | 64 bytes | The longest building or villager key, mod id, colon and name. It is what the save holds. |
| `buildings.total` | 32 kinds | Building kinds in one mod, and across every enabled mod together: the game has 32 building slots, given out in load order. The two shops built into the game, The Pampered Paw and the flower shop, load first and take two, so players' mods share the other 30. A town stands at most 30 buildings, one per acre. A kind past the last slot is left out and named on its mod's row. |
| `buildings.name_chars` | 24 characters | A building's name, on one line. |
| `buildings.label_chars` | 16 characters | A building's label on the town map. |
| `buildings.layouts` | 8 layouts | Layouts one building kind offers the map editor. |
| `buildings.decor` | 24 items | Decoration pieces one layout plants. |
| `buildings.furniture` | 32 items | Furniture pieces in one building's room. |
| `buildings.cells` | 15 cells | Cells a custom body's collision covers, its anchor included and its doorstep not. |
| `buildings.cell_reach` | 4 tiles | How far a collision cell or the doorstep may be from the anchor, each way. Decor may stand anywhere in the acre. |
| `buildings.room_tiles` | 16 tiles | A room's width and depth in tiles: a furniture piece's x and z are 0 up to one less. |
| `buildings.room_units` | 640 units | A room's width and depth in the game's units (40 a tile): the keeper's x and z are 0 up to it. |
| `buildings.handbill_chars` | 192 characters | The opening notice or the letter a building sends a town the first day it stands. |
| `buildings.from_chars` | 15 characters | The signature on the letter a building sends a town the first day it stands. |
| `buildings.models` | 8 items | Furniture models one building's room draws in place of a piece of the game's. |
| `buildings.goods` | 8 tiles | Tiles of a building's room where its shop's goods stand. |
| `buildings.sign_side` | 64 pixels | A shell's sign picture is this many pixels square. |
| `buildings.icon_side` | 16 pixels | A building's town map icon is this many pixels square. |
| `buildings.palette_colors` | 16 colors | A shell's palette picture is this many pixels wide and 2 tall: summer's colors on the top row, winter's below. |
| `buildings.wall_width` | 64 pixels | A room's wall picture's width. |
| `buildings.wall_height` | 128 pixels | A room's wall picture's height: the upper half first. |
| `buildings.floor_side` | 128 pixels | A room's floor picture is this many pixels square. |
| `buildings.picture_colors` | 16 colors | The most colors a sign, wall or floor picture may use (every fully see-through pixel counts as one): the game draws each with a palette of 16, taken from the picture as it is. |
| `villagers.total` | 17 villagers | Villagers in one mod, and across every enabled mod together: the game has 17 mod villager ids, given out in load order. A villager past them is left out and named on its mod's row. |
| `villagers.name_chars` | 8 characters | A villager's name, in the game's font. |
| `villagers.catchphrase_chars` | 10 characters | A villager's catchphrase, in the game's font. |
| `villagers.eyes` | 8 pictures | Eye pictures one villager's look lists (the game blinks through eight). |
| `villagers.mouths` | 6 pictures | Mouth pictures one villager's look lists (the game talks through six). |
| `villagers.face_width` | 32 pixels | An eye or mouth picture's width. |
| `villagers.face_height` | 16 pixels | An eye or mouth picture's height. |
| `villagers.body_width` | 64 pixels | A body picture's width: the species' body sheet as the model viewer exports it. |
| `villagers.body_height` | 32 pixels | A body picture's height. |
| `villagers.house_furniture` | 16 items | Furniture pieces in a villager's house. |
| `acm.file_bytes` | 1 MB | The largest .acm model file. |
| `acm.mod_bytes` | 4 MB | All of one mod's .acm model files together. |
| `language.file_bytes` | 16 MB | The largest JSON file in a language pack's folder: a full message set is several MB. Other JSON files keep their own cap. |
| `language.glyphs` | 160 glyphs | The most glyphs language.json may name. |
| `language.name_chars` | 40 characters | The longest language name in language.json. |
| `language.glyph_width` | 12 pixels | The widest a glyph may advance: one font cell is 12 pixels wide. |
| `language.fallback_chars` | 3 characters | The longest fallback of a glyph: what another player's game, without the pack, shows for it. |
| `language.rewrites` | 256 rules | The most rules rewrites.json may list. |
| `language.rewrite_bytes` | 40 bytes | The longest match, with or line_end text of rewrites.json, a byte a letter. |
| `language.line_ends` | 16 texts | The most line_end texts rewrites.json may list. |
| `language.ui_bytes` | 96 bytes | The most any ui.json entry may take in the game's code, whatever its key's own cap (rule language_ui, keys) says. |
| `language.message_bytes` | 1,536 bytes | The most bytes one entry of message.json may encode to in the game's code. The dialogue, forest_2nd.arc message_data. |
| `language.string_bytes` | 160 bytes | The most bytes one entry of string.json may encode to in the game's code. Strings. |
| `language.select_bytes` | 16 bytes | The most bytes one entry of select.json may encode to in the game's code. Choices. |
| `language.super_bytes` | 25 bytes | The most bytes one entry of super.json may encode to in the game's code. Board and super texts. |
| `language.superz_bytes` | 27 bytes | The most bytes one entry of superz.json may encode to in the game's code. Short super texts. |
| `language.ps_bytes` | 32 bytes | The most bytes one entry of ps.json may encode to in the game's code. Letter P.S. lines. |
| `language.psz_bytes` | 34 bytes | The most bytes one entry of psz.json may encode to in the game's code. Short P.S. lines. |
| `language.mail_bytes` | 192 bytes | The most bytes one entry of mail.json may encode to in the game's code. Letters. |
| `language.maila_bytes` | 192 bytes | The most bytes one entry of maila.json may encode to in the game's code. Letters, set a. |
| `language.mailb_bytes` | 192 bytes | The most bytes one entry of mailb.json may encode to in the game's code. Letters, set b. |
| `language.mailc_bytes` | 192 bytes | The most bytes one entry of mailc.json may encode to in the game's code. Letters, set c. |
| `language.npc_name_bytes` | 8 bytes | The most bytes one entry of npc_name.json may encode to in the game's code. Villager names, npc_name_str_table.bin. |
| `language.item_bytes` | 16 bytes | The most bytes one entry of item.json may encode to in the game's code. Item names, the 16-byte name records. |
