"""A skull with a letter rolled up in one of its eyes. It is thought out as a solid that has no faces yet (how far each
place is from its surface), and drawn from that."""
import math

import bpy
import numpy as np
import openvdb

import kit
from kit import Part, tube

CELL = 0.12  # Centimetres, as all is here until it is drawn.
LOW, HIGH = np.array([-8.4, -10.2, -0.6]), np.array([8.4, 11.4, 21.6])


def solid():
    axes = [np.arange(LOW[k], HIGH[k], CELL, dtype=np.float32) for k in range(3)]
    x, y, z = np.meshgrid(*axes, indexing="ij")
    side = np.abs(x)

    def egg(at, r, u=side):
        d = np.sqrt(((u - at[0]) / r[0]) ** 2 + ((y - at[1]) / r[1]) ** 2 + ((z - at[2]) / r[2]) ** 2)
        return (d - 1) * min(r)

    def rod(a, b, ra, rb=None):
        a, b = np.array(a, np.float32), np.array(b, np.float32)
        way = b - a
        t = np.clip(((side - a[0]) * way[0] + (y - a[1]) * way[1] + (z - a[2]) * way[2]) / (way @ way), 0, 1)
        far = np.sqrt((side - a[0] - t * way[0]) ** 2 + (y - a[1] - t * way[1]) ** 2 + (z - a[2] - t * way[2]) ** 2)
        return far - (ra + ((rb if rb is not None else ra) - ra) * t)

    def both(a, b, k):
        h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
        return b + (a - b) * h - k * h * (1 - h)

    def without(a, b, k):
        return -both(-a, b, k)

    # The brain's case, the brows, the cheeks, and the jaw that holds the upper teeth.
    whole = egg((0, 2.0, 14.2), (7.1, 8.9, 6.9))
    whole = both(whole, egg((0, 7.2, 12.4), (5.4, 4.0, 4.6)), 2.0)
    whole = both(whole, egg((2.6, -5.4, 12.4), (3.4, 1.9, 1.25)), 1.4)
    whole = both(whole, egg((0, -3.8, 8.4), (3.9, 3.6, 3.9)), 1.6)
    whole = both(whole, egg((4.6, -4.6, 8.8), (1.9, 2.1, 1.35)), 1.2)
    whole = both(whole, rod((5.6, -3.6, 8.9), (6.7, 1.4, 9.3), 0.62, 0.55), 0.7)
    whole = both(whole, egg((0, -4.9, 5.9), (3.35, 2.9, 1.5)), 1.0)
    whole = both(whole, egg((5.9, 3.4, 7.6), (1.1, 1.4, 2.2)), 1.2)
    before = whole.copy()
    whole = without(whole, egg((7.9, -2.6, 12.4), (1.7, 3.2, 2.9)), 1.4)
    # The eyes: wider than high, and falling away to the outside.
    tilt = (z - 10.7) + 0.16 * (side - 3.0)
    eye = (np.sqrt(((side - 3.05) / 2.15) ** 2 + ((y + 8.2) / 4.2) ** 2 + (tilt / 1.85) ** 2) - 1) * 1.85
    whole = without(whole, eye, 0.35)
    nose = np.minimum(egg((0.62, -8.4, 7.5), (0.72, 2.8, 1.0)), egg((0, -8.4, 8.5), (0.62, 2.6, 1.35)))
    whole = without(whole, nose, 0.22)
    whole = without(whole, egg((4.3, -1.6, 5.7), (1.5, 3.2, 2.2)), 0.8)
    whole = without(whole, egg((0, 1.4, 5.2), (3.4, 4.2, 3.2)), 0.8)
    # The lower jaw hangs a little open.
    jaw = rod((5.7, 0.7, 8.0), (5.3, -0.6, 3.2), 0.85, 0.95)
    jaw = both(jaw, rod((5.3, -0.6, 3.2), (3.3, -5.8, 1.9), 0.95, 0.9), 0.8)
    jaw = both(jaw, rod((3.3, -5.8, 1.9), (0, -7.4, 1.5), 0.9, 1.0), 0.8)
    jaw = both(jaw, egg((0.9, -7.5, 1.1), (1.3, 0.9, 0.85)), 0.6)
    whole = np.minimum(whole, jaw)
    before = np.minimum(before, jaw)
    for i in range(6):
        a = math.radians(9 + 15.5 * i)
        across, deep = 2.95 * math.sin(a), -4.35 - 3.0 * math.cos(a)
        size = 0.50 if i < 1 else 0.44
        whole = np.minimum(whole, egg((across, deep, 4.35), (size, 0.42, 1.05)))
        whole = np.minimum(whole, egg((across * 0.95, deep + 0.25, 2.95), (0.42, 0.40, 0.98)))
    return whole.astype(np.float32), before.astype(np.float32)


