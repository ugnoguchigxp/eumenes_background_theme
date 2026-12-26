"""A large airliner with four engines and an upper deck, unpainted: ./jetliner.py puts it over its runway.

All numbers here are inches, as its maker's drawings have them: `s` from the nose back, `y` from its middle out, `z` up from
the ground it stands on. They are measured from the drawings that Boeing gives to airports (747-400, D6-58326-1 Rev F and
its three views in CAD), whose outline is good to six inches. No airline's colours are on it: what is to be painted has a
stuff of its own (`paint-…`), and the body and the fin have a place on a picture (src/props/modelled/livery.ts)."""
import math
from bisect import bisect_right

from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

from kit import lathe, rings, tube

LONG, TALL = 2702, 759
METRE = 0.0254
# What of it the pictures of the body and of the fin show: from s, to s, from z, to z. livery.ts has the same.
BODY = (0, 2704, 70, 400)
FIN = (2040, 2790, 330, 762)


def along(table):
    """A number that is told at some places, and goes evenly from each to the next."""
    at = [p[0] for p in table]

    def told(x):
        i = min(max(bisect_right(at, x) - 1, 0), len(at) - 2)
        t = min(1, max(0, (x - at[i]) / (at[i + 1] - at[i])))
        return table[i][1] + (table[i + 1][1] - table[i][1]) * t

    return told


def shell(loops, low=True, high=True):
    """What ./kit.py makes of loops, looking outward whichever way they go round."""
    places, faces = rings(loops, low, high)
    mid = sum((Vector(p) for p in places), Vector()) / len(places)
    full = 0
    for face in faces:
        a, *rest = (Vector(places[i]) - mid for i in face)
        full += sum(a.dot(b.cross(c)) for b, c in zip(rest, rest[1:]))
    return places, faces if full > 0 else [tuple(reversed(face)) for face in faces]


# --- the body ---

TOP = along([(0, 211), (2, 221), (5, 227), (10, 233), (20, 242), (40, 256), (60, 267), (90, 283), (120, 299), (150, 315), (170, 327), (180, 336), (200, 351), (220, 365), (250, 376), (300, 385), (350, 391), (400, 395), (500, 397), (800, 397), (900, 394), (1000, 386), (1050, 381), (1100, 374), (1150, 368), (1200, 364), (2100, 364), (2200, 366), (2400, 364), (2500, 370), (2600, 372), (2650, 372), (2672, 366), (2690, 352), (2702, 338)])
LOW = along([(0, 210), (2, 200), (5, 195), (10, 189), (20, 180), (40, 166), (60, 156), (90, 143), (120, 133), (150, 124), (180, 115), (220, 107), (300, 95), (400, 85), (500, 80), (600, 78), (900, 80), (1700, 88), (1800, 92), (1850, 97), (1900, 107), (2000, 129), (2400, 215), (2600, 259), (2660, 272), (2680, 281), (2692, 298), (2702, 318)])
WIDE = along([(0, 0.5), (2, 6), (5, 12), (10, 20), (20, 31), (40, 45), (60, 53), (90, 62), (120, 70), (150, 77), (200, 88), (250, 97), (300, 105), (350, 112), (400, 118), (500, 125), (600, 127.5), (1850, 127.5), (1900, 126), (2000, 121), (2100, 113), (2200, 100), (2300, 83), (2400, 65), (2500, 47), (2600, 29), (2660, 18), (2690, 12), (2702, 7)])
# How high it is widest, and how much of the section is that with a deck above the other.
WAIST = along([(0, 211), (200, 222), (1700, 222), (1900, 235), (2100, 257), (2300, 281), (2500, 303), (2600, 315), (2702, 328)])
DECK = along([(0, 0), (90, 0), (300, 1), (940, 1), (1200, 0)])
# That section over the waist: how wide it is at which part of the way up.
HUMP = along([(0, 1), (0.08, 0.992), (0.149, 0.976), (0.217, 0.953), (0.286, 0.921), (0.354, 0.874), (0.423, 0.835), (0.491, 0.787), (0.56, 0.74), (0.629, 0.693), (0.697, 0.646), (0.766, 0.59), (0.834, 0.512), (0.903, 0.4), (0.95, 0.285), (0.98, 0.17), (1, 0)])
STATIONS = [0, 3, 10, 22, 40, 62, 90, 122, 150, 170, 184, 200, 220, 250, 300, 360, 430, 520, 640, 800, 900, 980, 1050, 1120, 1200, 1400, 1700, 1800, 1850, 1900, 2000, 2100, 2200, 2300, 2400, 2500, 2590, 2650, 2674, 2690, 2702]
ROUND = 28


