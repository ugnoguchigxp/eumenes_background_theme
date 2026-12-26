"""What is told of a small rocket by what lies on a table or on the ground: what was left of the first (`wreck`), the pipe
whose nut had cracked and one with a new nut (`fuelpipe`), and a tank that one sees into (`slosh`), whose fuel swings from
side to side and has all of it swing, unless there are plates in it (src/props/modelled/launches.ts)."""
import math

from mathutils import Matrix, Vector

import kit
from kit import Part, ball, block, curve, lathe, tube


def wave(k):
    return math.sin(k * 78.233 + 4.1) * 0.5 + 0.5


def torn(part, to, r, long, wide, of, seed):
    """A piece of its skin: part of a roll, with an edge that has been torn."""
    rows, n = 6, 9
    places, faces = [], []
    for side in (0, 1):
        for i in range(rows):
            for k in range(n):
                t = math.radians(wide) * (k / (n - 1) - 0.5)
                edge = 1 if i in (0, rows - 1) or k in (0, n - 1) else 0
                x = long * (i / (rows - 1) - 0.5) + edge * (wave(seed + i * 7 + k * 3) - 0.5) * long * 0.26
                bent = r * (1 - 0.10 * wave(seed + k + i * 2)) - side * 0.025
                places.append((x, bent * math.sin(t), bent * math.cos(t) - r))
    for i in range(rows - 1):
        for k in range(n - 1):
            q = (i * n + k, i * n + k + 1, (i + 1) * n + k + 1, (i + 1) * n + k)
            faces += [tuple(reversed(q)), tuple(v + rows * n for v in q)]
    ring = [k for k in range(n)] + [i * n + n - 1 for i in range(1, rows)] + [(rows - 1) * n + k for k in range(n - 2, -1, -1)] + [i * n for i in range(rows - 2, 0, -1)]
    for a, b in zip(ring, ring[1:] + ring[:1]):
        faces.append((a, b, b + rows * n, a + rows * n))
    part.add(places, faces, of, to)


def laid(x, y, z, lean=0, turn=0, roll=0):
    return Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.radians(turn), 4, "Z") @ Matrix.Rotation(math.radians(lean), 4, "Y") @ Matrix.Rotation(math.radians(roll), 4, "X")


def wreck():
    still = Part("still")
    # Its engine, on its side and half in the sand.
    eng = laid(-0.75, -0.10, 0.36, 68, 24)
    still.add(*lathe([(0.52, -0.86), (0.47, -0.70), (0.31, -0.36), (0.15, -0.12), (0.20, -0.02), (0.20, 0.22), (0.10, 0.34)], 20, False, True), "iron", eng)
    still.add(*lathe([(0.47, -0.83), (0.29, -0.36), (0.05, -0.16)], 16, False, True), "hollow", eng)
    for k in range(5):
        t = 2 * math.pi * k / 5
        way = Vector((math.cos(t), math.sin(t), 0))
        still.add(*tube(curve([eng @ (way * 0.18 + Vector((0, 0, 0.10))), eng @ (way * 0.40 + Vector((0, 0, -0.06))), eng @ (way * 0.36 + Vector((0, 0, -0.34 - 0.2 * wave(k))))], 3), 0.026, 5), "copper")
    torn(still, laid(0.75, 0.35, 0.72, -28, -18), 0.84, 1.9, 95, "enamel-white", 3)
    torn(still, laid(1.75, -0.45, 0.33, 10, 38, 12), 0.84, 1.1, 64, "enamel-white", 17)
    torn(still, laid(-1.95, 0.15, 0.36, 8, -30, -10), 0.84, 1.25, 72, "enamel-white", 31)
    torn(still, laid(0.15, -0.95, 0.20, 0, 12, 0), 0.84, 0.85, 50, "soot", 45)
    torn(still, laid(-0.45, 0.85, 0.58, -40, 160, 8), 0.84, 1.15, 80, "soot", 59)
    # Half of the black ring.
    n, r = 13, 0.84
    ring = laid(1.75, 0.65, 0.34, 0, 200, -34)
    places, faces = [], []
    for high in (-0.32, 0.32):
        for q in (r, r - 0.04):
            for i in range(n):
                t = math.pi * 1.1 * i / (n - 1)
                places.append((q * math.cos(t), q * math.sin(t), high + 0.10 * (wave(i * 5) - 0.5)))
    for i in range(n - 1):
        faces += [(i, i + 1, 2 * n + i + 1, 2 * n + i), (n + i + 1, n + i, 3 * n + i, 3 * n + i + 1), (2 * n + i, 2 * n + i + 1, 3 * n + i + 1, 3 * n + i), (i + 1, i, n + i, n + i + 1)]
    still.add(places, faces, "ink", ring)
    for i in range(9):
        x, y = -2.2 + 4.5 * wave(i * 3 + 1), -1.05 + 1.0 * wave(i * 7 + 2)
        still.add(*block((0.14 + 0.16 * wave(i), 0.05 + 0.10 * wave(i + 4), 0.035), (0, 0, 0)), ("steel", "soot", "enamel-white")[i % 3], laid(x, y, 0.05, 16 * wave(i) - 8, 170 * wave(i * 2)))
    for i in range(3):
        x = -1.4 + 1.5 * i
        still.add(*tube(curve([Vector((x, -0.75, 0.04)), Vector((x + 0.25, -0.62, 0.22)), Vector((x + 0.52, -0.80, 0.05))], 3), 0.022, 5), "copper")
    return still


