# model-kit-villager.py: the villager model kit's Blender file (#4295).
#
#   /Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup \
#     --python tools/model-kit-villager.py -- examples/sprocket/look/sprocket.glb \
#     <playac-mods>/templates/villager-model-kit
#
# Writes, in the kit folder:
#   source/villager.blend   Minty, on the villager skeleton, to edit in Blender
#   source/villager.glb     its export (model-kits.mjs converts it to
#                           look/villager.acm and deletes it)
#
# The skeleton is Sprocket's (examples/sprocket): the 26 bones every species
# shares, in the pose the game binds a model in, which tools/example-rigged-
# villager.mjs computes without anyone's disc. Sprocket's boxes are deleted and
# Minty is modelled on the bones from Blender's own primitives: nothing comes
# from the game. Only where each bone starts is read from the skeleton.
#
# The rules the game holds a villager's model to (MAKING-A-MOD, "A villager's
# model"), which every edit must keep:
#   - each part is rigid: every vertex in exactly one vertex group, named for its
#     bone, at weight 1;
#   - the bones keep their names, and the armature stays in its rest pose;
#   - one mesh object with one Armature modifier, exported with its skin;
#   - at most 8 materials and 6,000 vertices after conversion: smooth shading
#     keeps the count down (flat shading gives every corner its own vertex).
import sys

import bpy
from mathutils import Vector

argv = sys.argv[sys.argv.index("--") + 1:]
SRC, KIT = argv[0], argv[1].rstrip("/")

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
arm = next(o for o in bpy.context.scene.objects if o.type == "ARMATURE")
for o in [o for o in bpy.context.scene.objects if o.type == "MESH"]:
    bpy.data.objects.remove(o, do_unlink=True)
# The importer's own collection, and Sprocket's materials: gone before Minty's
# are made, so hers keep their names ("cream", not "cream.001").
for c in [c for c in bpy.data.collections if c.name.startswith("glTF_")]:
    bpy.data.collections.remove(c)
bpy.ops.outliner.orphans_purge(do_recursive=True)
arm.name = "skeleton"
arm.data.name = "skeleton"
# The rest pose, exactly: the importer can leave a -1 quaternion or a 1e-8 nudge.
for pb in arm.pose.bones:
    pb.location = (0, 0, 0)
    pb.rotation_quaternion = (1, 0, 0, 0)
    pb.scale = (1, 1, 1)


def g(x, y, z):
    """glTF's axes (x east, y up, z south, toward the camera) as Blender's."""
    return Vector((x, -z, y))


def at(bone):
    """Where a bone starts, in Blender's world."""
    return arm.matrix_world @ arm.data.bones[bone].head_local


MATS = {}


def mat(name, hex_rgb):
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


FUR = mat("fur", "#8fcfb0")       # mint
CREAM = mat("cream", "#fbf1dc")
INK = mat("eyes", "#2b2530")
PINK = mat("pink", "#f2a0b0")
SHIRT = mat("shirt", "#5b74c9")
SCARF = mat("scarf", "#f2c14e")

parts = []


def rigid(o, bone):
    vg = o.vertex_groups.new(name=bone)
    vg.add(list(range(len(o.data.vertices))), 1.0, "REPLACE")
    parts.append(o)
    return o


def ball(bone, m, centre, r, seg=10, rings=6):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=rings, radius=1, location=centre)
    o = bpy.context.active_object
    o.scale = r
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    o.data.materials.append(m)
    return rigid(o, bone)


def limb(bone, m, a, b, r, seg=6):
    """A round limb from point a to point b, r thick, capped by a ball at b. Its
    ends are open: a ball covers each (the parent's at a, its own at b)."""
    d = b - a
    bpy.ops.mesh.primitive_cylinder_add(vertices=seg, radius=r, depth=d.length, location=(a + b) / 2,
                                        end_fill_type="NOTHING")
    o = bpy.context.active_object
    o.rotation_euler = d.to_track_quat("Z", "Y").to_euler()
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=False)
    o.data.materials.append(m)
    rigid(o, bone)
    ball(bone, m, b, (r, r, r), seg=seg, rings=4)


def cone(bone, m, base, tip, r, seg=6):
    d = tip - base
    bpy.ops.mesh.primitive_cone_add(vertices=seg, radius1=r, radius2=0, depth=d.length, location=(base + tip) / 2,
                                    end_fill_type="TRIFAN")
    o = bpy.context.active_object
    o.rotation_euler = d.to_track_quat("Z", "Y").to_euler()
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=False)
    o.data.materials.append(m)
    return rigid(o, bone)


# The head: half the villager's height, as the game's own villagers are.
ball("head", FUR, g(0, 30.0, 0), (9.0, 7.6, 10.4), seg=14, rings=8)
ball("head", CREAM, g(0, 25.8, 5.4), (4.6, 2.6, 3.6))            # muzzle
ball("head", PINK, g(0, 27.6, 8.4), (1.1, 0.8, 0.9))             # nose
for s in (-1, 1):
    ball("head", INK, g(3.6 * s, 30.6, 6.6), (1.2, 0.6, 1.8), seg=6, rings=4)   # eyes
    ball("head", PINK, g(5.6 * s, 26.6, 5.2), (1.6, 0.6, 1.0), seg=6, rings=4)  # cheeks
    cone("head", FUR, g(5.0 * s, 37.6, 0), g(7.2 * s, 45.0, 0.4), 3.0)          # ears
    cone("head", PINK, g(5.0 * s, 37.9, 1.2), g(6.9 * s, 43.6, 1.6), 1.6)        # inner ears

