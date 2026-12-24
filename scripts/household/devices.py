"""What has a plug or a battery: for the living room and for the desk. All of it is off."""
import math
from functools import cache

from furniture import UPRIGHT
from kit import V, Shape, cornered, ease, empty, fit, grounded, lathe, line, oval, placed, ring, rounded, rounds, shaped, table, turned_to
from mathutils import Matrix


def usb_adapter():
    """A plug that a cable goes into: two flat blades behind, in front the hole for the plug of the cable."""
    root = empty("adapter")
    s = Shape()
    hole = rounded(9.2, 3.4, 1.7, 3)
    s.plate(rounded(40, 28, 5, 3), 1.4, 40, "white-plastic", bevel=1.4)
    s.boxed(cornered(39.4, 27.4, 4.8, 3), [(-0.6, 0.6, 1, 0), (-0.6, 1.8, 1, 0)], "well", foot=False, head=False)
    s.plate(rounded(40, 28, 5, 3), -5, 0.8, "white-plastic", bevel=1.2, holes=[hole])
    s.flat(hole, 0.4, "well", down=True)
    s.moved(Matrix.Rotation(-math.pi / 2, 4, "X")).shift(V(0, 0, 14))
    s.object("body", V(0, 0, 14), root)
    p = Shape().block((-0.75, 0, -3.2), (0.75, 18, 3.2), "brass", 0.3, "-y")
    p.many("blade", [(V(x, 39.6, 14),) for x in (-6.35, 6.35)], root)
    grounded(root)


def speaker():
    """A small round loudspeaker: cloth of holes about it, three soft buttons on its top, a ring of rubber under it."""
    root = empty("speaker")
    lathe("body", [(rounds([(0, 0), (36, 0, 1), (38, 4), (43, 4, 2), (46, 9, 2)], 1), "rubber-dark"), (rounds([(46, 9), (46, 104)]), "mesh-dark"), (rounds([(46, 104), (45, 112, 6), (36, 114, 3), (34, 111.6), (0, 111.6)], 2), "rubber-dark")], 32, 4, root)
    b = Shape().boxed(cornered(13, 13, 6.4, 4), rounds([(0, 111.4), (0, 112.8, 0.6), (-1.4, 113.2)], 1), "grey-body", foot=False)
    b.many("button", [(V(x, 0, 0),) for x in (-18, 0, 18)], root)
    p = placed(Shape().block((-14, -8, 0), (14, 8, 0.8), "well", 0.3, "-z"), (0, 45.6, 18), (1, 0, 0), -90)
    p.object("socket-cover", V(0, 45.6, 18), root)


def game_console():
    """The box of a game console: two flat shells with a gap between them, a slot in front, plugs behind."""
    root = empty("console")
    s = Shape()
    out = cornered(290, 210, 12, 3)
    s.boxed(out, rounds([(-3, 4), (0, 6, 1), (0, 22), (-3, 23)], 1), "white-body")
    s.boxed(cornered(282, 202, 9, 2), [(0, 22, 1, 0), (0, 31, 1, 0)], "dark-plastic", foot=False, head=False)
    s.boxed(out, rounds([(-3, 30), (0, 31), (0, 52, 4), (-6, 54)], 2), "white-body")
    s.object("body", parent=root)
    d = Shape().block((-122, -101.9, 25.4), (6, -100.6, 28.6), "well", 0, "+y")
    d.object("slot", V(-58, -101, 27), root)
    b = Shape().also(placed(Shape().spun(rounds([(5, 0), (5, 1.6, 0.5), (0, 1.8)], 1), 14, "grey-body"), (96, -101, 26.6), (1, 0, 0), 90))
    b.object("button", V(96, -101, 26.6), root)
    p = Shape()
    p.block((-0.5, 104.8, -0.5), (0.5, 105.2, 0.5), "well", 0, "-y")
    p.many("plug", [(V(x, 0, 13), None, (w, 1, h)) for x, w, h in ((-90, 16, 6), (-60, 13, 7), (-34, 13, 7), (10, 17, 12), (70, 24, 9))], root)
    f = Shape().spun(rounds([(0, 0), (8, 0, 1), (8, 4.4)], 1), 12, "outsole")
    f.many("foot", [(V(x * 120, y * 80, 0),) for x in (-1, 1) for y in (-1, 1)], root)


