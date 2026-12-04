# tools

Scripts from the game's own build. You do not need any of them to make a mod.

- `example-textures.mjs` draws the pictures of the texture kit.
  It is here so you can see that they are drawn by a program and not copied
  from the game.
- `example-assets.mjs` draws the pictures and writes the glTF model of the
  building and villager examples in `examples/`, and draws the pictures of
  the building and villager kits in `templates/`, so they can be made again
  byte for byte: `node tools/example-assets.mjs`.
- `example-rigged-villager.mjs` writes Sprocket's model, the villager in
  `examples/sprocket/`: boxes on the cat's skeleton in the pose the game binds
  it in, computed from the same numbers the game uses:
  `node tools/example-rigged-villager.mjs`.
- `check-zip.mjs` checks a mod ZIP with the game's rules:
  `node tools/check-zip.mjs my-mod.zip`. `playac-mod check my-mod.zip`
  does the same and says more.
