# Driftwood Kiosk

A thatched beach kiosk you place in the map editor. Anchovy keeps it from
8 a.m. to 8 p.m. and sells a cup of tea (50 Bells) and a coconut (600 Bells).

- `model/kiosk.glb` is the outside, a glTF model. `playac-mod pack` turns it
  into `model/kiosk.acm`, which `buildings.json` names, and leaves the `.glb`
  out of the ZIP.
- `buildings.json` says where it may stand (six layouts, one spot each), the
  tiles it covers, its doorstep, its room, its keeper and its hours.
- `main.lua` is everything Anchovy says and does, on `keeper_talked`,
  `keeper_answered` and `cmd.sell`.

Install the ZIP in Settings, Mods, then open the map editor's Buildings tab.