def controller():
    """The controller of the console: two grips, two sticks, a cross, four buttons, and two keys at its front edge."""
    root = empty("controller")
    s = Shape()
    right = [(14, -16, 14), (40, -21, 12), (56, -46, 8), (76, -52, 14), (82, -28, 20), (72, 34, 14), (48, 45, 10)]
    out = shaped([*right, *((-x, y, r) for x, y, r in right[::-1])], 2)

    def lie(p):
        # The grips go down to the hand, and the middle is flat.
        k = ease(-p.y, 4, 54)
        return V(p.x, p.y, p.z - 9 * k + (p.z - 17) * 0.1 * k)
    seam = 17.0
    levels = [(9, 0), (3.4, 2), (0, 9), (0.4, seam - 0.5), (1.2, seam - 0.4), (1.2, seam + 0.4), (0.4, seam + 0.5), (0.8, 25), (3.4, 30.4), (9, 32.6)]
    s.lofted(out, levels, lambda j, p: "well" if j == 4 else "white-body" if j > 4 else "grey-body")
    s.bent(lie)
    s.object("body", parent=root)
    k = Shape()
    k.spun(rounds([(11, 32), (11, 33.2, 0.5), (8.4, 33.4)], 1), 18, "dark-plastic")
    k.spun(rounds([(3.4, 33), (3.4, 39), (8, 40, 1), (8.4, 43, 1), (6.4, 43.6), (0, 42.4)], 2), 16, "dark-plastic")
    k.spun(rounds([(8.4, 33.3), (3.4, 33)], 1), 16, "well")
    k.many("stick", [(V(x, y, 0),) for x, y in ((-28, 6), (28, 6))], root)
    c = Shape().plate(shaped([(-3.6, -11), (3.6, -11), (3.6, -3.6), (11, -3.6), (11, 3.6), (3.6, 3.6), (3.6, 11), (-3.6, 11), (-3.6, 3.6), (-11, 3.6), (-11, -3.6), (-3.6, -3.6)], 1), 31.4, 35, "dark-plastic", bevel=0.7)
    c.shift(V(-54, 22, 0)).object("cross", V(-54, 22, 32), root)
    b = Shape().spun(rounds([(4.8, 32), (4.8, 35, 1), (0, 35.8)], 2), 14, "dark-plastic")
    b.many("button", [(V(54 + 9.6 * math.cos(a), 22 + 9.6 * math.sin(a), 0),) for a in (0, math.pi / 2, math.pi, -math.pi / 2)] + [(V(x, 27, 9.6), None, (0.7, 0.7, 0.7)) for x in (-14, 14)], root)
    t = Shape().plate(rounded(34, 12, 4, 2), 0, 6, "dark-plastic", bevel=1.6)
    placed(t, (0, 0, 0), (1, 0, 0), -90).many("shoulder", [(V(x, 40, 23), turned_to((0, 0, 1), -a)) for x, a in ((-55, -0.28), (55, 0.28))], root)
    grounded(root)


# ---- On the desk -------------------------------------------------------------------------------------------

@cache
def rows_of_keys():
    """The keys of a board as (across, along, wide) from its middle, a key's room being 19 mm; five rows and the arrows."""
    keys = []
    for y, row in ((2, [1] * 13 + [2]), (1, [1.5] + [1] * 12 + [1.5]), (0, [1.75] + [1] * 11 + [2.25]), (-1, [2.25] + [1] * 10 + [2.75]), (-2, [1.25, 1.25, 1.25, 5.25, 1, 1, 1, 1, 1, 1])):
        x = -7.5
        for wide in row:
            keys.append(((x + wide / 2) * 19, y * 19, wide))
            x += wide
    return keys


def key(high, taper, mat="dark-plastic"):
    return Shape().boxed(cornered(16.4, 16.4, 2, 1), rounds([(0, 0), (-taper, high, 0.7), (-taper - 2.6, high - 0.25)], 1), mat, foot=False)


