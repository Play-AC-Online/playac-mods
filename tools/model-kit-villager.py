# model-kit-villager.py: the villager model kit's Blender file (#4295).
#
#   /Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup \
#     --python tools/model-kit-villager.py -- ../playac-example-sprocket/source/sprocket.glb \
#     <playac-mods>/templates/villager-model-kit
#
# Writes, in the kit folder:
#   source/villager.blend   Minty, on the villager skeleton, to edit in Blender,
#                           with two scripts in its Text Editor (#4325): "Import
#                           animations" (model-kit-villager-anims.py) puts every
#                           villager animation from a rig the model viewer saved
#                           on her skeleton, to preview; "Remove animations" takes
#                           them out again. The .blend itself holds no animation.
#   source/villager.glb     its export (model-kits.mjs converts it to
#                           look/villager.acm and deletes it)
#
# The skeleton is Sprocket's (the playac-example-sprocket repository): the 26 bones every species
# shares, in the pose the game binds a model in, which tools/example-rigged-
# villager.mjs computes without anyone's disc. Sprocket's boxes are deleted and
# Minty is made here, every vertex and every texel: nothing comes from the game.
# Only where each bone starts is read from the skeleton.
#
# She is drawn the way the town's own villagers are: a huge round head, half her
# height, on a short bell of a shirt, with stubby limbs; few polygons, and the
# character in the pictures. Her face is painted on the head (big simple eyes, a
# small mouth, blush), her shirt is a pattern. Each picture keeps a tiny palette:
# fur in three flat tones, one accent hue for every line (a dark teal, never
# black), the shirt's blues. Shading is two or three flat tones in blotchy
# patches, never a gradient. Each picture is painted 8 times too big with every
# edge wobbled by hand, snapped to its palette at that size, then shrunk by a
# box average to 16-64 texels a side: small pictures, stretched and filtered by
# the game, give the soft look of its own (crisp 128-texel pixel art does not).
#
# The rules the game holds a villager's model to (MAKING-A-MOD, "A villager's
# model"), which every edit must keep:
#   - each part is rigid: every vertex in exactly one vertex group, named for its
#     bone, at weight 1;
#   - the bones keep their names, and the armature stays in its rest pose;
#   - one mesh object with one Armature modifier, exported with its skin;
#   - at most 8 materials and 6,000 vertices after conversion: smooth shading
#     keeps the count down (flat shading gives every corner its own vertex).
import math
import os
import sys

import bpy
import numpy as np
from mathutils import Vector

argv = sys.argv[sys.argv.index("--") + 1:]
SRC, KIT = argv[0], argv[1].rstrip("/")
BLEND = f"{KIT}/source/villager.blend"

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
arm = next(o for o in bpy.context.scene.objects if o.type == "ARMATURE")
for o in [o for o in bpy.context.scene.objects if o.type == "MESH"]:
    bpy.data.objects.remove(o, do_unlink=True)
# The importer's own collection, and Sprocket's materials and pictures: gone
# before Minty's are made, so hers keep their names ("fur", not "fur.001").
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


def at(bone):
    """Where a bone starts, in Blender's world (x her left, -y her front, z up)."""
    return arm.matrix_world @ arm.data.bones[bone].head_local


# ── the pictures (numpy, row 0 at the top; u, v as Blender's UVs) ──────────────
def rgb(h):
    return np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)])


# Her palette. One accent hue (a deep teal) draws every line: eyes, mouth, seams.
FUR = ["#bdf0d4", "#8ed6b1", "#5fae8a"]        # mint: light, base, shade
STRIPE = "#4f9c7b"                             # the tabby marks, a fur tone
CREAM = ["#fff6e2", "#f0dfbf"]
PINK = ["#f6aab8", "#e58799"]
INK = ["#24404a", "#3f6670"]                   # the accent: line, and its lighter tone
WHITE = "#ffffff"
SHIRT = ["#7f97e6", "#6179cf", "#4b5fb0"]      # blue: light, base, shade
SEAM = "#33438a"                               # the shirt's own line tone
DOT = ["#fff6e2", "#e8dcc0"]                   # the shirt's stripes
SCARF = ["#ffd866", "#f1bb3e", "#c98a2a"]


