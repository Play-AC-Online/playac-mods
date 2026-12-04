# Sprocket

A new villager with a model of his own: Sprocket, a lazy tin wind-up cat with a
brass key in his back, whose catchphrase is "clank".

- `look/sprocket.glb` is his model, built on the villager reference rig: every
  part is weighted to one of the cat's 26 joints, in the pose the rig comes in.
  `playac-mod pack` converts it to `look/sprocket.acm`, which `villagers.json`
  names. The game walks, turns and talks him with the cat's own animations.
- `villagers.json` names him, his species and personality, his look and his
  house, and `base`: Bob, the cat the save holds in his place.
- `talk.json` gives him lines of his own.

The model is made by
[`tools/example-rigged-villager.mjs`](../../tools/example-rigged-villager.mjs)
from boxes and tapered blocks, with the cat's bind pose written into the script,
so it can be made again byte for byte. In Blender you start from the rig you
download from the model viewer instead: see "A villager's model" in
MAKING-A-MOD.md.

Without the mod, or on a GameCube, the town shows Bob in his house, with his
memories. Switch the mod back on and Sprocket is back.