# The body: a round shirt, a cream belly, a scarf round the neck.
ball("base", SHIRT, g(0, 11.4, 0), (4.0, 3.4, 3.4))
ball("chest", SHIRT, g(0, 16.2, 0), (4.2, 3.8, 3.6))
ball("chest", CREAM, g(0, 14.8, 2.4), (2.6, 1.4, 2.6), seg=8, rings=5)
bpy.ops.mesh.primitive_torus_add(major_radius=3.4, minor_radius=1.0, major_segments=10, minor_segments=4,
                                 location=g(0, 19.4, 0))
o = bpy.context.active_object
o.data.materials.append(SCARF)
rigid(o, "chest")
ball("chest", SCARF, g(1.8, 17.8, 3.6), (1.2, 0.8, 2.0), seg=6, rings=4)  # the scarf's tail

# Arms down at the sides, cream paws; legs and round feet pointing forward.
for up, low in (("Larm1", "Larm2"), ("Rarm1", "Rarm2")):
    a, b = at(up), at(low)
    end = b + (b - a)
    limb(up, FUR, a, b, 1.1)
    limb(low, FUR, b, end, 1.0)
    ball(low, CREAM, end, (1.5, 1.5, 1.5), seg=6, rings=4)
for thigh, shin, foot in (("Lfoot1", "Lfoot2", "Lfoot3"), ("Rfoot1", "Rfoot2", "Rfoot3")):
    hip, knee, ankle = at(thigh), at(shin), at(foot)
    limb(thigh, SHIRT, hip, knee, 1.3)
    limb(shin, FUR, knee, ankle, 1.2)
    ball(foot, CREAM, ankle + g(0, 0, 1.4) - g(0, ankle.z - 1.0, 0), (1.7, 2.6, 1.2), seg=6, rings=4)

# A tail that curls up, cream at the tip.
a, b = at("tail1"), at("tail2")
tip = g(0, 15.0, -13.4)
limb("tail1", FUR, a, b, 0.75)
limb("tail2", FUR, b, tip, 0.7)
ball("tail2", CREAM, tip, (1.2, 1.2, 1.2), seg=6, rings=4)

# One body on the skeleton, its origin the skeleton's (the ground under the
# villager), smooth; then save and export with the skin. Faces stay quads in the
# .blend, to edit; the glTF exporter makes the triangles.
bpy.ops.object.select_all(action="DESELECT")
for p in parts:
    p.select_set(True)
body = parts[0]
bpy.context.view_layer.objects.active = body
bpy.ops.object.join()
body.name = "body"
body.data.name = "body"
bpy.context.scene.cursor.location = (0, 0, 0)
bpy.ops.object.origin_set(type="ORIGIN_CURSOR")
bpy.ops.object.shade_smooth()
body.parent = arm
body.matrix_parent_inverse.identity()
mod = body.modifiers.new("Armature", "ARMATURE")
mod.object = arm
arm.show_in_front = True
# A group for every bone, empty where no part sits yet (Blender's "With Empty
# Groups"): a new part is assigned to any bone by name, never by typing one.
for bone in arm.data.bones:
    if bone.name not in body.vertex_groups:
        body.vertex_groups.new(name=bone.name)
bad = [v.index for v in body.data.vertices if sum(1 for w in v.groups if w.weight > 0.25) != 1]
if bad:
    raise SystemExit(f"[model-kit] FAIL {len(bad)} vertices without exactly one bone")
bpy.ops.outliner.orphans_purge(do_recursive=True)

sc = bpy.context.scene
sc.unit_settings.system = "NONE"
sc.frame_start = sc.frame_end = sc.frame_current = 1
col = bpy.data.collections.new("Minty")
sc.collection.children.link(col)
for o in list(sc.collection.objects):
    sc.collection.objects.unlink(o)
    col.objects.link(o)
bpy.data.texts.new("README").write("""Minty, a villager for Play AC Online.

One unit here is one game unit; Minty is 45 tall. The skeleton is the one every
villager shares, in the pose the game binds a model in. She faces -Y (the
game's south, toward the camera).

The rules the game holds her to:
- each part is rigid: every vertex in exactly one vertex group, named for its
  bone, at weight 1 (Edit Mode, Object Data > Vertex Groups, Assign);
- never rename, add or move a bone, and never pose the skeleton: it stays in
  its rest pose;
- one mesh, parented to the skeleton, with one Armature modifier;
- at most 8 materials (Base Color only) and 6,000 vertices after export.

Export: select the skeleton and the body, File > Export > glTF 2.0, format glTF
Binary (.glb), Include: Selected Objects, Transform: +Y Up, Data > Armature >
Export Deformation Bones Only off, Data > Skinning on, Animation off. Save it as
look/villager.glb and delete look/villager.acm: playac-mod check and pack
make a new one from it.
""")

tris = sum(len(p.vertices) - 2 for p in body.data.polygons)
print(f"[model-kit] villager: {len(body.data.vertices)} vertices, {len(body.data.polygons)} faces, {tris} triangles, "
      f"{len(body.data.materials)} materials, on {len(arm.data.bones)} bones")
# The scene alone, not the window manager: a save_as_mainfile also keeps the file
# browser's last folder, the author's home path, in the .blend.
bpy.data.libraries.write(f"{KIT}/source/villager.blend", {bpy.context.scene, *bpy.data.texts}, path_remap="NONE", compress=True)
bpy.ops.object.select_all(action="SELECT")
bpy.ops.export_scene.gltf(filepath=f"{KIT}/source/villager.glb", export_format="GLB", export_skins=True,
                          export_animations=False, export_apply=False, export_yup=True, export_def_bones=False)
print(f"[model-kit] wrote {KIT}/source/villager.blend and villager.glb")
