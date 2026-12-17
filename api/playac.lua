---@meta playac
-- Play AC Online mod API, level 1. Generated from the mod API spec (https://playaconline.com/schemas/api.json). Do not edit by hand.
-- Reference: https://playaconline.com/modding/reference/  Put this file where your editor's Lua language server finds it
-- (for example a "types" folder listed in .luarc.json "workspace.library").

---@alias PlayacEvent "villager_talked"|"day_started"|"item_picked_up"|"scene_entered"|"data_migrated"|"hour_changed"|"item_bought"|"item_sold"|"fish_caught"|"bug_caught"|"letter_read"|"villager_moved_in"|"visitor_arrived"|"command_finished"|"question_answered"|"timer_fired"|"villager_answered"|"button_pressed"|"button_released"|"player_acted"|"keeper_talked"|"keeper_answered"|"furniture_used"|"picker_changed"

---The stable code of a refused command: what cmd.* returns third, and command_finished's e.code.
--- - `command-shop` (retry: never): A shop command the shop cannot take: the shop is not in the shop table, it has no goods or no open, or a mod later in the load order changes that shop.
--- - `command-permission` (retry: never): The command is not in mod.json permissions. The interior commands sell and close_building are also refused with it in a mod without scope world, and close_building of another mod's building.
--- - `command-args` (retry: never): Wrong arguments, such as their shape, a length, the paper or the choices.
--- - `command-item` (retry: never): An item the command cannot hand out, or an unknown item or letter id of the mod's own. Also sent in command_finished when the mod's item or letter was gone by the time the game applied the command.
--- - `command-event-cap` (retry: next-event): More than commands.per_event commands in one event.
--- - `command-queue-full` (retry: later): The mod's queue, or the game's, is full.
--- - `command-day-cap` (retry: tomorrow): The per-day limit for this command in this town is used up.
--- - `command-city` (retry: later): Commands are off in The City.
--- - `command-visiting` (retry: later): On a visit, only the town owner's game changes the town.
--- - `command-lent-home` (retry: never): A lent mod acting outside the host's town. It arrives in command_finished for a queued command. cmd.hold_tool returns it at the call.
--- - `command-no-room` (retry: later): No room now. The mailbox and the post office are full, or the pockets are full for a mod item. The command still counts against the day's cap, so do not try again in a loop. cmd.hold_tool(nil) with full pockets too: it has no cap, and the tool stays in hand.
--- - `command-not-shown` (retry: never): The line or question cannot be drawn in the window, because the text has too many pages. The command still counts against the day's cap.
--- - `command-not-held` (retry: later): A take the player cannot meet. The pockets do not hold that many of the item in plain slots, or the wallet holds fewer Bells. Also cmd.hold_tool when no plain pocket slot holds that tool.
--- - `command-declined` (retry: later): The player said no to a take's question, or closed it with no pick. Nothing was taken.
--- - `command-client-setting` (retry: never): The event read a client setting, and a client setting cannot decide what the town gets or gives up. Make the setting world, or do not read it in an event that sends a letter, gives an item, or takes an item or Bells.
--- - `command-not-ready` (retry: later): A save before the player's save has loaded, or while the page is replacing or restoring the save.
--- - `command-indoors` (retry: later): A save anywhere but the town outdoors: a house, a shop, a museum, the train. Inside a house the furniture still holds the items kept in it, so the game would save the house with its storage empty. Also cmd.hold_tool where tools stay in the pockets, such as inside a building.
--- - `command-picture` (retry: never): cmd.set_hat's or cmd.set_shirt's picture is not in the mod, or is not a 32 x 32 PNG with opaque pixels and at most 16 colours.
--- - `command-busy` (retry: later): The player is not free now: a menu, a talk, a message window, a door, a cutscene, a tool swing or a scene change has them. For cmd.save, also right after the game itself settled this scene for a save that did not finish, until the next change of scene. For cmd.react, also an action they just started (as in a player_acted handler) or a reaction already playing. Try again from a later moment.
--- - `command-dream` (retry: later): A save in a dream town. A dream is never written to the player's save.
--- - `command-too-soon` (retry: later): A save within commands.save_spacing_seconds of the last save by any mod, or a second save while this mod's last one is still waiting.
--- - `command-save-failed` (retry: later): The game could not write the save file. The town in play is unchanged.
--- - `command-weather` (retry: later): A weather the game would not have today: snow outside the months it snows, rain outside the months it rains, any weather but the event's on an event day, or rain on the player's first day of work for Nook. The date decides, so the next day may allow it.
--- - `command-sound-cap` (retry: later): A sound when this mod already played commands.sounds_per_minute sounds in the last minute, counting the ones still waiting. Wait and play it later.
--- - `command-no-sound` (retry: later): A sound while an NES game is being played: the game's sound belongs to the NES game until it ends.
--- - `command-cannot-react` (retry: later): cmd.react: the game did not take the reaction. It plays only while the player stands, walks or runs, so not while sitting, lying, swinging a tool or holding furniture, and something more important (a talk, a door, a bee) outranks it.
--- - `command-minute-cap` (retry: later): cmd.react: the mod already played commands.reacts_per_minute reactions this minute of the game clock. Try again next minute.
--- - `command-not-mod-room` (retry: never): An interior command outside a mod building's room (sell, seat_player, set_camera and keeper_say need the player inside one), or a room left while a seat walk or a keeper line was still going.
--- - `command-no-talk` (retry: never): cmd.sell outside a talk with a mod building's keeper: call it from keeper_talked, keeper_answered or a furniture_used check, or while this mod's own fitting is open.
--- - `command-cannot-pay` (retry: later): cmd.sell: the wallet and the Bell bags in the pockets fall short of the price. Nothing was taken.
--- - `command-price` (retry: never): cmd.sell: the price is below what Nook pays for the item, which would let a player make Bells by buying and selling.
--- - `command-sale-failed` (retry: later): cmd.sell: the till could not finish the sale, as when no player is up or a mod item could not go into the pockets. Nothing was taken and nothing was given.
--- - `command-not-seated` (retry: later): cmd.seat_player: no seat stands at that unit, or the player did not end up in it (something took them away first).
--- - `command-in-use` (retry: later): One seat walk, one keeper line, one picker panel and one fitting at a time: the one before has not finished, or another mod has a fitting open. Also close_building with eight doors shut already.
---@alias playac.CommandCode "command-shop"|"command-permission"|"command-args"|"command-item"|"command-event-cap"|"command-queue-full"|"command-day-cap"|"command-city"|"command-visiting"|"command-lent-home"|"command-no-room"|"command-not-shown"|"command-not-held"|"command-declined"|"command-client-setting"|"command-not-ready"|"command-indoors"|"command-picture"|"command-busy"|"command-dream"|"command-too-soon"|"command-save-failed"|"command-weather"|"command-sound-cap"|"command-no-sound"|"command-cannot-react"|"command-minute-cap"|"command-not-mod-room"|"command-no-talk"|"command-cannot-pay"|"command-price"|"command-sale-failed"|"command-not-seated"|"command-in-use"

---The stable code of a refused timer: what timer.after returns third.
--- - `timer-args` (retry: never): Wrong arguments, such as the minutes, the name or the data. Also when the script has no timer_fired handler.
--- - `timer-limit` (retry: later): The mod already has timers.per_mod timers waiting in this town.
--- - `timer-no-town` (retry: later): No town is loaded yet. The script's main chunk runs before the save loads.
--- - `timer-no-clock` (retry: later): The game clock is not set. It reads a date before the year 2000, so there is no minute to count from.
--- - `timer-store-full` (retry: later): The timer does not fit in this mod's town store (store.bytes), or the store could not be written.
---@alias playac.TimerCode "timer-args"|"timer-limit"|"timer-no-town"|"timer-no-clock"|"timer-store-full"

---Why a mod named in depends or optional_depends is not there: what remote.version returns third, and remote.call for an absent optional dependency.
--- - `dependency-absent`: The mod is not installed, is switched off, did not load, or has no running script.
--- - `dependency-version`: The mod loaded, but its version is outside the range this mod names.
--- - `dependency-undeclared`: The mod is not in this mod's depends or optional_depends.
---@alias playac.DependencyCode "dependency-absent"|"dependency-version"|"dependency-undeclared"

---The villager. It is a copy, so changing it changes nothing.
---@class PlayacVillager
---@field id integer The villager's id (villagers.json).
---@field name string The villager's name.
---@field species string? cat, dog and so on (villagers.json). nil when the game cannot tell.
---@field personality string? normal, peppy, lazy, jock, cranky or snooty. nil when the game cannot tell.
---@field key string? A mod villager's key, "<mod id>:<villager>" (villagers.json). nil for one of the game's own villagers.

---The one table a handler of villager_talked gets, as e.
---@class PlayacVillagerTalkedEvent
---@field villager PlayacVillager The villager. It is a copy, so changing it changes nothing.

---The one table a handler of day_started gets, as e.
---@class PlayacDayStartedEvent
---@field year integer
---@field month integer 1 to 12.
---@field day integer 1 to 31.
---@field weekday integer 0 (Sunday) to 6, as game.time().

---The one table a handler of item_picked_up gets, as e.
---@class PlayacItemPickedUpEvent
---@field item integer The item number (items.json). For a mod item, it is the base piece the item stands on.
---@field mod_item string? The full id ("author.mod:thing") when the pocket slot it landed in holds a mod item. That is a mod item picked up in the player's own house, the one place a mod item stands. nil for a plain item, on a visit and in The City.

---The one table a handler of scene_entered gets, as e.
---@class PlayacSceneEnteredEvent
---@field scene integer The scene number (scenes.json).
---@field name string? The scene's name from scenes.json, like "town". nil for a scene with no published name.
---@field building string? In a mod building's room (name "mod_room"): its building kind's key, "<mod id>:<kind>". Compare it with your own key: every mod hears every room. nil anywhere else, so a handler that sees nil (or another key) knows the player left your building.

---The one table a handler of data_migrated gets, as e.
---@class PlayacDataMigratedEvent
---@field from integer The version the town's data was written at. 0 for data from before data_version.
---@field to integer mod.json data_version now.

---The one table a handler of hour_changed gets, as e.
---@class PlayacHourChangedEvent
---@field year integer
---@field month integer
---@field day integer
---@field hour integer 0 to 23.

---The one table a handler of item_bought gets, as e.
---@class PlayacItemBoughtEvent
---@field item integer The item number (items.json). For a mod item, it is the base piece the item stands on.
---@field mod_item string? The full id ("author.mod:thing") when the piece is a mod item, else nil.
---@field price integer The Bells paid.
---@field shop string Which counter.
---@field ordered boolean true for a catalog order, mailed tomorrow.

---The one table a handler of item_sold gets, as e.
---@class PlayacItemSoldEvent
---@field item integer The item number (items.json). For a mod item, it is the base piece the item stands on.
---@field mod_item string? The full id ("author.mod:thing") when the piece is a mod item, else nil.
---@field count integer How many goods went.
---@field bells integer What they fetched.
---@field shop string Who bought.

---The one table a handler of fish_caught gets, as e.
---@class PlayacFishCaughtEvent
---@field item integer The fish's item number (items.json). A fish is never a mod item, so this event has no mod_item.
---@field pocketed boolean

---The one table a handler of bug_caught gets, as e.
---@class PlayacBugCaughtEvent
---@field item integer The bug's item number (items.json). A bug is never a mod item, so this event has no mod_item.
---@field pocketed boolean

---The one table a handler of letter_read gets, as e.
---@class PlayacLetterReadEvent
---@field sender string? The name the letter is from, as game.player().name spells a name. nil when the letter carries no sender name.
---@field item integer? The present's item number. nil when the letter carries none.
---@field mod_item string? The present's full id ("author.mod:thing") when it is a mod item, else nil. A letter keeps its mod item present while it moves between the pockets, the mailbox and the post office. nil on a visit and in The City.
---@field first_time boolean true the first time this letter is read.
---@field letter string? The letter's full id ("<mod id>:<letter id>") when it is a letter from an enabled mod's letters file, sent by cmd.send_letter{ template } or a calendar day. Nothing is written into the save for it. The game finds it by what the saved letter holds: its words (body and footer), the sender name in the mailbox list and the paper, and only among letters the game itself mailed. So it still answers after a save and a reload, and a letter a player wrote by hand with the same words is never named. nil for the game's letters, a player's letters and a cmd.send_letter{ text } letter. Two mod letters with the same words, sender and paper are told apart by nothing, and the first in load order is named. A letter mailed before its mod changed its words, sender or paper is no longer named.

---The one table a handler of villager_moved_in gets, as e.
---@class PlayacVillagerMovedInEvent
---@field villager PlayacVillager The villager who moved in.

---The one table a handler of visitor_arrived gets, as e.
---@class PlayacVisitorArrivedEvent
---@field kind string "friend".

---The one table a handler of command_finished gets, as e.
---@class PlayacCommandFinishedEvent
---@field id integer The id the cmd.* call returned.
---@field command string send_letter, give_item, show_line, ask, take_item, take_bells, save, set_weather, play_sound, seat_player or keeper_say.
---@field ok boolean
---@field via string? How it was applied: mailbox, post_office, pockets, mail, shown, taken, saved, set, unchanged, played, seated or said. nil when refused.
---@field code playac.CommandCode? The refusal's stable code (command_codes). nil when applied.
---@field message string? Why it was refused, in words. nil when applied.

---The one table a handler of question_answered gets, as e.
---@class PlayacQuestionAnsweredEvent
---@field id integer The id cmd.ask returned.
---@field choice integer? Which answer, counting from 1. nil with no pick.
---@field text string? The answer's text. nil with no pick.

---The one table a handler of timer_fired gets, as e.
---@class PlayacTimerFiredEvent
---@field id integer The id timer.after returned.
---@field name string The name given to timer.after.
---@field data (string|number|boolean)? The data given to timer.after. nil when none was given.

---The one table a handler of villager_answered gets, as e.
---@class PlayacVillagerAnsweredEvent
---@field villager PlayacVillager The villager. It is a copy, so changing it changes nothing.
---@field choice integer Which answer, counting from 1.
---@field text string The answer's text.

---The one table a handler of button_pressed gets, as e.
---@class PlayacButtonPressedEvent
---@field button string One of a, b, x, y, z, l, r, start, dpad_up, dpad_down, dpad_left, dpad_right, c_up, c_down, c_left and c_right.

---The one table a handler of button_released gets, as e.
---@class PlayacButtonReleasedEvent
---@field button string One of a, b, x, y, z, l, r, start, dpad_up, dpad_down, dpad_left, dpad_right, c_up, c_down, c_left and c_right.

---The one table a handler of player_acted gets, as e.
---@class PlayacPlayerActedEvent
---@field action string One of: axe_swung (at a tree or at nothing), axe_hit_rock (the axe bounced off a rock or something hard), axe_broke, net_swung, rod_cast, shovel_dug (a hole), hole_filled, tree_shaken, sat_down, stood_up (from a seat or out of bed), lay_down (on a bed), stung (by a bee or a mosquito), fell_in_pitfall, tripped, shocked (the game startles the player, such as at a cockroach), door_entered, reacted (a reaction: from the reactions bar or cmd.react). The list may grow: ignore a word you do not know.
---@field item integer? The tool's item number (items.json) for an axe, net, rod or shovel action, as the game holds it at that moment: an axe's number changes as it wears. nil for every other action.
---@field reaction string? For reacted, which reaction: one of cmd.react's names. nil for every other action.

---The keeper. A copy.
---@class PlayacKeeper
---@field name string? The keeper's name, as the game shows it.

---The one table a handler of keeper_talked gets, as e.
---@class PlayacKeeperTalkedEvent
---@field building string The building kind's key, "<mod id>:<kind>".
---@field keeper PlayacKeeper The keeper. A copy.

---The one table a handler of keeper_answered gets, as e.
---@class PlayacKeeperAnsweredEvent
---@field building string The building kind's key, "<mod id>:<kind>".
---@field choice integer Which answer, counting from 1.
---@field text string The answer's text.

---The one table a handler of furniture_used gets, as e.
---@class PlayacFurnitureUsedEvent
---@field building string The building kind's key, "<mod id>:<kind>".
---@field how string check: the player pressed A facing it.
---@field item integer The item number (items.json) of the piece, or of the good on it.
---@field mod_item string? The full id (author.mod:thing) when the good is a mod's own item, nil for a plain one.
---@field name string? The item's name as the game spells it.
---@field x integer The unit in the room, 0 to 15 from the west wall.
---@field z integer The unit in the room, 0 to 15 from the north wall.
---@field top boolean true when it is a good standing on a piece of furniture.

---The one table a handler of picker_changed gets, as e.
---@class PlayacPickerChangedEvent
---@field id integer The panel's id, as cmd.show_picker returned it.
---@field group integer Which group the cursor is in, counting from 1. 0 for the two buttons, when the panel closed.
---@field choice integer Which option of the group, counting from 1. For the buttons (group 0): 1 the confirm button, 0 cancel (B, Escape or the cancel button).
---@field done boolean true when the panel closed: confirmed (choice above 0) or cancelled.

---@class PlayacGameTimeResult
---@field year integer
---@field month integer 1 to 12.
---@field day integer 1 to 31.
---@field hour integer 0 to 23.
---@field minute integer 0 to 59.
---@field weekday integer 0 (Sunday) to 6.

---@class PlayacPocketItem
---@field slot integer 1 to 15.
---@field item integer The item number (items.json). For a mod item, it is the base piece the item stands on.
---@field mod_item string? The full id ("author.mod:thing") when the slot holds a mod item, else nil.
---@field tool string? The tool in that slot, as game.player().tool names the one in hand: "axe", "net", "rod", "shovel" or "umbrella", a golden tool as its kind. nil for anything that is not a tool, and for a wrapped present or an item held for a villager's errand, which the player cannot take out. cmd.hold_tool takes one out by this word.

---@class PlayacGameTownResult
---@field name string
---@field id integer
---@field year integer
---@field month integer
---@field day integer
---@field hour integer
---@field minute integer
---@field weekday integer
---@field season string? spring, summer, fall or winter. nil when the game cannot tell.

---The town acre the player stands in, as the map counts them. nil in any scene but the town.
---@class PlayacAcre
---@field x integer The acre's column, 1 to 5 from west to east. 0 and 6 are the town's edges.
---@field z integer The acre's row, 1 to 6 from north to south: 1 is the row with the train station (A on the map), 6 the beach row (F). 0 is the edge above, and 7 and up are the sea and the island.

---@class PlayacGamePlayerResult
---@field name string
---@field id integer Stays the same for that resident in that town. It holds the resident's save slot. A new resident who later takes a freed slot can get the same id, and never gets the old resident's store.player data: the game deletes that when a resident is deleted and again when a new one is made in the slot. On a visit it is the visitor's own number, never equal to a resident's.
---@field face integer? The player's face, 0 to 7: in this game the face is the hair colour and the eyes together (cmd.set_look).
---@field tone integer? The player's skin tone, 0 to 8 (cmd.set_look).
---@field x number? Where the player stands, east to west, in the game's units: a ground tile is 40 across, and an acre 16 tiles (640). It grows to the east. Inside a building it is the room's own.
---@field y number? The player's height in the same units. It changes on a cliff or a slope.
---@field z number? Where the player stands, north to south, in the same units. It grows to the south, down the screen.
---@field angle integer? Which way the player faces, in whole degrees from 0 to 359: 0 faces south (toward the camera), 90 east, 180 north and 270 west.
---@field acre PlayacAcre? The town acre the player stands in, as the map counts them. nil in any scene but the town.
---@field scene string? The scene's name from scenes.json, like "town", as scene_entered names it. nil for a scene with no published name.
---@field tool string? The tool in the player's hand: "axe", "net", "rod", "shovel" or "umbrella". A golden tool counts as its kind. nil when the hand is empty or holds something else, such as a balloon, a pinwheel or a fan.
---@field state string? What the player is doing, in one word: "standing", "walking", "running", "sitting" (on a chair, a sofa, a rock or a stump), "lying" (on a bed), "wading" (walking over into the next acre while the screen scrolls; the town has no water a player can wade into) or "busy" (anything else, such as a tool swing, picking something up, a talk, a door or a cutscene). The list may grow: treat a word you do not know as "busy".

---@class PlayacGameWeatherResult
---@field kind string clear, rain or snow.
---@field intensity string light, normal or heavy for rain and snow. none when clear.

---@class PlayacGamePlaceResult
---@field scene integer The scene number (scenes.json).
---@field name string? The scene's name from scenes.json, like "town". nil for a scene with no published name.
---@field building string? In a mod building's room (name "mod_room"): its building kind's key, "<mod id>:<kind>". The room's scene number depends on the order the mods load in, so the key is what names it. nil anywhere else.
---@field island boolean true on the island, outdoors or in a cottage.
---@field acre string? The acre as the town map labels it: the row letter and the column, "A-1" to "F-5". On the island "island-1" or "island-2", from the left. nil indoors.
---@field acre_x integer? The acre's column: 1 to 5 in town, 1 or 2 on the island. nil indoors.
---@field acre_z integer? The acre's row: 1 (A) to 6 (F). nil on the island and indoors.
---@field unit_x integer? The unit inside the acre, 0 (west) to 15 (east). nil indoors.
---@field unit_z integer? The unit inside the acre, 0 (north) to 15 (south). nil indoors.

---@class PlayacGameInputResult
---@field a boolean
---@field b boolean
---@field x boolean
---@field y boolean
---@field z boolean
---@field l boolean
---@field r boolean
---@field start boolean
---@field dpad_up boolean
---@field dpad_down boolean
---@field dpad_left boolean
---@field dpad_right boolean
---@field c_up boolean
---@field c_down boolean
---@field c_left boolean
---@field c_right boolean
---@field stick_x number The main stick, from -1 (left) to 1 (right). 0 at rest. A keyboard's movement keys tilt it fully.
---@field stick_y number The main stick, from -1 (down) to 1 (up). 0 at rest.

---Registers a handler for an event. Call it while the mod's own script loads, not from inside a handler and not from a function another mod calls with remote.call. The event must be in mod.json's scripts.events. At most 16 handlers per event. A handler gets one table, e, holding the event's fields.
---@overload fun(event: "villager_talked", fn: fun(e: PlayacVillagerTalkedEvent): table?)
---@overload fun(event: "day_started", fn: fun(e: PlayacDayStartedEvent))
---@overload fun(event: "item_picked_up", fn: fun(e: PlayacItemPickedUpEvent))
---@overload fun(event: "scene_entered", fn: fun(e: PlayacSceneEnteredEvent))
---@overload fun(event: "data_migrated", fn: fun(e: PlayacDataMigratedEvent))
---@overload fun(event: "hour_changed", fn: fun(e: PlayacHourChangedEvent))
---@overload fun(event: "item_bought", fn: fun(e: PlayacItemBoughtEvent))
---@overload fun(event: "item_sold", fn: fun(e: PlayacItemSoldEvent))
---@overload fun(event: "fish_caught", fn: fun(e: PlayacFishCaughtEvent))
---@overload fun(event: "bug_caught", fn: fun(e: PlayacBugCaughtEvent))
---@overload fun(event: "letter_read", fn: fun(e: PlayacLetterReadEvent))
---@overload fun(event: "villager_moved_in", fn: fun(e: PlayacVillagerMovedInEvent))
---@overload fun(event: "visitor_arrived", fn: fun(e: PlayacVisitorArrivedEvent))
---@overload fun(event: "command_finished", fn: fun(e: PlayacCommandFinishedEvent))
---@overload fun(event: "question_answered", fn: fun(e: PlayacQuestionAnsweredEvent))
---@overload fun(event: "timer_fired", fn: fun(e: PlayacTimerFiredEvent))
---@overload fun(event: "villager_answered", fn: fun(e: PlayacVillagerAnsweredEvent): (string|table)?)
---@overload fun(event: "button_pressed", fn: fun(e: PlayacButtonPressedEvent))
---@overload fun(event: "button_released", fn: fun(e: PlayacButtonReleasedEvent))
---@overload fun(event: "player_acted", fn: fun(e: PlayacPlayerActedEvent))
---@overload fun(event: "keeper_talked", fn: fun(e: PlayacKeeperTalkedEvent): (string|table)?)
---@overload fun(event: "keeper_answered", fn: fun(e: PlayacKeeperAnsweredEvent): (string|table)?)
---@overload fun(event: "furniture_used", fn: fun(e: PlayacFurnitureUsedEvent): (string|table)?)
---@overload fun(event: "picker_changed", fn: fun(e: PlayacPickerChangedEvent): table?)
---@param event PlayacEvent An event name.
---@param fn function Called with one table, e, holding the event's fields.
function on(event, fn) end

---Writes a line to the Mods tab's Mod log and the browser console as "[Mods] <id>: ...". Arguments are joined with spaces. A line is cut at 299 bytes. At most 20 lines per event and 500 per session. A refused cmd.* or timer.* call writes a line of its own, and those lines count toward the same two limits. A script error or stop is written to the Mod log too, with a Lua traceback, whatever the limits. The log keeps the newest 400 lines of all mods. When it is full, the oldest line of the mod with the most lines goes first, so one mod cannot push out another mod's lines.
---@param ... any Values to print.
function log(...) end

---A line from a messages file. "key" reads this mod's own line, and "author.mod:key" reads another mod's. Returns nil when there is no such line.
---@param key string "key" or "author.mod:key".
---@return string?
function message(key) end

---Read-only facts about the game.
---@class PlayacGame
game = {}

---The game's clock now.
---@return PlayacGameTimeResult
function game.time() end

---The game clock's day as one whole number: days since 2000-01-01. It goes up by one each game day, so it tells one day from the next without date maths.
---@return integer
function game.day_number() end

---The items the player holds, in slot order: { { slot, item, mod_item, tool }, ... }. Only held items are listed, so an empty slot has no entry. Returns {} when the pockets are empty or before a town is loaded.
---@return PlayacPocketItem[]
function game.pockets() end

---The wallet, or nil before a town is loaded.
---@return integer?
function game.bells() end

---The town: { name, id, year, month, day, hour, minute, weekday, season }, or nil before a town is loaded. season is spring, summer, fall or winter, the word talk pools and shops use.
---@return PlayacGameTownResult?
function game.town() end

---The town's villagers: { { id, name, species, personality, key }, ... }. Returns {} before a town is loaded.
---@return PlayacVillager[]
function game.villagers() end

---The player playing this game: who they are, where they stand, what they hold and what they are doing, or nil before a town is loaded. A town has up to 4 residents, each playing it from their own save slot. Every call reads the game as it is now, so it is cheap to call from any event, such as button_pressed or timer_fired. On a visit it is the visitor, standing in the host's town. Where the player stands and what they do (every field after id) is nil while the scene is still being built, such as in day_started as the game starts.
---@return PlayacGamePlayerResult?
function game.player() end

---The ids of this mod's own calendar days that fall on the town's date today, in file order. Returns {} when there are none, or before a town is loaded. Only the calling mod's days are listed.
---@return string[]
function game.calendar_today() end

---The weather where the player is now: { kind, intensity }, or nil before a town is loaded. kind is clear, rain or snow, the words shops and talk pools use: cherry blossom petals and falling leaves count as clear. Indoors it is the weather outside, on the island it is the island's, and on a visit it is the weather of the town being visited. Reading it changes nothing and needs no permission.
---@return PlayacGameWeatherResult?
function game.weather() end

---Where the player is now: { scene, name, island, acre, acre_x, acre_z, unit_x, unit_z }, or nil before a town is loaded. scene and name are the scene, as scene_entered gives them. The acre fields are there only outdoors in the town or on the island, standing in an acre the town map shows. It names the acre and the square inside it, one of the 16 by 16 squares of an acre, the way the town map does; game.player() gives the exact position. Both are only ever the player's own: a mod never sees where another player is. On a visit it is the place in the town being visited, the same town game.town() names. Reading it changes nothing and needs no permission.
---@return PlayacGamePlaceResult?
function game.place() end

---The player's game inputs right now: { a, b, x, y, z, l, r, start, dpad_up, dpad_down, dpad_left, dpad_right, c_up, c_down, c_left, c_right, stick_x, stick_y }. Each button is true while held. The player's game inputs are the controller the game itself reads, so a keyboard key, a controller button and the on-screen touch pad are all the same button here, with the player's own key and button settings applied. A mod never sees which key was typed: the keyboard reaches it only through the buttons it plays, and nothing reaches it while the game's text editor is open (writing a letter or a name, by keyboard or by controller). It is nil while the text editor is open. Use it for a stick or a combination, such as L held while A is pressed; use button_pressed for a single press. It reads the controller when it is called, which in a button event that waited for a busy frame is a frame or two after the press.
---@return PlayacGameInputResult?
function game.input() end

---true when the player can pay that many Bells at a shop: the wallet and the Bell bags in the pockets together, the check cmd.sell makes. nil before a town is loaded. Reading it changes nothing and needs no permission.
---@param price integer 0 to shops.price_max Bells.
---@return boolean?
function game.can_pay(price) end

---What shops.json blocks and scripts say of a shop now, for a mod whose script keeps that shop (a building's keeper): nil when nothing applies. { name, open, price_percent, services = { <service> = Bells }, lines = { <slot> = a line, one of a list picked each time }, goods = { [item] = price } } with every mod's blocks in, the view the game's own shops read. The Pampered Paw honours "barber" with it, the flower shop "flower". Reading it changes nothing and needs no permission.
---@param id string A shop id from the shop table, like "flower".
---@return table?
function game.shop(id) end

---true while a retail event runs in this town, false when it does not, nil for a name the game does not know. The one name today is turnip_seller: the turnip seller's Sunday morning, which can run past noon while she is still in town. Reading it changes nothing and needs no permission.
---@param name string turnip_seller.
---@return boolean?
function game.event_active(name) end

---The game's own price for an item in this town, the number Nook's store and the flower shop start from: a town's own fruit costs less than a fruit from away. A mod item by its full id answers its base piece's price. nil for a number that is no item, or before a town is loaded. Reading it changes nothing and needs no permission.
---@param item integer|string An item number, "0x" and four hex digits, or this mod's "author.mod:thing".
---@return integer?
function game.item_price(item) end

---A small saved table per mod, per town. It holds strings, numbers and booleans, up to 8 KB per mod per town. It travels with the town (cloud save, backups, Export with mod data). No town is loaded while the main chunk runs, so get answers nil and set raises an error there. On a visit or in The City it lives in memory only. store.player is this player's part of it. store.client is a separate store per browser. A key cannot start with a control character (a byte under 0x20). Every store.set, store.player.set and store.client.set writes the mod's file in the save folder before it returns. The browser keeps the save folder in IndexedDB at the game's next save sync. That sync happens at a game save, and for the cloud at a mod-data upload at most every 2 minutes. A tab closed before that sync loses the last sets. Daily command counts and the rng counter are written the same way.
---@class PlayacStore
store = {}

---A value this mod saved in this town, or nil. It is nil while the main chunk runs. Integers come back as integers.
---@param key string
---@return (string|number|boolean)?
function store.get(key) end

---Saves a string, number or boolean under a key in this town. nil deletes the key. Keys are up to 64 bytes and strings up to 1024. A set that would take this town's store over 8 KB raises an error and changes nothing. So does a set before a town is loaded, in the main chunk.
---@param key string
---@param value (string|number|boolean)?
function store.set(key, value) end

---Which town the store is for now, as an opaque text that changes when the town does ("v:..." away from home). nil before a town is loaded. Compare it to reload what you keep in locals when the player moves to another town.
---@return string?
function store.town() end

---The per-browser store. It has the same get, set and limits, with one store per mod per browser whatever town is loaded.
---@class PlayacStoreClient
store.client = {}

---A value this mod saved in this browser, or nil.
---@param key string
---@return (string|number|boolean)?
function store.client.get(key) end

---Saves a value in this browser. nil deletes it. 8 KB per mod.
---@param key string
---@param value (string|number|boolean)?
function store.client.set(key, value) end

---This player's part of the town store. It has the same get and set, per mod, per town, per player (game.player().id). It lives inside the mod's town store and shares its 8 KB. Before a town is loaded, get answers nil and set raises an error. With a town but no player in the game yet, get answers nil and set raises its own error (no player is in the game yet). When a resident is deleted, everything mods saved for them here is deleted too and its room is given back. A new resident in that save slot starts with nothing. On a visit it lives in memory only.
---@class PlayacStorePlayer
store.player = {}

---A value this mod saved for this player in this town, or nil.
---@param key string
---@return (string|number|boolean)?
function store.player.get(key) end

---Saves a value for this player in this town. nil deletes it. The key and value rules are the same as for store.set.
---@param key string
---@param value (string|number|boolean)?
function store.player.set(key, value) end

---The mod's settings from mod.json "settings", as the player set them on the Mods tab. They are read when the game starts.
---@class PlayacSettings
settings = {}

---A setting's value: the player's, else the default. It is a boolean, an integer or a string. nil for a name the mod does not declare.
---@param name string
---@return (boolean|integer|string)?
function settings.get(name) end

---Calls between mods. One mod offers named functions and another calls them. Values are deep copies of nil, booleans, numbers, strings and tables of them, within 64 KB, 16 levels, 4096 values and 8 results. The called function runs on the caller's budget and clock, and going over stops the caller. Its commands count toward the caller's per-event limit. Its rng draws from its own counter. A call into a mod that is already running is refused.
---@class PlayacRemote
remote = {}

---Offers a function to other mods, while the script loads. Names are 1 to 32 of a-z 0-9 _, at most 32 per mod. With mod.json "exports", only the names it lists.
---@param name string
---@param fn function
function remote.add(name, fn) end

---Calls a function another running mod offers. Its errors come back as yours, and it keeps running. When the mod is one of this mod's optional_depends and it is absent, nothing is called and nothing is raised: the call returns nil, a message and a code from dependency_codes.
---@param mod string
---@param name string
---@param ... any Copied arguments.
---@return any
function remote.call(mod, name, ...) end

---Whether a running mod offers that function.
---@param mod string
---@param name string
---@return boolean
function remote.has(mod, name) end

---Whether a mod this one names in depends or optional_depends is present, and at what version. Returns its version, such as "1.2.0", when it loaded inside the range. Returns nil, a message and a code from dependency_codes when it did not. Ask in an event. In the main chunk an optional dependency that the cycle rule placed after this mod has loaded no script yet.
---@param mod string
---@return string? version The version, or nil.
---@return string? message
---@return playac.DependencyCode? code
function remote.version(mod) end

---The commands, each named in mod.json permissions. Most queue an effect that the game applies at the end of a frame's update, before the frame is drawn: the call returns the command's id, and command_finished says how it ended. The rest are set at the call and return true: set_shop_goods, set_shop_open, set_hat, set_shirt, react and hold_tool, and the interior commands sell, set_camera, set_look and close_building. cmd.show_picker returns its panel's id, and its moves come back as picker_changed. When a command is refused at once, it returns nil, a message and a code (command_codes). In The City every command but set_hat, set_shirt and react is refused at once. On a visit send_letter, give_item, take_item, take_bells, save, set_weather and close_building are refused at once; the rest run, for the visitor only (rule commands_host_only). A command refused at once counts against no daily limit. A command queued at home and applied after the player left comes back as a failed command_finished, and its count is given back.
---@class PlayacCmd
cmd = {}

---Queues a letter in the player's own mailbox. The post office keeps it when the mailbox is full. The save holds an ordinary letter, so it loads without the mod.
---@param t table { text, item?, from?, paper? } or { template }. text is 1 to 192 characters fitting 6 lines. item is a number or "0x" and four hex digits. from is 1 to 8 characters on one line ("A friend" when left out). paper is 0 to 63. template is one of this mod's own letters.json letters, by its id or "<this mod's id>:<id>". The header, body, sign-off, present and paper then all come from the template.
---@return integer? id The command's id. When it is refused at once: nil, then a message and a code.
---@return string? message Why it was refused, in words.
---@return playac.CommandCode? code The refusal's stable code (command_codes).
function cmd.send_letter(t) end

---Queues an item into the first empty pocket. With full pockets it comes by letter. Also takes this mod's own new item by its full id (author.mod:thing). A mod item is given with its identity, as a shop sells it, and full pockets refuse it.
---@param item integer|string|table An item number, "0x" and four hex digits, this mod's "author.mod:thing", or { item, from? }.
---@return integer? id The command's id. When it is refused at once: nil, then a message and a code.
---@return string? message Why it was refused, in words.
---@return playac.CommandCode? code The refusal's stable code (command_codes).
function cmd.give_item(item) end

---Queues a line shown in a message box with no one speaking, like the game's own "My pockets are full!", once the player is free. One line or question at a time.
---@param text string 1 to 400 bytes.
---@return integer? id The command's id. When it is refused at once: nil, then a message and a code.
---@return string? message Why it was refused, in words.
---@return playac.CommandCode? code The refusal's stable code (command_codes).
function cmd.show_line(text) end

---Queues a question with 2 to 4 answers in that same speakerless message box. The pick comes back as a question_answered event.
---@param t table { text, choices }. text is 1 to 120 characters. choices is 2 to 4 answers of 1 to 16 characters.
---@return integer? id The command's id. When it is refused at once: nil, then a message and a code.
---@return string? message Why it was refused, in words.
---@return playac.CommandCode? code The refusal's stable code (command_codes).
function cmd.ask(t) end

---Asks the player to hand over items from their pockets. The game shows its own question, which names the item, the count and this mod. The mod's name stands between quotes, and a mod item is named as the pockets show it. A script cannot change that text. On yes the items leave the pockets and command_finished says via taken. On no, or when the window closes with no pick, nothing is taken and command_finished carries command-declined. It is refused with command-not-held when the pockets do not hold that many. Only plain pocket slots count. A wrapped present or an item held for a villager's errand is never taken. Items a command cannot give cannot be taken either (money bags, turnips, tickets, grab bags, fossils). It is refused on a visit and in The City, so a lent mod can never take anything.
---@param t table { item, count? }. item is an item number, "0x" and four hex digits, or this mod's own "author.mod:thing". count is 1 to 15 and is 1 when left out. An item number matches plain pieces only, never a mod item standing on that piece.
---@return integer? id The command's id. When it is refused at once: nil, then a message and a code.
---@return string? message Why it was refused, in words.
---@return playac.CommandCode? code The refusal's stable code (command_codes).
function cmd.take_item(t) end

---Asks the player to pay Bells from their wallet. The game shows its own question, which names the amount and this mod. The mod's name stands between quotes. A script cannot change that text. On yes the Bells leave the wallet and command_finished says via taken. On no, or when the window closes with no pick, nothing is taken and command_finished carries command-declined. It is refused with command-not-held when the wallet holds less than the amount, so the wallet never goes below zero. The bank account and money bags in the pockets are never touched. It is refused on a visit and in The City, so a lent mod can never take anything.
---@param t table { amount }. amount is a whole number of Bells, 1 to 99999.
---@return integer? id The command's id. When it is refused at once: nil, then a message and a code.
---@return string? message Why it was refused, in words.
---@return playac.CommandCode? code The refusal's stable code (command_codes).
function cmd.take_bells(t) end

---Asks the game to save the town, as the Autosave setting does, for a mod such as a save-anywhere button. The game writes the home save only where the player could save at Gyroid: outdoors in their own town, in free control, with no menu, talk or scene change. It writes a settled copy of the town and never changes the town being played, so nothing is lost or doubled however often it runs. command_finished says via saved, or via unchanged when nothing changed since the last save (nothing is written). It is refused with command-indoors inside a house, a shop or any place that is not the town outdoors, command-busy when the player is not in free control, command-dream in a dream, command-not-ready before a save is loaded or while the page is replacing the save, command-too-soon within commands.save_spacing_seconds of any mod's last save, and command-save-failed when the write itself fails. It is refused on a visit and in The City, because a visitor's game does not hold the town it stands in. It does not run what Gyroid's save does on top: a villager's mood and clothes reach the save at the next change of scene or Gyroid save.
---@return integer? id The command's id. When it is refused at once: nil, then a message and a code.
---@return string? message Why it was refused, in words.
---@return playac.CommandCode? code The refusal's stable code (command_codes).
function cmd.save() end

---Sets the town's weather for the rest of the game day: kind "clear", "rain" or "snow", and for rain or snow an intensity, "light" (when left out) or "heavy". Heavy rain is a storm, with lightning in June to August, and heavy snow is a blizzard. The game changes it as its own weather changes: the last drops or flakes fall, then the new weather fades in with its light and sound. Villagers, fish, bugs and the rain sound follow it as they follow any rainy or snowy day. The next game day the game rolls its own weather again, and a day after rain or snow can bring a rainbow and a gyroid, as after a real rainy day. A reload the same day keeps it. Only weather the game itself could roll on that date is allowed. Clear is always allowed. Rain is allowed from February 25 to November 15, and snow from November 1 to February 24, but neither on the days the game keeps clear: January 1 to 7, April 1 to 8 (the cherry blossoms), April 20, October 31 and December 31. On an event day the event's weather holds, and the player's first day of work for Nook stays dry. Those are refused with command-weather. command_finished says via set, or via unchanged when the town already has that weather as game.weather() reads it: cherry blossom petals and falling leaves count as clear, so on those days "clear" is unchanged and the petals or leaves stay, and putting back the weather a mod read changes nothing. While a change of weather is under way the command waits for it to end. It is refused on a visit and in The City, because the host's game decides the weather and a visitor sees the host's. Needs scope world.
---@param kind string "clear", "rain" or "snow".
---@param intensity string? For rain or snow, "light" or "heavy". nil is light. For clear, nil or "none".
---@return integer? id The command's id. When it is refused at once: nil, then a message and a code.
---@return string? message Why it was refused, in words.
---@return playac.CommandCode? code The refusal's stable code (command_codes).
function cmd.set_weather(kind, intensity) end

---Plays one of the game's own sound effects, by its name in sounds.json: a jingle, a menu tick, a page turn. Only this player hears it: in a visit the friend does not, and nothing reaches the town or the save. Every sound in the list is one the game plays once and stops on its own, never a sound that loops. A sound changes nothing, so it does not wait for the player to be free: it plays at the end of the next frame's update, in a talk or a menu too. command_finished says via played. At most commands.sounds_per_event in one event and commands.sounds_per_minute in any minute for each mod (command-event-cap, command-sound-cap). A name not in sounds.json is refused with command-args. While an NES game is being played the game's sound is the NES game's, and a sound is refused with command-no-sound. It is refused in The City.
---@param name string A sound's name from sounds.json, like "item_get".
---@return integer? id The command's id. When it is refused at once: nil, then a message and a code.
---@return string? message Why it was refused, in words.
---@return playac.CommandCode? code The refusal's stable code (command_codes).
function cmd.play_sound(name) end

---Sets a shop's goods for the rest of the game day, as one more block after the mod's shops.json blocks for that shop. It is set at the call, with no queue, no daily cap and no command_finished, and applies from the next frame, also when the shop is shut, and is gone when the day changes or the game restarts, so set it again in day_started. nil clears it. Only for a shop with goods in the shop table, and refused when a mod later in the load order changes that shop. Needs scope world.
---@param shop string A shop id from the shop table, like "nook" or "redd".
---@param goods table? A list of { item, price? } (item: an item number, "0x" and four hex digits, or this mod's "author.mod:thing"), as many as the shop takes in a block. Or { goods = <that list>, own_goods = false } to make them the whole stock. nil clears.
---@return boolean? ok true when it is set. When it is refused: nil, then a message and a code.
---@return string? message Why it was refused, in words.
---@return playac.CommandCode? code The refusal's stable code (command_codes).
function cmd.set_shop_goods(shop, goods) end

---Opens or shuts a shop for the rest of the game day, as one more block after the mod's shops.json blocks for that shop. true opens it, false shuts it, nil clears it. It is set at the call, with no queue, no daily cap and no command_finished, and applies from the next frame and is gone when the day changes or the game restarts. Only for a shop with open in the shop table, and refused when a mod later in the load order changes that shop. Needs scope world.
---@param shop string A shop id from the shop table, like "flower" or "barber".
---@param open boolean? true opens it, false shuts it, nil clears.
---@return boolean? ok true when it is set. When it is refused: nil, then a message and a code.
---@return string? message Why it was refused, in words.
---@return playac.CommandCode? code The refusal's stable code (command_codes).
function cmd.set_shop_open(shop, open) end

---Puts a picture from the mod's own files on the hat of the player playing this game, in place of the design or the shirt the hat wears. nil takes it off. It is set at the call, with no queue, no daily cap and no command_finished, and shows from the next frame. The picture is the path of a PNG inside the mod, like "hats/stripes.png": exactly 32 x 32 pixels, every pixel opaque, at most 16 colours, as an Able Sisters design. Keep it outside the mod's textures folder. A mod's hat beats a design on the hat. When two mods set one, the mod later in the load order wins. The hat is this player's own, by who they are and their home town, so a hat set at home stays on when they visit a friend or go to The City. Only this player's own screen draws it: friends on a visit and players in The City see the hat as the game would draw it. Nothing is saved: the hat is gone when the game restarts. A reload of the mod's script in developer mode keeps it. Keep the player's pick in store.player and set it again from scene_entered. Away from home store.player starts empty, so set the hat only when the store holds a pick: a nil there is no reason to take it off. It changes only how the player looks, so it works in a Just you mod, on a visit and in The City.
---@param picture string? The path of a 32 x 32 PNG in this mod, like "hats/stripes.png", or nil to take the hat off.
---@return boolean? ok true when it is set. When it is refused: nil, then a message and a code.
---@return string? message Why it was refused, in words.
---@return playac.CommandCode? code The refusal's stable code (command_codes).
function cmd.set_hat(picture) end

---Puts a picture from the mod's own files on the shirt of the player playing this game, in place of the clothes they wear. nil takes it off. It is set at the call, with no queue, no daily cap and no command_finished, and shows from the next frame. The picture is the path of a PNG inside the mod, like "shirts/stripes.png": exactly 32 x 32 pixels, every pixel opaque, at most 16 colours, as an Able Sisters design, and it wraps the body and the sleeves the way a design does. Keep it outside the mod's textures folder. It beats the clothes the player wears: putting on other clothes changes what is underneath, and the picture stays on top until the mod takes it off. The hat matches the shirt, as in the game, so with no design or mod hat on the hat it wears the picture too. When two mods set one, the mod later in the load order wins. The shirt is this player's own, by who they are and their home town, so a shirt set at home stays on when they visit a friend or go to The City. Only this player's own screen draws it: friends on a visit and players in The City see the clothes the player wears. Nothing is saved: the shirt is gone when the game restarts, and the save keeps the clothes the player wears. A reload of the mod's script in developer mode keeps it. Keep the player's pick in store.player and set it again from scene_entered. Away from home store.player starts empty, so set the shirt only when the store holds a pick: a nil there is no reason to take it off. It changes only how the player looks, so it works in a Just you mod, on a visit and in The City.
---@param picture string? The path of a 32 x 32 PNG in this mod, like "shirts/stripes.png", or nil to take the shirt off.
---@return boolean? ok true when it is set. When it is refused: nil, then a message and a code.
---@return string? message Why it was refused, in words.
---@return playac.CommandCode? code The refusal's stable code (command_codes).
function cmd.set_shirt(picture) end

---Plays one of the reactions from the reactions bar on the player's own character: "hooray", "dance", "hug", "thanks", "ouch", "trip", "spin", "hide" or "pose". It is the same reaction the bar plays, so friends on a visit and players in The City see it as they see one from the bar. It is set at the call, with no queue, no daily cap and no command_finished: the game is asked there and then, and the reaction plays from the next frame for at most 1.5 seconds; any move from 0.3 seconds on walks out of it. Only from standing, walking or running, and only while the player is free: refused (command-busy) during a menu, a talk, a message, a door, a cutscene or a scene change, and refused (command-cannot-react) when the game says no, such as while sitting, swinging a tool or holding furniture. One reaction at a time: once one is taken the player is in it, so another call in the same moment, or in a player_acted handler (the player is in the action that just started), is refused with command-busy. React from a later moment, such as a timer. At most commands.reacts_per_minute a minute for each mod (command-minute-cap). It moves only the player's own body and changes nothing saved, so it works in a Just you mod, on a visit and in The City. When it plays, player_acted fires with reacted.
---@param name string Which reaction: hooray, dance, hug, thanks, ouch, trip, spin, hide or pose.
---@return boolean? ok true when the game took it. When it is refused: nil, then a message and a code.
---@return string? message Why it was refused, in words.
---@return playac.CommandCode? code The refusal's stable code (command_codes).
function cmd.react(name) end

---Takes a tool from the player's own pockets into their hand, or puts the tool in hand away, as the pocket menu's Equip and Put Away do: the tool and the pocket slot trade places, and the player takes it out from the next frame, with its sparkle. tool is one of game.player().tool's words, "axe", "net", "rod", "shovel" or "umbrella", and a golden tool counts as its kind. The first pocket slot holding one is taken; a wrapped present or an item held for a villager's errand never is. nil puts the tool in hand into the first empty pocket. It is true at once when the hand already holds that kind, or nothing for nil. It is set at the call, with no queue, no daily cap and no command_finished. Only when the player could open the pockets now, standing, walking or running: refused (command-busy) during a menu, a talk, a message, a door, a cutscene or a scene change, and while swinging a tool, sitting or carrying something. Refused (command-indoors) where tools stay in the pockets, such as inside a building, (command-not-held) when the pockets hold no such tool, and (command-no-room) for nil with full pockets. The pockets are the player's own and are saved with them, so it works in a Just you mod and on a visit, and like every command it is refused in The City (command-city). A mod lent for a visit may use it only on that visit (command-lent-home).
---@param tool string? Which tool: axe, net, rod, shovel or umbrella, or nil to put the tool in hand away.
---@return boolean? ok true when it is done, or the hand already held it. When it is refused: nil, then a message and a code.
---@return string? message Why it was refused, in words.
---@return playac.CommandCode? code The refusal's stable code (command_codes).
function cmd.hold_tool(tool) end

---The shop's till, inside a talk with a mod building's keeper (keeper_talked, keeper_answered or a furniture_used check). In one go: the player's money is checked, the wallet and Bell bags in the pockets as at every shop; a free pocket is found; the item goes in (a mod item keeps its identity); the Bells are taken, breaking a bag when the wallet is short; then item_bought fires with shop set to the building's key. With no item it is a service, like a haircut: only the Bells. It is set at the call, with no queue, no daily cap and no command_finished, so the handler knows at once which line to say. An item's price may not be below what Nook pays for it (command-price). Needs scope world. A service may also be settled while this mod's own fitting is open (set_look with fitting), the salon's till after the chair. Refused outside those (command-no-talk) and in The City. On a visit the player pays from their own wallet into their own pockets.
---@param sale table { item?, price }: item an item number, "0x" and four hex digits or this mod's "author.mod:thing"; price 1 to shops.price_max Bells.
---@return boolean? ok true when it is set. When it is refused: nil, then a message and a code.
---@return string? message Why it was refused, in words.
---@return playac.CommandCode? code The refusal's stable code (command_codes).
function cmd.sell(sale) end

---Walks the player to the tile in front of the seat at unit (x, z) of this mod building's room, gives them their legs back and sits them down, the way the salon seats a customer. It starts once no talk holds the player. command_finished says via = "seated" once they are settled in the seat, or code command-not-seated when the seat is not there or something took the player away. One seat walk at a time (command-in-use). Only inside a mod building.
---@param seat table { x, z, facing }: the seat's unit in the room (0 to 15 each) and the way it faces, south (the default), north, east or west.
---@return integer? id The command's id. When it is refused at once: nil, then a message and a code.
---@return string? message Why it was refused, in words.
---@return playac.CommandCode? code The refusal's stable code (command_codes).
function cmd.seat_player(seat) end

---Holds a camera shot in this mod building's room until it is changed or the player leaves: chair frames the face of the player (the salon's mirror shot), counter frames the keeper, default gives the room its own camera back. It is set at the call, with no queue, no daily cap and no command_finished. Only this player's screen.
---@param preset string chair, counter or default.
---@return boolean? ok true when it is set. When it is refused: nil, then a message and a code.
---@return string? message Why it was refused, in words.
---@return playac.CommandCode? code The refusal's stable code (command_codes).
function cmd.set_camera(preset) end

---The keeper of this mod building says a line, with their name plate, outside any talk, and a seated player hears it without standing up: the salon's sign-off from the chair. It waits for any talk that is up to end. command_finished says via = "said" once the player closed it.
---@param line string The line, 1 to messages.text_bytes bytes.
---@return integer? id The command's id. When it is refused at once: nil, then a message and a code.
---@return string? message Why it was refused, in words.
---@return playac.CommandCode? code The refusal's stable code (command_codes).
function cmd.keeper_say(line) end

---Opens a picker panel over the game, which the page draws: a title, one to commands.picker_groups groups of one to commands.picker_options options, a confirm and a cancel button. Each option has a label and may have a picture: a PNG in the mod ("faces/curly.png"), or face:<n> (0 to 7) and tone:<n> (0 to 8), which the page draws from the player's own disc in the player's colours. The player's pad drives the panel while it is up. Each move of the cursor and the close come back as picker_changed events to this mod. One panel at a time (command-in-use). cmd.show_picker(nil) closes this mod's own panel with no picker_changed event, and returns its id, or nil when none was open.
---@param panel table? { title, groups = { { label, options = { { label, image? } }, selected? } }, ok?, cancel? }: a title of 1 to commands.picker_title_chars characters; 1 to commands.picker_groups groups of 1 to commands.picker_options options; a group's and an option's label 1 to commands.picker_label_chars characters; ok and cancel 1 to commands.picker_button_chars characters ("OK" and "Cancel" when left out); image a path in the mod of up to zip.path_bytes bytes. nil closes this mod's panel.
---@return integer? id The command's id. When it is refused at once: nil, then a message and a code.
---@return string? message Why it was refused, in words.
---@return playac.CommandCode? code The refusal's stable code (command_codes).
function cmd.show_picker(panel) end

---Sets the player's face (0 to 7: in this game the face is the hair colour and the eyes) and skin tone (0 to 8, kept from fading). It is set at the call, with no queue, no daily cap and no command_finished. With fitting = true the look is tried on: the game keeps the look the player walked in with and puts it back on every way out the script did not settle, leaving the room, the scene ending or a visit being saved, so a look nobody paid for is never kept. { keep = true } settles the fitting, { undo = true } puts the look back now. It changes the player's own look, so it works in a Just you mod and on a visit.
---@param look table { face?, tone?, fitting? }, { keep = true } or { undo = true }.
---@return boolean? ok true when it is set. When it is refused: nil, then a message and a code.
---@return string? message Why it was refused, in words.
---@return playac.CommandCode? code The refusal's stable code (command_codes).
function cmd.set_look(look) end

---Shuts the door of one of this mod's own buildings (another mod's is command-permission), with a sign the player reads when they knock, and sends its keeper away, until a number of game minutes has passed or until an hour of the clock: a keeper's day off, or Joan out on her Sunday round. It is set at the call, with no queue, no daily cap and no command_finished, and it is held in memory: set it again from day_started or hour_changed after a restart. Needs scope world. Refused on a visit.
---@param shut table { building, minutes or until_hour, sign }: the building's key, which starts with this mod's id; 1 to commands.close_building_minutes game minutes or an hour 0 to 23; and the sign's text, 1 to commands.close_building_sign bytes.
---@return boolean? ok true when it is set. When it is refused: nil, then a message and a code.
---@return string? message Why it was refused, in words.
---@return playac.CommandCode? code The refusal's stable code (command_codes).
function cmd.close_building(shut) end

---Seeded random numbers. rng() gives a number in [0,1), rng(n) a whole number 1..n and rng(m, n) a whole number m..n. The seed is the mod, the town, the game day and how many numbers this mod has drawn in this town on this game day. Each call in a day therefore gives another number, and a reload cannot reroll. The count is saved with the town store at the end of a run that drew numbers, and a reload carries on from it. If the tab closes before that write, the same numbers come again, never new ones. A new game day starts the count at 0, and changing the game's clock gives other numbers. The count is kept in memory only away from home, for a lent mod and before a town loads. Inside a remote.call, the called mod draws from its own counter. math.random and math.randomseed are not available. Use rng().
---@param m integer?
---@param n integer?
---@return number|integer
function rng(m, n) end

---Timers. A script asks to be called later, and the game sends it a timer_fired event. Time is counted on the game's clock in whole game minutes, so a timer keeps counting while the game is closed and fires at the first chance after it is due. A timer never fires at the title screen or at player select. It fires once play has started (the rule own_game_only). Timers belong to the town. They are kept in this mod's town store, count toward its store.bytes and survive a save and a reload. On a visit, in The City and for a lent mod they live in memory only and are gone when the town changes. Scene changes do not touch them. A mod may have timers.per_mod waiting in one town.
---@class PlayacTimer
timer = {}

---Sets a timer that fires once, at least that many game minutes from now. It returns the timer's id. When it is refused it returns nil, a message and a code (timer_codes). Setting a timer rewrites the town store, so it is charged to the event's budget like store.set.
---@param minutes integer Game minutes to wait, 1 to 10080 (7 days).
---@param name string What the timer is for, 1 to 40 bytes of letters, digits, _, - and . only. It comes back in timer_fired.
---@param data (string|number|boolean)? A value handed back in timer_fired. Text is up to 240 bytes with no zero byte. Empty text comes back as nil, like every empty event text.
---@return integer? id The timer's id, a whole number that is never reused in this town. When it is refused: nil, then a message and a code.
---@return string? message Why it was refused, in words.
---@return playac.TimerCode? code The refusal's stable code (timer_codes).
function timer.after(minutes, name, data) end

---Cancels a waiting timer of this mod in this town. It answers true when there was one. A timer that already fired, or an id from another town, answers false.
---@param id integer The id timer.after returned.
---@return boolean
function timer.cancel(id) end
