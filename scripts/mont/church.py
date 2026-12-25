"""What stands on the abbey's pieces (./abbey.py): its walls with their buttresses and windows, the choir with its flying
buttresses, the crossing tower with its spire and the archangel. Heights are the survey's."""
import math

import numpy as np

import roofs
from abbey import PIECES, planes_of, walks
from frame import EAST, NORTH, TOWER, TURN, church
from fronts import Face, framed, ringed
from shapes import block, crenels, dressed, group, inset, prism, put, right_of, turned, unit, window
from village import covered

# The rows of windows of the three floors: (wide, high, sill, head, how many to a bay).
LODGINGS = ((1.1, 2.2, 80.4, "pointed", 1), (1.0, 2.0, 75.4, "pointed", 1), (0.9, 1.7, 70.6, "flat", 1),
            (0.8, 1.4, 65.8, "flat", 1))
# What is on the sides of the pieces, by the number of the corner each side goes out from.
DRESS = {
    "aisle-s": {0: dict(bay=5.8, proud=0.8, steps=2, rows=((1.1, 2.2, 83.6, "round", 1),))},
    "aisle-n": {2: dict(bay=5.8, proud=0.8, steps=2, rows=((1.1, 2.2, 83.6, "round", 1),))},
    "transept-s": {
        3: dict(bay=5.6, pier=1.2, steps=2, rows=((1.4, 5.0, 85.0, "round", 1),)),
        0: dict(bay=5.6, steps=2, ends=False, rows=((1.2, 3.2, 86.6, "round", 1),)),
    },
    "transept-n": {
        1: dict(bay=5.2, pier=1.2, steps=2, rows=((1.4, 4.8, 85.6, "round", 1),)),
        2: dict(bay=5.0, proud=0.7, steps=2, ends=False, rows=((1.2, 3.0, 87, "round", 1),)),
    },
    "dormitory": {3: dict(bay=5, proud=0.7, steps=2, rows=((1.0, 1.8, 82.4, "round", 1),))},
    "refectory": {
        2: dict(proud=2.2, rows=((0.7, 5.4, 77.0, "pointed", 3), (1.3, 3.2, 67.6, "pointed", 1),
                                 (1.0, 2.0, 57.6, "round", 1))),
        1: dict(bay=6.6, pier=1.4, proud=1.6, rows=((0.9, 5.6, 76.8, "pointed", 2), (1.3, 3.0, 66.6, "pointed", 1))),
        0: dict(proud=0.6, steps=1, rows=((0.7, 4.0, 78.4, "pointed", 2),)),
    },
    "west-link": {3: dict(proud=0.8, rows=((0.8, 1.4, 76.0, "round", 1), (0.8, 1.4, 70.0, "round", 1)))},
    "belle-chaise": {
        1: dict(bay=6.4, pier=1.3, proud=1.3, rows=((0.8, 3.4, 69.0, "pointed", 3), (0.9, 1.6, 62.6, "flat", 2),
                                                 (0.9, 1.4, 56.6, "flat", 1))),
        2: dict(proud=0.7, steps=1, rows=((0.8, 1.6, 70, "pointed", 1),)),
    },
    "gatehouse": {
        1: dict(bay=4.4, proud=0.7, rows=((0.8, 1.6, 66.4, "pointed", 1), (0.7, 1.2, 60.6, "flat", 1))),
        2: dict(bay=9, proud=0, rows=((2.2, 5.0, 50.6, "pointed", 1), (0.8, 1.6, 66, "pointed", 2))),
    },
    "wing-e": {0: dict(bay=4.6, proud=1.2, rows=((1.0, 2.0, 72.4, "pointed", 1), (0.9, 1.7, 67.6, "flat", 1),
                                               (0.8, 1.4, 62.6, "flat", 1)))},
    "block-e": {k: dict(bay=4, proud=0.7, rows=((1.0, 1.8, 72, "pointed", 1), (0.9, 1.6, 66.6, "flat", 1)))
                for k in (0, 1)},
    "lodging-1": {0: dict(bay=4.4, pier=1.15, proud=1.7, rows=LODGINGS),
                  3: dict(bay=4.6, proud=0.8, rows=LODGINGS[:2])},
    "lodging-2": {0: dict(bay=4.4, pier=1.15, proud=1.7, rows=LODGINGS)},
    "lodging-3": {0: dict(bay=4.6, pier=1.2, proud=1.5, rows=LODGINGS),
                  3: dict(bay=5, proud=0.8, ends=False, rows=LODGINGS[:3])},
    "west-house": {0: dict(bay=4.5, pier=1.2, proud=1.4, rows=LODGINGS[1:])},
    "court-high": {1: dict(bay=5, proud=0)},
    "terrace-w": {k: dict(bay=5.2, pier=1.3, proud=1.2, steps=2) for k in (0, 7)},
    "terrace-sw": {k: dict(bay=5.2, pier=1.3, proud=1.2, steps=2) for k in (0, 1, 2)},
}
# Metres that a wall goes up round what is flat, on which of its sides.
PARAPETS = {
    "terrace-w": (0.95, (0, 6, 7)), "terrace-sw": (0.95, (0, 1, 2)), "court-wall": (0.9, (0,)), "nw-turret": (0.8, (0, 1, 2, 3)),
    "west-turret": (0.9, (0, 1, 3)), "court-block": (0.5, (0, 1, 2, 3)), "stair-s": (0.6, (0, 1, 2, 3)),
    "gatehouse": (1.2, (0, 1, 2, 3)), "annex-e": (0.4, (0, 1, 2)),
}


