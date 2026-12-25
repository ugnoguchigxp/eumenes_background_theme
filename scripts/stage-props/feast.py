"""The table of a wedding feast: an ox roasted whole, eight salmon and three casks of mead, or what one guest has left
of them. (So much of each is what the lay of Thrym tells.)"""
import math

import bpy
import numpy as np
import openvdb
from mathutils import Matrix, Vector

import kit
from kit import Part, ball, block, lathe, rings, tube

TOP = 0.60
WIDE, DEEP = 1.30, 0.50
CELL = 0.55  # Centimetres, as the ox is until it is drawn.


def table(part):
    part.add(*block((WIDE, DEEP, 0.042), (0, 0, TOP - 0.021), 0.010), "pine")
    for s in (-1, 1):
        for t in (-1, 1):
            part.add(*tube([(s * 0.50, -t * 0.19, 0.0125), (s * 0.50, t * 0.17, TOP - 0.042)], 0.024, 6), "walnut")
        part.add(*block((0.050, 0.40, 0.045), (s * 0.50, 0, TOP - 0.064), 0.008), "walnut")
    part.add(*tube([(-0.50, 0, 0.286), (0.50, 0, 0.286)], 0.018, 6), "walnut")
    # A cloth across it, that hangs down towards those who watch.
    for wide, of, out in ((0.46, "velvet-wine", 0.0), (0.40, "gold", 0.0012)):
        line = [(DEEP / 2, TOP), (-DEEP / 2 + 0.004, TOP), (-DEEP / 2 - 0.004, TOP - 0.010), (-DEEP / 2 - 0.004, TOP - 0.135)] if not out else [(-DEEP / 2 - 0.004, TOP - 0.098), (-DEEP / 2 - 0.004, TOP - 0.116)]
        places = [(s * wide / 2, y - out, z + 0.003) for y, z in line for s in (-1, 1)]
        faces = [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(len(line) - 1)]
        part.add(places, [f[::-1] for f in faces], of)


def platter(part, wide, deep, at, of):
    x, y = at
    rows = [(0.80, 0.0), (0.92, 0.006), (1.0, 0.016), (0.97, 0.018), (0.88, 0.009)]
    loops = [[(x + r * wide / 2 * math.cos(2 * math.pi * i / 28), y + r * deep / 2 * math.sin(2 * math.pi * i / 28), TOP + 0.004 + z) for i in range(28)] for r, z in rows]
    part.add(*rings(loops), of)


def solid():
    """An ox that lies with its legs under it and looks at those who watch: how far each place is from its skin."""
    axes = [np.arange(a, b, CELL, dtype=np.float32) for a, b in ((-34, 37), (-15, 13), (-2, 32))]
    x, y, z = np.meshgrid(*axes, indexing="ij")

    def egg(at, r):
        return (np.sqrt(sum(((u - a) / q) ** 2 for u, a, q in zip((x, y, z), at, r))) - 1) * min(r)

    def rod(a, b, ra, rb):
        a, b = np.array(a, np.float32), np.array(b, np.float32)
        way = b - a
        t = np.clip(((x - a[0]) * way[0] + (y - a[1]) * way[1] + (z - a[2]) * way[2]) / (way @ way), 0, 1)
        return np.sqrt((x - a[0] - t * way[0]) ** 2 + (y - a[1] - t * way[1]) ** 2 + (z - a[2] - t * way[2]) ** 2) - (ra + (rb - ra) * t)

    def both(a, b, k):
        h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
        return b + (a - b) * h - k * h * (1 - h)

    whole = egg((7, 2.5, 12), (13, 8.6, 11.5))
    for at, r in (((-7, 2.5, 11), (15, 8.8, 10)), ((-19, 2.5, 12.5), (11, 8.4, 11))):
        whole = both(whole, egg(at, r), 4)
    whole = both(whole, rod((13, 2, 16), (24, -1, 18), 7.5, 5.4), 4)
    whole = both(whole, rod((25, -2, 19), (26, -9, 12.5), 5.0, 3.5), 2)
    whole = both(whole, egg((26.2, -10.2, 11), (3.8, 2.6, 2.9)), 1.2)
    for s in (-1, 1):
        whole = both(whole, egg((25 + s * 7.0, -1.6, 18.6), (3.8, 1.3, 1.8)), 0.8)
    for a, b, c in (((14, -4, 8), (22, -8, 3.4), (11, -9.4, 2.4)), ((-20, -4, 10), (-9, -8.6, 4.4), (-22, -9.4, 2.6))):
        whole = both(whole, rod(a, b, 4.6, 2.9), 2)
        whole = both(whole, rod(b, c, 2.7, 1.9), 1)
    return whole.astype(np.float32), axes


