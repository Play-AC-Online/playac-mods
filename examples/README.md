# Examples in this repository

Two small mods for API 1.2's buildings and villagers. The other examples each
live in a repository of their own (see the cookbook at
https://playaconline.com/modding/cookbook/).

| Folder | What it shows |
|---|---|
| [`driftwood-kiosk/`](driftwood-kiosk/) | A building of its own glTF model, converted by `playac-mod pack`: a room, a keeper (Anchovy), and a script that sells a cup of tea and a coconut on the room events and `cmd.sell`. |
| [`juniper/`](juniper/) | A villager: a peppy cat with a striped coat of her own, standing in for Kabuki on the save, with lines in a talk pool. |

Their pictures and the kiosk's `.glb` are made by
[`tools/example-assets.mjs`](../tools/example-assets.mjs), so they can be made
again byte for byte. Pack each with `playac-mod pack <folder>`; a ZIP made by
hand would hold the `.glb`, which the game refuses.
