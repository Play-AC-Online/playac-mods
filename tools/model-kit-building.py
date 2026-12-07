# model-kit-building.py: the building model kit's Blender file (#4295).
#
#   /Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup \
#     --python tools/model-kit-building.py -- <playac-mods>/templates/building-model-kit [--build]
#
# With --build, makes source/bakery.blend afresh: the Moonlight Bakery, a building
# of its own, modelled here in code and painted here pixel by pixel, so it can be
# made again exactly. It is built the way the game's own buildings are: few flat
# faces, the detail painted in, a small palette, flat tones (no gradients). Without it, opens the kit's source/bakery.blend as it is
# (the file a modder edits). Either way it exports source/bakery.glb, which
# model-kits.mjs converts to model/bakery.acm and deletes.
#
# Every vertex and every texel is ours: no part of the file comes from the game.
#
# The rules the game's model format holds a building to (MAKING-A-MOD, "A
# building's model"):
#   - a tile is 40 units; the origin is the centre of the anchor tile, on the
#     ground;
#   - the door faces south, Blender's -Y (glTF's +z, the game's south);
#   - the footprint is three tiles square, dx and dz -1..1 of buildings.json's
#     "collision", so the walls stand inside x -60..60 and Blender y -60..60;
#   - at most 8 materials and 6,000 vertices after conversion.
import math
import os
import sys

import bmesh
import bpy
import mathutils
import numpy as np

argv = sys.argv[sys.argv.index("--") + 1:]
KIT = argv[0].rstrip("/")
BUILD = "--build" in argv[1:]
BLEND = f"{KIT}/source/bakery.blend"

NOTES = """Moonlight Bakery, a building for Play AC Online.

A cream clapboard bakery with a chocolate door that opens and chocolate
shutters, a big caramel shingle roof, a stone chimney and a stone footing,
three tiles square. It is
made the way the town's own buildings are: a few flat faces, and every detail
(the door, the windows, the boards) painted into the pictures. One unit here is
one game unit: a tile is 40. The origin is the anchor tile's centre, on the
ground. The door faces -Y (the game's south, toward the camera).

The door is its own object, "door": the leaf, modelled closed. The game swings
it out about its right-hand edge as you walk in, so keep it where it is (x -20
to 20, standing on the footing from z 6 to 66, on the front wall at y -60, the
footprint's front edge): the
game's own doors are 40 wide and 60 tall, a head taller than the player.

The pictures are in this file (Image Editor): front (the shop front round the
doorway), door, side (the other three walls), shingles, trim and stone. Their
HD versions, the same pictures at eight times the texels, show only with an HD
pack on. They are in model/hd ("textures_hd" in mod.json), named for the
game's texture names, as playac-mod pack files them. Once you export your own
model, put your HD pictures there named after their material (front.png for
"front"), and pack gives each its texture name. The pictures share one small
palette, as the game's buildings do: cream walls, chocolate for every line,
caramel for the roof. Paint over them, or give a material a picture of your
own (a PNG, 8 to 128 pixels a side, a power of two; 16 colours or fewer is
stored smallest).

Keep to at most 8 materials and 6,000 vertices after export. Keep the walls
inside x and y -60 to 60 (the eaves may reach past them), and the door on the
-Y side. Press Home in the viewport to see the whole model.

Export: File > Export > glTF 2.0, format glTF Binary (.glb), Transform: +Y Up
on. Save it as model/bakery.glb and delete model/bakery.acm: playac-mod check
and pack make a new one from it.
"""

def rgb(h):
    return np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)])


