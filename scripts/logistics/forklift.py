"""The forklift, as plain lists for ./make.ts: one for each part that moves by itself.
    -- <directory for the lists> <the .blend>

Its measures are those of a catalogue (../../spec/logistics-sim-2026-12-25.md, 4), its looks nobody's: a drawing of our own.
Millimetres as on that drawing: x back from the tips of the forks, y to the right, z up. What is written is in metres from
the middle of the truck without its forks, +y up, +z ahead, +x to the left.
"""
import json
import math
import sys
from pathlib import Path

import bmesh
import bpy
from mathutils import Matrix, Vector as V
from mathutils.bvhtree import BVHTree

sys.dont_write_bytecode = True
out, original = (Path(arg) for arg in sys.argv[sys.argv.index("--") + 1:])
out.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)

LONG, WIDE, HIGH = 2795, 1075, 1980
FORK, OVER, BASE = 920, 350, 1310
FRONT, REAR = FORK + OVER, FORK + OVER + BASE
MIDDLE = FORK + (LONG - FORK) / 2
SIDES = (-1, 1)

# What it is of: its colour as it is to be seen, and its number in `Stuff` (../../src/parts/models/read.ts). Nothing is of
# bare metal: where a program gives it nothing to mirror, that is black.
PAINT, PLASTIC, RUBBER = 0, 6, 7
MATS = {
    "body": ("5f7f80", PAINT), "deep": ("4e6869", PAINT), "cast": ("5a5d5f", PAINT), "frame": ("565b5f", PAINT),
    "tube": ("666b6e", PAINT), "carriage": ("6c7175", PAINT), "iron": ("4a4e51", PAINT), "fork": ("868786", PAINT),
    "rim": ("8a8e90", PAINT), "chrome": ("a6aaac", PLASTIC), "tyre": ("3a3a3b", RUBBER), "groove": ("222223", RUBBER),
    "pad": ("3a3b40", PLASTIC), "plastic": ("45494c", PLASTIC), "grip": ("333638", RUBBER), "gap": ("1d2022", RUBBER),
}
NAMES = list(MATS)
for name, (colour, _) in MATS.items():
    shown = bpy.data.materials.new(name)
    shown.diffuse_color = (*(int(colour[i:i + 2], 16) / 255 for i in (0, 2, 4)), 1)

groups = {name: [] for name in ("body", "mast", "inner", "forks", "steer")}
group = "body"


def kept(bm, name, mat, bevel=0.0):
    """Turns its faces outward, wears its edges off, and puts it with its group."""
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=0.05)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    if bevel:
        sharp = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle() > math.radians(28)]
        bmesh.ops.bevel(bm, geom=sharp, offset=bevel, segments=1, affect="EDGES", profile=0.5, clamp_overlap=True)
    data = bpy.data.meshes.new(name)
    bm.to_mesh(data)
    bm.free()
    data.materials.append(bpy.data.materials[mat])
    thing = bpy.data.objects.new(name, data)
    bpy.context.scene.collection.objects.link(thing)
    groups[group].append(thing)
    return thing


def loft(name, rings, mat, bevel=0.0, closed=False):
    """A body through rings of points; `closed`: the last goes on into the first."""
    bm = bmesh.new()
    rows = [[bm.verts.new(V(p)) for p in ring] for ring in rings]
    many = len(rows[0])
    for i in range(len(rows) - (0 if closed else 1)):
        a, b = rows[i], rows[(i + 1) % len(rows)]
        for j in range(many):
            k = (j + 1) % many
            bm.faces.new((a[j], a[k], b[k], b[j]))
    if not closed:
        bm.faces.new(rows[0][::-1])
        bm.faces.new(rows[-1])
    return kept(bm, name, mat, bevel)


def box(name, at, size, mat, bevel=0.0, turn=0.0):
    """`turn`: degrees about y, its top going back."""
    way = Matrix.Rotation(math.radians(turn), 3, "Y")
    x, y, z = (v / 2 for v in size)
    return loft(name, [[V(at) + way @ V((a, b, c)) for a, b in ((-x, -y), (x, -y), (x, y), (-x, y))] for c in (-z, z)], mat, bevel)