def section(s):
    """Its outline there, from its lowest place up on the side of +y and down on the other."""
    top, low, wide, waist, deck = (of(s) for of in (TOP, LOW, WIDE, WAIST, DECK))
    out = []
    for i in range(ROUND):
        a = 2 * math.pi * i / ROUND
        up, side = -math.cos(a), math.sin(a)
        if up > 0:
            side = math.copysign(abs(side) + (HUMP(up) - abs(side)) * deck, side) if abs(side) > 1e-9 else 0
        out.append((s, side * wide, waist + up * (top - waist if up > 0 else waist - low)))
    return out


def pictured(places, shows):
    """(What hangs lower than a picture goes, such as a door of the wheels, has what is at its edge.)"""
    a, b, low, high = shows
    return [((s - a) / (b - a), min(1, max(0, (z - low) / (high - low)))) for s, _, z in places]


def rod(line, r, n):
    """A tube without its ends, which are within something else."""
    places, faces = tube(line, r, n)
    return places, faces[:-2]


# --- wings and fins ---

CHORD = (1, 0.74, 0.46, 0.24, 0.09, 0.02, 0)


def foil(chord, thick, tilt=0.0):
    """The section of a wing, from its rear edge over its back to the front and home: (along, up) from the front edge."""
    half = lambda x: 5 * thick * (0.2969 * math.sqrt(x) - 0.126 * x - 0.3516 * x**2 + 0.2843 * x**3 - 0.1036 * x**4)
    flat = [(x, half(x) if x < 1 else 0) for x in CHORD] + [(x, -half(x) * 0.8) for x in reversed(CHORD[1:-1])]
    return [(x * chord, (h * chord) - (x - 0.4) * chord * math.tan(tilt)) for x, h in flat]


# Where the wing begins and ends at each place out: y, the front, the rear, how high, how thick, how much it is turned up.
FRONT = along([(80, 785), (127, 829), (817, 1472), (1240, 1811)])
REAR = along([(80, 1399), (127, 1414), (525, 1541), (1240, 1957)])
HEIGHT = along([(80, 145), (127, 147), (300, 160), (485, 174), (820, 205), (1240, 235)])
THICK = along([(80, 0.136), (300, 0.115), (525, 0.098), (817, 0.09), (1240, 0.082)])
TILT = along([(80, 2.6), (525, 1.2), (1240, -0.8)])


class Wing:
    """`flex`: how far its tip is bent up by what it carries."""

    def __init__(self, flex):
        self.flex = flex

    def at(self, y, part, below=0.0):
        """A place on the line through its section at y: `part` of the way back, and so far below it."""
        chord = REAR(y) - FRONT(y)
        up = HEIGHT(y) + self.flex * (max(0, y - 127) / 1113) ** 2
        return (FRONT(y) + part * chord, y, up - (part - 0.4) * chord * math.tan(math.radians(TILT(y))) - below)

    def loop(self, y):
        _, _, up = self.at(y, 0.4)
        return [(FRONT(y) + x, y, up + z) for x, z in foil(REAR(y) - FRONT(y), THICK(y), math.radians(TILT(y)))]