def drawn(part):
    whole, before = solid()
    grid = openvdb.FloatGrid()
    grid.background = 3 * CELL
    grid.copyFromArray(np.clip(whole / CELL, -3, 3), tolerance=0.0)
    places, triangles, quads = grid.convertToPolygons(isovalue=0.0, adaptivity=0.0)
    mesh = bpy.data.meshes.new("raw")
    mesh.from_pydata(places.tolist(), [], quads.tolist() + triangles.tolist())
    raw = bpy.data.objects.new("raw", mesh)
    bpy.context.scene.collection.objects.link(raw)
    less = raw.modifiers.new("less", "DECIMATE")
    less.ratio = 5200 / (2 * len(quads) + len(triangles))
    less.use_symmetry = False
    seen = raw.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
    at = [tuple((LOW[k] + v.co[k] * CELL) for k in range(3)) for v in seen.vertices]

    def told(p):
        """What a place is: a tooth, the dark in an eye or the nose, or bone."""
        i = tuple(int(np.clip((p[k] - LOW[k]) / CELL, 0, whole.shape[k] - 1)) for k in range(3))
        return before[i]

    faces = {"bone": [], "teeth": [], "hollow": []}
    for face in seen.polygons:
        middle = [sum(at[i][k] for i in face.vertices) / len(face.vertices) for k in range(3)]
        x, y, z = middle
        a = (x / 2.95) ** 2 + ((y + 4.35) / 3.0) ** 2
        # (Faces as the grid gives them look inward.)
        ids = tuple(face.vertices)
        if 2.1 < z < 5.1 and y < -3.6 and 0.72 < a < 1.6 and abs(x) < 3.5:
            faces["teeth"].append(ids)
        elif told(middle) < -0.75 and y < -2.0 and 6.2 < z < 13.0:
            faces["hollow"].append(ids)
        else:
            faces["bone"].append(ids)
    metres = [(x / 100, y / 100, (z - 0.15) / 100) for x, y, z in at]
    # (Whichever way round they come: the outside is where the solid ends.)
    flat = sum(((np.array(metres[f[1]]) - np.array(metres[f[0]])).dot(np.cross(np.array(metres[f[1]]), np.array(metres[f[2]]))) * 0 for f in faces["bone"][:1]))
    volume = 0.0
    for ids in (f for some in faces.values() for f in some):
        a, b, c = (np.array(metres[i]) for i in ids[:3])
        volume += float(np.dot(a, np.cross(b, c))) + flat
    turn = -1 if volume < 0 else 1
    part.add(metres, [f[::turn] for f in faces["bone"]], "bone")
    first = len(part.places) - len(metres)
    for name in ("teeth", "hollow"):
        for ids in faces[name]:
            part.faces.append([first + i for i in ids[::turn]])
            part.stuffs.append(name)
    bpy.data.objects.remove(raw)


def letter(part):
    """Rolled up, with a ribbon round it: it stands out of the eye on the side of -x."""
    from mathutils import Matrix

    long, r = 0.060, 0.0115
    to = Matrix.Translation((-0.031, -0.058, 0.107)) @ Matrix.Rotation(math.radians(-14), 4, "Z") @ Matrix.Rotation(math.radians(76), 4, "X")
    n, turns = 40, 2.2
    outer = [((r - 0.0028 * (1 - i / n) * turns) * math.cos(2 * math.pi * turns * i / n), (r - 0.0028 * (1 - i / n) * turns) * math.sin(2 * math.pi * turns * i / n)) for i in range(n + 1)]
    for s in (1, -1):
        places = [(x - (0.0006 * x / r if s < 0 else 0), y - (0.0006 * y / r if s < 0 else 0), z) for z in (0, long) for x, y in outer]
        faces = [(i, i + 1, n + 2 + i, n + 1 + i)[::s] for i in range(n)]
        part.add(places, faces, "paper", to)
    band = [(1.06 * r * math.cos(2 * math.pi * i / 14), 1.06 * r * math.sin(2 * math.pi * i / 14), long * 0.66) for i in range(14)]
    part.add(*tube(band, 0.0018, 6, True), "ribbon", to)
    for s in (-1, 1):
        bow = [(s * 0.004 * i, r * 1.1 + 0.004 * math.sin(i * 0.8), long * 0.66 + s * 0.0022 * i) for i in range(6)]
        part.add(*tube(bow, 0.0016, 5), "ribbon", to)


def built():
    kit.fresh()
    still = Part("still")
    drawn(still)
    letter(still)
    objects = [still.built(70)]
    kit.opened(objects, far=0.05, least=0.42)
    kit.told("skull", objects, "skull")