def within_church(name, a, b):
    """How high the church's other pieces stand all along the outer side of a wall of one: below that nobody sees it from outside, and it
    would only stand in the sight of who looks in at the west door. Nothing, where they do not."""
    if name not in SHELLS["church"]:
        return -math.inf
    out = right_of(unit(b - a)) * 0.7
    x, y = (a + (b - a) * np.linspace(0.04, 0.96, 7)[:, None] + out).T
    # (Over the crossing stands the tower.)
    u, v = ((np.stack([x, y], 1) - TOWER) @ np.stack([EAST, NORTH], 1)).T
    high = np.where(np.maximum(abs(u), abs(v)) < HALF + 1.5, 100.0, -math.inf)
    for other in SHELLS["church"]:
        if other != name:
            it = PIECES[other]
            high = np.where(roofs.within(it.poly, x, y), np.maximum(high, roofs.height(planes_of(it.kind, it.poly), x, y)), high)
    return high.min()


def piece(name, own):
    planes = planes_of(own.kind, own.poly)

    def at(x, y):
        return float(roofs.height(planes, x, y))

    tiled = own.roof == "slate"
    front = []

    def by_itself(a, b, tops):
        """Of what stands between two pieces only as much is put up as looks over the other; and the nave's west wall has its door
        (it comes in two bits: up to its point, and down again)."""
        low = within_church(name, a, b) - 0.8
        if low > own.foot:
            if low < max(tops):
                put("abbey", [(*a, min(low, tops[0])), (*b, min(low, tops[1])), (*b, tops[1]), (*a, tops[0])], [(0, 1, 2, 3)])
            return True
        if name != "nave" or max((p - TOWER) @ EAST for p in (a, b)) > -30:
            return False
        front.append((a, b, tops))
        return True

    covered(own.poly, planes, at, own.foot, "abbey", own.roof, 0.3 if tiled else 0, by_itself)
    if front:
        a, b = max(front, key=lambda bit: float((bit[0] - TOWER) @ NORTH)), min(front, key=lambda bit: float((bit[0] - TOWER) @ NORTH))
        face = Face(a[0], b[1])
        s = float(np.dot(church(-30.7, 0.0) - face.a, face.way))
        ring = ringed(s, 80.0, 2.1, 3.3, 1.05, 5)
        face.sheet("abbey", [(0, own.foot), (face.long, own.foot), (face.long, b[2][1]),
                             (float(np.linalg.norm(a[1] - face.a)), a[2][1]), (0, a[2][0])], [ring])
        framed(face, "abbey", ring, 0.06, 0.34)
        # From afar it is shut.
        before, group[0] = group[0], "plain"
        face.sheet("opening", ring, d=-0.2)
        group[0] = before
    line = inset(own.poly, 0.3) if tiled else [np.array(p) for p in own.poly]
    for side, dress in DRESS.get(name, {}).items():
        a, b = line[side], line[(side + 1) % len(line)]
        dressed(a, b, own.foot, min(at(*a), at(*b)) - 0.3, **dress)
    high, sides = PARAPETS.get(name, (0, ()))
    for side in sides:
        a, b = line[side], line[(side + 1) % len(line)]
        way = unit(b - a)
        z = min(at(*a), at(*b))
        block("abbey", (a + b) / 2 - right_of(way) * 0.2, way, np.linalg.norm(b - a), 0.4, z - 0.5, z + high)


