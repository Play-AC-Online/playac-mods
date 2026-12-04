My Villager

A starter kit for a villager of your own: Clover, a cream dog with brown
patches whose catchphrase is "woofles". She may move in like any villager,
and the map editor's villager swap can put her in a house at once.

What is in the folder:

- villagers.json: who she is. Her "name" (at most 8 characters), her
  "catchphrase" (at most 10), her "species" and "personality", her "look",
  and "base": Daisy, a dog the save holds in her place. A player without
  the mod, or a GameCube, meets Daisy in her house instead, with her
  memories.
- look/: her pictures, painted over the dog's own body. body.png is the
  body sheet, 64 by 32 pixels. eye0 to eye2 are her eyes (open, half shut,
  shut: the game's blink order) and mouth0 and mouth1 her mouths (shut,
  open for talking), each 32 by 16. A face picture is fur with the eyes in
  the middle; a mouth picture is fur with the mouth near the bottom.
- talk.json: lines only she says. A pool with "villager": "Clover" is hers.
  Here one pool of small talk, and one hello for winter.

The body, the eyes and the mouths share ONE set of at most 16 colours: the
game draws all three with one palette. Paint all of them in the same
colours. With a body, keep the eyes and mouths too: the base's own would be
drawn in your colours and come out wrong.

Every picture here was drawn by a program, the example-assets script in
the tools folder of the playac-mods repository. To see how a species' sheet is laid out, export it
from the model viewer (https://playaconline.com/viewer/) and paint your
own at the same sizes. Ship only your own pixels.

1. Open mod.json in any text editor. Change "yourname" in "id" and
   "authors" to your own name (lower case letters, digits and dashes), and
   give the mod a "name" and "description" of your own.
2. Open villagers.json. Give her a name, a catchphrase, a species and a
   personality. "base" must be a villager of the same species, from the
   list at https://playaconline.com/schemas/villagers.json. A town never
   holds both, so pick one players can do without. Never rename the key
   ("clover") once a town holds her: the save keeps her by it.
3. Paint the pictures, and change the lines in talk.json. If you rename
   her, change "villager" in each pool to her new name.
4. Check it, then ZIP the folder with Finder Compress or Windows Send to.
   Zipping the files inside it works too.
   In the game, open Settings, Mods. Under Install from a file, choose
   Choose a file. Then choose Restart now.
5. She joins the villagers who may move in. To meet her at once, swap her
   into a house in the map editor.

A villager changes the town, so this is a World mod ("scope": "world"),
and a friend who visits needs it too.

villagers.json takes more: "voice_of" (whose voice she speaks with),
"clothes", "umbrella", "house" (her wallpaper, carpet and furniture) and
"moves_in". The Juniper example in the playac-mods repository
(examples/juniper) has a house, and the guide has every field:
https://playaconline.com/modding/guides/more-targets/#villagers
