My Model Villager

A starter kit for a villager who is a 3D model of your own: Minty, a mint
green cat in a blue shirt and a yellow scarf whose catchphrase is "fresh".
She walks and talks with the cat's own animations, because her model sits
on the skeleton every villager shares.
The kit installs as it is: try it first, then make her yours in Blender
(https://www.blender.org, free, version 4.3 or later).

What is in the folder:

- source/villager.blend: Minty on the villager skeleton, to open in
  Blender. The game never reads the source folder, so keep your working
  files there.
- look/villager.acm: the same model in the game's own format, made from the
  .blend file by the playac-mod tool.
- villagers.json: who she is. Her "name" (at most 8 characters), her
  "catchphrase" (at most 10), her "species" and "personality", her "look"
  (the model), and "base": Kiki, a cat the save holds in her place. A player
  without the mod, or a GameCube, meets Kiki in her house instead.
- talk.json: lines only she says.

Every shape here was made by a program (tools/model-kits.mjs in the
playac-mods repository) from Blender's own shapes, on the skeleton of the
Sprocket example. Nothing in it comes from the game.

The rules a villager's model keeps:

- The skeleton has 26 bones. Keep their names, and keep it in the pose it
  opens in: that is the pose the game binds a model to.
- Each part rides one bone. In Blender every vertex is in exactly one
  vertex group, named for its bone, at weight 1: the game moves parts
  whole, as its own villagers are made. A new part: model it, give it one
  vertex group named for its bone, and join it into the body (Ctrl J).
- One body object with one Armature modifier on the skeleton.
- At most 8 materials and 6,000 vertices. Use Shade Smooth on round parts:
  flat shading gives every corner a vertex of its own. A picture is a PNG
  from 8 to 128 pixels a side, each side a power of two.
- She is about 46 units tall (46 m in Blender), her head half of that.

To model over a real villager instead, open the model viewer
(https://playaconline.com/viewer/), pick a villager and press Save rig:
it saves the same skeleton with that villager's body as a guide, read from
your own game. Model your own body over it and delete the guide before you
export: only share a model you made.

1. Get the playac-mod tool: https://playaconline.com/modding/cli/
2. Open mod.json in any text editor. Change "yourname" in "id" and
   "authors" to your own name (lower case letters, digits and dashes), and
   give the mod a "name" and "description" of your own.
3. Open villagers.json. Give her a name, a catchphrase, a species and a
   personality. "base" must be a villager of the same species, from the
   list at https://playaconline.com/schemas/villagers.json. Never rename
   the key ("minty") once a town holds her: the save keeps her by it.
4. Open source/villager.blend in Blender and make her yours. Then File,
   Export, glTF 2.0: choose glTF Binary (.glb), leave Skinning on (under
   Data, Armature, the default), and save it as look/villager.glb. Delete look/villager.acm: the tool makes a new one
   from your .glb.
5. Run playac-mod check in the folder. It converts the .glb and lists
   anything the game would refuse. Then run playac-mod pack: it writes the
   mod's ZIP.
6. In the game, open Settings, Mods. Under Install from a file, choose
   Choose a file and pick the ZIP. Then choose Restart now. She joins the
   villagers who may move in. To meet her at once, swap her into a house in
   the map editor.

A villager changes the town, so this is a World mod ("scope": "world"),
and a friend who visits needs it too. For every field, the guide:
https://playaconline.com/modding/guides/more-targets/#villagers
