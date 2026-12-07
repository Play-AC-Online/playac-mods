# Import animations: every villager animation, on your villager's skeleton.
#
# In the Text Editor, with this text open: Text > Run Script (Alt P).
#
# First save a rig from the model viewer (https://playaconline.com/viewer/):
# pick a villager of your villager's species and press Save rig. The file it
# saves, <name>-rig.glb, holds the skeleton and every animation villagers play
# in the game (walk, run, idle, talk, the reactions...), made from your own copy
# of the game on your own computer. This script asks for that file (or set RIG
# below to its full path), imports it, puts each animation on the skeleton here
# as an action of its own, and deletes the rest of what it imported.
#
# Run it once: a second run adds a second set (walk.001...). To start again,
# run "Remove animations" first.
#
# Then pick an action (Dope Sheet > Action Editor, or the Animation workspace)
# and scrub the timeline: your model moves as the game will move it. The game
# never reads these actions; it plays its own.
#
# The animations are the game's own. Keep them on your computer: before you
# share this .blend or put it in a repository, run "Remove animations". Export
# the model as the README says, with Animation off.
import os
import sys

import bpy

RIG = ""  # optional: the full path of your <name>-rig.glb, to skip the file browser
FPS = 30  # the game plays a villager's animations at 30 frames a second
SKELETON = "skeleton"  # the armature the actions go on (the kit's)
FIRST = ("walk", "idle")  # the action the timeline shows when it is done


def say(msg):
    print(f"[import-animations] {msg}")


def skeleton():
    arm = bpy.data.objects.get(SKELETON)
    if arm is None or arm.type != "ARMATURE":
        arms = [o for o in bpy.context.scene.objects if o.type == "ARMATURE"]
        if len(arms) != 1:
            raise RuntimeError(f'no armature named "{SKELETON}": set SKELETON to yours')
        arm = arms[0]
    return arm


def turn_of(m):
    return m.to_quaternion().normalized()


def import_animations(path):
    if not os.path.isfile(path):
        raise RuntimeError(f"no file at {path}")
    scene = bpy.context.scene
    arm = skeleton()
    # The keys land on whole frames only at the game's rate.
    scene.render.fps = FPS
    scene.render.fps_base = 1.0
    kinds = ("objects", "meshes", "materials", "images", "textures", "armatures", "collections", "actions")
    before = {k: set(getattr(bpy.data, k)) for k in kinds}
    bpy.ops.import_scene.gltf(filepath=path)
    new = {k: [x for x in getattr(bpy.data, k) if x not in before[k]] for k in kinds}
    ok = False
    try:
        rig = next((o for o in new["objects"] if o.type == "ARMATURE"), None)
        if rig is None or not new["actions"]:
            raise RuntimeError(f"{os.path.basename(path)} has no skeleton with animations: save a rig from the model viewer again")

        # Each bone's rest turn here against the rig's. The kit's skeleton is the
        # rig's, so they match; a skeleton made another way may turn a bone's axes,
        # and then each key is turned into this bone's axes (q' = d^-1 q d).
        fix = {}
        missing = []
        for b in arm.data.bones:
            r = rig.data.bones.get(b.name)
            if r is None:
                missing.append(b.name)
                continue
            d = turn_of(rig.matrix_world @ r.matrix_local).inverted() @ turn_of(arm.matrix_world @ b.matrix_local)
            if d.angle > 1e-4:
                fix[b.name] = d
        if missing:
            say(f"bones the rig does not have, left unanimated: {', '.join(missing)}")
        if fix:
            say(f"{len(fix)} bones are turned another way from the rig's: each key is turned to match")

        suffix = "_" + rig.name
        actions = []
        for act in new["actions"]:
            act.name = act.name[: -len(suffix)] if act.name.endswith(suffix) else act.name
            act.use_fake_user = True
            actions.append(act)
        picks = [a for a in actions if a.name in ("walk", "run", "talk")] or actions[:3]
        want = poses(rig, picks)
        for act in actions:
            for bone, d in fix.items():
                turn_keys(act, bone, d)
        check(want, poses(arm, picks), len(picks))
        ok = True
    finally:
        # Everything else the file brought (the rig, its guide body and its
        # pictures) goes: only the actions stay, and none of them if it failed.
        for o in new["objects"]:
            bpy.data.objects.remove(o, do_unlink=True)
        for k in ("meshes", "armatures", "materials", "textures", "images", "collections") + (() if ok else ("actions",)):
            coll = getattr(bpy.data, k)
            for x in new[k]:
                if x.name in coll:
                    coll.remove(x)

    first = next((a for n in FIRST for a in actions if a.name == n), actions[0])
    show(arm, first)
    say(f"{len(actions)} animations on {arm.name}; showing {first.name}, frames {scene.frame_start} to {scene.frame_end}")
    return actions


