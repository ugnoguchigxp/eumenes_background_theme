"""What leans on a table or a step, so that one as small as a thumb gets up and down there on foot.

Along its middle each keeps to a climb that the walk knows (src/themes/walk/tiny/kinds.ts, `climbs`): the front, where
it is low, is at -y.
"""
import math

from kit import V, Shape, ease, empty, line, mix, oval, ring, shaped, steps
from rooms import SIDEWAYS


def rises(way, round_):
    """How much of a climb lies behind one who has gone so much of its way: even, and rounded at both ends."""
    if way <= 0 or way >= 1:
        return float(way >= 1)
    steep = 1 / (1 - round_)
    if way < round_:
        return steep * way * way / (2 * round_)
    if way > 1 - round_:
        return 1 - steep * (1 - way) ** 2 / (2 * round_)
    return steep * (way - round_ / 2)


# ---- Up on a table 38 cm high --------------------------------------------------------------------------------

LONG, HIGH, SOFT = 560.0, 380.0, 0.16


def broad(t):
    """Half of the bag's width there: its mouth is narrow and flat, its back leans on the table."""
    return mix(150, 322, ease(t, -0.32, 0.5)) - 14 * ease(t, 0.7, 1)


def bagged(u, t):
    """The upper side of the bag, u across from -1 to 1 and t along it."""
    w = broad(t)
    x = u * w
    side = max(0.0, 1 - abs(u) ** 4.2) ** 0.5
    off = ease(abs(x), 70, 190)
    crease = 1 + off * (0.05 * math.sin(9 * t + 3.2 * u) + 0.035 * math.sin(17 * t - 5 * u))
    # (Where its mouth is sewn shut there is something in it yet.)
    z = max(3 * (1 - t * 9), HIGH * rises(t, SOFT) * side * crease)
    # (What it is filled with sinks: it is wider a little over the floor than on it.)
    belly = 10 * math.sin(math.pi * min(1.0, z / 210)) * ease(abs(u), 0.72, 1) * math.copysign(1, u)
    return V(x + belly, (t - 0.5) * LONG, z)


def bean_cushion():
    """A bag filled with little balls, pushed against a low table: it has sunk to a slope from someone's sitting on it.
    It is sewn of three strips, with piping between them."""
    root = empty("bag")
    us = [-1, -0.985, -0.93, -0.8, -0.56, -0.24, 0.24, 0.56, 0.8, 0.93, 0.985, 1]
    ts = [0, 0.05, 0.11, 0.18, 0.3, 0.46, 0.62, 0.76, 0.86, 0.94, 1]
    s = Shape()
    place = lambda u, t: (u * 330, t * 690)
    s.grid(bagged, us, ts, "linen", uv=place)
    # Its back, upright against the table's edge, and its mouth.
    def back(u, k):
        p = bagged(u, 1)
        return V(p.x, p.y + 3 * math.sin(math.pi * k), p.z * k)
    s.grid(back, us, [0, 0.5, 1], "linen", uv=lambda u, k: (u * 330, k * 380), flip=True)
    s.grid(lambda u, k: V(bagged(u, 0).x, -LONG / 2, 3 * k), [-1, -0.5, 0.5, 1], [0, 1], "linen", uv=lambda u, k: (u * 150, k * 3))
    s.object("cover", parent=root)
    p = Shape()
    for u in (-0.62, 0.62):
        way = line([bagged(u, t) + V(0, 0, 0.6) for t in ts], dense=6)
        p.swept(way, steps(11), oval(6, 6), ring(5), "linen-pipe")
    p.object("piping", parent=root)


def lap_blanket():
    """A knitted blanket for one's knees that has slid from the table over the bag before it down to the floor. Its
    origin is the bag's."""
    half, turn = 205.0, 0.055

    def lies(x, y):
        t = y / LONG + 0.5
        if t >= 1:
            return HIGH
        if t <= 0:
            return 0.0
        u = x / broad(t)
        return bagged(u, t).z if abs(u) < 0.97 else 0.0

    def at(x, y):
        a = x - turn * y
        near = 14.0
        high = sum(lies(a + dx, y + dy) for dx in (-near, 0, near) for dy in (-6, 6)) / 6
        fold = ease(abs(x), 80, half) * (7 + 6 * math.sin(y * 0.021 + x * 0.013) + 4 * math.sin(y * 0.047 - x * 0.02))
        # (It lies over the bag's piping, to either side of where one walks.)
        off = 4 * ease(abs(x), 60, 84)
        return V(a + 6 * math.sin(y * 0.012), y, max(high, lies(a, y)) + 2.2 + off + fold)
    xs = [-half, -192, -130, -60, 0, 60, 130, 192, half]
    ys = [-322, -308, -280, -258, -236, -210, -170, -90, 20, 120, 190, 235, 264, 284, 340, 444, 458]
    hem = lambda x, y: abs(x) > 193 or y < -309 or y > 445
    s = Shape().sheet(at, xs, ys, lambda x, y: 4.4 if hem(x, y) else 3.2, lambda x, y: "yarn" if hem(x, y) else "knit", uv=lambda x, y: (x, y * 1.2))
    s.object("blanket")