K = 8   # each picture is painted K times its size, then shrunk


def noise(shape, cx, cy, seed):
    """Soft tileable noise, -1..1: cx and cy are how many waves fit across and
    down, so cx > cy smears it sideways like a brush stroke."""
    r = np.random.default_rng(seed)
    h, w = shape
    f = np.fft.fft2(r.standard_normal((h, w)))
    ky, kx = np.fft.fftfreq(h) * h, np.fft.fftfreq(w) * w
    n = np.real(np.fft.ifft2(f * np.exp(-((kx[None, :] / cx) ** 2 + (ky[:, None] / cy) ** 2))))
    return n / (np.abs(n).max() or 1)


def canvas(dw, dh, ow, oh, seed, wobble=1.0):
    """Coordinates (x across, y UP) for a picture designed dw x dh units and
    stored ow x oh texels, at K times the stored size, each point wobbled up to
    `wobble` design units, so no edge is ruler straight or a perfect circle."""
    y, x = np.mgrid[0:oh * K, 0:ow * K].astype(float) + 0.5
    x, y = x * dw / (ow * K), dh - y * dh / (oh * K)
    s = (oh * K, ow * K)
    return x + wobble * noise(s, ow / 4, oh / 4, seed), y + wobble * noise(s, ow / 4, oh / 4, seed + 1)


def finish(a, *pals):
    """Snap every texel to the palette at the painted size, then shrink by a box
    average: the only soft in-between tones are the shrink's, and the game's
    bilinear filter softens them again, as it does its own pictures."""
    pal = np.array([rgb(c) for p in pals for c in ([p] if isinstance(p, str) else p)])
    d = ((a[..., None, :] - pal[None, None]) ** 2).sum(-1)
    a = pal[d.argmin(-1)]
    h, w = a.shape[0] // K, a.shape[1] // K
    return a.reshape(h, K, w, K, 3).mean((1, 3))


def tones(level, pal):
    """Two or three flat tones from a shading level: > 0.4 light, < -0.4 shade."""
    a = np.zeros(level.shape + (3,))
    a[:] = rgb(pal[1])
    a[level > 0.4] = rgb(pal[0])
    if len(pal) > 2:
        a[level < -0.4] = rgb(pal[2])
    return a


def paint(a, mask, c):
    a[mask] = rgb(c)


def ellipse(x, y, cx, cy, rx, ry):
    return ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1


def face_picture():
    """The head, 64 square, mirrored: x is the angle from her nose round to the
    back of her head (0..180 degrees, her other side the same), y the height from
    her chin to her crown (-90..90). Features are placed in degrees."""
    W = H = 64
    az, el = canvas(180, 180, W, H, 11, wobble=1.6)
    el = el - 90
    # Light from above and in front, shade low and behind, in smeared patches.
    lvl = noise(az.shape, 3, 1.5, 12) * 0.45 + (el / 90) * 0.95 - (az / 180) * 0.6 + 0.05
    a = tones(lvl, FUR)
    # Tabby marks: three on the forehead (the middle one shared by both sides).
    for c, half in ((0, 4.5), (17, 3.6)):
        paint(a, (np.abs(az - c) < half * (1 - (el - 38) / 34)) & (el > 38), STRIPE)
    # The face sits high on the head: every feature below is placed 6 degrees
    # above its nominal latitude.
    el = el - 6
    # A cream muzzle under the nose.
    muzzle = ellipse(az, el, 9, -22, 16, 12) | ellipse(az, el, 0, -16, 11, 11)
    a[muzzle] = np.where((lvl[muzzle] < -0.2)[:, None], rgb(CREAM[1]), rgb(CREAM[0]))
    # Blush.
    paint(a, ellipse(az, el, 45, -12, 9, 5), PINK[0])
    # The eyes: big dark ovals, the lower part a lighter tone of the accent, one
    # white glint high on the outside.
    eye = ellipse(az, el, 27, 7, 10.5, 15)
    paint(a, eye, INK[0])
    paint(a, eye & ellipse(az, el, 27, -3, 9.5, 7.5), INK[1])
    paint(a, ellipse(az, el, 31, 13.5, 4.0, 5.0), WHITE)
    # The nose, a pink triangle, then the mouth, a small w in the accent.
    paint(a, (el > -12.5) & (el < -4.5) & (az < 7.0 * (el + 12.5) / 8.0), PINK[1])
    paint(a, (az < 2.0) & (el > -18.5) & (el <= -12.5), INK[0])
    d = np.abs(np.hypot((az - 5.5) / 5.5, (el + 17.5) / 4.6) - 1)
    paint(a, (d < 0.42) & (el < -17.0), INK[0])
    return finish(a, FUR, STRIPE, CREAM, PINK, INK, WHITE)