def smooth(e0, e1, v):
    t = np.clip((v - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)


def paint(a, mask, col):
    """Lay col over a where mask (0..1) says."""
    m = mask[..., None]
    a[:] = a * (1 - m) + np.asarray(col) * m


# ── the pictures, in the town's way of painting ────────────────────────────────
# The town's own buildings wear small pictures (32 to 64 texels across a wall)
# that the game stretches and smooths: soft edges, no crisp lines. Each picture
# shares one small palette (a wall colour, one accent hue for every line, a
# roof colour), shades in two or three flat tones laid on in smeared, brushed
# patches (never a smooth gradient, never a black outline), and is hand painted:
# no edge is ruler straight. So each one is painted here eight times too big,
# every shape's edge wobbled, each texel snapped to the palette, and then
# shrunk to its real size, which leaves the soft steps between tones.
CREAM = ["#f6ebcf", "#e8d4ab", "#d2b98d"]
CHOC = ["#9a5a36", "#7a4128", "#58291a"]
ROOF = ["#e39a5c", "#cc7c42", "#ab5e2e", "#84421f"]
GLASS = ["#fff8b4", "#f0df80"]
STONE = ["#dccfb8", "#bcae98", "#988a78", "#6e6254"]
K = 8      # painted this many times too big, then shrunk
SCALE = 1  # 8 for the HD pictures: the same design, eight times the texels


def noise(shape, cx, cy, seed):
    """Soft tileable noise, -1..1: cx and cy are how many waves fit across and
    down, so cx > cy smears it sideways like a brush stroke. Made on the
    low-res picture's grid and stretched to `shape`, so the HD picture has the
    same patches as the low-res one."""
    r = np.random.default_rng(seed)
    h, w = shape[0] // SCALE * 8 // K, shape[1] // SCALE * 8 // K   # the low-res canvas
    f = np.fft.fft2(r.standard_normal((h, w)))
    ky, kx = np.fft.fftfreq(h) * h, np.fft.fftfreq(w) * w
    n = np.real(np.fft.ifft2(f * np.exp(-((kx[None, :] / cx) ** 2 + (ky[:, None] / cy) ** 2))))
    n /= np.abs(n).max() or 1
    if (h, w) == tuple(shape):
        return n
    # stretch, wrapping round (the noise tiles), bilinear
    yy = (np.arange(shape[0]) + 0.5) * h / shape[0] - 0.5
    xx = (np.arange(shape[1]) + 0.5) * w / shape[1] - 0.5
    y0, x0 = np.floor(yy).astype(int), np.floor(xx).astype(int)
    fy, fx = (yy - y0)[:, None], (xx - x0)[None, :]
    a, b = n[y0 % h][:, x0 % w], n[y0 % h][:, (x0 + 1) % w]
    c, d = n[(y0 + 1) % h][:, x0 % w], n[(y0 + 1) % h][:, (x0 + 1) % w]
    return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy

def canvas(dw, dh, ow, oh, seed, wobble=0.7):
    """Coordinates for a picture designed dw x dh and stored ow x oh, at K times
    the stored size, each wobbled up to `wobble` design units by a hand."""
    ow, oh, n = ow * SCALE, oh * SCALE, (ow, oh)  # n: the noise keeps the low-res picture's waves
    y, x = np.mgrid[0:oh * K, 0:ow * K].astype(float) + 0.5
    x, y = x * dw / (ow * K), y * dh / (oh * K)
    s = (oh * K, ow * K)
    ow, oh = n
    wobble *= 0.55 if SCALE > 1 else 1.0  # at HD size a hand's wobble shows: keep it gentle
    return x + wobble * noise(s, ow / 2, oh / 2, seed), y + wobble * noise(s, ow / 2, oh / 2, seed + 1)


def finish(a, *palettes):
    """Snap to the palette at full size, then shrink to the stored size."""
    pal = np.array([rgb(c) for p in palettes for c in p])
    d = ((a[..., None, :] - pal[None, None]) ** 2).sum(-1)
    a = pal[d.argmin(-1)]
    h, w = a.shape[0] // K, a.shape[1] // K
    return a.reshape(h, K, w, K, 3).mean((1, 3))


def rect(x, y, x0, x1, y0, y1):
    return ((x >= x0) & (x < x1) & (y >= y0) & (y < y1)).astype(float)


def arch_mask(x, y, x0, x1, y0, y1):
    """Inside a round-topped opening (y grows down; y0 is its top)."""
    r = (x1 - x0) / 2
    cx, cy = (x0 + x1) / 2, y0 + r
    body = (x >= x0) & (x < x1) & (y >= cy) & (y < y1)
    top = (np.hypot(x - cx, y - cy) <= r) & (y < cy)
    return (body | top).astype(float)


def wall(x, y, w, h, seed, board=10.6):
    """Cream boards, brushed light and shade, a seam under every board."""
    a = np.zeros(x.shape + (3,)) + rgb(CREAM[0])
    n = noise(x.shape, w / 22, h / 4, seed)
    paint(a, (n < -0.2).astype(float), rgb(CREAM[1]))
    paint(a, (n < -0.65).astype(float), rgb(CREAM[2]))
    v = y % board
    paint(a, (v >= board - 2.0).astype(float), rgb(CREAM[2]))         # the seams
    paint(a, (y >= h - 5).astype(float), rgb(CREAM[2]))               # grime at the foot
    paint(a, (y < 3.5).astype(float), rgb(CREAM[1]))                  # the eaves' shade
    return a


def window(a, x, y, x0, x1, y0, y1):
    """Four flat bright panes in a thick chocolate frame, between cream shutters
    with chocolate slats."""
    w = (x1 - x0) * 0.45
    for sx0 in (x0 - 2.5 - w, x1 + 2.5):
        paint(a, rect(x, y, sx0 - 1.2, sx0 + w + 1.2, y0 - 1.5, y1 + 1.5), rgb(CHOC[1]))
        paint(a, rect(x, y, sx0, sx0 + w, y0, y1), rgb(CREAM[0]))
        paint(a, rect(x, y, sx0 + 1, sx0 + w - 1, y0 + 1, y1 - 1) * ((y - y0) % 3.6 < 1.9), rgb(CHOC[1]))
    paint(a, rect(x, y, x0 - 2.5, x1 + 2.5, y0 - 2.5, y1 + 2.5), rgb(CHOC[1]))
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    for px0, px1 in ((x0, cx - 1.2), (cx + 1.2, x1)):
        for py0, py1 in ((y0, cy - 1.2), (cy + 1.2, y1)):
            paint(a, rect(x, y, px0, px1, py0, py1), rgb(GLASS[0]))
            paint(a, rect(x, y, px0, px1, py0, py0 + 2), rgb(GLASS[1]))  # the frame's shade
    paint(a, rect(x, y, x0 - 4, x1 + 4, y1 + 2.5, y1 + 5), rgb(CHOC[0]))     # the sill


def posts(a, x, w):
    e = np.minimum(x, w - x)
    paint(a, (e < 4.5).astype(float), rgb(CHOC[1]))
    paint(a, ((e > 1.5) & (e < 2.8)).astype(float), rgb(CHOC[0]))


def front():
    """The shop front, designed 128x64, stored 64x32, over x -52..52 and z 6..86
    of the front wall (the doorway in its middle is a hole in the wall)."""
    x, y = canvas(128, 64, 64, 32, 11)
    a = wall(x, y, 128, 64, 1)
    for x0 in (13, 103):
        window(a, x, y, x0, x0 + 12, 21, 40)
    posts(a, x, 128)
    return finish(a, CREAM, CHOC, GLASS)


def door():
    """The door leaf, designed 40x64 (it is 40 by 60 units), stored 32x32: three
    chocolate planks in a darker frame, a little four-pane window, a knob."""
    x, y = canvas(40, 64, 32, 32, 16)
    a = np.zeros(x.shape + (3,)) + rgb(CHOC[0])
    paint(a, (noise(x.shape, 3, 10, 8) < -0.2).astype(float), rgb(CHOC[1]))
    paint(a, ((x % 13.3 < 1.6) & (x > 2) & (x < 38)).astype(float), rgb(CHOC[2]))   # the planks' seams
    e = np.minimum(np.minimum(x, 40 - x), np.minimum(y, 64 - y))
    paint(a, (e < 3.2).astype(float), rgb(CHOC[1]))
    paint(a, (e < 1.4).astype(float), rgb(CHOC[2]))
    paint(a, rect(x, y, 11, 29, 8, 24), rgb(CHOC[2]))                 # the window's frame
    for px0, px1 in ((13, 19.2), (20.8, 27)):
        for py0, py1 in ((10, 15.2), (16.8, 22)):
            paint(a, rect(x, y, px0, px1, py0, py1), rgb(GLASS[0]))
            paint(a, rect(x, y, px0, px1, py0, py0 + 1.6), rgb(GLASS[1]))
    paint(a, rect(x, y, 4, 36, 50, 53), rgb(CHOC[2]))                 # a kick rail
    paint(a, (np.hypot(x - 8, y - 37) < 2.4).astype(float), rgb(CREAM[2]))      # the knob, away from the hinge
    paint(a, (np.hypot(x - 7.6, y - 36.4) < 1.3).astype(float), rgb(CREAM[0]))
    return finish(a, CREAM, CHOC, GLASS)


def side():
    """A side or back wall, designed 64x64, stored 32x32: boards, one window."""
    x, y = canvas(64, 64, 32, 32, 12)
    a = wall(x, y, 64, 64, 2)
    window(a, x, y, 24, 40, 21, 40)
    posts(a, x, 64)
    return finish(a, CREAM, CHOC, GLASS)


def shingles():
    """Big oblong shingles in staggered rows, designed 64x64, stored 32x32: each
    dark at its foot with a hand-painted wavy edge, light where the sun is."""
    x, y = canvas(64, 64, 32, 32, 13, wobble=0.9)
    a = np.zeros(x.shape + (3,)) + rgb(ROOF[1])
    n = noise(x.shape, 6, 3, 3)
    row = (y // 16).astype(int)
    u = (x + np.where(row % 2 == 1, 8, 0)) % 16
    v = y % 16
    edge = 7 + 2.0 * np.sin((x + row * 5) / 2.6) + 1.2 * np.sin((x + row * 3) / 1.1)                     # the wavy line of the dark band
    paint(a, ((n > 0.15) & (v < edge)).astype(float), rgb(ROOF[0]))
    paint(a, (v >= edge).astype(float), rgb(ROOF[2]))
    paint(a, (v >= 14).astype(float), rgb(ROOF[3]))
    paint(a, ((u < 1.2) & (v < 14)).astype(float), rgb(ROOF[3]))       # the gap between two
    return finish(a, ROOF)


def trim():
    """Chocolate boards, designed 32x32, stored 16x16."""
    x, y = canvas(32, 32, 16, 16, 14)
    a = np.zeros(x.shape + (3,)) + rgb(CHOC[1])
    paint(a, (noise(x.shape, 3, 8, 5) > 0.3).astype(float), rgb(CHOC[0]))
    paint(a, (x % 8 >= 6.8).astype(float), rgb(CHOC[2]))
    return finish(a, CHOC)


def stone():
    """Big irregular stones, designed 64x64, stored 32x32, lit from above, in
    dark mortar."""
    x, y = canvas(64, 64, 32, 32, 15, wobble=2.0)
    a = np.zeros(x.shape + (3,)) + rgb(STONE[3])
    r = np.random.default_rng(9)
    for row in range(3):
        off = 11 if row % 2 else 0
        for k in range(-1, 4):
            cx, cy = k * 22 + off + 11 + r.uniform(-2, 2), row * 21.3 + 10.6
            rx, ry = r.uniform(9, 10.5), r.uniform(8, 9.2)
            for ox in (-64, 0, 64):
                for oy in (-64, 0, 64):
                    dx, dy = x - cx - ox, y - cy - oy
                    d = np.maximum(np.abs(dx / rx), np.abs(dy / ry)) * 0.55 + np.hypot(dx / rx, dy / ry) * 0.45
                    paint(a, (d < 0.92).astype(float), rgb(STONE[2]))
                    paint(a, ((d < 0.92) & (dy < 2)).astype(float), rgb(STONE[1]))
                    paint(a, ((d < 0.55) & (dy < -1)).astype(float), rgb(STONE[0]))
    return finish(a, STONE)


PAINTERS = {"front": front, "door": door, "side": side, "shingles": shingles, "trim": trim, "stone": stone}
MATS = list(PAINTERS)


def hd_pictures():
    """The same pictures at eight times the texels, for an HD pack: painted only
    twice too big, which is plenty at that size."""
    global K, SCALE
    K, SCALE = 2, 8
    try:
        return {name: paint_it() for name, paint_it in PAINTERS.items()}
    finally:
        K, SCALE = 8, 1


def make_image(name, a, pack=True):
    h, w = a.shape[:2]
    img = bpy.data.images.new(name, w, h, alpha=False)
    px = np.ones((h, w, 4))
    px[:, :, :3] = a[::-1]  # Blender's rows start at the bottom
    img.pixels.foreach_set(px.astype(np.float32).ravel())
    img.file_format = "PNG"
    if pack:
        img.pack()  # made here, so pack() writes its pixels (never pack an imported image again)
    return img


def material(name, img):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    b = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Metallic"].default_value = 0.0
    b.inputs["Roughness"].default_value = 1.0
    b.inputs["Specular IOR Level"].default_value = 0.0
    t = nt.nodes.new("ShaderNodeTexImage")
    t.image = img
    nt.links.new(t.outputs["Color"], b.inputs["Base Color"])
    return m


# ── the model: flat faces, few of them, as the town's own buildings are made ──
# A tile is 40 units; the walls stand inside x and y -60..60. The front wall is
# on the footprint's front edge (y -60), because that is where the game hangs
# the door: the object named "door" is the leaf, modelled closed, and the game
# swings it about its left edge (x -10) as the player walks in.
WX = 52.0                    # the walls' half width
FRONT, BACK = -60.0, 36.0    # the front and back walls
MID = (FRONT + BACK) / 2     # under the ridge
HALF = (BACK - FRONT) / 2
BASE, WZ = 6.0, 86.0         # the stone footing's top, the walls' top
OVER = 7.0                   # how far the eaves reach past the walls
EAVE_Z = 87.0
RIDGE_Z = 134.0
ROOF_X = 60.0
ROOF_T = 4.0
DOOR_X, DOOR_Z = 20.0, BASE + 60.0   # the doorway: x -20..20, up to z 66, the game's size

parts = {}


def part(mat, obj=None):
    key = (obj or mat, mat)
    if key not in parts:
        b = bmesh.new()
        b.loops.layers.uv.new("UVMap")
        parts[key] = b
    return parts[key]


def face(mat, pts, uvs, out, obj=None):
    b = part(mat, obj)
    pts = [mathutils.Vector(p) for p in pts]
    n = (pts[1] - pts[0]).cross(pts[2] - pts[0])
    if n.dot(mathutils.Vector(out)) < 0:
        pts, uvs = pts[::-1], uvs[::-1]
    f = b.faces.new([b.verts.new(p) for p in pts])
    uv = b.loops.layers.uv.active
    for l, t in zip(f.loops, uvs):
        l[uv].uv = t
    return f


def plane_uv(pts, u_axis, v_axis, scale, origin=(0, 0, 0)):
    o = mathutils.Vector(origin)
    return [((mathutils.Vector(p) - o).dot(mathutils.Vector(u_axis)) / scale,
             (mathutils.Vector(p) - o).dot(mathutils.Vector(v_axis)) / scale) for p in pts]


def box(mat, x0, x1, y0, y1, z0, z1, scale=16.0, skip=(), obj=None):
    c = ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)
    sides = {
        "+x": ([(x1, y0, z0), (x1, y1, z0), (x1, y1, z1), (x1, y0, z1)], (1, 0, 0), (0, 1, 0), (0, 0, 1)),
        "-x": ([(x0, y1, z0), (x0, y0, z0), (x0, y0, z1), (x0, y1, z1)], (-1, 0, 0), (0, -1, 0), (0, 0, 1)),
        "+y": ([(x1, y1, z0), (x0, y1, z0), (x0, y1, z1), (x1, y1, z1)], (0, 1, 0), (-1, 0, 0), (0, 0, 1)),
        "-y": ([(x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1)], (0, -1, 0), (1, 0, 0), (0, 0, 1)),
        "+z": ([(x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)], (0, 0, 1), (1, 0, 0), (0, 1, 0)),
        "-z": ([(x0, y1, z0), (x1, y1, z0), (x1, y0, z0), (x0, y0, z0)], (0, 0, -1), (1, 0, 0), (0, -1, 0)),
    }
    for k, (pts, out, ua, va) in sides.items():
        if k not in skip:
            face(mat, pts, plane_uv(pts, ua, va, scale), out, obj)


def picture(mat, pts, out, obj=None, uv=((0, 0), (1, 0), (1, 1), (0, 1))):
    """A picture over a quad: pts start bottom-left and go round."""
    face(mat, pts, list(uv), out, obj)


def front_wall():
    """The front wall round the doorway, its picture laid once over x -WX..WX."""
    def at(x, z):
        return ((x + WX) / (2 * WX), (z - BASE) / (WZ - BASE))
    for x0, x1, z0, z1 in ((-WX, -DOOR_X, BASE, WZ), (DOOR_X, WX, BASE, WZ), (-DOOR_X, DOOR_X, DOOR_Z, WZ)):
        q = [(x0, FRONT, z0), (x1, FRONT, z0), (x1, FRONT, z1), (x0, FRONT, z1)]
        picture("front", q, (0, -1, 0), uv=[at(p[0], p[2]) for p in q])


def build(mats, col):
    # the footing and the doorstep
    box("stone", -WX - 3, WX + 3, FRONT - 3, BACK + 3, 0, BASE, scale=18, skip=("-z",))
    box("stone", -25, 25, FRONT - 12, FRONT - 3, 0, 3, scale=18, skip=("-z",))

    # the walls: the front one painted whole round its doorway, the other three
    # one window each
    front_wall()
    picture("side", [(WX, FRONT, BASE), (WX, BACK, BASE), (WX, BACK, WZ), (WX, FRONT, WZ)], (1, 0, 0))
    picture("side", [(-WX, BACK, BASE), (-WX, FRONT, BASE), (-WX, FRONT, WZ), (-WX, BACK, WZ)], (-1, 0, 0))
    picture("side", [(WX, BACK, BASE), (-WX, BACK, BASE), (-WX, BACK, WZ), (WX, BACK, WZ)], (0, 1, 0))

    # the doorway: a dark recess behind the leaf, a chocolate frame round it
    box("trim", -DOOR_X, DOOR_X, FRONT, FRONT + 8, BASE, DOOR_Z, scale=16, skip=("-y", "-z"))
    box("trim", -DOOR_X - 3, -DOOR_X, FRONT - 1.5, FRONT, BASE, DOOR_Z + 3, scale=16, skip=("+y",))
    box("trim", DOOR_X, DOOR_X + 3, FRONT - 1.5, FRONT, BASE, DOOR_Z + 3, scale=16, skip=("+y",))
    box("trim", -DOOR_X, DOOR_X, FRONT - 1.5, FRONT, DOOR_Z, DOOR_Z + 3, scale=16, skip=("+y",))

    # the door leaf: its own object, closed; the game hinges it on its right-hand edge (x +DOOR_X)
    leaf = [(-DOOR_X, FRONT - 0.5, BASE), (DOOR_X, FRONT - 0.5, BASE), (DOOR_X, FRONT - 0.5, DOOR_Z),
            (-DOOR_X, FRONT - 0.5, DOOR_Z)]
    picture("door", leaf, (0, -1, 0), obj="door")
    back = [(p[0], FRONT + 1.0, p[2]) for p in leaf]
    picture("door", back, (0, 1, 0), obj="door", uv=((1, 0), (0, 0), (0, 1), (1, 1)))
    box("trim", -DOOR_X, DOOR_X, FRONT - 0.5, FRONT + 1.0, BASE, DOOR_Z, scale=16, skip=("-y", "+y"), obj="door")

    # a frieze board along the front and back, up to the roof's underside over
    # the wall (no slit under the eaves), and the gables, in trim
    slope = (RIDGE_Z - EAVE_Z) / (HALF + OVER)
    under = EAVE_Z + slope * OVER - ROOF_T
    for y, s in ((FRONT, -1), (BACK, 1)):
        box("trim", -WX, WX, y - 0.5, y + 0.5, WZ - 1, under + 0.5, scale=16,
            skip=("-z", "+z", "+y" if s < 0 else "-y"))
    peak = RIDGE_Z - ROOF_T
    for s in (-1, 1):
        pts = [(s * WX, FRONT, WZ), (s * WX, BACK, WZ), (s * WX, MID, peak)]
        face("trim", pts, plane_uv(pts, (0, 1, 0), (0, 0, 1), 16), (s, 0, 0))

    # the roof: two flat slabs of big shingles, dark trim round their edges
    L = math.hypot(HALF + OVER, RIDGE_Z - EAVE_Z)
    for s in (-1, 1):
        ey = MID + s * (HALF + OVER)
        top = [(-ROOF_X, ey, EAVE_Z), (ROOF_X, ey, EAVE_Z), (ROOF_X, MID, RIDGE_Z), (-ROOF_X, MID, RIDGE_Z)]
        uv = [(p[0] / 52, 0 if i < 2 else L / 52) for i, p in enumerate(top)]
        face("shingles", top, uv, (0, s * (RIDGE_Z - EAVE_Z), HALF + OVER))
        under_ = [(p[0], p[1], p[2] - ROOF_T) for p in top]
        face("trim", under_, [(p[0] / 16, i // 2 * L / 16) for i, p in enumerate(under_)], (0, -s, -1))
        e = [top[0], top[1], under_[1], under_[0]]
        face("trim", e, [(0, 0), (6, 0), (6, 0.3), (0, 0.3)], (0, s, 0))
        for i0, i1, sx in ((1, 2, 1), (3, 0, -1)):
            g = [top[i0], top[i1], under_[i1], under_[i0]]
            face("trim", g, [(0, 0), (4, 0), (4, 0.3), (0, 0.3)], (sx, 0, 0))
    box("trim", -ROOF_X - 1, ROOF_X + 1, MID - 2.5, MID + 2.5, RIDGE_Z - 1.5, RIDGE_Z + 3, scale=16, skip=("-z",))

    # the chimney
    box("stone", 26, 38, MID + 6, MID + 18, 110, 150, scale=18, skip=("-z",))
    box("trim", 24, 40, MID + 4, MID + 20, 148, 152, scale=16)

    # one object a material for the body, so a modder finds each part by name,
    # and the leaf as the object "door"
    objs = {}
    for (name, mat), b in parts.items():
        objs.setdefault(name, []).append((mat, b))
    for name, pieces in objs.items():
        b = bmesh.new()
        b.loops.layers.uv.new("UVMap")
        me = bpy.data.meshes.new(name)
        for k, (mat, pb) in enumerate(pieces):
            bmesh.ops.remove_doubles(pb, verts=pb.verts[:], dist=0.01)
            for f in pb.faces:
                f.material_index = k
            tmp = bpy.data.meshes.new("tmp")
            pb.to_mesh(tmp)
            pb.free()
            b.from_mesh(tmp)
            bpy.data.meshes.remove(tmp)
            me.materials.append(mats[mat])
        b.to_mesh(me)
        b.free()
        o = bpy.data.objects.new(name, me)
        col.objects.link(o)


if BUILD:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    pictures = {name: paint_it() for name, paint_it in PAINTERS.items()}
    mats = {name: material(name, make_image(name, pictures[name])) for name in MATS}
    sc = bpy.context.scene
    col = bpy.data.collections.new("Bakery")
    sc.collection.children.link(col)
    build(mats, col)
    sc.unit_settings.system = "NONE"
    sc.frame_start = sc.frame_end = sc.frame_current = 1
    bpy.data.texts.new("README").write(NOTES)
    # The HD pack's pictures: files beside the model, not in the .blend (a
    # modder repaints them in any paint program), named for their materials.
    os.makedirs(f"{KIT}/model/hd", exist_ok=True)
    for name, a in hd_pictures().items():
        img = make_image(f"{name} (HD)", a, pack=False)
        img.filepath_raw = f"{KIT}/model/hd/{name}.png"
        img.save()
        bpy.data.images.remove(img)
        print(f"[model-kit] wrote {KIT}/model/hd/{name}.png ({a.shape[1]}x{a.shape[0]})")
    obs = [o for o in col.objects if o.type == "MESH"]
    verts = sum(len(o.data.vertices) for o in obs)
    tris = sum(len(p.vertices) - 2 for o in obs for p in o.data.polygons)
    print(f"[model-kit] bakery: {len(obs)} parts, {verts} vertices, {tris} triangles, {len(MATS)} materials")
    # The scene and its README alone, not the window manager: a save_as_mainfile
    # also keeps the file browser's last folder, the author's home path.
    bpy.data.libraries.write(BLEND, {sc, *bpy.data.texts}, path_remap="NONE", compress=True)
    print(f"[model-kit] wrote {BLEND}")

# Export what the kit ships, not what is in memory: open the saved .blend, so a
# write that dropped anything shows up here and not in a modder's Blender.
bpy.ops.wm.open_mainfile(filepath=BLEND)
if "README" not in bpy.data.texts:
    sys.exit(f"[model-kit] {BLEND} has no README text")

# Every picture must be in the file: an image with no pixels exports a material
# with no texture, and the converter draws it flat.
for img in bpy.data.images:
    if img.packed_file is None or tuple(img.size) == (0, 0):
        sys.exit(f"[model-kit] image {img.name} has no pixels in {BLEND}")

bpy.ops.export_scene.gltf(filepath=f"{KIT}/source/bakery.glb", export_format="GLB", export_yup=True,
                          export_extras=True, export_apply=True, export_animations=False)
print(f"[model-kit] wrote {KIT}/source/bakery.glb")