def pipe(cracked):
    """Of a hand's length and a half: two pipes that a nut holds together."""
    still = Part("still")
    up = 0.055
    along = Matrix.Translation((0, 0, up)) @ Matrix.Rotation(math.pi / 2, 4, "Y")
    metal, nut = "steel", "dull" if cracked else "bright"
    still.add(*lathe([(0.020, -0.18), (0.020, -0.055), (0.030, -0.045), (0.030, -0.030)], 16, True, False), metal, along)
    still.add(*lathe([(0.030, 0.040), (0.030, 0.052), (0.020, 0.062), (0.020, 0.18)], 16, False, True), metal, along)
    if not cracked:
        still.add(*lathe([(0.044, -0.036), (0.050, -0.030), (0.050, 0.030), (0.044, 0.036)], 6, True, True), nut, along)
    else:
        # Six sides, and through the one that is seen a gap that gets wider.
        still.add(*lathe([(0.044, -0.036), (0.050, -0.030), (0.050, 0.030), (0.044, 0.036)], 6, True, True), nut, along)
        way = [(-0.034, 0.004), (-0.022, -0.006), (-0.012, 0.003), (0.000, -0.005), (0.012, 0.006), (0.022, -0.002), (0.034, 0.008)]
        # (From before and a little from above: that is where it is looked at from.)
        for turn in (0, 60):
            rim = [(x, z + 0.0050 * (0.6 + 0.4 * i / 6)) for i, (x, z) in enumerate(way)] + [(x, z - 0.0050 * (0.3 + 0.7 * i / 6)) for i, (x, z) in reversed(list(enumerate(way)))]
            to = Matrix.Translation((0, 0, up)) @ Matrix.Rotation(math.radians(-turn), 4, "X") @ Matrix.Translation((0, -0.0462, 0))
            still.add([(x, 0, z) for x, z in rim], [tuple(reversed((i, i + 1, 12 - i, 13 - i))) for i in range(6)], "hollow", to)
        for i in range(16):
            t = math.radians(150 * wave(i * 3) - 165)
            x = -0.040 + 0.085 * wave(i * 5 + 1)
            still.add(*ball(0.0042 + 0.0035 * wave(i), (x, 0.046 * math.cos(t) * (1 if i % 2 else -1), up + 0.046 * math.sin(-t)), (1.4, 1.0, 0.7), 6, 4), ("enamel-white", "rust")[i % 2])
    for x in (-0.12, 0.12):
        still.add(*block((0.030, 0.070, 0.036), (x, 0, 0.018), 0.004), "walnut")
    return still