def ox(part, to):
    whole, axes = solid()
    grid = openvdb.FloatGrid()
    grid.background = 3.0
    grid.copyFromArray(np.clip(whole / CELL, -3, 3), tolerance=0.0)
    places, triangles, quads = grid.convertToPolygons(isovalue=0.0, adaptivity=0.0)
    mesh = bpy.data.meshes.new("raw")
    mesh.from_pydata(places.tolist(), [], quads.tolist() + triangles.tolist())
    raw = bpy.data.objects.new("raw", mesh)
    bpy.context.scene.collection.objects.link(raw)
    less = raw.modifiers.new("less", "DECIMATE")
    less.ratio = 2600 / (2 * len(quads) + len(triangles))
    seen = raw.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
    at = [Vector([axes[k][0] + v.co[k] * CELL for k in range(3)]) / 100 for v in seen.vertices]
    faces = [tuple(f.vertices) for f in seen.polygons]
    volume = sum(at[f[0]].dot(at[f[1]].cross(at[f[2]])) for f in faces)
    turned = [f[::-1] for f in faces] if volume < 0 else faces
    # Its muzzle and the ends of its legs are darker: the fire was nearer there.
    dark = [f for f in turned if (m := sum((at[i] for i in f), Vector()) / len(f)).y < -0.107 or (m.z < 0.052 and m.y < -0.075 and (m.x < -0.17 or 0.08 < m.x < 0.15))]
    kept = set(dark)
    part.add(at, [f for f in turned if f not in kept], "roast", to)
    part.add(at, dark, "roast-deep", to)
    bpy.data.objects.remove(raw)
    for s in (-1, 1):
        part.add(*ball(0.0085, (0.254 + s * 0.031, -0.074, 0.190), (1, 0.8, 1), 7, 5), "hollow", to)
        part.add(*ball(0.006, (0.262 + s * 0.016, -0.127, 0.118), (1, 0.8, 1), 6, 4), "hollow", to)
    horns(part, to @ Matrix.Translation((0.25, -0.012, 0.226)))
    part.add(*tube([(-0.296, 0.02, 0.14), (-0.325, -0.01, 0.11), (-0.325, -0.05, 0.05), (-0.300, -0.085, 0.012)], [0.012, 0.010, 0.008, 0.013], 6), "roast-deep", to)


def horns(part, to):
    for s in (-1, 1):
        line = [(s * 0.026, 0, -0.008), (s * 0.062, 0, 0.006), (s * 0.092, -0.004, 0.034), (s * 0.098, -0.010, 0.070), (s * 0.086, -0.016, 0.098)]
        part.add(*tube(line, [0.0165, 0.0155, 0.012, 0.0075, 0.002], 8), "gold", to)


def fish(part, to):
    """It lies on its side, its head towards those who watch."""
    rows = [(-0.112, 0.007, 0.006), (-0.100, 0.019, 0.013), (-0.074, 0.028, 0.018), (-0.030, 0.033, 0.020), (0.020, 0.027, 0.017), (0.062, 0.014, 0.010), (0.082, 0.009, 0.006)]
    loops = [[(w * math.cos(2 * math.pi * i / 10), y, h + h * math.sin(2 * math.pi * i / 10)) for i in range(10)] for y, w, h in rows]
    places, faces = rings(loops)
    head = [f for f in faces if min(places[i][1] for i in f) < -0.090]
    part.add(places, [f[::-1] for f in faces if f not in head], "salmon", to)
    part.add(places, [f[::-1] for f in head], "scales", to)
    tail(part, to, "scales", 0.078)
    part.add(*ball(0.0055, (0.007, -0.090, 0.028), (1, 1, 0.6), 6, 4), "hollow", to)
    part.add(*block((0.012, 0.045, 0.006), (0.034, -0.020, 0.018), 0.002), "scales", to)


