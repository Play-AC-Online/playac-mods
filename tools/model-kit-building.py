# model-kit-building.py: the building model kit's Blender file (#4295).
#
#   /Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup \
#     --python tools/model-kit-building.py -- <playac-mods>/templates/building-model-kit [cottage.glb]
#
# With a cottage.glb (Play AC Online's Dream Suite cottage, exported from the
# game's own build as glTF), makes source/bakery.blend from it. Without one, opens
# the kit's source/bakery.blend as it is. Either way it exports source/bakery.glb,
# which model-kits.mjs converts to model/bakery.acm and deletes.
#
# The cottage's shape, its texture coordinates and its palette are Play AC
# Online's own. Its walls, roof and trim are textures from the player's own disc,
# named by the materials' custom property acm.disc, so the file holds none of the
# game's pixels: in Blender those faces show a flat colour, and in the game they
# wear the town's planks and shingles in acm.palette's 16 colours. The cobbles
# are a picture of our own.
#
# The rules the game's model format holds a building to (MAKING-A-MOD, "A
# building's model"):
#   - a tile is 40 units; the origin is the centre of the anchor tile, on the
#     ground;
#   - the door faces south, Blender's -Y (glTF's +z, the game's south);
#   - the footprint here is three tiles square, dx and dz -1..1 of buildings.json's
#     "collision", so x -60..60 and Blender y -60..60;
#   - at most 8 materials and 6,000 vertices after conversion.
import sys

import bpy

argv = sys.argv[sys.argv.index("--") + 1:]
KIT = argv[0].rstrip("/")
SRC = argv[1] if len(argv) > 1 else None
BLEND = f"{KIT}/source/bakery.blend"

NOTES = """Moonlight Bakery, a building for Play AC Online.

The shape is Play AC Online's Dream Suite cottage: three tiles square, a hipped
roof with a nightcap, a moon window, an awning over the door. One unit here is
one game unit: a tile is 40. The origin is the anchor tile's centre, on the
ground. The door faces -Y (the game's south, toward the camera).

The walls, roof and trim (materials "walls 1" to "walls 3") use the game's own
textures, from the player's disc: Blender shows them as a flat colour. Each has
a custom property "acm" (Material Properties > Custom Properties):
  disc     which of the game's textures the faces sample (keep it);
  palette  the 16 colours those textures are drawn in: change these to
           recolour the building.
Their UVs pick the part of the texture each face shows. "cobbles" is a picture
of our own; "glass" and "doorway" are flat colours.

Keep to at most 8 materials and 6,000 vertices after export. Press Home in the
viewport to see the whole model.

Export: File > Export > glTF 2.0, format glTF Binary (.glb), Include: Custom
Properties ON (without it the game's textures are lost), Transform: +Y Up on.
Save it as model/bakery.glb and delete model/bakery.acm: playac-mod check and
pack make a new one from it.
"""

if SRC:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=SRC)
    o = next(x for x in bpy.context.scene.objects if x.type == "MESH")
    o.name = "bakery"
    o.data.name = "bakery"
    # The cottage is already one mesh, its origin the anchor. Flat, as the game
    # draws a building.
    for p in o.data.polygons:
        p.use_smooth = False
    # The glTF holds every face on its own corners: weld them into one surface,
    # and pair its triangles back into quads where a pair is flat and shares its
    # UVs and material, so the model is something to edit. Texture coordinates
    # are per corner, so welding moves no texel.
    bpy.context.view_layer.objects.active = o
    o.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.remove_doubles(threshold=0.01)
    bpy.ops.mesh.tris_convert_to_quads(uvs=True, materials=True, seam=True, sharp=True)
    bpy.ops.object.mode_set(mode="OBJECT")
    for m in bpy.data.materials:
        b = next((n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None) if m.use_nodes else None
        if b:
            b.inputs["Metallic"].default_value = 0.0
    # In Blender a disc texture has no picture: show its faces in a colour of its
    # palette, in the viewport only (diffuse_color is never exported).
    for m in bpy.data.materials:
        acm = m.get("acm")
        if acm and "palette" in acm:
            h = acm["palette"][10]
            m.diffuse_color = tuple(int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)) + (1,)
    # The glTF importer has packed the cobbles already: never pack() it again. A
    # second pack() of an image with no file path un-packs it, and the .blend
    # then holds an empty image (the base drew as a flat pale strip in the game).
    cob = bpy.data.materials.get("cobbles")
    for n in (cob.node_tree.nodes if cob and cob.use_nodes else []):
        if n.type == "TEX_IMAGE" and n.image:
            n.image.name = "cobbles"
    sc = bpy.context.scene
    sc.unit_settings.system = "NONE"
    sc.frame_start = sc.frame_end = sc.frame_current = 1
    col = bpy.data.collections.new("Bakery")
    sc.collection.children.link(col)
    for x in list(sc.collection.objects):
        sc.collection.objects.unlink(x)
        col.objects.link(x)
    bpy.data.texts.new("README").write(NOTES)
    tris = sum(len(p.vertices) - 2 for p in o.data.polygons)
    print(f"[model-kit] bakery: {len(o.data.vertices)} vertices, {len(o.data.polygons)} faces, {tris} triangles, "
          f"{len(o.data.materials)} materials")
    # The scene and its README alone, not the window manager: a save_as_mainfile
    # also keeps the file browser's last folder, the author's home path.
    bpy.data.libraries.write(BLEND, {sc, *bpy.data.texts}, path_remap="NONE", compress=True)
    print(f"[model-kit] wrote {BLEND}")

# Export what the kit ships, not what is in memory: open the saved .blend, so a
# write that dropped anything shows up here and not in a modder's Blender.
bpy.ops.wm.open_mainfile(filepath=BLEND)
if "README" not in bpy.data.texts:
    sys.exit(f"[model-kit] {BLEND} has no README text")

# Whichever way the scene came, every picture must be in the file: an image with
# no pixels exports a material with no texture, and the converter draws it flat.
for img in bpy.data.images:
    if img.packed_file is None or tuple(img.size) == (0, 0):
        sys.exit(f"[model-kit] image {img.name} has no pixels in {BLEND}")

bpy.ops.export_scene.gltf(filepath=f"{KIT}/source/bakery.glb", export_format="GLB", export_yup=True,
                          export_extras=True, export_apply=True, export_animations=False)
print(f"[model-kit] wrote {KIT}/source/bakery.glb")