def fur_picture():
    W = H = 16
    x, y = canvas(W, H, W, H, 21)
    return finish(tones(noise(x.shape, 2, 1, 22) * 1.3, FUR), FUR)


def cream_picture():
    W = H = 16
    x, y = canvas(W, H, W, H, 31)
    a = np.zeros(x.shape + (3,))
    a[:] = rgb(CREAM[0])
    a[noise(x.shape, 2, 1, 32) < -0.25] = rgb(CREAM[1])
    return finish(a, CREAM)


def shirt_picture():
    """The shirt, 32 square: blue in flat patches with two broad cream stripes
    round it, a darker hem along the bottom (y 0..2.5) and collar at the top."""
    W = H = 32
    x, y = canvas(W, H, W, H, 41, wobble=0.8)
    a = tones(noise(x.shape, 2, 1, 42) * 0.8 + (y / H - 0.5) * 0.9, SHIRT)
    for lo, hi in ((9.5, 13.5), (19, 23)):
        band = (y >= lo) & (y < hi)
        a[band] = np.where((noise(x.shape, 2, 1, 43)[band] < -0.3)[:, None], rgb(DOT[1]), rgb(DOT[0]))
    paint(a, y < 2.6, SEAM)
    paint(a, y > 30, SHIRT[2])
    return finish(a, SHIRT, SEAM, DOT)


def scarf_picture():
    """Knitted bands across it, in the scarf's three yellows."""
    W = H = 16
    x, y = canvas(W, H, W, H, 51, wobble=0.5)
    a = np.zeros(x.shape + (3,))
    a[:] = rgb(SCARF[0])
    a[(x % 8) >= 4.5] = rgb(SCARF[1])
    a[(noise(x.shape, 2, 1, 52) < -0.45)] = rgb(SCARF[2])
    return finish(a, SCARF)


def make_image(name, a):
    h, w = a.shape[:2]
    img = bpy.data.images.new(name, w, h, alpha=False)
    px = np.ones((h, w, 4))
    px[:, :, :3] = a[::-1]  # Blender's rows start at the bottom
    img.pixels.foreach_set(px.astype(np.float32).ravel())
    img.file_format = "PNG"
    img.pack()  # made here, so pack() writes its pixels (never pack an imported image again)
    return img


MATS = []


def material(name, img=None, color=None):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Metallic"].default_value = 0.0
    b.inputs["Roughness"].default_value = 1.0
    if img:
        t = m.node_tree.nodes.new("ShaderNodeTexImage")
        t.image = img
        t.interpolation = "Linear"  # the game filters its pictures, as Blender does here
        m.node_tree.links.new(t.outputs["Color"], b.inputs["Base Color"])
        m.diffuse_color = tuple(img.pixels[i] for i in (0, 1, 2)) + (1,)
    else:
        c = tuple(rgb(color))
        lin = tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)
        b.inputs["Base Color"].default_value = lin + (1,)
        m.diffuse_color = lin + (1,)
    MATS.append(m)
    return len(MATS) - 1


M_FACE = material("face", make_image("face", face_picture()))
M_FUR = material("fur", make_image("fur", fur_picture()))
M_SHIRT = material("shirt", make_image("shirt", shirt_picture()))
M_CREAM = material("cream", make_image("cream", cream_picture()))
M_SCARF = material("scarf", make_image("scarf", scarf_picture()))
M_PINK = material("pink", color=PINK[0])