def key_places(k, at, base, tilt=None):
    """Where the keys go: a wide key is the same one, drawn out."""
    m = tilt.to_matrix() if tilt else None
    out = []
    for x, y, wide in rows_of_keys():
        p = V(x * k, y * k, 0)
        out.append((base + (m @ p if m else p) + at, tilt, (((wide - 1) * 19 + 16.4) / 16.4 * k, k, 1)))
    return out


def laptop():
    """A thin computer, open: the screen is dark and turns on its hinge, the keys lie in a hollow, plugs are at its sides."""
    root = empty("laptop")
    out = cornered(312, 218, 10, 3)
    b = Shape()
    b.boxed(out, rounds([(-6, 2), (0, 6, 5), (0, 14, 0.8), (-1, 14.4)], 2), "alu", head=False)
    bed = rounded(288, 98, 3, 1, 0, 32)
    pad = rounded(112, 70, 4, 2, 0, -62)
    b.flat(out(1)[0], 14.4, "alu", holes=[bed, pad])
    b.hollow(bed, 14.4, 1.4, "dark-plastic")
    b.hollow(pad, 14.4, 0.3, "steel")
    b.object("base", parent=root)
    key(1.3, 0.3).many("key", key_places(0.985, V(), V(0, 32, 13)), root)
    p = Shape().block((-0.5, -0.5, -0.5), (0.5, 0.5, 0.5), "well", 0)
    p.many("plug", [(V(x, y, 9.4), None, (0.6, w, 3)) for x, y, w in ((-156, 70, 9), (-156, 54, 9), (156, 70, 9), (156, 48, 14))], root)
    f = Shape().spun(rounds([(0, 0), (6, 0, 0.6), (6, 2.6)], 1), 10, "outsole")
    f.many("foot", [(V(x * 130, y * 86, 0),) for x in (-1, 1) for y in (-1, 1)], root)
    hinge = V(0, 104, 14)
    lid = empty("screen", hinge, root)
    s = Shape()
    s.plate(rounded(312, 214, 10, 3, 0, 110), -5.4, 0, "alu", bevel=1)
    s.flat(rounded(309, 211, 9, 3, 0, 110), 0.1, "black-glass")
    s.post((-120, 0, -1.6), (120, 0, -1.6), 3.6, 3.6, "dark-plastic", 10, 0.6)
    s.moved(turned_to((1, 0, 0), math.radians(72)).to_matrix().to_4x4()).shift(hinge)
    s.object("lid", hinge, lid)


def keyboard():
    """A keyboard on two low feet, its board a little higher behind."""
    root = empty("keyboard")
    tilt = turned_to((1, 0, 0), math.radians(4))
    m = tilt.to_matrix().to_4x4()
    base = V(0, 0, 11)
    s = Shape()
    s.boxed(cornered(302, 112, 7, 3), rounds([(-4, -8), (0, -5, 3), (0, 3, 1.4), (-3, 4.4)], 2), "grey-body", head=False)
    bed = rounded(287, 97, 3, 1)
    s.flat(cornered(302, 112, 7, 3)(3)[0], 4.4, "grey-body", holes=[bed])
    s.hollow(bed, 4.4, 3.4, "well")
    s.moved(m).shift(base).object("board", parent=root)
    key(8, 1.7, "white-body").many("key", key_places(1, V(), base + tilt.to_matrix() @ V(0, 0, 1.2), tilt), root)
    f = Shape().block((-16, -5, 0), (16, 5, 9), "dark-plastic", 1, "+z")
    f.many("foot", [(V(x, 44, 0),) for x in (-112, 112)], root)
    grounded(root)


