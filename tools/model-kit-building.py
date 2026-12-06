# model-kit-building.py: the building model kit's Blender files (#4295).
#
#   /Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup \
#     --python tools/model-kit-building.py -- <playac-mods>/templates/building-model-kit
#
# Writes, in the kit folder:
#   source/bakery.blend    the building, to edit in Blender
#   source/counter.blend   the room's counter, a furniture piece drawn by a model
#   source/bakery.glb, source/counter.glb   their exports (model-kits.mjs converts
#                          them to model/*.acm and deletes them)
#
# Every shape is made here from Blender's own primitives: nothing comes from the
# game. The rules the game's model format holds a building to (docs: MAKING-A-MOD,
# "A building's model"):
#   - a tile is 40 units (in Blender, 40 m); the origin is on the ground at the
#     centre of the anchor tile;
#   - the door faces south: Blender's -Y (the glTF exporter turns Blender's -Y
#     into glTF's +z, the game's south, toward the camera);
#   - the footprint here is 3 tiles wide and 2 deep, the tiles dx -1..1 and
#     dz -1..0 of buildings.json's "collision", so x -60..60 and Blender y
#     -20..60; the doorstep is the tile south of the anchor;
#   - colours are plain materials (Base Color), at most 8 to a model, so each
#     colour here paints several parts; a picture of your own is a power-of-two
#     PNG from 8 to 128 a side;
#   - at most 6,000 vertices after conversion (flat faces count each corner).
import sys

import bpy
from mathutils import Vector

argv = sys.argv[sys.argv.index("--") + 1:]
KIT = argv[0].rstrip("/")


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.unit_settings.system = "METRIC"


MATS = {}


