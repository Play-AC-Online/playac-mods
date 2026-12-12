# tools

Scripts from the game's own build. You do not need any of them to make a mod.

- `example-textures.mjs` draws the pictures of the texture kit.
  It is here so you can see that they are drawn by a program and not copied
  from the game.
- `example-assets.mjs` draws the pictures and writes the glTF model of the
  building and villager examples, the Driftwood Kiosk and Juniper, each a
  repository of its own cloned beside this one (or in the folder
  `EXAMPLE_REPOS` names), and draws the pictures of the building and
  villager kits in `templates/`, so they can be made again byte for byte:
  `node tools/example-assets.mjs`.
- `example-rigged-villager.mjs` writes Sprocket's model, the villager of the
  Sprocket example's repository: boxes on the cat's skeleton in the pose the
  game binds it in, computed from the same numbers the game uses:
  `node tools/example-rigged-villager.mjs`.
- `model-kits.mjs` makes the model kits' Blender files and models: Blender
  runs `model-kit-building.py` and `model-kit-villager.py`: the bakery is the
  kit's own `.blend` (or, with `COTTAGE_GLB` set, a fresh import of the Dream
  Suite cottage), and Minty is made on Sprocket's skeleton. The converter then
  makes the `.acm` models the kits install with. It needs Blender 4.3 or later
  and playac-mod 1.2 or later in `cli/` (before that, point
  `PLAYAC_MOD_LIB` at a 1.2 `lib/` folder): `node tools/model-kits.mjs`.
  `model-kit-villager-anims.py` is the villager kit's "Import animations"
  text, which puts the animations of a rig saved from the model viewer on
  Minty's skeleton (the kit holds none).
- `check-zip.mjs` checks a mod ZIP with the game's rules:
  `node tools/check-zip.mjs my-mod.zip`. `playac-mod check my-mod.zip`
  does the same and says more.