def west_front():
    """The front of 1780: columns in two orders, and a gable over them."""
    west = -30.72
    for low, high in ((79.9, 5.4), (86.7, 4.4)):
        for v in (-4.4, -2.4, 2.8, 4.8):
            turned("abbey", church(west - 0.38, v), [(0.42, low), (0.42, low + 0.4), (0.32, low + 0.5), (0.3, low + high - 0.5),
                                                    (0.45, low + high - 0.3), (0.45, low + high)], 10)
        block("abbey", church(west - 0.4, 0.2), NORTH, 12.0, 0.8, low + high, low + high + 0.9)
    for v, wide, high, low in ((0.2, 1.7, 2.4, 87.9), (4, 1.1, 2.0, 79.9), (-3.8, 1.1, 2.0, 79.9)):
        window(church(west, v), -EAST, wide, high, low, "round")


# The choir: where its walls run, and where its end begins to turn.
HALF, MIDDLE, BEGINS, TURNS = 5.6, 0.2, 6.6, 15.2


def round_end(radius, count):
    """Places round the choir's end, from its south side to its north."""
    return [church(TURNS + radius * math.sin(a), MIDDLE - radius * math.cos(a)) for a in np.linspace(0, math.pi, count)]


# The chapels round the choir, under a terrace of lead: their outline, as the survey has it.
CHAPELS = [church(6.4, -13.4), church(11, -13.8), church(16.5, -13.6), church(21.4, -13.0), (-12.5, 3.3), (-11.6, 6.8),
           (-9.3, 7.5), (-9.8, 14.4), (-7.0, 16.6), (-7.4, 22.1), (-12.9, 22.8), (-13.3, 27.1), (-24.3, 27.4),
           church(16.0, 12.8), church(11, 12.8), church(6.4, 12.8)]
# The piers that take the thrust of its vault: over the chapels' inner walls, and outside.
INNER, OUTER = 9.5, 13.3


def pier(at, out, wide, thick, low, top, point):
    """A pier with a pinnacle on it."""
    turn = math.atan2(out[1], out[0]) + math.pi / 4
    block("abbey", at, out, wide, thick, low, top)
    turned("abbey", at, [(0.7, top), (0.7, top + (point - top) * 0.55), (0.85, top + (point - top) * 0.57),
                         (0.5, top + (point - top) * 0.66), (0.03, point)], 4, turn)


def leap(start, end, from_, to, thick=0.6, sag=1.5):
    """Half an arch that leans on something higher: its back goes straight from one height to the other."""
    across = right_of(unit(end - start)) * thick / 2
    corners, steps = [], 6
    for k in range(steps + 1):
        t = k / steps
        q, up = start + (end - start) * t, from_ + (to - from_) * t
        under = up - 0.55 - sag * t ** 2.2 - 0.7 * (1 - t) ** 3
        corners += [(*(q + across), up), (*(q - across), up), (*(q - across), under), (*(q + across), under)]
    put("abbey", corners, [(4 * k + j, 4 * k + (j + 1) % 4, 4 * k + 4 + (j + 1) % 4, 4 * k + 4 + j)
                           for k in range(steps) for j in range(4)])