# ── the shapes: every part a closed, rigid shell on one bone ───────────────────
V, VB, F = [], [], []   # positions, each vertex's bone, faces (indices, material, uvs)


def add(bone, ring_pts, ring_uv, mat, caps):
    """Rings of points (each a list of seg points, the first at her front, the
    last the same angle mirrored) become a closed shell: quads between rings, a
    fan to a pole at each end. caps = (start pole, end pole), points or None."""
    seg = len(ring_pts[0])
    base = len(V)
    for ring in ring_pts:
        for p in ring:
            V.append(Vector(p))
            VB.append(bone)
    idx = lambda r, s: base + r * seg + (s % seg)
    for r in range(len(ring_pts) - 1):
        for s in range(seg):
            q = [idx(r, s), idx(r, s + 1), idx(r + 1, s + 1), idx(r + 1, s)]
            F.append((q, mat, [ring_uv[r][s], ring_uv[r][(s + 1) % seg], ring_uv[r + 1][(s + 1) % seg], ring_uv[r + 1][s]]))
    for end, pole in ((0, caps[0]), (len(ring_pts) - 1, caps[1])):
        if pole is None:
            continue
        p, puv = pole
        V.append(Vector(p))
        VB.append(bone)
        pi = len(V) - 1
        for s in range(seg):
            a, b = idx(end, s), idx(end, s + 1)
            uva, uvb = ring_uv[end][s], ring_uv[end][(s + 1) % seg]
            F.append(([a, b, pi] if end else [b, a, pi], mat,
                      [uva, uvb, ((uva[0] + uvb[0]) / 2, puv)] if end else [uvb, uva, ((uva[0] + uvb[0]) / 2, puv)]))


def angles(seg):
    """seg angles round a ring from the front, and each one's mirrored u (0 at the
    front, 1 at the back): every side of a part shares one half of its picture,
    so no seam crosses a face."""
    return [(2 * math.pi * s / seg, abs(((s / seg + 0.5) % 1.0) - 0.5) * 2) for s in range(seg)]


def ball(bone, mat, c, r, seg=12, rings=8, v_of=None, u_scale=1.0, shape=None):
    """An ellipsoid round c with radii r. Its u is the mirrored angle from the
    front, its v the latitude (0 at the bottom, 1 at the top), unless v_of maps a
    point's height to v. shape(p, az, el) may move each point."""
    c = Vector(c)
    pts, uvs = [], []
    for i in range(1, rings):
        el = -math.pi / 2 + math.pi * i / rings
        ring, ruv = [], []
        for az, u in angles(seg):
            p = c + Vector((r[0] * math.cos(el) * math.sin(az), -r[1] * math.cos(el) * math.cos(az), r[2] * math.sin(el)))
            if shape:
                p = shape(p, az, el)
            ring.append(p)
            ruv.append((u * u_scale, v_of(p.z) if v_of else i / rings))
        pts.append(ring)
        uvs.append(ruv)
    bottom, top = c - Vector((0, 0, r[2])), c + Vector((0, 0, r[2]))
    if shape:
        bottom, top = shape(bottom, 0, -math.pi / 2), shape(top, 0, math.pi / 2)
    add(bone, pts, uvs, mat, ((bottom, v_of(bottom.z) if v_of else 0.0), (top, v_of(top.z) if v_of else 1.0)))