def side(name, outline, y, wide, mat, bevel=0.0):
    """An outline of (x, z) as one sees it from the side, `wide` across about `y`."""
    return loft(name, [[(x, at, z) for x, z in outline] for at in (y - wide / 2, y + wide / 2)], mat, bevel)


def lathe(name, at, axis, profile, mat, seg):
    """Turned about `axis`: profile [(along, radius)]."""
    axis = V(axis).normalized()
    u = axis.orthogonal().normalized()
    v = axis.cross(u)
    ways = [u * math.cos(math.tau * i / seg) + v * math.sin(math.tau * i / seg) for i in range(seg)]
    return loft(name, [[V(at) + axis * a + way * r for way in ways] for a, r in profile], mat)


def rod(name, a, b, r, mat, seg=10, bevel=0.0):
    a, b = V(a), V(b)
    long = (b - a).length
    rows = [(0, r - bevel), (bevel, r), (long - bevel, r), (long, r - bevel)] if bevel else [(0, r), (long, r)]
    return lathe(name, a, b - a, rows, mat, seg)


def pipe(name, points, r, mat, seg=6):
    points = [V(p) for p in points]
    rings, aside = [], (points[1] - points[0]).orthogonal().normalized()
    for i, p in enumerate(points):
        way = (points[min(i + 1, len(points) - 1)] - points[max(i - 1, 0)]).normalized()
        aside = (aside - way * aside.dot(way)).normalized()
        other = way.cross(aside)
        rings.append([p + (aside * math.cos(math.tau * k / seg) + other * math.sin(math.tau * k / seg)) * r for k in range(seg)])
    return loft(name, rings, mat)


def arc(x, z, r, a, b, steps):
    return [(x + r * math.cos(math.radians(a + (b - a) * i / steps)), z + r * math.sin(math.radians(a + (b - a) * i / steps))) for i in range(steps + 1)]


def plan(x0, x1, w, r, t, steps=4, tail=()):
    """From above: a block with its corners rounded, by `r` at its front and `t` at its back; `tail`: more of its back."""
    fit = min(1, (x1 - x0 - 0.4) / (r + t), (2 * w - 0.4) / (2 * max(r, t)))
    r, t = r * fit, t * fit
    return arc(x0 + r, -w + r, r, 180, 270, 2) + arc(x1 - t, -w + t, t, 270, 360, steps) + [*tail] + arc(x1 - t, w - t, t, 0, 90, steps) + arc(x0 + r, w - r, r, 90, 180, 2)


def layers(name, levels, mat, y=0.0, steps=4, turning=None):
    """Plans one over the other: (z, x0, x1, half its width, r, t). None goes further from the front axle than `turning`."""
    rings = []
    for z, x0, x1, w, r, t in levels:
        ring = []
        # (What is drawn in to a circle has its middle to keep it as long as it is.)
        for px, py in plan(x0, x1, w, r, t, steps, [(x1, 0)] if turning else ()):
            far = math.hypot(px - FRONT, py)
            share = turning / far if turning and far > turning and px > FRONT else 1
            ring.append((FRONT + (px - FRONT) * share, y + py * share, z))
        rings.append(ring)
    return loft(name, rings, mat)