def slosh():
    """Cut open before: a wall behind, a floor, and what is in it as high as its middle. It hangs on a stand."""
    still, tank, fluid, left, right, plates = (Part(it) for it in ("still", "tank", "fluid", "left", "right", "plates"))
    w, d, low, high, mid = 0.30, 0.20, 0.98, 1.78, 1.34
    still.add(*block((1.05, 0.56, 0.05), (0, 0.02, 0.025), 0.012), "iron")
    for s in (-1, 1):
        still.add(*block((0.05, 0.07, 1.46), (s * 0.48, 0.05, 0.76), 0.008), "iron")
        still.add(*tube([(s * 0.48, 0.05, 1.42), (s * 0.33, 0.05, 1.42)], 0.018, 8), "steel")
    # The half of it that is away from whoever looks in: round behind.
    n = 14
    for r, inner in ((w + 0.012, False), (w, True)):
        rows = []
        for z in (low, high):
            rows.append([(r * math.cos(math.pi * i / n), r * 0.75 * math.sin(math.pi * i / n), z) for i in range(n + 1)])
        places = [p for row in rows for p in row]
        faces = [(i, i + 1, n + 1 + i + 1, n + 1 + i) for i in range(n)]
        tank.add(places, [tuple(reversed(f)) for f in faces] if inner else faces, "enamel-shade" if inner else "enamel-white")
    for s in (-1, 1):
        tank.add(*block((0.014, 0.022, high - low), (s * (w + 0.006), -0.004, (low + high) / 2)), "enamel-white")
    half = [(w * 1.03 * math.cos(math.pi * i / n), w * 0.78 * math.sin(math.pi * i / n)) for i in range(n + 1)]
    for a, b in ((low - 0.03, low), (high, high + 0.03)):
        places = [(x, y - (0.012 if 0 < i < n else 0.016), z) for z in (a, b) for i, (x, y) in enumerate(half)]
        m = n + 1
        tank.add(places, [tuple(reversed(range(m))), tuple(range(m, 2 * m)), *[(i, i + 1, m + i + 1, m + i) for i in range(n)], (n, 0, m, m + n)], "enamel-white")
    tank.add(*lathe([(0.012, high + 0.30), (0.10, high + 0.22), (0.22, high + 0.10), (0.285, high + 0.03)][::-1], 18, True, True), "enamel-white", Matrix.Scale(0.75, 4, (0, 1, 0)))
    tank.add(*lathe([(0.10, low - 0.20), (0.06, low - 0.11), (0.045, low - 0.03)], 14, True, False), "iron", Matrix.Translation((0, 0.08, 0)))
    # What is in it: as wide as there is room, up to a level, and over that a wedge on this side or that.
    q = w - 0.006
    body = [(q * math.cos(math.pi * i / n), q * 0.73 * math.sin(math.pi * i / n) - 0.008) for i in range(n + 1)]
    m = n + 1
    fluid.add([(x, y, z) for z in (low + 0.002, mid) for x, y in body], [tuple(reversed(range(m))), tuple(range(m, 2 * m)), *[(i, i + 1, m + i + 1, m + i) for i in range(n)], (n, 0, m, m + n)], "fuel")
    for part, s in ((left, -1), (right, 1)):
        rise = 0.30
        places = [(x, y, mid) for x, y in body] + [(x, y, mid + 0.001 + rise * (s * x + q) / (2 * q)) for x, y in body]
        part.add(places, [tuple(range(m, 2 * m)), *[(i, i + 1, m + i + 1, m + i) for i in range(n)], (n, 0, m, m + n)], "fuel")
    for k, z in enumerate((1.12, 1.27, 1.42)):
        for s in (-1, 1):
            plates.add(*block((0.125, 0.15, 0.030), (s * (w - 0.060), 0.035, z), 0.004), "iron")
    return [still, tank, fluid, left, right, plates]


def built(name):
    kit.fresh()
    kit.STUFFS.update({"soot": ((0.36, 0.34, 0.33), 0.0), "dull": ((0.62, 0.61, 0.57), 0.3), "bright": ((0.80, 0.81, 0.82), 1.0), "rust": ((0.60, 0.40, 0.28), 0.0), "fuel": ((0.74, 0.56, 0.34), 0.0), "enamel-white": ((0.88, 0.87, 0.83), 0.0)})
    if name == "wreck":
        parts, far = [wreck()], 0.20
    elif name == "slosh":
        parts, far = slosh(), 0.10
    else:
        parts, far = [pipe(name == "fuelpipe-cracked")], 0.03
    objects = [it.built(38) for it in parts]
    low = min(v.co.z for it in objects for v in it.data.vertices)
    for it in objects:
        for v in it.data.vertices:
            v.co.z -= low
    kit.opened(objects, far=far, least=0.70, off=0.0006 if far < 0.05 else 0.0012)
    kit.told(name, objects, name)