def tube(bone, mat, path, radii, seg=8, v_range=(0, 1), u_scale=1.0, front=(0, -1, 0), round_ends=(True, True)):
    """A limb along path (points), radii[i] = (across, front-to-back) at each
    point, each end closed by a rounded cap."""
    path = [Vector(p) for p in path]
    front = Vector(front)
    pts, uvs = [], []
    n = len(path)
    length = [0.0]
    for i in range(1, n):
        length.append(length[-1] + (path[i] - path[i - 1]).length)

    def frame(i):
        t = (path[min(i + 1, n - 1)] - path[max(i - 1, 0)]).normalized()
        f = front - t * front.dot(t)
        if f.length < 0.3:
            f = Vector((0, 0, 1)) - t * t.z
        f.normalize()
        return t, f, t.cross(f)

    def ring(p, i, rx, ry):
        t, f, s = frame(i)
        return [p + s * (rx * math.sin(az)) + f * (ry * math.cos(az)) for az, _ in angles(seg)]

    vv = lambda d: v_range[0] + (v_range[1] - v_range[0]) * d / (length[-1] or 1)
    rows = []
    t0, _, _ = frame(0)
    t1, _, _ = frame(n - 1)
    if round_ends[0]:
        rows.append((ring(path[0] - t0 * radii[0][0] * 0.45, 0, radii[0][0] * 0.75, radii[0][1] * 0.75), vv(0)))
    for i in range(n):
        rows.append((ring(path[i], i, *radii[i]), vv(length[i])))
    if round_ends[1]:
        rows.append((ring(path[-1] + t1 * radii[-1][0] * 0.45, n - 1, radii[-1][0] * 0.75, radii[-1][1] * 0.75), vv(length[-1])))
    for r, v in rows:
        pts.append(r)
        uvs.append([(u * u_scale, v) for _, u in angles(seg)])
    caps = (path[0] - t0 * radii[0][0] * (0.8 if round_ends[0] else 0.0), vv(0)), \
           (path[-1] + t1 * radii[-1][0] * (0.8 if round_ends[1] else 0.0), vv(length[-1]))
    add(bone, pts, uvs, mat, caps)


def ring_of(bone, mat, c, R, r, seg=14, sides=6, u_scale=2.0):
    """A torus round the z axis at c: radii R = (x, y), tube radius r."""
    c = Vector(c)
    base = len(V)
    for i in range(seg):
        a = 2 * math.pi * i / seg
        d = Vector((math.sin(a), -math.cos(a), 0))
        ctr = c + Vector((R[0] * d.x, R[1] * d.y, 0))
        for j in range(sides):
            b = 2 * math.pi * j / sides
            V.append(ctr + d * (r * math.cos(b)) + Vector((0, 0, r * math.sin(b))))
            VB.append(bone)
    uv = lambda i, j: (abs(((i / seg + 0.5) % 1.0) - 0.5) * 2 * u_scale, j / sides)
    for i in range(seg):
        for j in range(sides):
            i1, j1 = (i + 1) % seg, (j + 1) % sides
            q = [base + i * sides + j, base + i1 * sides + j, base + i1 * sides + j1, base + i * sides + j1]
            F.append((q, mat, [uv(i, j), uv(i + 1, j), uv(i + 1, j + 1), uv(i, j + 1)]))


# The head: half her height and twice the shirt's width, as the town's own
# villagers are. Its face is painted (face_picture); its shape is round, a little
# wider than tall, with a flat face plane in front for the face to sit on.
HEAD = Vector((0, 0.6, 35.0))
HR = (15.2, 13.6, 14.6)


def head_shape(p, az, el):
    q = p - HEAD
    lo = max(0.0, -q.z / HR[2])
    hi = max(0.0, q.z / HR[2])
    q.x *= 1 + 0.05 * lo                       # cheeks a touch fuller, the crown round
    if q.y < 0:                                # a flatter face plane in front
        t = -q.y / HR[1]
        q.y = -HR[1] * (t - 0.2 * t ** 3)
    q.z *= 1 - 0.03 * lo
    return HEAD + q


ball("head", M_FACE, HEAD, HR, seg=18, rings=10, shape=head_shape)

