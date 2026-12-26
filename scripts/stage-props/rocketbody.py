"""The lower stage of a small rocket that lies on its cradle, for the hold of an aeroplane: its skin as it should be
(`skin-0`), and pressed in deeper and deeper by the air round it like an empty can (`skin-1` to `skin-3`), and somebody's
legs out of its open end (`legs`), of which src/props/modelled/launches.ts shows what is to be seen; the cap of a pipe
that whoever has crept in there has before them (`cap`); and the same stage taken apart under two palms (`apart`). It lies behind
its mark, not before it: so it stands clear of the wall when it is put before one, and looks the same from both sides."""
import math

from mathutils import Matrix, Vector

import kit
from kit import Part, ball, block, curve, lathe, tube

R, MID = 0.84, 1.10  # How thick it is, and how high its middle lies.
BACK = 1.38
END = 2.50
AXIS = Matrix.Translation((0, BACK, MID)) @ Matrix.Rotation(math.pi / 2, 4, "Y")  # Its length, from -x to +x.


def wave(k):
    return math.sin(k * 78.233 + 4.1) * 0.5 + 0.5


def shell(part, a, b, to, of="enamel-white", dents=0.0, n=30, rows=None):
    """A piece of its skin from `a` to `b`, along it; `dents`: how deep the air has pressed it in."""
    rows = rows or max(2, int((b - a) / (0.17 if dents else 1.2)) + 1)
    places, faces = [], []
    for i in range(rows):
        x = a + (b - a) * i / (rows - 1)
        for k in range(n):
            t = 2 * math.pi * k / n
            r = R
            if dents:
                # Hollows in rows, each row turned against the one before, as a can is pressed in by a hand.
                far = math.sin(math.pi * i / (rows - 1)) ** 0.5
                row = (x - a) / 0.72
                hollow = max(0.0, math.cos(4 * t + math.pi * math.floor(row) + 0.5 * wave(math.floor(row)))) ** 0.7
                r -= dents * far * hollow * math.sin(math.pi * (row % 1.0)) ** 0.6 * (0.75 + 0.5 * wave(math.floor(row) * 3 + k // 7))
            places.append((r * math.cos(t), r * math.sin(t), x))
    for i in range(rows - 1):
        for k in range(n):
            m = (k + 1) % n
            faces.append((i * n + k, i * n + m, (i + 1) * n + m, (i + 1) * n + k))
    part.add(places, faces, of, to)


def engine(part, to):
    """Its engine, that looks along -z of `to`."""
    part.add(*lathe([(0.40, -0.72), (0.37, -0.62), (0.26, -0.34), (0.13, -0.12), (0.17, -0.04), (0.17, 0.10)], 18, False, True), "iron", to)
    part.add(*lathe([(0.36, -0.70), (0.24, -0.34), (0.05, -0.16)], 14, False, True), "hollow", to)
    for k in range(5):
        t = 2 * math.pi * k / 5
        part.add(*tube(curve([to @ Vector((0.16 * math.cos(t), 0.16 * math.sin(t), 0.06)), to @ Vector((0.33 * math.cos(t), 0.33 * math.sin(t), -0.10)), to @ Vector((0.27 * math.cos(t), 0.27 * math.sin(t), -0.34))], 3), 0.022, 5), "copper")


def cradle(part, xs):
    for x in xs:
        for s in (-1, 1):
            part.add(*block((0.14, 0.12, MID - 0.30), (x, BACK + s * 0.62, (MID - 0.30) / 2 + 0.10), 0.010), "paint")
            part.add(*lathe([(0.10, -0.035), (0.10, 0.035)], 12, True, True), "rubber", Matrix.Translation((x, BACK + s * 0.62, 0.10)) @ Matrix.Rotation(math.pi / 2, 4, "X"))
        part.add(*block((0.14, 1.36, 0.12), (x, BACK, 0.26), 0.010), "paint")
        # What it lies in, and the strap over it.
        low = [Vector((x, BACK + (R + 0.035) * math.sin(t), MID - (R + 0.035) * math.cos(t))) for t in [math.radians(-62 + 124 * i / 8) for i in range(9)]]
        part.add(*tube(low, 0.050, 6), "paint")
        over = [Vector((x, BACK + (R + 0.016) * math.sin(t), MID + (R + 0.016) * math.cos(t))) for t in [math.radians(-118 + 236 * i / 16) for i in range(17)]]
        part.add(*tube(over, 0.020, 5), "strap")
    for s in (-1, 1):
        part.add(*block((xs[-1] - xs[0], 0.10, 0.10), ((xs[0] + xs[-1]) / 2, BACK + s * 0.62, 0.30), 0.010), "paint")


def hoops(part, xs, to=AXIS):
    for x in xs:
        part.add(*lathe([(R + 0.012, x - 0.030), (R + 0.012, x + 0.030)], 30, True, True), "enamel-shade", to)


def open_end(part, to=AXIS, a=END - 0.62):
    """Where the upper stage would sit: black, and open, so that one can creep in."""
    part.add(*lathe([(R + 0.004, a), (R + 0.004, END)], 30, False, False), "ink", to)
    part.add(*lathe([(R - 0.03, END), (R - 0.03, a + 0.06)], 30, False, False), "hollow", to)
    part.add(*lathe([(R + 0.004, END), (R - 0.03, END)], 30, False, False), "steel", to)
    part.add(*lathe([(R - 0.03, a + 0.06), (0.52, a + 0.16), (0.02, a + 0.26)], 24, False, True), "hollow", to)


def legs(part):
    """Of somebody who is in it up to the belt: jeans, and white shoes with their toes down."""
    for s, bend, out in ((-1, 0.10, 0.02), (1, -0.02, 0.16)):
        hip, knee = Vector((END - 0.50, BACK + s * 0.13, 0.62)), Vector((END + 0.02, BACK + s * 0.17, 0.52 + bend))
        foot = Vector((END + 0.40, BACK + s * (0.17 + out), 0.56 + bend * 2.6))
        part.add(*tube(curve([hip, knee, foot], 4), [0.115, 0.110, 0.104, 0.098, 0.092, 0.086, 0.080, 0.074, 0.070][: len(curve([hip, knee, foot], 4))], 10), "denim")
        way = (foot - knee).normalized()
        part.add(*ball(0.075, foot + way * 0.06 - Vector((0, 0, 0.055)), (0.95, 0.72, 1.75), 10, 6), "enamel-white")
        part.add(*block((0.030, 0.095, 0.26), foot + way * 0.135 - Vector((0, 0, 0.06)), 0.012), "enamel-shade")


def palm(part, x, y, high, lean):
    foot, top = Vector((x, y, 0.006)), Vector((x + lean, y, high))
    part.add(*tube(curve([foot, foot + Vector((lean * 0.25, 0, high * 0.55)), top], 4), 0.095, 7), "pine")
    for i in range(8):
        a = 2 * math.pi * i / 8 + 0.3
        way = Vector((math.cos(a), math.sin(a), 0))
        side = Vector((-math.sin(a), math.cos(a), 0))
        line = [top, top + way * 0.55 + Vector((0, 0, 0.26)), top + way * 1.05 + Vector((0, 0, 0.10)), top + way * 1.42 - Vector((0, 0, 0.42))]
        wide = [0.03, 0.17, 0.15, 0.01]
        places, faces = [], []
        for p, w in zip(line, wide):
            places += [p - side * w - Vector((0, 0, w * 0.55)), p, p + side * w - Vector((0, 0, w * 0.55))]
        for k in range(3):
            for m in (0, 1):
                q = (k * 3 + m, k * 3 + m + 1, k * 3 + m + 4, k * 3 + m + 3)
                faces += [q, tuple(reversed([v + 12 for v in q]))]
        places += [Vector(p) - Vector((0, 0, 0.012)) for p in places]
        part.add(places, faces, "leaf")
    for i in range(3):
        a = 2.1 * i
        part.add(*ball(0.10, top + Vector((0.13 * math.cos(a), 0.13 * math.sin(a), -0.10)), (1, 1, 1.15), 7, 5), "walnut")


def started():
    kit.fresh()
    kit.STUFFS.update({"denim": ((0.36, 0.45, 0.58), 0.0), "paint": ((0.70, 0.60, 0.36), 0.0), "enamel-white": ((0.88, 0.87, 0.83), 0.0)})


def kept(still, name):
    objects = [still.built(38)]
    kit.opened(objects, far=0.22, least=0.70)
    kit.told(name, objects, name)


def built():
    started()
    still, legged = Part("still"), Part("legs")
    skins = [Part(f"skin-{i}") for i in range(4)]
    cradle(still, (-1.55, 1.30))
    shell(still, -END + 0.02, -1.62, AXIS, rows=2)
    shell(still, 1.18, END - 0.62, AXIS, rows=2)
    shell(skins[0], -1.62, 1.18, AXIS, rows=2)
    for skin, deep in zip(skins[1:], (0.16, 0.30, 0.46)):
        shell(skin, -1.62, 1.18, AXIS, dents=deep, n=40, rows=21)
    hoops(still, (-END + 0.06, 1.24, END - 0.62))
    still.add(*lathe([(R, -END + 0.02), (0.30, -END - 0.02), (0.02, -END - 0.02)], 30, False, False), "enamel-shade", AXIS)
    engine(still, Matrix.Translation((-END - 0.06, BACK, MID)) @ Matrix.Rotation(math.pi / 2, 4, "Y") @ Matrix.Scale(0.8, 4))
    open_end(still)
    legs(legged)
    objects = [it.built(38) for it in (still, *skins, legged)]
    kit.opened(objects, far=0.22, least=0.70)
    kit.told("rocketbody", objects, "rocketbody")


class cap:
    """What is on the end of its tank in there: the pipe by which air gets in, shut by a cap with nuts round it. It is as
    low as whoever has crept in has it before them, and looks the same from both sides."""

    @staticmethod
    def built():
        started()
        still = Part("still")
        still.add(*block((1.05, 0.46, 0.05), (0, 0, 0.025), 0.012), "enamel-shade")
        for x in (-0.46, -0.23, 0.23, 0.46):
            for y in (-0.18, 0.18):
                still.add(*lathe([(0.020, 0.045), (0.020, 0.075)], 6, False, True), "steel", Matrix.Translation((x, y, 0)))
        still.add(*tube(curve([Vector((-0.44, 0, 0.05)), Vector((-0.44, 0, 0.30)), Vector((-0.26, 0, 0.42)), Vector((-0.10, 0, 0.42))], 4), 0.050, 10), "steel")
        still.add(*tube(curve([Vector((0.40, 0.10, 0.05)), Vector((0.38, 0.10, 0.26)), Vector((0.24, 0.04, 0.34)), Vector((0.22, 0, 0.05))], 4), 0.022, 7), "copper")
        still.add(*tube(curve([Vector((0.46, -0.10, 0.05)), Vector((0.44, -0.10, 0.36)), Vector((0.30, -0.06, 0.20)), Vector((0.30, -0.08, 0.05))], 4), 0.018, 7), "copper")
        still.add(*tube([(0.0, 0, 0.05), (0.0, 0, 0.36)], 0.030, 8), "iron")
        shut = Matrix.Translation((0, 0, 0.42)) @ Matrix.Rotation(math.pi / 2, 4, "Y")
        still.add(*lathe([(0.115, -0.105), (0.115, -0.060)], 18, True, True), "steel", shut)
        still.add(*lathe([(0.115, -0.050), (0.115, -0.010), (0.060, 0.020), (0.060, 0.050)], 18, True, True), "enamel-rust", shut)
        for k in range(6):
            t = 2 * math.pi * k / 6 + 0.3
            still.add(*lathe([(0.020, -0.125), (0.020, 0.012)], 6, True, True), "iron", shut @ Matrix.Translation((0.086 * math.cos(t), 0.086 * math.sin(t), 0)))
        objects = [still.built(38)]
        kit.opened(objects, far=0.12, least=0.66)
        kit.told("tankcap", objects, "tankcap")


class apart:
    """What stands on the island while it is put together anew."""

    @staticmethod
    def built():
        started()
        still = Part("still")
        # Taken apart: what was in it, its skin in rings, its engine on a stand, and its small parts in a row.
        cradle(still, (-1.75, -0.55))
        apart = AXIS @ Matrix.Translation((0, 0, -0.10))
        shell(still, -2.30, 0.10, apart, rows=3)
        hoops(still, (-2.26, 0.06), apart)
        still.add(*lathe([(R, -2.30), (0.02, -2.42)], 30, False, False), "enamel-shade", apart)
        still.add(*lathe([(R - 0.05, 0.02), (0.60, 0.26), (0.32, 0.38), (0.02, 0.42)], 24, False, False), "steel", apart)
        # The black ring stands on the sand by itself, with a plate against it.
        ring = Matrix.Translation((1.35, BACK + 0.25, 0))
        still.add(*lathe([(R, 0.0), (R, 0.66)], 30, False, False), "ink", ring)
        still.add(*lathe([(R - 0.03, 0.66), (R - 0.03, 0.02)], 30, False, False), "hollow", ring)
        still.add(*lathe([(R, 0.66), (R - 0.03, 0.66)], 30, False, False), "steel", ring)
        still.add(*block((0.95, 0.03, 0.72), Matrix.Translation((2.18, BACK - 0.44, 0.362)) @ Vector((0, 0, 0)), 0.008), "enamel-white")
        up = Matrix.Translation((2.62, BACK - 0.05, 0.96))
        engine(still, up)
        for k in range(3):
            t = 2 * math.pi * k / 3 + 0.4
            still.add(*tube([up @ Vector((0.15 * math.cos(t), 0.15 * math.sin(t), 0.06)), Vector((2.62 + 0.46 * math.cos(t), BACK - 0.05 + 0.46 * math.sin(t), 0.026))], 0.024, 6), "paint")
        for i in range(5):
            x = 0.36 + 0.24 * i
            still.add(*lathe([(0.085, 0), (0.085, 0.055)], 6, True, True), ("steel", "copper", "iron")[i % 3], Matrix.Translation((x, BACK - 0.86 + 0.10 * wave(i), 0.0)))
        palm(still, -2.35, BACK + 1.15, 3.35, -0.45)
        palm(still, 2.05, BACK + 1.35, 2.75, 0.40)
        kept(still, "rocketapart")