def mouse():
    """A mouse: a back for the palm, two keys with a gap between them, the wheel in it."""
    root = empty("mouse")
    long = 112.0
    high = table([(0, 14), (0.12, 25), (0.4, 37), (0.62, 36.5), (0.84, 26), (1, 12)])
    side = table([(0, 24), (0.06, 28), (0.25, 30), (0.5, 28.6), (0.75, 31), (0.93, 27), (1, 20)])
    s = Shape()

    def top(t, k, lift=0.0):
        # From one side over the back to the other; t: from the front to behind.
        a = math.pi * k
        c, e = math.cos(a), math.sin(a)
        w = side(t)
        round_ = 0.62
        x = w * math.copysign(abs(c) ** round_, c)
        z = 4 + (high(t) - 4) * e ** 0.75
        bow = (1 - (x / 34) ** 2)
        y = -long / 2 + long * t + (-7 * (1 - ease(t, 0, 0.35)) + 9 * ease(t, 0.65, 1)) * bow
        return V(x, y, z + lift)
    ts = [0, 0.05, 0.14, 0.28, 0.46, 0.5, 0.66, 0.82, 0.94, 1]
    ks = [0, 0.04, 0.12, 0.24, 0.37, 0.484, 0.516, 0.63, 0.76, 0.88, 0.96, 1]
    def mat(t, k):
        if t < 0.46 and 0.484 < k < 0.516 or 0.46 < t < 0.48 and 0.12 < k < 0.88:
            return "well"
        return "white-body"
    ts[5] = 0.472
    s.grid(top, ts, ks, mat)
    foot = [V(p.x, p.y, 4) for p in (*(top(t, 0) for t in ts), *(top(1, k) for k in ks[1:-1]), *(top(t, 1) for t in ts[::-1]), *(top(0, k) for k in ks[-2:0:-1]))]
    s.flat([(p.x, p.y) for p in foot], 0.6, "grey-body", down=True)
    ring_ = foot + foot[:1]
    for a, b in zip(ring_, ring_[1:]):
        out = V((a + b).x, (a + b).y - 0).normalized()
        s.outward([s.put(p, V(p.x, p.y).normalized()) for p in (a, b, V(b.x, b.y, 0.6), V(a.x, a.y, 0.6))], out, "grey-body")
    for t, near in ((0, 1), (1, -1)):
        ends = [top(t, k) for k in ks]
        way = V(0, -near, 0.25).normalized()
        base = [V(p.x, p.y, 4) for p in ends]
        for a, b, c, d in zip(ends, ends[1:], base[1:], base):
            if max((a - d).length, (b - c).length) > 0.02:
                corners = [a, b, c, d] if (a - d).length > 0.02 and (b - c).length > 0.02 else [a, b, c] if (b - c).length > 0.02 else [a, b, d]
                s.outward([s.put(p, way) for p in corners], way, "white-body")
    s.object("body", parent=root)
    w = placed(Shape().spun(rounds([(0, -3.4), (8.4, -3.4, 1), (9, 0, 2), (8.4, 3.4, 1), (0, 3.4)], 2), 16, "key-rubber"), (0, 0, 0), (0, 1, 0), 90)
    w.shift(top(0.24, 0.5, -5.4)).object("wheel", top(0.24, 0.5, -5.4), root)
    grounded(root)


def mouse_pad():
    """A mat of cloth on rubber, its edge sewn round."""
    s = Shape()
    s.plate(rounded(258, 208, 11, 3), 0, 2.2, "outsole", bevel=0.1)
    s.flat(rounded(256, 206, 10, 3), 2.5, "nap-blue")
    way = line([V(*p, 1.5) for p in rounded(258, 208, 11, 3)], closed=True)
    ts = fit(way, 25, even=0.02)
    s.swept(way, ts, oval(3.4, 2.9), ring(6), "linen-pipe", closed=True, uv=lambda t, a: (t * way.length, a * 2))
    s.set_down().object("pad")