# Ears: flat, wide-based triangles, a thin wedge leaning out, the pink inside
# laid on the front face. Flat shaded, so the wedge keeps its crisp edges.
def ear(s):
    tilt = math.radians(24)
    up = Vector((math.sin(tilt) * s, 0.12, math.cos(tilt))).normalized()
    side = Vector((math.cos(tilt), 0, -math.sin(tilt) * s))
    front = side.cross(up).normalized()
    if front.y > 0:
        front = -front
    front = (front + Vector((0, 0, 0.18))).normalized()   # the face of the ear looks a little up
    base = Vector((7.8 * s, 0.8, 44.6))
    tall = 13.5
    outline = [base - side * 6.2, base + side * 6.2, base + up * tall + side * (0.8 * s)]
    thick = lambda p: 0.95 - 0.7 * max(0.0, min(1.0, (p - base).dot(up) / tall))
    ctr = (outline[0] + outline[1] + outline[2]) / 3
    inner = [ctr + (p - ctr) * 0.6 - up * 0.9 for p in outline]
    fr = [p + front * thick(p) for p in outline]
    bk = [p - front * thick(p) for p in outline]
    ir = [p + front * thick(p) for p in inner]
    n = len(V)
    for p in fr + bk + ir:
        V.append(p)
        VB.append("head")
    O, B, I = [n, n + 1, n + 2], [n + 3, n + 4, n + 5], [n + 6, n + 7, n + 8]
    uv = lambda i: ((0.1, 0.1), (0.9, 0.1), (0.5, 0.9))[i % 3]
    F.append(([I[0], I[1], I[2]], M_PINK, [uv(0), uv(1), uv(2)], False))
    for a, b in ((0, 1), (1, 2), (2, 0)):
        F.append(([O[a], O[b], I[b], I[a]], M_FUR, [uv(a), uv(b), uv(b), uv(a)], False))
        F.append(([O[b], O[a], B[a], B[b]], M_FUR, [uv(b), uv(a), uv(a), uv(b)], False))
    F.append(([B[2], B[1], B[0]], M_FUR, [uv(2), uv(1), uv(0)], False))


for s in (-1, 1):
    ear(s)

# The shirt: a short bell on the hips (base) under a rounder top (chest), so the
# body bends where the game bends it. Its v runs from the hem (5.6) to the collar.
shirt_v = lambda z: (z - 5.6) / 16.0


def bell(bone, prof):
    """A body of rings (z, half width, half depth) round the middle."""
    pts, uvs = [], []
    for z, rx, ry in prof:
        pts.append([Vector((rx * math.sin(a), 0.3 - ry * math.cos(a), z)) for a, _ in angles(14)])
        uvs.append([(u * 1.25, shirt_v(z)) for _, u in angles(14)])
    add(bone, pts, uvs, M_SHIRT, ((Vector((0, 0.3, prof[0][0] + 0.6)), shirt_v(prof[0][0])),
                                  (Vector((0, 0.3, prof[-1][0] + 0.4)), shirt_v(prof[-1][0]))))


bell("base", [(5.4, 7.4, 6.4), (6.3, 8.1, 7.0), (8.6, 8.1, 7.0), (11.0, 7.6, 6.6), (13.8, 6.8, 5.9)])
bell("chest", [(12.4, 6.6, 5.7), (15.0, 6.7, 5.8), (17.6, 6.1, 5.3), (19.6, 4.8, 4.3), (20.8, 3.2, 2.9)])

# A knitted scarf round the neck, its end hanging over the chest.
ring_of("chest", M_SCARF, (0, 0.3, 20.0), (5.5, 4.9), 1.6)
tube("chest", M_SCARF, [(2.3, -4.6, 19.6), (3.0, -6.0, 17.2), (3.3, -6.4, 15.0)], [(1.7, 0.6), (1.65, 0.6), (1.6, 0.6)],
     seg=6, u_scale=1.0)

# Arms: a short sleeve on the upper arm (its cuff the shirt's hem), a mint
# forearm, a cream paw.
for up, low in (("Larm1", "Larm2"), ("Rarm1", "Rarm2")):
    a, b = at(up), at(low)
    d = (b - a).normalized()
    end = b + (b - a)
    tube(up, M_SHIRT, [a - d * 0.6, b + d * 0.5], [(2.5, 2.4), (2.75, 2.6)], seg=8, v_range=(0.45, 0.02), u_scale=0.6)
    tube(low, M_FUR, [b, end], [(1.75, 1.75), (1.6, 1.6)], seg=8, u_scale=0.5)
    ball(low, M_CREAM, end + d * 0.8, (2.3, 2.3, 2.3), seg=8, rings=6, u_scale=0.6)