def flyers(side):
    """From the high wall over an inner pier to an outer one, which its pinnacle weighs down; the inner piers stay each
    other. Where the choir begins to turn, one leap has to do."""
    out = NORTH * side
    foot = 66 if side < 0 else 74
    inner = []
    for u in (10.2, 14.3):
        wall = church(u, MIDDLE + side * HALF)
        a, b = church(u, side * INNER), church(u + (0.3 if side < 0 else -0.3), side * OUTER)
        pier(a, out, 1.3, 0.9, 88, 102.6, 105.6)
        pier(b, out, 2.0, 1.2, foot, 101.4, 105.6)
        for z in (104.2, 100.2):
            leap(wall, a, z, z - 1)
            leap(a, b, z - 1.8, z - 3.6, sag=1.1)
        inner.append(a)
    last = church(17.4, side * INNER)
    pier(last, out, 1.4, 1.0, 88, 102.8, 106.2)
    for z in (105.0, 101.2):
        leap(church(17.4, MIDDLE + side * HALF), last, z, z - 1.4)
    inner = [church(7.0, side * INNER), *inner, last]
    for a, b in zip(inner, inner[1:]):
        middle = (a + b) / 2
        for p in (a, b):
            leap(middle, p, 98.6, 99.2, 0.5)


def choir():
    """A high vessel that ends in half a round. Its walk and its chapels lie lower. (To the west they lean on the crossing: walls there
    nobody sees but who looks in at the west door, and to them they would hide it all.)"""
    def round_about(line, low, high):
        n = len(line)
        put("abbey", [(*p, z) for z in (low, high) for p in line], [(k, k + 1, n + k + 1, n + k) for k in range(n - 1)])

    high = [church(BEGINS, MIDDLE - HALF), *round_end(HALF, 9), church(BEGINS, MIDDLE + HALF)]
    round_about(high, 86, 106.2)
    tip, west = church(TURNS + 0.3, MIDDLE), church(BEGINS, MIDDLE)
    n = len(high)
    put("lead", [(*p, 106.1) for p in high] + [(*tip, 111.2), (*west, 111.2)],
        [*((i, i + 1, n) for i in range(1, n - 2)), (0, 1, n, n + 1), (n - 2, n - 1, n + 1, n)])
    for a, b in zip(high, high[1:]):
        crenels("abbey", a, b, 106.1, 0.9, 0.35, 0.3, 0.2)
    for a, b in list(zip(high, high[1:]))[1:-1]:
        window((a + b) / 2, right_of(unit(b - a)), 1.35, 8.0, 94.6, "pointed")
    for u in (8.4, 12.2, 15.6):
        for side in (-1, 1):
            window(church(u, MIDDLE + side * HALF), NORTH * side, 1.7, 8.0, 94.6, "pointed")
    round_about(CHAPELS, 62, 91.0)
    put("lead", [(*p, 91.0) for p in (*CHAPELS, *high[::-1])], [tuple(range(len(CHAPELS) + len(high)))])
    # On the north a chapel more stands in the corner by the transept.
    prism("abbey", [church(u, v) for u, v in ((5.0, 12.6), (10.6, 12.6), (10.6, 15.8), (5.0, 16.4))], 66, 88.7, "lead")
    for a, b in zip(CHAPELS, CHAPELS[1:]):
        a, b = np.array(a), np.array(b)
        crenels("abbey", a, b, 90.9, 0.95, 0.3, 0.32, 0.2)
        length = np.linalg.norm(b - a)
        way = (b - a) / length
        for k in range(many := max(1, int(length / 4.2))):
            p = a + way * length * (k + 0.5) / many
            window(p, right_of(way), 1.5 if length > 3 else 1.0, 4.2, 83.4, "pointed")
            window(p, right_of(way), 0.9, 1.9, 75.4, "round")
    for p in CHAPELS[3:13]:
        out = unit(np.array(p) - church(TURNS, MIDDLE))
        block("abbey", p, out, 1.5, 0.9, 62, 91.2)
    for side in (-1, 1):
        flyers(side)


