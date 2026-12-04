My Model Building

A starter kit for a building that is a 3D model of your own: a bakery, The
Little Oven, that a player places in the map editor. Its room has a counter
of bread on each side of Goldie, a model of your own too, and the tile in
front of her is left clear so a player can walk up and talk. She keeps it
from 7:00 to 19:00, and it is shut on Mondays. The kit installs as it is: try it first, then make it
yours in Blender (https://www.blender.org, free, version 4.3 or later).

What is in the folder:

- source/bakery.blend and source/counter.blend: the models, to open in
  Blender. The game never reads the source folder, so keep your working
  files there.
- model/bakery.acm and model/counter.acm: the same models in the game's
  own format, made from the .blend files by the playac-mod tool.
- buildings.json: the building. "body" names its model and "collision",
  the tiles it stands on and its door. "interior" is its room: the floor and
  wall pictures, the furniture, and "models", which draws a piece of
  furniture as a model of yours (here item 0x1584 as the counter).
- art/floor.png (128 square), art/wall.png (64 wide, 128 tall) and
  art/map-icon.png (16 square, grey): the room and the map's icon.
- messages.json and main.lua: what the keeper says.

Every model and picture here was made by a program (in the tools folder of
the playac-mods repository), from Blender's own shapes. Nothing in it comes from the game.

The rules a building's model keeps:

- A tile is 40 units: in Blender, 40 m. The origin is on the ground at the
  centre of the tile "anchor" names.
- The door faces south, which is Blender's -Y: the Front view (numpad 1)
  looks at it.
- It stands on the tiles "collision" lists, from the anchor: here 3 wide
  and 2 deep, x from -60 to 60 and y from -20 to 60 in Blender. The tile in
  front of the door ("dx" 0, "dz" 1) is the doorstep. Change the cells if
  you change the size.
- At most 8 materials and 6,000 vertices. A material's colour is its Base
  Color; a picture is a PNG from 8 to 128 pixels a side, each side a power
  of two (8, 16, 32, 64 or 128).
- The counter stands on one tile, its front to -Y, its origin on the floor
  at the tile's centre.

1. Get the playac-mod tool: https://playaconline.com/modding/cli/
2. Open mod.json in any text editor. Change "yourname" in "id" and
   "authors" to your own name (lower case letters, digits and dashes), and
   give the mod a "name" and "description" of your own. Change "yourname"
   in main.lua's SHOP line to match.
3. Open source/bakery.blend in Blender and make it yours. Then File, Export,
   glTF 2.0: choose glTF Binary (.glb), and save it as model/bakery.glb.
   Delete model/bakery.acm: the tool makes a new one from your .glb. Do the
   same for the counter if you change it.
4. Run playac-mod check in the folder. It converts the .glb and lists
   anything the game would refuse. Then run playac-mod pack: it writes the
   mod's ZIP.
5. In the game, open Settings, Mods. Under Install from a file, choose
   Choose a file and pick the ZIP. Then choose Restart now. Open the map
   editor's Buildings tab, place The Little Oven in an acre, and play the
   town. Walk in during its hours and talk to the keeper.

Never rename the kind ("bakery") once a town holds it: a town keeps the
building by its key. A building changes the town, so this is a World mod
("scope": "world"), and a friend who visits needs it too.

For every field and a building that sells things, the guide:
https://playaconline.com/modding/guides/more-targets/#buildings