# ---- Up on a counter -----------------------------------------------------------------------------------------

UP, OVER, STEEP = 850.0, 1130.0, 0.1
# Its steps, up to the board that one stands on.
TREADS = (212.0, 425.0, 637.0)


def climbed(y):
    return UP * rises(y / OVER + 0.5, STEEP)


def nose(high):
    """Where the climb is so high."""
    low, far = -OVER / 2, OVER / 2
    for _ in range(40):
        mid = (low + far) / 2
        low, far = (mid, far) if climbed(mid) < high else (low, mid)
    return low


def step_stool():
    """A stool of three steps, of plain boards: one gets things down from the high shelves on it."""
    root = empty("stool")
    s = Shape()
    wide, thick, back = 235.0, 18.0, OVER / 2 - 6
    for k, high in enumerate(TREADS):
        front = nose(high + 3)
        behind = nose(TREADS[k + 1] + 3) + 24 if k < 2 else back
        s.block((-wide, front, high - thick), (wide, behind, high), "beech", 2)
        # (It stands on the side of the step below, which goes on under it.)
        low = TREADS[k - 1] - thick if k else 0
        for side in (-1, 1):
            a, b = sorted((side * (wide - 8), side * (wide - 8 - thick)))
            s.block((a, front + 14, low), (b, back, high - thick), "beech", 0, "+z -z" if k else "+z")
        s.block((-wide + 26, front + 14, low), (wide - 26, front + 26, high - thick), "beech", 0, "-x +x +z -z")
    s.object("steps", parent=root)


def bath_towel():
    """A long towel spread to dry from a counter down over the steps before it, its other end on the floor. Its origin
    is the stool's."""
    half, thick = 172.0, 3.4
    noses = [nose(high + 3) for high in TREADS]

    def at(x, y):
        # (It is pulled tight over the edges of the steps; between them its sides hang a little.)
        free = 0.0
        ends = [-OVER / 2 + 60, *noses, OVER / 2]
        for a, b in zip(ends, ends[1:]):
            if a < y < b:
                free = math.sin(math.pi * (y - a) / (b - a))
        edge = ease(abs(x), 70, half)
        wave = 5 * math.sin(y * 0.016 + x * 0.02) + 3 * math.sin(y * 0.037 - x * 0.03)
        lies = y < -OVER / 2 + 60 or y > OVER / 2
        return V(x + 5 * math.sin(y * 0.006), y, climbed(y) + thick / 2 + (edge * abs(wave) * 0.6 if lies else free * (edge * (wave * 0.6 - 12) - 2)))
    xs = [-half, -112, -56, 56, 112, half]
    inner = sorted({-OVER / 2, -OVER / 2 + 28, -OVER / 2 + 56, -OVER / 2 + 84, -OVER / 2 + 114, *noses, *((a + b) / 2 for a, b in zip([-OVER / 2 + 114, *noses], [*noses, OVER / 2])), OVER / 2 - 60, OVER / 2 - 20, OVER / 2 + 12})
    ys = [-OVER / 2 - 48, -OVER / 2 - 30, *inner, OVER / 2 + 80, OVER / 2 + 112, OVER / 2 + 142, OVER / 2 + 160]
    woven = lambda x, y: "sheet" if y > OVER / 2 + 112 and y < OVER / 2 + 142 else "towel"
    s = Shape().sheet(at, xs, ys, thick, woven, uv=lambda x, y: (x, y * 1.25))
    s.object("towel")


# ---- Over a step ---------------------------------------------------------------------------------------------

def threshold_ramp():
    """A wedge of wood that is laid to a low step, so that nobody trips and wheels get over it; grooves run across it."""
    root = empty("ramp")
    top = [(100, 60)]
    # (From above to below: a groove every so far.)
    for k in range(5):
        y = 72 - 32 * k
        z = lambda at: 2.5 + 57.5 * (at + 100) / 200
        top += [(y + 2, z(y + 2)), (y + 1, z(y) - 1.6), (y - 1, z(y) - 1.6), (y - 2, z(y - 2))]
    side = [(-100, 0), (100, 0), *top, (-100, 2.5)]
    Shape().plate(shaped(side, 1), -390, 390, "oak", bevel=0).moved(SIDEWAYS).object("wedge", parent=root)