def mat(name, hex_rgb):
    """A plain material named for what it paints, from an sRGB hex colour."""
    if name in MATS:
        return MATS[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    c = [int(hex_rgb[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    lin = [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c]
    b.inputs["Base Color"].default_value = (*lin, 1)
    b.inputs["Roughness"].default_value = 1.0
    m.diffuse_color = (*lin, 1)
    MATS[name] = m
    return m


def box(name, m, lo, hi):
    """An axis-aligned box from corner lo to corner hi (Blender x, y, z)."""
    lo, hi = Vector(lo), Vector(hi)
    bpy.ops.mesh.primitive_cube_add(size=1, location=(lo + hi) / 2)
    o = bpy.context.active_object
    o.name = name
    o.scale = hi - lo
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    o.data.materials.append(m)
    return o


def solid(name, m, verts, faces):
    """A mesh from points and faces (each counter-clockwise seen from outside)."""
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.update()
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    o.data.materials.append(m)
    return o


def ellipsoid(name, m, at, r, seg=12, rings=7):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=rings, radius=1, location=at)
    o = bpy.context.active_object
    o.name = name
    o.scale = r
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    bpy.ops.object.shade_smooth()
    o.data.materials.append(m)
    return o


def tidy_scene(collection, notes):
    """What a modder opening the file should find: one named collection, plain
    units (a tile is 40, not "40 m"), a one-frame timeline (nothing here
    moves), and a README text in the Text Editor."""
    sc = bpy.context.scene
    sc.unit_settings.system = "NONE"
    sc.frame_start = sc.frame_end = sc.frame_current = 1
    col = bpy.data.collections.new(collection)
    sc.collection.children.link(col)
    for o in list(sc.collection.objects):
        sc.collection.objects.unlink(o)
        col.objects.link(o)
    txt = bpy.data.texts.new("README")
    txt.write(notes)


def finish(name, collection, notes, path_blend, path_glb):
    """Join every mesh into one object named name, its origin the model's
    (the anchor, on the ground), and save and export. Faces stay quads in the
    .blend, to edit; the glTF exporter makes the triangles."""
    meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    bpy.ops.object.select_all(action="DESELECT")
    for o in meshes:
        o.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    bpy.ops.object.join()
    o = bpy.context.active_object
    o.name = name
    o.data.name = name
    bpy.context.scene.cursor.location = (0, 0, 0)
    bpy.ops.object.origin_set(type="ORIGIN_CURSOR")
    tris = sum(len(p.vertices) - 2 for p in o.data.polygons)
    print(f"[model-kit] {name}: {len(o.data.vertices)} vertices, {len(o.data.polygons)} faces, {tris} triangles, "
          f"{len(o.data.materials)} materials")
    tidy_scene(collection, notes)
    # The scene alone, not the window manager: a save_as_mainfile also keeps the
    # file browser's last folder, the author's home path, in the .blend.
    bpy.data.libraries.write(path_blend, {bpy.context.scene, *bpy.data.texts}, path_remap="NONE", compress=True)
    bpy.ops.export_scene.gltf(filepath=path_glb, export_format="GLB", export_yup=True,
                              export_apply=True, export_animations=False)
    print(f"[model-kit] wrote {path_blend} and {path_glb}")


BAKERY_NOTES = """The Little Oven, a building for Play AC Online.

One unit here is one game unit: a tile is 40. The origin is the anchor tile's
centre, on the ground. The door faces -Y (the game's south, toward the camera).
The footprint is x -60 to 60 and y -20 to 60, three tiles by two.

Keep to at most 8 materials (Base Color only) and 6,000 vertices after export.
Press Home in the viewport to see the whole model.

Export: File > Export > glTF 2.0, format glTF Binary (.glb), Include: Selected
Objects off, Transform: +Y Up on, Mesh: Apply Modifiers on. Save it as
model/bakery.glb and delete model/bakery.acm: playac-mod check and pack make
a new one from it.
"""

COUNTER_NOTES = """A counter of bread, a piece of furniture drawn by this model.

One unit is one game unit: the counter stands on one tile, 40 by 40. The origin
is the tile's centre, on the floor. Its front faces -Y.

Keep to at most 8 materials and 6,000 vertices after export.

Export: File > Export > glTF 2.0, format glTF Binary (.glb), +Y Up on. Save it
as model/counter.glb and delete model/counter.acm: playac-mod check and pack
make a new one from it.
"""


# ---- the bakery: 3 tiles wide, 2 deep, the door on the south (-Y) wall ----
reset()
X, YS, YN, H = 56, -18, 56, 40        # walls 4 inside the footprint's x, 2 inside y
ROOF_E, RIDGE = 7, 70                 # roof overhang, ridge height
stone = mat("stone", "#9a948a")
plaster = mat("plaster", "#f4ead2")
timber = mat("timber", "#6b4a32")
roof = mat("roof", "#c8553d")
door = mat("door", "#3f6e8c")
glass = mat("glass", "#bfe3ee")
awn_a = mat("awning stripe", "#f2c14e")
leaf = mat("leaves", "#4f9a52")

box("plinth", stone, (-X - 2, YS - 2, 0), (X + 2, YN + 2, 3))
box("walls", plaster, (-X, YS, 3), (X, YN, H))
# timber frame: corner posts and a beam under the eaves, a hair proud of the walls
for x in (-X - 0.6, X - 1.4):
    for y in (YS - 0.6, YN - 1.4):
        box("post", timber, (x, y, 3), (x + 2, y + 2, H))
box("beam south", timber, (-X - 0.6, YS - 0.6, H - 3), (X + 0.6, YS + 1, H))
box("beam north", timber, (-X - 0.6, YN - 1, H - 3), (X + 0.6, YN + 0.6, H))

# a gable roof, ridge along x; the gable ends close the triangles over the walls
ym = (YS + YN) / 2
yl, yh, xl, xh = YS - ROOF_E, YN + ROOF_E, -X - ROOF_E, X + ROOF_E
t = 2.5  # the roof's thickness
solid("roof", roof,
      [(xl, yl, H - 1), (xh, yl, H - 1), (xh, ym, RIDGE), (xl, ym, RIDGE),            # south slope, top
       (xl, yh, H - 1), (xh, yh, H - 1),                                                # north eave, top
       (xl, yl, H - 1 - t), (xh, yl, H - 1 - t), (xh, ym, RIDGE - t), (xl, ym, RIDGE - t),
       (xl, yh, H - 1 - t), (xh, yh, H - 1 - t)],
      [(0, 1, 2, 3), (3, 2, 5, 4), (9, 8, 7, 6), (11, 8, 9, 10),                       # tops, undersides
       (6, 7, 1, 0), (4, 5, 11, 10),                                                     # eave edges
       (0, 3, 9, 6), (3, 4, 10, 9), (7, 8, 2, 1), (8, 11, 5, 2)])                        # gable edges
solid("gables", plaster,
      [(-X, YS, H), (-X, ym, RIDGE - t), (-X, YN, H), (X, YS, H), (X, YN, H), (X, ym, RIDGE - t)],
      [(0, 2, 1), (3, 5, 4)])

# a chimney through the north slope
box("chimney", roof, (26, 30, 46), (36, 40, RIDGE + 10))
box("chimney cap", stone, (25, 29, RIDGE + 10), (37, 41, RIDGE + 12))

# the door, its frame and step; the sign board over it
f = YS - 0.6
box("door frame", timber, (-13, f - 0.4, 3), (13, YS, 33))
box("door", door, (-11, f - 0.8, 3), (11, f - 0.4, 31))
box("door knob", awn_a, (6.5, f - 1.8, 15), (8.5, f - 0.8, 17))
box("step", stone, (-14, YS - 8, 0), (14, YS - 2, 1.5))
box("sign", stone, (-20, f - 1.0, 33.5), (20, f - 0.4, 38.5))
box("sign trim", awn_a, (-21, f - 0.8, 33), (21, f - 0.6, 39))

# two windows with flower boxes, under a striped awning each
for cx in (-35, 35):
    box("window frame", timber, (cx - 11, f - 0.4, 12), (cx + 11, YS, 30))
    box("window", glass, (cx - 9, f - 0.8, 14), (cx + 9, f - 0.4, 28))
    box("mullion", timber, (cx - 0.6, f - 1.0, 14), (cx + 0.6, f - 0.8, 28))
    box("flower box", timber, (cx - 11, YS - 5, 9), (cx + 11, YS - 0.4, 12))
    box("leaves", leaf, (cx - 10, YS - 4.5, 12), (cx + 10, YS - 1, 14))
    for i in range(5):
        x = cx - 8 + i * 4
        box("flower", awn_a, (x - 1, YS - 4, 14), (x + 1, YS - 2, 16))
    # the awning: stripes sloping out from the wall, each a thin box
    for i in range(6):
        x0 = cx - 12 + i * 4
        solid("awning", awn_a if i % 2 == 0 else plaster,
              [(x0, f, 36), (x0 + 4, f, 36), (x0 + 4, YS - 10, 30), (x0, YS - 10, 30),
               (x0, f, 35), (x0 + 4, f, 35), (x0 + 4, YS - 10, 29), (x0, YS - 10, 29)],
              [(0, 3, 2, 1), (4, 5, 6, 7), (3, 7, 6, 2), (0, 1, 5, 4), (0, 4, 7, 3), (1, 2, 6, 5)])

finish("bakery", "Bakery", BAKERY_NOTES, f"{KIT}/source/bakery.blend", f"{KIT}/source/bakery.glb")

# ---- the counter: one tile, its front to the south, the origin on the floor ----
reset()
MATS.clear()
wood = mat("wood", "#8a5a3b")
top = mat("counter top", "#e9dcc0")
glass2 = mat("glass", "#cfeaf2")
bread = mat("bread", "#d79b55")
crust = mat("crust", "#a86a32")
box("cabinet", wood, (-17, -8, 0), (17, 8, 14))
box("kick", mat("trim", "#5c3a24"), (-17.5, -8.5, 0), (17.5, 8.5, 1.5))
box("top", top, (-18, -9, 14), (18, 9, 15.5))
box("tray", glass2, (-15, -6, 15.5), (15, 6, 16.2))
for i, x in enumerate((-10, 0, 10)):
    ellipsoid("loaf", bread if i != 1 else crust, (x, -1, 17.8), (4.2, 2.6, 2.2), seg=10, rings=5)
box("price board", wood, (-3, 6, 15.5), (3, 7, 24))

finish("counter", "Counter", COUNTER_NOTES, f"{KIT}/source/counter.blend", f"{KIT}/source/counter.glb")