def monitor():
    """A wide screen on a stand: it slides on its post and nods on its joint. It is dark."""
    root = empty("monitor")
    b = Shape()
    b.boxed(cornered(240, 190, 14, 3), rounds([(-2, 0), (0, 1.4), (0, 9, 2.4), (-3, 10)], 1), "grey-body")
    b.block((-32, 34, 9), (32, 62, 420), "grey-body", 4, "-z")
    b.shift(V(0, 10, 0)).object("stand", parent=root)
    at = V(0, 36, 372)
    head = empty("screen", at, root)
    s = Shape()
    x, z0, z1, y = 308.0, 190.0, 552.0, -4.0
    s.block((-x, y, z0), (x, y + 14, z1), "dark-plastic", 1.6)
    s.also(Shape().plate(rounded(330, 210, 26, 3, 0, 372), 0, 20, "dark-plastic", bevel=6).moved(UPRIGHT).shift(V(0, y + 33, 0)))
    s.outward([s.put(V(a, y - 0.1, c), V(0, -1, 0)) for a, c in ((-x + 7, z0 + 16), (x - 7, z0 + 16), (x - 7, z1 - 7), (-x + 7, z1 - 7))], V(0, -1, 0), "black-glass")
    s.block((-46, y + 30, 326), (46, y + 48, 418), "grey-body", 3, "-y")
    s.object("panel", at, head)
    p = Shape().block((-0.5, -0.5, -0.5), (0.5, 0.5, 0.5), "well", 0)
    p.many("plug", [(V(a, y + 26, 266.8), None, (w, 9, 0.6)) for a, w in ((-60, 16), (-30, 16), (0, 17), (40, 9))], head)
    k = Shape().block((-7, -1.8, -1.6), (7, 1.8, 0.4), "grey-body", 0.4, "+z")
    k.many("button", [(V(a, y + 7, z0),) for a in (250, 270)], head)


def tablet():
    """A tablet that lies on its back: dark glass to the edge of a thin plate, buttons on its side."""
    root = empty("tablet")
    out = cornered(250, 176, 13, 4)
    s = Shape()
    s.boxed(out, rounds([(-2, 0), (0, 1.8, 1.6), (0, 5.2, 0.6), (-0.8, 6.2)], 2), "alu", head=False)
    s.flat(out(0.8)[0], 6.2, "black-glass")
    s.object("body", parent=root)
    k = Shape().block((-9, -0.6, -1.1), (9, 0.6, 1.1), "steel", 0.4, "-y")
    k.many("button", [(V(x, 88, 3.6),) for x in (92, 66)], root)
    p = Shape().block((-0.3, -4.6, -1.4), (0.1, 4.6, 1.4), "well", 0, "+x")
    p.object("plug", V(-125, 0, 3.3), root)
    grounded(root)


def calculator():
    """A calculator: rows of keys with signs instead of figures, a slanting window, a strip that light feeds."""
    root = empty("calculator")
    lean = lambda p: V(p.x, p.y, p.z + (p.z / 14) * 7 * ease(p.y, -70, 76))
    s = Shape()
    out = cornered(104, 150, 7, 3)
    s.boxed(out, rounds([(-3, 0), (0, 2.4, 2), (0, 12, 1.6), (-3, 14)], 1), "white-body", head=False)
    window = [(-43, 38), (43, 38), (43, 62), (-43, 62)]
    s.flat(out(3)[0], 14, "white-body", holes=[window])
    s.hollow(window, 14, 1, "grey-body", floor=False)
    s.flat(window, 13, "lcd")
    s.flat([(8, 66), (43, 66), (43, 71), (8, 71)], 14.1, "black-glass")
    s.bent(lean)
    s.object("body", parent=root)
    k = Shape().boxed(cornered(15, 12, 2.4, 2), rounds([(0, 0), (0, 3.4, 0.9), (-3, 3.4)], 1), "dark-plastic", foot=False)
    slope = turned_to((1, 0, 0), math.atan2(7, 146))
    places, signs = [], []
    for i in range(5):
        for j in range(5):
            x, y = -36 + 18 * i, 26 - 21 * j + 3
            at = lean(V(x, y, 14))
            places.append((at, slope))
            signs.append((at + V(0, 0, 3.5), slope, (1.6, 1, 1) if (i * 3 + j) % 4 == 0 else (1, 1.6, 1) if (i + j) % 3 else (1, 1, 1)))
    k.many("key", places, root)
    m = Shape()
    m.flat([(-1.4, -0.9), (1.4, -0.9), (1.4, 0.9), (-1.4, 0.9)], 0, "paper")
    m.many("sign", signs, root)