def wing(add, flex, brakes):
    own = Wing(flex)
    add(*shell([own.loop(y) for y in (80, 127, 210, 320, 430, 525, 660, 817, 960, 1110, 1240)], False, False), "paint-wing")
    # Its end is bent up.
    _, _, up = own.at(1240, 0.4)
    ends = [own.loop(1240)]
    for y, z, a, b, thick in ((1249, 4, 1822, 1962, 0.075), (1257, 14, 1840, 1968, 0.07), (1277, 53, 1905, 1996, 0.06)):
        # (It leans out: how thick it is lies across it.)
        ends.append([(a + x, y - h * 0.85, up + z + h * 0.5) for x, h in foil(b - a, thick)])
    add(*shell(ends, False, True), "paint-tips")
    # The flaps are out, in two rows, each behind and below the one before it.
    for y0, y1 in ((136, 436), (530, 800)):
        rows = ([], [])
        for y in (y0, y1):
            chord = min(REAR(y) - FRONT(y), 420)
            s, _, z = own.at(y, 1)
            s, z = s - 0.05 * chord, z - 0.028 * chord
            for row, (long, down) in zip(rows, ((0.10, 20), (0.155, 40))):
                a = math.radians(down)
                turn = lambda x, h: (s + x * math.cos(a) + h * math.sin(a), y, z - x * math.sin(a) + h * math.cos(a))
                row.append([turn(x, h) for x, h in foil(long * chord, 0.15)[::2]])
                s, z = s + (long * math.cos(a) + 0.006) * chord, z - (long * math.sin(a) + 0.012) * chord
        for row in rows:
            add(*shell(row), "paint-wing")
    # What they run on, under the wing, hangs down with them.
    for y, r in ((239, 13), (356, 13), (585, 11), (742, 10)):
        chord = min(REAR(y) - FRONT(y), 420)
        s, _, z = own.at(y, 1)
        line = [(-0.42, 0.055, 0.1), (-0.32, 0.085, 0.8), (-0.12, 0.085, 1), (0.03, 0.115, 0.9), (0.17, 0.2, 0.1)]
        add(*rod([(s + a * chord, y, z - b * chord) for a, b, _ in line], [r * w for *_, w in line], 6), "paint-wing")
    if brakes:
        # Down, it no longer has to fly: plates stand up on its back.
        for y0, y1 in ((196, 300), (308, 416), (560, 654), (662, 758)):
            line = lambda y: [own.at(y, part, -h * (REAR(y) - FRONT(y)) - 2) for part, h in ((0.70, 0.024), (0.782, 0.096))]
            for face in ((0, 1, 3, 2), (2, 3, 1, 0)):
                add([*line(y0), *line(y1)], [face], "paint-wing")
    return own


def tail(add):
    loops = []
    for y, a, b, z, thick in ((20, 2262, 2622, 288, 0.11), (80, 2320, 2640, 297, 0.10), (430, 2648, 2749, 347, 0.08), (437, 2668, 2750, 348, 0.05)):
        loops.append([(a + x, y, z + h) for x, h in foil(b - a, thick)])
    add(*shell(loops, False, True), "paint-wing")


def fin():
    rear = lambda z: 2623 + (z - 372) * 158 / 387
    rows = [(335, 2050, 26), (366, 2100, 26), (378, 2145, 25), (388, 2173, 24.5), (402, 2197, 24), (420, 2222, 23), (449, 2255, 21), (600, 2434, 12.5), (750, 2612, 5.5), (759, 2632, 3.5)]
    loops = []
    for z, front, half in rows:
        chord = rear(z) - front
        loops.append([(front + x, h, z) for x, h in foil(chord, 2 * half / chord)])
        # (Both of its sides are alike.)
        for i in range(1, len(CHORD) - 1):
            x, h, _ = loops[-1][i]
            loops[-1][-i] = (x, -h, z)
    places, faces = shell(loops, False, True)
    return places, faces


# --- engines and wheels ---

LAID = Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1)))  # What is turned about z lies along s.