# Legs: short mint legs (the shirt hides the thighs) and round cream feet.
for thigh, shin, foot in (("Lfoot1", "Lfoot2", "Lfoot3"), ("Rfoot1", "Rfoot2", "Rfoot3")):
    hip, knee, ankle = at(thigh), at(shin), at(foot)
    tube(thigh, M_FUR, [hip, knee], [(2.2, 2.2), (2.1, 2.1)], seg=8, u_scale=0.5)
    tube(shin, M_FUR, [knee, ankle], [(2.1, 2.1), (1.95, 1.95)], seg=8, u_scale=0.5)
    ball(foot, M_CREAM, Vector((ankle.x * 1.08, ankle.y - 1.3, 1.5)), (2.5, 3.4, 1.5), seg=8, rings=6, u_scale=0.6)

# A thin tail that curls up behind her, cream at the tip.
t1, t2 = at("tail1"), at("tail2")
tube("tail1", M_FUR, [t1 + Vector((0, -1.0, 0)), t2], [(1.15, 1.15), (1.0, 1.0)], seg=8, u_scale=0.5)
tip = Vector((0, 14.2, 17.0))
tube("tail2", M_FUR, [t2, Vector((0, 13.4, 12.6)), tip], [(1.0, 1.0), (0.95, 0.95), (0.9, 0.9)], seg=8, u_scale=0.5,
     front=(0, 0, 1))
ball("tail2", M_CREAM, tip + Vector((0, 0.15, 0.9)), (1.3, 1.3, 1.6), seg=8, rings=6)

# ── one body on the skeleton ───────────────────────────────────────────────────
me = bpy.data.meshes.new("body")
me.from_pydata([tuple(p) for p in V], [], [f[0] for f in F])
for m in MATS:
    me.materials.append(m)
uvl = me.uv_layers.new(name="UVMap")
for poly, f in zip(me.polygons, F):
    _, mi, uvs = f[:3]
    poly.material_index = mi
    poly.use_smooth = f[3] if len(f) > 3 else True
    for li, uv in zip(poly.loop_indices, uvs):
        uvl.data[li].uv = uv
me.validate()
body = bpy.data.objects.new("body", me)
bpy.context.scene.collection.objects.link(body)
for bone in arm.data.bones:
    body.vertex_groups.new(name=bone.name)
for bone in set(VB):
    body.vertex_groups[bone].add([i for i, b in enumerate(VB) if b == bone], 1.0, "REPLACE")
# Every shell's faces outward.
bpy.context.view_layer.objects.active = body
body.select_set(True)
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.mesh.normals_make_consistent(inside=False)
bpy.ops.object.mode_set(mode="OBJECT")
body.parent = arm
body.matrix_parent_inverse.identity()
mod = body.modifiers.new("Armature", "ARMATURE")
mod.object = arm
arm.show_in_front = True
bad = [v.index for v in body.data.vertices if sum(1 for w in v.groups if w.weight > 0.25) != 1]
if bad:
    raise SystemExit(f"[model-kit] FAIL {len(bad)} vertices without exactly one bone")
bpy.ops.outliner.orphans_purge(do_recursive=True)

sc = bpy.context.scene
sc.unit_settings.system = "NONE"
sc.frame_start = sc.frame_end = sc.frame_current = 1
sc.render.fps = 30  # the game's animation rate, for the animations a modder imports
col = bpy.data.collections.new("Minty")
sc.collection.children.link(col)
for o in list(sc.collection.objects):
    sc.collection.objects.unlink(o)
    col.objects.link(o)
