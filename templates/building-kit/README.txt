My Building

A starter kit for a building of your own: a sewing shop, The Thimble, that a
player places in the map editor. It wears the tailor's shell (Able's shop)
in your own colours and sign, so no 3D model is needed. Goldie keeps it from
9:00 to 20:00, and it is shut on Wednesdays.

What is in the folder:

- buildings.json: the building. "body" is the shell with your palette and
  sign, "layouts" where it may stand, "hours", "keeper" (who stands inside
  and where), "interior" (the floor and wall pictures, the furniture, the
  music and the light), "map" (its label and icon on the town map) and
  "lines" (the prefix of the keeper's lines in messages.json).
- art/palette.png: the shell's 16 colours, 16 pixels wide and 2 tall,
  summer on the top row and winter below. Each pixel paints one part of
  the shell: 0 stays clear (the cut-out round the sign), 1 to 4 the
  walls, 5 and 6 the door frame, 7 and 8 the roof's lighter tones, 9 the
  dark trim, 10 and 11 the trim, 12 the sign frames and window glass, 13
  the woodwork (in winter the roof's dark), 14 and 15 the roof's darkest
  tones (in winter, the snow on it).
- art/sign.png: the sign, 64 pixels square in at most 16 colours, drawn
  upright. Rows 0 to 30 are the board over the door; rows 32 to 59 of
  columns 0 to 29 are the small hanging shingle. Clear pixels stay clear.
- art/floor.png (128 square) and art/wall.png (64 wide and 128 tall, the
  upper half first): the room, each in at most 16 colours.
- art/map-icon.png: a grey picture 16 pixels square, the town map's icon.
- messages.json: "shop.greeting", what the keeper says when no script
  answers.
- main.lua: what the keeper says when you talk to them, on keeper_talked.
  Here they greet you by name, and say something else after 18:00.

Every picture here was drawn by a program, the example-assets script in
the tools folder of the playac-mods repository. Paint over them in any paint program: keep each
picture's size and its number of colours.

1. Open mod.json in any text editor. Change "yourname" in "id" and
   "authors" to your own name (lower case letters, digits and dashes), and
   give the mod a "name" and "description" of your own. Change "yourname"
   in main.lua's SHOP line to match: the building's key is your mod id, a
   colon and the kind's name, "shop".
2. Open buildings.json. Give the building its "name", pick its "hours"
   and its "keeper" (joan, or any villager's name). Furniture "x" and "z"
   are tiles of the room from the west and back walls. Never rename the
   kind ("shop") once a town holds it: a town keeps the building by its
   key. To offer more spots in an acre, add layouts at the end of the list.
3. Paint the pictures, and change the lines in messages.json and main.lua.
4. Check it, then ZIP the folder with Finder Compress or Windows Send to.
   Zipping the files inside it works too.
   In the game, open Settings, Mods. Under Install from a file, choose
   Choose a file. Then choose Restart now.
5. Open the map editor's Buildings tab, place The Thimble in an acre, and
   play the town. Walk in during its hours and talk to the keeper.

A building changes the town, so this is a World mod ("scope": "world"),
and a friend who visits needs it too. A player without the mod, or a
GameCube, sees plain ground where it stands.

For a building of your own 3D model, a room that sells things with
cmd.sell, and every field: the Driftwood Kiosk example,
https://github.com/Play-AC-Online/playac-example-driftwood-kiosk, and the guide:
https://playaconline.com/modding/guides/buildings/
and, for the model, https://playaconline.com/modding/guides/models/