def engine(add, s, y, z):
    """Its lip is at s, its middle at y and z; it hangs with its nose a little up."""
    at = Matrix.Translation((s, y, z)) @ Matrix.Rotation(math.radians(1.6), 4, "Y") @ LAID
    turned = lambda rows, of, n=18, low=False, high=False: add(*lathe(rows, n, low, high), of, at)
    turned([(43, 13), (46, 2), (49.2, 1), (51.6, 9)], "steel")
    turned([(51.6, 9), (53.3, 36), (52.4, 76), (46.5, 105), (41, 119)], "paint-engine")
    turned([(41, 119), (34, 108)], "lead-deep")
    turned([(34, 108), (32.5, 155), (22.5, 234)], "lead")
    turned([(22.5, 234), (16, 226)], "lead-deep")
    turned([(16, 226), (11, 258), (1.5, 286)], "iron", 10, False, True)
    # Within: a wall, a dark ground, and before that the blades and the nose they turn on.
    # (Seen from before: these look forward.)
    inner = lambda rows, of, n: add(*lathe([(r, -x) for r, x in rows], n, False, True), of, at @ Matrix.Scale(-1, 4, (0, 0, 1)))
    turned([(44, 38), (43, 13)], "lead")
    add([(47 * math.cos(math.pi * i / 4), -47 * math.sin(math.pi * i / 4), 38) for i in range(8)], [tuple(range(8))], "ink", at)
    inner([(13, 34), (8.5, 21), (1, 13)], "lead-deep", 8)
    blades = 15
    for i in range(blades):
        a, b, c = (2 * math.pi * (i + k) / blades for k in (0, 0.62, 0.3))
        ring = [(12 * math.cos(a), 12 * math.sin(a), 30), (12 * math.cos(b), 12 * math.sin(b), 36), (43 * math.cos(b + 0.1), 43 * math.sin(b + 0.1), 37), (43 * math.cos(c), 43 * math.sin(c), 28)]
        add(ring, [(0, 1, 2, 3)], "iron", at)
    # What it hangs on.
    rows = [(40, 46, 53, 1), (75, 42, 61, 6), (125, 36, 70, 8), (180, 30, 77, 8), (225, 29, 80, 8), (300, 44, 76, 7), (385, 64, 70, 1)]
    add(*shell([[(s + a, y - w, z + low), (s + a, y + w, z + low), (s + a, y + w * 0.8, z + high), (s + a, y - w * 0.8, z + high)] for a, low, high, w in rows]), "paint-wing")


TYRE = 23.5


def wheel(add, at):
    to = Matrix.Translation(at) @ Matrix.Rotation(math.pi / 2, 4, "X")
    add(*lathe([(19.5, -9), (TYRE, -5), (TYRE, 5), (19.5, 9)], 12), "rubber", to)
    for side in (1, -1):
        add([(12 * math.cos(math.pi * i / 4), 12 * math.sin(math.pi * i / 4), 9.5) for i in range(8)], [tuple(range(8))], "lead", to @ Matrix.Scale(side, 4, (0, 0, 1)))


def legs(add, hangs):
    """`hangs`: how far its wheels hang down, with no ground under them."""
    # The one under its nose, with the doors beside it.
    foot = (304, 0, TYRE - hangs)
    add(*rod([foot, (298, 0, 112)], [5.5, 7], 7), "steel")
    add(*rod([(304, 0, 62 - hangs), (352, 0, 112)], 3.2, 5), "steel")
    add(*rod([(304, -20, foot[2]), (304, 20, foot[2])], 3.5, 5), "steel")
    for side in (-1, 1):
        wheel(add, (304, side * 18, foot[2]))
        plate = [(256, 62), (344, 56), (348, 102), (252, 106)]
        places, faces = shell([[(s, side * (27 + (104 - z) * 0.12) + w, z) for s, z in plate] for w in (-0.9, 0.9)])
        add(places, faces, "paint-body", uv=pictured(places, BODY))
    # Two under each half of the wing and of the body, on four wheels each. With no ground under it a truck hangs tilted.
    for s, y, top, tilt in ((1252, 216, (1236, 200, 150), 24), (1373, 75, (1352, 78, 120), 7)):
        a = math.radians(tilt if hangs else 0)
        for side in (-1, 1):
            mid = Vector((s, side * y, TYRE - hangs))
            way = Vector((math.cos(a), 0, -math.sin(a)))
            add(*rod([mid, (top[0], side * top[1], top[2])], [6.5, 9], 7), "steel")
            add(*rod([mid + Vector((0, 0, 34)), (top[0] - 62, side * top[1], top[2] - 4)], 3.4, 5), "steel")
            add(*rod([mid - way * 29, mid + way * 29], 5, 5), "steel")
            for end in (-1, 1):
                axle = mid + way * 29 * end
                add(*rod([axle - Vector((0, 22, 0)), axle + Vector((0, 22, 0))], 3.4, 5), "steel")
                for w in (-1, 1):
                    wheel(add, axle + Vector((0, 22 * w, 0)))
            out = side * (y + (17 if y > 100 else 34))
            low, high = (72, 146) if y > 100 else (50, 92)
            plate = [(s - 44, low), (s + 30, low), (s + 34, high), (s - 48, high)]
            places, faces = shell([[(q, out + w, z) for q, z in plate] for w in (-1, 1)])
            add(places, faces, *(("paint-wing",) if y > 100 else ("paint-body", None, pictured(places, BODY))))