def tail(part, to, of, at):
    flat = [(0.006, at), (0.034, at + 0.040), (0.010, at + 0.028), (0, at + 0.024), (-0.010, at + 0.028), (-0.034, at + 0.040), (-0.006, at)]
    n = len(flat)
    places = [(x, y, z) for z in (0.004, 0.011) for x, y in flat]
    part.add(places, [tuple(range(n))[::-1], tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], of, to)


def fishbone(part, to):
    rows = [(-0.114, 0.006, 0.006), (-0.100, 0.021, 0.013), (-0.076, 0.028, 0.016), (-0.070, 0.015, 0.012)]
    loops = [[(w * math.cos(2 * math.pi * i / 10), y, h + h * math.sin(2 * math.pi * i / 10)) for i in range(10)] for y, w, h in rows]
    places, faces = rings(loops)
    part.add(places, [f[::-1] for f in faces], "bone", to)
    part.add(*ball(0.0065, (0.007, -0.090, 0.025), (1, 1, 0.6), 6, 4), "hollow", to)
    part.add(*tube([(0, -0.072, 0.012), (0.002, 0, 0.012), (0, 0.084, 0.009)], 0.0046, 5), "bone", to)
    for k in range(6):
        y, long = -0.052 + 0.022 * k, 0.030 - 0.0032 * k
        part.add(*tube([(-long, y + 0.012, 0.007), (0, y, 0.013), (long, y + 0.012, 0.007)], 0.0036, 4), "bone", to)
    tail(part, to, "bone", 0.078)


def skeleton(part, to):
    """What is left of the ox: it lies as it lay, without all that could be eaten."""
    spine = [Vector((-0.300, 0.025, 0.030)), Vector((-0.220, 0.025, 0.170)), Vector((-0.080, 0.025, 0.200)), Vector((0.080, 0.025, 0.215)), Vector((0.190, 0.012, 0.205)), Vector((0.245, 0.0, 0.180))]
    part.add(*tube(spine, 0.011, 7), "bone", to)

    def on(t):
        k = min(int(t * (len(spine) - 1)), len(spine) - 2)
        return spine[k].lerp(spine[k + 1], t * (len(spine) - 1) - k)

    for k in range(17):
        p = on(0.10 + 0.83 * k / 16)
        part.add(*ball(0.0165, p, (0.62, 1, 1.15), 6, 4), "bone", to)
    for k in range(7):
        p = on(0.36 + 0.076 * k)
        big = 1 - 0.028 * (k - 3) ** 2
        for s in (-1, 1):
            line = [p, p + Vector((0, s * 0.060 * big, 0.004)), p + Vector((0.004, s * 0.094 * big, -0.055)), p + Vector((0.010, s * 0.092 * big, -0.62 * p.z)), Vector((p.x + 0.018, p.y + s * 0.066 * big, 0.010))]
            part.add(*tube(line, [0.0085, 0.0085, 0.0080, 0.0075, 0.0055], 6), "bone", to)
    for s in (-1, 1):
        part.add(*tube([(-0.205, 0.025, 0.150), (-0.215, 0.025 + s * 0.045, 0.120), (-0.236, 0.025 + s * 0.056, 0.012)], [0.012, 0.019, 0.012], 6), "bone", to)
    for a, b in (((-0.235, -0.070, 0.014), (-0.095, -0.098, 0.014)), ((0.075, -0.098, 0.014), (0.200, -0.060, 0.014)), ((-0.075, -0.066, 0.013), (0.040, -0.098, 0.013))):
        a, b = Vector(a), Vector(b)
        side = Vector((0, 0.010, 0))
        part.add(*tube([a, b], 0.0085, 6), "bone", to)
        for end in (a, b):
            for s in (-1, 1):
                part.add(*ball(0.0125, end + side * s, (1, 1, 1), 6, 4), "bone", to)
    # Its skull still looks at those who watch.
    skull = to @ Matrix.Translation((0.25, -0.030, 0.150)) @ Matrix.Rotation(math.radians(62), 4, "X")
    rows = [(-0.120, 0.024, 0.017), (-0.095, 0.029, 0.021), (-0.050, 0.027, 0.024), (-0.010, 0.044, 0.030), (0.030, 0.042, 0.033), (0.055, 0.026, 0.024)]
    loops = [[(w * math.cos(2 * math.pi * i / 12), y, h * math.sin(2 * math.pi * i / 12)) for i in range(12)] for y, w, h in rows]
    places, faces = rings(loops)
    part.add(places, [f[::-1] for f in faces], "bone", skull)
    for s in (-1, 1):
        part.add(*ball(0.0135, (s * 0.030, -0.004, 0.018), (1, 1.1, 0.8), 7, 5), "hollow", skull)
        part.add(*ball(0.0070, (s * 0.011, -0.106, 0.014), (0.8, 1.4, 0.8), 6, 4), "hollow", skull)
    horns(part, to @ Matrix.Translation((0.25, 0.004, 0.186)))