def turn_keys(act, bone, d):
    """Turn a bone's rotation keys into another rest's axes: q' = d^-1 q d, and
    its location keys d^-1 t."""
    di = d.inverted()
    path = f'pose.bones["{bone}"]'
    rot = sorted((c for c in act.fcurves if c.data_path == path + ".rotation_quaternion"), key=lambda c: c.array_index)
    if len(rot) == 4 and len({len(c.keyframe_points) for c in rot}) == 1:
        from mathutils import Quaternion
        for k in range(len(rot[0].keyframe_points)):
            q = Quaternion([c.keyframe_points[k].co[1] for c in rot])
            q2 = di @ q @ d
            for i, c in enumerate(rot):
                c.keyframe_points[k].co[1] = q2[i]
        for c in rot:
            c.update()
    loc = sorted((c for c in act.fcurves if c.data_path == path + ".location"), key=lambda c: c.array_index)
    if len(loc) == 3 and len({len(c.keyframe_points) for c in loc}) == 1:
        from mathutils import Vector
        for k in range(len(loc[0].keyframe_points)):
            t = di @ Vector([c.keyframe_points[k].co[1] for c in loc])
            for i, c in enumerate(loc):
                c.keyframe_points[k].co[1] = t[i]
        for c in loc:
            c.update()


def assign(obj, act):
    ad = obj.animation_data or obj.animation_data_create()
    ad.action = act
    # Blender 4.4 and later keep an action's channels in slots
    if hasattr(ad, "action_slot") and ad.action_slot is None and getattr(ad, "action_suitable_slots", None):
        ad.action_slot = ad.action_suitable_slots[0]


def poses(obj, picks):
    """How each bone of obj turns its part (pose x rest^-1, world) at the first,
    middle and last frame of each action."""
    scene = bpy.context.scene
    out = {}
    for act in picks:
        assign(obj, act)
        lo, hi = (int(round(x)) for x in act.frame_range)
        for f in sorted({lo, (lo + hi) // 2, hi}):
            scene.frame_set(f)
            for pb in obj.pose.bones:
                out[(act.name, f, pb.name)] = turn_of(obj.matrix_world @ pb.matrix @ pb.bone.matrix_local.inverted())
    obj.animation_data_clear()
    return out


def check(want, got, n):
    """The actions on this skeleton must turn every part as they turn the rig's,
    or they are not the game's poses here."""
    worst = max((want[k].rotation_difference(q).angle for k, q in got.items() if k in want), default=0.0)
    say(f"checked {n} animations: every bone turns its part as on the rig, worst {worst * 57.29578:.4f} degrees")
    if worst > 0.01:
        raise RuntimeError(f"the poses differ from the rig's by {worst * 57.29578:.2f} degrees: is this the villager skeleton?")


def show(arm, act):
    scene = bpy.context.scene
    assign(arm, act)
    lo, hi = (int(round(x)) for x in act.frame_range)
    scene.frame_start, scene.frame_end = lo, max(hi, lo + 1)
    scene.frame_set(lo)


def path_from_args():
    if "--" in sys.argv:
        rest = sys.argv[sys.argv.index("--") + 1:]
        if rest:
            return rest[0]
    return os.environ.get("PLAYAC_RIG", "")


if RIG:
    import_animations(bpy.path.abspath(RIG))
elif bpy.app.background:
    p = path_from_args()
    if not p:
        raise SystemExit("[import-animations] give the rig: blender -b villager.blend --python-text 'Import animations' -- <name>-rig.glb")
    import_animations(p)
else:
    from bpy_extras.io_utils import ImportHelper

    class PLAYAC_OT_import_animations(bpy.types.Operator, ImportHelper):
        """Import every villager animation from a rig saved by the model viewer"""
        bl_idname = "playac.import_animations"
        bl_label = "Import animations"
        filename_ext = ".glb"
        filter_glob: bpy.props.StringProperty(default="*-rig.glb;*.glb", options={"HIDDEN"})

        def execute(self, context):
            try:
                acts = import_animations(self.filepath)
            except RuntimeError as e:
                self.report({"ERROR"}, str(e))
                return {"CANCELLED"}
            self.report({"INFO"}, f"{len(acts)} animations imported")
            return {"FINISHED"}

    try:
        bpy.utils.unregister_class(bpy.types.PLAYAC_OT_import_animations)
    except (AttributeError, RuntimeError):
        pass
    bpy.utils.register_class(PLAYAC_OT_import_animations)
    bpy.ops.playac.import_animations("INVOKE_DEFAULT")