# --- what is on its skin ---

LOWER = [52, 79, 98, 118, 139, 159, 179, 199, 218, 239, 260, 279, 299, 319, 383, 422, 440, 461, 481, 501, 521, 542, 560, 581, 601, 621, 641, 662, 681, 749, 782, 800, 820, 842, 861, 881, 902, 921, 941, 962, 981, 1001, 1040, 1082, 1121, 1141, 1214, 1271, 1293, 1315, 1337, 1359, 1380, 1399, 1420, 1440, 1460, 1480, 1500, 1520, 1540, 1560, 1613, 1652, 1672, 1692, 1712, 1732, 1752, 1780, 1800, 1818, 1840, 1858, 1879, 1920, 1939, 1960, 1979, 1999, 2020, 2040, 2059, 2080, 2098, 2119, 2180]
UPPER = [382, 401, 422, 441, 461, 482, 502, 520, 542, 561, 599, 642, 662, 681, 701, 722, 741, 762, 782, 801, 822, 841]
DOORS = [(352, 394, 187, 261), (718, 760, 187, 261), (1183, 1225, 187, 261), (1582, 1624, 187, 261), (2149, 2191, 187, 261), (578, 620, 296, 370)]
OUT = 1.6  # So far each of these lies over the skin, which has flat faces.


class Skin:
    """Finds the skin of what has been made, to lay something flat on it."""

    def __init__(self, places, faces):
        self.tree = BVHTree.FromPolygons([Vector(p) for p in places], faces)

    def beside(self, s, z, side):
        hit, normal, *_ = self.tree.ray_cast(Vector((s, side * 400, z)), Vector((0, -side, 0)))
        return hit + normal * OUT if hit else None

    def before(self, y, z):
        hit, normal, *_ = self.tree.ray_cast(Vector((-100, y, z)), Vector((1, 0, 0)))
        return hit + normal * OUT


def sheet(add, rows, of, side):
    """Rows of as many places, each over the one before, each from front to rear on the side of +y."""
    wide = len(rows[0])
    places = [p for row in rows for p in row]
    if any(p is None for p in places):
        return
    faces = [(k * wide + i + 1, k * wide + i, (k + 1) * wide + i, (k + 1) * wide + i + 1) for k in range(len(rows) - 1) for i in range(wide - 1)]
    add(places, faces if side > 0 else [f[::-1] for f in faces], of)