def cask(part, to, empty):
    high, r = 0.250, 0.098
    rows = [(r * 0.84, 0), (r * 0.96, high * 0.22), (r, high * 0.5), (r * 0.96, high * 0.78), (r * 0.84, high), (r * 0.76, high), (r * 0.74, high - 0.012)]
    part.add(*lathe(rows, 16), "walnut", to)
    for z in (0.12, 0.30, 0.70, 0.88):
        q = r * (0.90 + 0.10 * math.sin(math.pi * z)) + 0.0025
        part.add(*lathe([(q, high * z - 0.009), (q + 0.0015, high * z + 0.009)], 16, False, False), "iron", to)
    if empty:
        part.add(*lathe([(0.026, high - 0.0115), (0.0255, high - 0.0110)], 10), "hollow", to)
    else:
        part.add(*lathe([(0.021, high - 0.013), (0.018, high + 0.012)], 9), "pine", to)


def built(left):
    kit.fresh()
    still = Part("still")
    table(still)
    empty = left == "bones"
    platter(still, 0.80, 0.27, (0.010, 0.095), "silver")
    beast = Matrix.Translation((0.010, 0.090, TOP + 0.014))
    (skeleton if empty else ox)(still, beast)
    if not empty:
        # Onions and leaves round it.
        for i in range(15):
            a = 2 * math.pi * (i + 0.5) / 15
            x, y = 0.010 + 0.350 * math.cos(a), 0.095 + 0.112 * math.sin(a)
            still.add(*ball(0.018, (x, y, TOP + 0.030), (1.25, 1.0, 0.8), 6, 4), "leaf" if i % 3 else "enamel-cream")
    for i in range(8):
        lies = Matrix.Translation(((i - 3.5) * 0.146 - 0.012, -0.132, TOP + 0.005)) @ Matrix.Rotation(math.radians(44 if i % 2 else 38), 4, "Z") @ Matrix.Scale(1.08, 4)
        (fishbone if empty else fish)(still, lies)
    if empty:
        # One on its side, its hole to those who watch; one behind it; one that has rolled away from both.
        flat = Matrix.Rotation(math.radians(90), 4, "X")
        cask(still, Matrix.Translation((-0.33, 0.06, 0.100)) @ Matrix.Rotation(math.radians(16), 4, "Z") @ flat, True)
        cask(still, Matrix.Translation((-0.04, 0.10, 0.100)) @ Matrix.Rotation(math.radians(-24), 4, "Z") @ flat, True)
        cask(still, Matrix.Translation((0.25, 0.02, 0.100)) @ Matrix.Rotation(math.radians(78), 4, "Z") @ flat, True)
    else:
        for x, y in ((-0.27, -0.02), (0, 0.02), (0.27, -0.02)):
            cask(still, Matrix.Translation((x, y, 0)), False)
    objects = [still.built(42)]
    kit.opened(objects, far=0.08)
    kit.told(f"feast-{left}", objects, f"feast-{left}")