bpy.data.texts.new("README").write("""Minty, a villager for Play AC Online.

One unit here is one game unit; Minty is 57 tall to the tips of her ears, her
head half of that. The skeleton is the one every villager shares, in the pose
the game binds a model in. She faces -Y (the game's south, toward the camera).

Her look is in her pictures, as the town's own villagers' is: the face is
painted on the head ("face", mirrored: its left edge is her nose, its right edge
the back of her head), the shirt is a pattern ("shirt"). Each picture keeps a
few flat colours: shade in patches, not gradients, and lines in a dark tone of
one colour, never black. Keep them small (16 to 64 pixels a side, each side a
power of two): the game stretches and softens them, as it does its own. Edit
them in the Image Editor, or paint your own.

The rules the game holds her to:
- each part is rigid: every vertex in exactly one vertex group, named for its
  bone, at weight 1 (Edit Mode, Object Data > Vertex Groups, Assign);
- never rename, add or move a bone, and never change the skeleton's rest pose
  (Edit Mode on the armature);
- one mesh, parented to the skeleton, with one Armature modifier;
- at most 8 materials (Base Color only) and 6,000 vertices after export.

Export: select the skeleton and the body, File > Export > glTF 2.0, format glTF
Binary (.glb), Include: Selected Objects, Transform: +Y Up, Data > Armature >
Export Deformation Bones Only off, Data > Skinning on, Animation off. Save it as
look/villager.glb and delete look/villager.acm: playac-mod check and pack
make a new one from it.

The game moves her with its own animations. To watch them on your model here,
save a rig from the model viewer (https://playaconline.com/viewer/, a villager
of her species, Save rig), open the text "Import animations" and Run Script
(Alt P), and pick the rig. Every animation becomes an action on the skeleton:
pick one in the Dope Sheet's Action Editor and scrub the timeline. They are the
game's own, made from your copy: run "Remove animations" before you share this
file or put it in a repository. Export with Animation off as above; the export
writes the skeleton's rest pose whatever action is showing.
""")
here = os.path.dirname(os.path.abspath(__file__))
with open(os.path.join(here, "model-kit-villager-anims.py"), encoding="utf-8") as f:
    bpy.data.texts.new("Import animations").write(f.read())
bpy.data.texts.new("Remove animations").write('''# Remove animations: every action in this file goes, and the skeleton goes
# back to its rest pose. Run it (Text > Run Script) before you share this .blend
# or put it in a repository: animations imported from a rig are the game's own.
import bpy

for o in bpy.data.objects:
    if o.animation_data:
        o.animation_data_clear()
    if o.pose:
        for pb in o.pose.bones:
            pb.location = (0, 0, 0)
            pb.rotation_quaternion = (1, 0, 0, 0)
            pb.rotation_euler = (0, 0, 0)
            pb.scale = (1, 1, 1)
n = len(bpy.data.actions)
for a in list(bpy.data.actions):
    bpy.data.actions.remove(a)
sc = bpy.context.scene
sc.frame_start = sc.frame_end = 1
sc.frame_set(1)
print(f"[remove-animations] {n} actions removed")
''')

tris = sum(len(p.vertices) - 2 for p in body.data.polygons)
if bpy.data.actions:
    raise SystemExit(f"[model-kit] FAIL the .blend would carry {len(bpy.data.actions)} actions: a kit ships no animation")
print(f"[model-kit] villager: {len(body.data.vertices)} vertices, {len(body.data.polygons)} faces, {tris} triangles, "
      f"{len(body.data.materials)} materials, on {len(arm.data.bones)} bones")
# The scene alone, not the window manager: a save_as_mainfile also keeps the file
# browser's last folder, the author's home path, in the .blend.
bpy.data.libraries.write(BLEND, {sc, *bpy.data.texts}, path_remap="NONE", compress=True)

# Export what the kit ships, not what is in memory: open the saved .blend, so a
# picture the write dropped shows up here and not in a modder's Blender.
bpy.ops.wm.open_mainfile(filepath=BLEND)
for img in bpy.data.images:
    if img.packed_file is None or tuple(img.size) == (0, 0):
        sys.exit(f"[model-kit] image {img.name} has no pixels in {BLEND}")
bpy.ops.object.select_all(action="SELECT")
bpy.ops.export_scene.gltf(filepath=f"{KIT}/source/villager.glb", export_format="GLB", export_skins=True,
                          export_animations=False, export_apply=False, export_yup=True, export_def_bones=False)
print(f"[model-kit] wrote {BLEND} and {KIT}/source/villager.glb")