def windows(add, skin):
    even = lambda a, b, n: [a + (b - a) * i / n for i in range(n + 1)]
    for side in (-1, 1):
        for row, z in ((LOWER, 225), (UPPER, 329.5)):
            for s in row:
                sheet(add, [[skin.beside(s + a, z + h, side) for a in (-5.2, 5.2)] for h in (-7.4, 7.4)], "ink", side)
        for a, b, low, high in DOORS:
            for s in (a, b):
                sheet(add, [[skin.beside(s + w, z, side) for w in (-1.2, 1.2)] for z in even(low, high, 3)], "enamel-grey", side)
            for z in (low, high):
                sheet(add, [[skin.beside(s, z + h, side) for s in (a, b)] for h in (-1.2, 1.2)], "enamel-grey", side)
        # Those it is flown from: one looks ahead, and beside it two to the side.
        levels = [(z, out, drop) for z, out, drop in ((330, 42, -1), (335, 40.5, -0.6), (340, 38.5, 0), (345, 36, 0), (350, 33, 0))]
        sheet(add, [[skin.before(side * (1.2 + (out - 1.2) * i / 5), z + drop * i / 5) for i in range(6)] for z, out, drop in levels], "ink", side)
        edge = [skin.before(side * out, z).x + 3.5 for z, out, _ in levels]
        for fronts, rear in ((edge, 228), ([231.5] * 5, 249)):
            sheet(add, [[skin.beside(a + (rear - a) * i / 3, z, side) for i in range(4)] for a, (z, *_) in zip(fronts, levels)], "ink", side)


def built(part, to, flies):
    """Adds all of it to a part of ./kit.py. `to`: from inches here to where it is in the world."""
    def add(places, faces, of, at=None, uv=None):
        part.add(places, faces, of, to @ at if at else to, uv)

    places, faces = shell([section(s) for s in STATIONS], True, True)
    add(places, faces, "paint-body", uv=pictured(places, BODY))
    skin = Skin(places, faces)
    # Where the wings go through it, it is broader and flat below.
    belly = []
    for s, wide, low, high in ((652, 40, 104, 128), (668, 78, 94, 150), (710, 108, 86, 168), (790, 124, 79, 184), (900, 130, 76, 192), (1400, 130, 76, 180), (1500, 124, 79, 168), (1570, 104, 84, 150), (1610, 60, 94, 126)):
        mid, half = (low + high) / 2, (high - low) / 2
        loop = []
        for i in range(24):
            a = 2 * math.pi * i / 24
            c, d = math.sin(a), -math.cos(a)
            r = (abs(c) ** 3 + abs(d) ** 3) ** (-1 / 3)
            loop.append((s, wide * c * r, mid + half * d * r))
        belly.append(loop)
    places, faces = shell(belly)
    add(places, faces, "paint-body", uv=pictured(places, BODY))
    places, faces = fin()
    add(places, faces, "paint-fin", uv=pictured(places, FIN))
    rudder = Skin(places, faces)
    for side in (-1, 1):
        lines = [((2500, 395), (2706, 722)), ((2706, 722), (2764, 722))]
        for (a, low), (b, high) in lines:
            across = (1.5, 0) if high > low else (0, 1.5)
            sheet(add, [[rudder.beside(a + (b - a) * t + k * across[0], low + (high - low) * t + k * across[1], side) for k in (-1, 1)] for t in (0, 0.33, 0.67, 1)] if high > low else [[rudder.beside(s, low + k * 1.5, side) for s in (a, b)] for k in (-1, 1)], "enamel-grey", side)
    windows(add, skin)
    add(*lathe([(6, 0), (5.4, 0.8)], 10), "ink", Matrix.Translation((LONG, 0, 328)) @ LAID)
    for s, long in ((470, 16), (905, 12)):
        add(*shell([[(s + a, w, z) for a, w in ((0, 0), (long / 2, 1), (long, 0), (long / 2, -1))] for a, z in ((0, TOP(s) - 3), (0, TOP(s) + 13))]), "paint-wing")
    for side in (Matrix(), Matrix.Scale(-1, 4, (0, 1, 0))):
        beside = lambda places, faces, of, at=None: add(places, faces, of, side @ at if at else side)
        own = wing(beside, 42 if flies else 0, not flies)
        tail(beside)
        for s, y, z in ((920, 471, 90), (1277, 834, 128)):
            lift = own.at(y, 0.4)[2] - HEIGHT(y)
            engine(beside, s, y, z + lift)
    legs(add, 20 if flies else 0)