def tower():
    """The crossing tower of 1897, square; its spire, whose foot has a gable to each side; and Saint Michael on it."""
    def square(half):
        return [church(half * a, half * b - 0.3) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]

    half = 5.6
    prism("abbey", square(half), 92, 114.6)
    prism("abbey", square(6.1), 114.3, 115.0, "abbey")
    prism("abbey", square(half + 0.3), 104.0, 104.6, "abbey")
    corners = square(half)
    for a, b in zip(corners, [*corners[1:], corners[0]]):
        way = unit(b - a)
        out = right_of(way)
        length = 2 * half
        for k in range(3):
            window(a + way * length * (k + 0.5) / 3, out, 2.0, 4.6, 106.3, "round")
        for k in range(5):
            window(a + way * length * (k + 0.5) / 5, out, 0.9, 2.0, 100.6, "round")
        for k in range(4):
            block("abbey", a + way * length * k / 3 + out * 0.2, way, 0.9, 0.7, 96, 114.4)
        crenels("abbey", a + out * 0.4, b + out * 0.4, 114.9, 0.85, 0.3, 0.3, 0.2)
        middle = (a + b) / 2 - out * (half - 3.7)
        front = [middle - way * 1.15, middle + way * 1.15]
        back = middle - out * 1.9
        put("abbey", [(*front[0], 116.5), (*front[1], 116.5), (*front[1], 121.6), (*middle, 125.2), (*front[0], 121.6)],
            [(0, 1, 2, 3, 4)])
        put("lead", [(*front[0], 121.5), (*(middle + out * 0.15), 125.3), (*back, 125.3), (*(back - way * 1.15), 121.5),
                     (*front[1], 121.5), (*(back + way * 1.15), 121.5)], [(0, 1, 2, 3), (1, 4, 5, 2)])
        for p in front:
            put("abbey", [(*p, 116.5), (*(p - out * 1.9), 116.5), (*(p - out * 1.9), 121.6), (*p, 121.6)], [(0, 1, 2, 3)])
        window(middle, out, 1.2, 3.2, 118.0, "round")
        turned("lead", middle - out * 0.2, [(0.16, 125.0), (0.1, 126.4), (0.24, 126.6), (0.02, 128.4)], 6)
    turn = TURN + math.pi / 4
    wide = math.sqrt(2)
    turned("lead", TOWER, [(5.3 * wide, 115.4), (4.0 * wide, 118.0), (3.0 * wide, 120.9), (2.35 * wide, 123.6),
                           (1.75 * wide, 128.8), (1.85 * wide, 129.0), (1.85 * wide, 129.4)], 4, turn)
    turned("lead", TOWER, [(2.0, 129.4), (1.85, 133.6), (2.0, 133.8), (1.5, 135.2), (0.98, 141), (0.62, 148), (0.34, 153.0),
                           (0.5, 153.2), (0.5, 153.6), (0.12, 153.8)], 8, turn)
    for k in range(8):
        a = turn + k * math.pi / 4
        out = np.array([math.cos(a), math.sin(a)])
        turned("lead", TOWER + out * 2.0, [(0.22, 129.2), (0.22, 132.6), (0.03, 135.2)], 4, a)
        for j in range(9):
            z = 136.0 + j * 1.8
            block("lead", TOWER + out * (1.46 - (z - 135.2) * 0.0634), out, 0.34, 0.16, z, z + 0.3)
    angel(153.8)


def angel(foot):
    """Wings up, and a sword over his head."""
    face = np.array([math.cos(-2.2), math.sin(-2.2)])
    across = right_of(face)
    turned("gold", TOWER, [(0.45, foot), (0.38, foot + 0.5), (0.30, foot + 1.2), (0.42, foot + 1.9), (0.46, foot + 2.35),
                           (0.17, foot + 2.6), (0.24, foot + 2.85), (0.2, foot + 3.1), (0.03, foot + 3.25)], 10)
    back = TOWER - face * 0.25
    for side in (-1, 1):
        put("gold", [(*(back + across * side * w), foot + z) for w, z in
                     ((0.1, 2.3), (1.05, 3.3), (0.8, 1.7), (0.35, 0.9), (0.12, 1.3))], [(0, 1, 2, 3, 4)])
    put("gold", [(*(TOWER + across * w), foot + z) for w, z in ((0.35, 2.3), (0.55, 2.9), (0.38, 4.35), (0.3, 2.9))],
        [(0, 1, 2, 3)])