def cut(thing, cutter):
    """Takes `cutter` out of `thing`; what is laid bare there is of what the cutter is of."""
    thing.data.materials.append(cutter.data.materials[0])
    cutter.data.polygons.foreach_set("material_index", [0] * len(cutter.data.polygons))
    hole = thing.modifiers.new("hole", "BOOLEAN")
    hole.operation, hole.solver, hole.object, hole.material_mode = "DIFFERENCE", "EXACT", cutter, "TRANSFER"
    bpy.context.view_layer.update()
    done = bpy.data.meshes.new_from_object(thing.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    thing.modifiers.clear()
    thing.data = done
    groups[group].remove(cutter)
    bpy.data.objects.remove(cutter)


def wheel(x, y, across, wide, outer, lugs):
    """`outer`: the side its hub shows on. A solid tyre: broad lugs, and narrow dark grooves between them."""
    r, w = across / 2, wide / 2
    rows = [(-w, r - 26), (-w * 0.55, r), (w * 0.55, r), (w, r - 26), (w * 0.94, r * 0.6), (w * 0.6, r * 0.58)]
    step = math.tau / lugs
    turns = [step * i + off for i in range(lugs) for off in (0, step * 0.72)]
    tyre = loft("tyre", [[(x + d * math.sin(a), y + outer * out, r + d * math.cos(a)) for a in turns] for out, d in rows], "tyre")
    tyre.data.materials.append(bpy.data.materials["groove"])
    for face in tyre.data.polygons:
        dx, dy, dz = face.center.x - x, abs(face.center.y - y), face.center.z - r
        if len(face.vertices) == 4 and dy > w * 0.6 and math.hypot(dx, dz) > r - 18 and math.atan2(dx, dz) % step > step * 0.72:
            face.material_index = 1
    lathe("rim", (x, y, r), (0, outer, 0), [(w * 0.5, r * 0.6), (w * 0.93, r * 0.6), (w * 0.93, r * 0.53), (w * 0.64, r * 0.47), (w * 0.7, r * 0.18)], "rim", lugs)
    rod("hub", (x, y + outer * w * 0.6, r), (x, y + outer * w * 0.93, r), r * 0.22, "rim", 10)


# ---- What goes along with the truck -------------------------------------------------------------------------------
for s in SIDES:
    wheel(FRONT, 447.5 * s, 457, 178, s, 16)
    side("fender", arc(FRONT, 228.5, 252, -3, 94, 6) + [(1048, 480), (1048, 518), (1254, 518)] + arc(FRONT, 228.5, 289, 90, -3, 9), 446.5 * s, 182, "body", 7)
    side("sill", [(1504, 316), (1555, 117), (1579, 105), (2302, 105), (2315, 128), (2315, 682), (1910, 682), (1876, 667), (1788, 446), (1771, 426), (1513, 426)], 451 * s, 101, "body", 11)
    side("skirt", [(1544, 116), (1563, 91), (2282, 91), (2309, 106), (2317, 134), (1552, 134)], 450 * s, 91, "frame")
    side("seam", [(1542, 423), (1770, 423), (1787, 440), (1876, 660), (1898, 675), (2315, 675), (2315, 800), (2240, 780), (1912, 780), (1808, 745), (1718, 522), (1705, 505), (1512, 505)], s * 463, 77, "gap")
    side("shoulder", [(1537, 433), (1773, 433), (1786, 451), (1871, 664), (1894, 683), (2313, 683), (2313, 873), (2301, 887), (2262, 886), (2198, 807), (1912, 806), (1851, 797), (1804, 768), (1777, 721), (1714, 531), (1698, 513), (1512, 513)], 441 * s, 129, "body", 10)
    box("step", (1627, s * 408, 512), (200, 201, 22), "tube")
    side("return", [(2236, 430), (2317, 430), (2377, 440), (2377, 860), (2325, 877), (2270, 832)], s * 432, 82, "iron")
    rod("tilt piston", (1125, 318 * s, 385), (1266, 318 * s, 371), 20, "chrome", 6)
    rod("tilt cylinder", (1240, 318 * s, 374), (1446, 318 * s, 351), 37, "frame")
rod("axle", (FRONT, -380, 228.5), (FRONT, 380, 228.5), 105, "iron", 12)
box("power unit", (1424, 0, 295), (422, 665, 385), "iron", 40)
box("undertray", (1835, 0, 207), (950, 900, 219), "iron", 20)
side("battery", [(1740, 503), (1715, 486), (1700, 347), (2305, 333), (2305, 430), (2400, 430), (2400, 806), (1896, 806), (1837, 791), (1784, 726)], 0, 860, "deep", 14)
box("floor", (1532, 0, 440), (634, 910, 130), "frame")
box("mat", (1525, 0, 508), (600, 814, 10), "grip")
layers("seat pan", [(760, 1815, 2469, 408, 60, 60), (806, 1815, 2469, 408, 60, 60), (818, 1825, 2456, 391, 55, 55)], "body", steps=2)
box("cowl", (1274, 0, 459), (132, 786, 185), "body", 9)

# (Its upper edge leans little and that of the cap much, so that each is laid out flat with the large faces beside it: a
# corner that is painted apart from them shows. What meets has the same outline: two that cross make a ragged line.)
neck = (2338, 2762, 471, 22, 330)
weight = layers("weight", [
    (281, 2342, 2717, 428, 25, 300), (296, 2321, 2748, 471, 22, 330), (519, 2318, 2787, 502, 22, 360),
    (578, 2318, LONG, 508, 22, 365), (715, 2318, LONG, 508, 22, 365), (757, 2330, 2782, 495, 22, 352),
], "cast", steps=7, turning=LONG - FRONT)
# The two wheels behind turn right round in there.
cut(weight, rod("well", (REAR, 0, 150), (REAR, 0, 420), 272, "gap", 20))
cut(weight, box("socket", (2800, 0, 563), (120, 200, 116), "gap", 14))
rod("towing pin", (2768, 0, 497), (2768, 0, 640), 15, "rim", 6)
layers("joint", [(750, *neck), (768, *neck)], "gap", steps=7, turning=1505)
layers("cap", [(768, *neck), (776, 2312, 2776, 491, 25, 355), (868, 2312, 2762, 487, 25, 355), (888, 2322, 2742, 467, 25, 335), (906, 2350, 2709, 434, 25, 302)], "body", steps=7, turning=1505)
box("latch", (2629, 0, 908), (54, 228, 9), "frame")

# Four slim posts and an open roof: what they hide from who drives goes by these.
for s in SIDES:
    y = 424 * s
    side("cowl foot", [(1154, 508), (1195, 794), (1201, 822), (1280, 822), (1302, 786), (1329, 508)], y, 114, "body", 9)
    for name, foot, head in (("front post", (1248, 778), (1460, 1945)), ("rear post", (2463, 917), (2399, 1942))):
        lean = math.degrees(math.atan2(head[0] - foot[0], head[1] - foot[1]))
        box(name, ((foot[0] + head[0]) / 2, y, (foot[1] + head[1]) / 2), (68, 62, math.dist(foot, head)), "frame", 8, lean)
    box("rear foot", (2463, y, 921), (140, 100, 32), "tube")
    side("front gusset", [(1388, 1928), (1437, 1827), (1532, 1928)], y, 53, "tube")
    side("rear gusset", [(2304, 1929), (2404, 1835), (2420, 1936)], y, 51, "tube")
    box("eave", (1917, y, 1950), (1130, 71, 60), "tube", 9)
for x in (1406, 2450):
    box("cross rail", (x, 0, 1947), (63, 811, 58), "tube", 6)
for y in (-309, -206, -103, 0, 103, 206, 309):
    box("roof bar", (1918, y, 1953), (1028, 30, 48), "tube")

# The seat stands a little to the left, for the levers on the right.
SEAT = -42
box("seat rails", (2077, SEAT, 845), (400, 380, 56), "iron", 5)
layers("seat shell", [(872, 1844, 2316, 235, 60, 60), (908, 1844, 2316, 241, 60, 60)], "plastic", SEAT, 2)
layers("cushion", [(894, 1846, 2286, 214, 61, 60), (915, 1810, 2297, 231, 68, 60), (949, 1808, 2297, 233, 76, 60), (976, 1822, 2283, 222, 76, 60), (988, 1880, 2245, 190, 66, 60)], "pad", SEAT, 3)
layers("back", [(930, 2178, 2290, 170, 34, 30), (979, 2150, 2308, 200, 60, 40), (1103, 2128, 2330, 220, 71, 50), (1191, 2148, 2345, 218, 81, 50), (1316, 2194, 2360, 196, 74, 45), (1375, 2228, 2358, 165, 55, 40), (1398, 2280, 2340, 105, 20, 20)], "pad", SEAT, 3)
for s in SIDES:
    side("hinge", [(1961, 890), (2140, 941), (2188, 1067), (2230, 1084), (2290, 1060), (2297, 912), (2273, 887)], SEAT + s * 231, 36, "frame")
    pipe("bolster", [(2190, SEAT + s * 150, 1000), (2125, SEAT + s * 172, 1090), (2132, SEAT + s * 172, 1200), (2190, SEAT + s * 150, 1310)], 32, "pad", 6)

box("dash", (1284, 0, 640), (92, 793, 290), "plastic", 20)
box("dash top", (1294, 0, 812), (104, 827, 70), "plastic", 18, 6)
tilt = V((0.485, 0, 0.8745)).normalized()
up_wheel = V((tilt.z, 0, -tilt.x))
hub = V((1534, -74, 1188))
lean = math.degrees(math.atan2(tilt.x, tilt.z))
for name, a, b, deep, wide, mat in (("column foot", -600, -390, 150, 198, "plastic"), ("column", -411, -114, 133, 138, "frame")):
    box(name, hub + tilt * (a + b) / 2, (deep, wide, b - a), mat, 18, lean)
rod("shaft", hub - tilt * 130, hub - tilt * 40, 38, "grip", 10)
rod("boss", hub - tilt * 60, hub + tilt * 14, 50, "grip", 10)
round_ = lambda a, r, off=0.0: hub + (up_wheel * math.cos(a) + V((0, 1, 0)) * math.sin(a)) * r + tilt * off
loft("steering wheel", [[round_(math.tau * i / 18, 146 + 16 * math.cos(math.tau * k / 5), 16 * math.sin(math.tau * k / 5)) for k in range(5)] for i in range(18)], "grip", closed=True)
for a in (0, math.pi * 0.56, -math.pi * 0.56):
    pipe("spoke", [round_(a, 30, -22), round_(a, 85, -13), round_(a, 146)], 13, "plastic", 5)
lathe("knob", round_(2.3, 139, 12), tilt, [(0, 10), (12, 22), (32, 24), (46, 12)], "grip", 6)
for x, y, wide in ((1347, -213, 99), (1465, 35, 66), (1465, 188, 66)):
    rod("pedal arm", (x + 45, y, 513), (x, y, 584), 13, "iron", 4)
    box("pedal", (x, y, 599), (103, wide, 24), "grip", 0, 26)
side("pod", [(1540, 508), (1584, 766), (1628, 843), (1810, 844), (1883, 762), (1870, 508)], 307, 185, "plastic", 14)
box("pod top", (1699, 306, 846), (250, 185, 34), "frame", 9)
for j in range(3):
    x, y, z = 1619 + j * 75, 302 + 18 * j, 1067 + (j % 2) * 14
    rod("boot", (x, y, 860), (x + 4, y, 892), 23, "grip", 6)
    pipe("lever", [(x + 4, y, 885), (x + 15, y, 956), (x + 42, y, z - 39), (x + 44, y, z)], 9, "carriage", 5)
    lathe("handle", (x + 44, y, z - 26), (0, 0, 1), [(0, 10), (12, 22), (36, 24), (52, 12)], "grip", 6)

# ---- The mast: what tilts, and in it what goes up half as far as the forks ------------------------------------------
# From the front to the back: the carriage, the inner rails with its rollers in them, the crossbeam the pistons push up,
# and behind that the outer one. So nothing that goes up runs into what stays.
group = "mast"
for s in SIDES:
    # (What ends in one plane with what it runs into would flicker there: each ends a little sooner, or within the stop.)
    box("web", (1067, 343 * s, 1019), (126, 16, 1882), "frame")
    for x, deep in ((1121, 22), (1014, 23)):
        box("flange", (x, 316 * s, 1017.5), (deep, 71, 1885), "tube")
    box("rail", (1070, 298 * s, 1009), (81, 19, 1783), "carriage")
    box("stop", (1083, 316 * s, 1955), (162, 75, 30), "frame")
    rod("lift cylinder", (1114, 200 * s, 157), (1114, 200 * s, 1700), 32, "iron", 8)
    for z in (209, 1140, 1660):
        box("clamp", (1134, 274 * s, z), (28, 100, 30), "tube")
    side("tilt anchor", [(1070, 333), (1100, 316), (1178, 387), (1167, 437), (1070, 435)], 314 * s, 72, "frame")
    rod("foot pin", (1070, 340 * s, 146), (1070, 356 * s, 146), 30, "rim", 6)
    pipe("hose", [(1128, s * 303, 1785), (1146, s * 305, 1720), (1146, s * 314, 882), (1146, s * 314, 425)], 8, "grip", 4)
box("sill", (1108, 0, 129), (48, 654, 108), "frame", 5)
box("header", (1152, 0, 1917), (24, 664, 86), "frame", 5)

group = "inner"
for s in SIDES:
    box("inner rail", (1060, 263 * s, 1066.5), (92, 25, 1747), "iron")
    box("inner channel", (1021, 254 * s, 1066.5), (22, 44, 1753), "carriage")
    box("inner back", (1096, 255 * s, 1066.5), (28, 43, 1753), "tube")
    rod("lift rod", (1114, 200 * s, 195), (1114, 200 * s, 1905), 17, "chrome", 6)
    # The chain goes up in front, over its wheel, and down behind; held to the crossbeam by a cheek.
    rod("sheave", (1061, 167 * s, 1845), (1061, 193 * s, 1845), 30, "carriage", 10)
    side("cheek", [(1048, 1832), (1074, 1832), (1130, 1940), (1086, 1940)], 197 * s, 6, "tube")
    box("chain", (1031, 180 * s, 1100), (20, 24, 1490), "iron")
box("inner header", (1110, 0, 1916), (52, 481, 57), "carriage", 5)

group = "forks"
for z, high in ((142, 74), (421, 76)):
    box("bar", (977, 0, z), (44, 855, high), "carriage")
    box("lip", (962, 0, z + high / 2), (19, 858, 12), "tube")
for s in SIDES:
    y = 240 * s
    # (A blade: its flat top 35 over the floor, its tip thin, its heel round.)
    ring = lambda x, w, low, high, y=y: [(x, y - w, low), (x, y + w, low), (x, y + w, high), (x, y - w, high)]
    rows = [ring(0, 34, 15, 26), ring(10, 45, 14, 31), ring(55, 50, 11, 35), ring(223, 50, 0, 35), ring(882, 50, 0, 35)]
    for i in range(1, 5):
        a = math.pi / 2 * i / 4
        (x0, z0), (x1, z1) = ((882 + r * math.sin(a), 73 - r * math.cos(a)) for r in (73, 38))
        rows.append([(x0, y - 50, z0), (x0, y + 50, z0), (x1, y + 50, z1), (x1, y - 50, z1)])
    rows.append([(955, y - 50, 493), (955, y + 50, 493), (920, y + 50, 493), (920, y - 50, 493)])
    loft("fork", rows, "fork")
    for z in (184, 459):
        box("hook", (968, y, z + 8), (52, 84, 44), "tube")
    side("carrier", [(975, 100), (1049, 132), (1070, 215), (1066, 455), (975, 492)], 216 * s, 28, "iron")
    for z in (191, 380):
        rod("roller", (1057, 205 * s, z), (1057, 246 * s, z), 24, "tube", 6)
    box("anchor", (1025, 190 * s, 250), (60, 60, 50), "rim")
    box("leg", (981, 420 * s, 541), (34, 32, 717), "tube")
    for y in (70, 210, 350):
        box("lattice", (982, s * y, 678), (21, 14, 444), "carriage")
box("top", (981, 0, 905), (34, 873, 30), "tube", 5)
box("brace", (982, 0, 671), (24, 824, 19), "tube")

group = "steer"
for s in SIDES:
    wheel(REAR, 102.5 * s, 406, 152, s, 12)
rod("spindle", (REAR, -40, 203), (REAR, 40, 203), 57, "iron", 10)
rod("pivot", (REAR, 0, 190), (REAR, 0, 445), 30, "frame", 10)

# ---- As lists ------------------------------------------------------------------------------------------------------
WAYS = []
for i in range(72):
    z = 1 - (i + 0.5) / 72
    turn = i * math.pi * (3 - math.sqrt(5))
    WAYS.append(V((math.sqrt(1 - z * z) * math.cos(turn), math.sqrt(1 - z * z) * math.sin(turn), z)))


def tris_of(things):
    """Every triangle: its corners, which thing it is of, and what."""
    for thing in things:
        data = thing.data
        data.calc_loop_triangles()
        for t in data.loop_triangles:
            corners = [data.vertices[i].co.copy() for i in t.vertices]
            if (corners[1] - corners[0]).cross(corners[2] - corners[0]).length > 1e-3:
                yield corners, thing, NAMES.index(data.materials[t.material_index].name)


def places(corners, apart=40):
    """Spots all over a triangle, no further than `apart` from each other, a little in from its edges."""
    middle = sum(corners, V()) / 3
    a, b, c = (p.lerp(middle, min(0.3, 2 / max((middle - p).length, 1e-6))) for p in corners)
    n = max(1, math.ceil(max((b - a).length, (c - b).length, (a - c).length) / apart))
    yield middle
    for i in range(n + 1):
        for j in range(n + 1 - i):
            yield a + (b - a) * (i / n) + (c - a) * (j / n)


def tree_of(tris, floor=False):
    points = [p for corners, *_ in tris for p in corners]
    faces = [(i, i + 1, i + 2) for i in range(0, len(points), 3)]
    if floor:
        n = len(points)
        points += [V((x, y, -1)) for x, y in ((-3000, -3000), (6000, -3000), (6000, 3000), (-3000, 3000))]
        faces += [(n, n + 1, n + 2), (n, n + 2, n + 3)]
    return BVHTree.FromPolygons(points, faces)


def outside(at, n, tree, stays):
    """Whether one can look at it from afar, some way or other; what `stays` down not from under the floor."""
    u = n.orthogonal().normalized()
    v = n.cross(u)
    ways = (u * w.x + v * w.y + n * w.z for w in WAYS)
    return any(tree.ray_cast(at + n * 0.5, way, 4000)[0] is None for way in ways if not stays or at.z + way.z * 1500 > 0)


def openness(at, n, tree, reach):
    """The share of what is round about that gets there, straight on counting most."""
    u = n.orthogonal().normalized()
    v = n.cross(u)
    free = whole = 0.0
    for w in WAYS:
        whole += w.z
        hit, _, _, far = tree.ray_cast(at + n * 1.5, u * w.x + v * w.y + n * w.z, reach)
        free += w.z * (1 if hit is None else (far / reach) ** 2)
    return free / whole


groups = {name: list(tris_of(things)) for name, things in groups.items()}
everything = tree_of([t for tris in groups.values() for t in tris], True)
total = 0
for name, tris in groups.items():
    own = tree_of(tris)
    seen = []
    for corners, thing, mat in tris:
        n = (corners[1] - corners[0]).cross(corners[2] - corners[0]).normalized()
        # What lies inside other pieces that go along with it nobody ever sees.
        if any(outside(at, n, own, name not in ("inner", "forks")) for at in places(corners)):
            seen.append((corners, thing, mat, n))
    # A corner looks where the large faces beside it look, if that is not far off, and is as open as they are there: with
    # an openness of its own for each face, one sees where the one ends and the other begins.
    beside = {}
    for corners, thing, _, n in seen:
        middle = sum(corners, V()) / 3
        area = (corners[1] - corners[0]).cross(corners[2] - corners[0]).length
        for p in corners:
            open_ = openness(p.lerp(middle, min(0.4, 12 / max((middle - p).length, 1e-6))), n, everything, 450)
            beside.setdefault((thing.name, *(round(v, 1) for v in p)), []).append((n, area, open_))
    got = {"position": [], "normal": [], "paint": [], "look": []}
    for corners, thing, mat, n in seen:
        colour, stuff = MATS[NAMES[mat]]
        for p in corners:
            way, whole, open_ = V(), 0.0, 0.0
            for other, area, there in beside[(thing.name, *(round(v, 1) for v in p))]:
                if other.dot(n) > math.cos(math.radians(48)):
                    way += other * area
                    whole += area
                    open_ += there * area
            way.normalize()
            open_ /= whole
            got["position"] += [round(v / 1000, 5) for v in (-p.y, p.z, MIDDLE - p.x)]
            got["normal"] += [round(v, 4) for v in (-way.y, way.z, -way.x)]
            got["paint"] += [*(round(int(colour[i:i + 2], 16) / 255, 4) for i in (0, 2, 4)), 0]
            got["look"] += [stuff, round(open_, 3), 0, 0]
    (out / f"forklift-{name}.json").write_text(json.dumps(got))
    total += len(seen)
    print(f"[{name}] {len(seen)} of {len(tris)} triangles are seen")
print(f"[all] {total}")
# (The file browsers saved along with it have the home folder's path in them, and with it its owner's name. A shorter
# path leaves the end of a longer one behind it.)
for screen in bpy.data.screens:
    for space in (space for area in screen.areas for space in area.spaces):
        if space.type == "FILE_BROWSER" and space.params:
            space.params.directory = b"//" + b"-" * 900
            space.params.directory = b"//"
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(original), compress=True)