def gate_towers():
    """The two round towers of the gatehouse, over the great stairs."""
    a, b = (np.array(p) for p in PIECES["gatehouse"].poly[2:4])
    for p in (a, b):
        turned("abbey", p, [(1.75, 44), (1.6, 58), (1.6, 72.2), (1.9, 72.6), (1.9, 73.8), (1.3, 73.8)], 14)


def props():
    """The great sloping buttresses that hold the terraces up on the south-west."""
    for x, y, long, high in ((-93.4, -27.6, 10.5, 60.0), (-85.4, -28.8, 9.5, 60.2), (-78.0, -30.6, 8.5, 60.4),
                             (-98.6, -25.0, 9.0, 60.0)):
        out = unit((-0.12, -1.0))
        across = right_of(out) * 1.3
        p = np.array((x, y))
        put("abbey", [(*(p + across * s + out * d), z) for s in (1, -1)
                      for d, z in ((0, 34), (long, 34), (long, high - long * 1.45), (0, high))],
            [(3, 2, 1, 0), (4, 5, 6, 7), (1, 2, 6, 5), (2, 3, 7, 6)])


def corbins():
    """The turret at the Merveille's corner, with its stone cap."""
    at = (0.5, 38.4)
    turned("abbey", at, [(2.5, 44), (2.4, 73.6), (2.65, 73.9), (2.65, 74.4), (0.06, 85.2)], 8, 0.4)


def outlines():
    """What stands of it, as polygons."""
    return [*(own.poly for own in PIECES.values()), *walks(), [tuple(p) for p in CHAPELS]]


# What is hidden while one is inside it, or goes through where it stands (./route.py): of the pieces, by their names.
SHELLS = {
    "church": ("nave", "aisle-n", "aisle-s", "crossing-n", "crossing-s", "transept-n", "transept-s", "stair-s", "corner-n",
               "corner-s", "chapels-n", "dormitory"),
    "round-cloister": ("cloister", "lost-dormitory"),
    "round-refectory": ("refectory", "foot-ne", "annex-w", "annex-e"),
    "courts": ("court-ramp", "court-high", "court-s", "court-link", "court-block", "porch-s"),
    "house": ("west-house", "court-wall"),
    "hall": ("belle-chaise", "chevet-e"),
    "plain": ("gatehouse",),
}


def abbey():
    for name, own in PIECES.items():
        group[0] = next((shell for shell, pieces in SHELLS.items() if name in pieces), "")
        piece(name, own)
    group[0] = "round-cloister"
    for frame in walks():
        planes = planes_of("slope", frame)

        def at(x, y, planes=planes):
            return float(roofs.height(planes, x, y))

        covered(frame, planes, at, 70, "abbey", "shingle", 0)
        a, b = np.array(frame[0]), np.array(frame[1])
        dressed(a, b, 46, 81.5, 5.0, 1.4, 1.8, rows=(
            (2.0, 3.4, 68.2, "pointed", 1), (1.0, 2.2, 58.2, "round", 1), (0.6, 1.0, 80.0, "round", 3)))
        put("abbey", [(*a, 46), (*b, 46), (*b, 71), (*a, 71)], [(0, 1, 2, 3)])
    group[0] = "church"
    west_front()
    choir()
    tower()
    group[0] = "plain"
    gate_towers()
    group[0] = "round-refectory"
    corbins()
    group[0] = ""
    props()
    for (ax, ay), (bx, by), ridge in (((-47.6, -22.1), (-31.7, -18.9), 88.0), ((-31.7, -18.9), (-16.7, -11.3), 88.0),
                                      ((-18.2, -14.3), (-7.1, -6.2), 88.0)):
        # The lodgings' chimneys.
        a, b = np.array((ax, ay)), np.array((bx, by))
        for t in (0.2, 0.55, 0.85):
            p = a + (b - a) * t + right_of(unit(a - b)) * 0.8
            block("abbey", p, unit(b - a), 1.5, 0.8, ridge - 2, ridge + 1.6)
            block("abbey", p, unit(b - a), 1.7, 1.0, ridge + 1.2, ridge + 1.4)
