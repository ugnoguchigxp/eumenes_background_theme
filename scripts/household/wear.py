"""What one wears and carries, and what cares for it."""
import math

from footwear import SLIPPER, Foot, bezier, looks, loop, sole
from kit import TAU, V, Shape, along, circle, cornered, ease, empty, fit, grounded, inset, lathe, line, mirror, mix, oval, placed, ring, rounded, rounds, shaped, steps, table, turned_to
from mathutils import Matrix


def folds(s, wide, deep, layer, n, mat, first=1, plump=0.96):
    """Cloth folded to and fro, n layers one over the other; `first`: the side where the lowest fold is."""
    pts = []
    for k in range(n):
        side = first if k % 2 == 0 else -first
        z = layer * (k + 0.5)
        pts += [(-side * (wide / 2 - (layer / 2 if k else 0)), 0, z), (side * (wide / 2 - (layer / 2 if k < n - 1 else 0)), 0, z)]
    row = [V(*p) for p in pts]
    path = [row[0]]
    for k in range(1, len(row)):
        if k % 2 == 0:
            # Round the fold: a half circle from one layer up to the next.
            a, b = row[k - 1], row[k]
            out = math.copysign(1, a.x)
            path += [(a + b) / 2 + V(out * layer / 2 * math.sin(t), 0, -layer / 2 * math.cos(t)) for t in (math.pi / 4, math.pi / 2, 3 * math.pi / 4)]
        path.append(row[k])
    way = along(path)
    walked, ts = 0.0, [0.0]
    for a, b in zip(path, path[1:]):
        walked += (b - a).length
        ts.append(min(1.0, walked / way.length))
    s.sheet(lambda u, v: way(u) + V(0, v * deep / 2, 0), ts, [-1, 0, 1], layer * plump, mat)
    return s


def tuft_rows(name, root, at, wide, long, nx, ny, r, high, mat):
    """A field of tufts that hang down from the point `at`."""
    t = Shape().post((0, 0, 0), (0, 0, -high), r * 0.8, r, mat, 5, high * 0.05, (False, True))
    t.many(name, [(at + V((i / (nx - 1) - 0.5) * wide, (j / (ny - 1) - 0.5) * long, 0),) for i in range(nx) for j in range(ny) if (2 * i / (nx - 1) - 1) ** 4 + (2 * j / (ny - 1) - 1) ** 4 < 1.3], root)


# ---- At the door -------------------------------------------------------------------------------------------

LOAFER = Foot(282, [(0, 0, 0), (0.03, -19, 19), (0.12, -32, 32), (0.26, -32, 33), (0.42, -31, 37), (0.58, -39, 44), (0.7, -45, 46), (0.82, -42, 40), (0.92, -31, 27), (0.975, -19, 12), (1, -4, -4)])


def leather_shoes():
    """Slip-on shoes of brown leather: a strap and a seam cross the instep, the heel is a piece of its own under the sole."""
    foot = LOAFER
    root = empty("shoes")
    left = empty("left", V(56, 0, 0), root)
    s = Shape()
    spring = lambda y: 7 * ease(-y, 40, 141) ** 1.4 + 9 * ease(y, 8, 52)
    half = [(0.0, V(0, 131, 74)), (0.04, V(15, 125, 70)), (0.1, V(27, 108, 62)), (0.18, V(33, 74, 55)), (0.26, V(33, 36, 58)), (0.32, V(28, 8, 68)), (0.38, V(21, -12, 78)), (0.45, V(10, -24, 82))]
    edge = loop(half + [(0.5, V(0, -27, 82.6))] + [(1 - t, V(-p.x, p.y, p.z)) for t, p in half[:0:-1]])

    def upper(u, v, inward=0.0):
        q, out = foot.at(u, 3 + inward)
        base = V(q.x, q.y, 15 + spring(q.y))
        t = edge(u) - V(out.x, out.y, 0) * inward * (0.4 if inward else 0)
        o = V(out.x, out.y, 0)
        flat = V(t.x - base.x, t.y - base.y, 0)
        rise = t.z - base.z
        toe = ease(-q.y, 20, 118)
        c1 = base + V(0, 0, 1) * mix(0.42 * rise, 23, toe) + o * mix(3, 1, toe)
        c2 = t - flat * mix(0.1, 0.5, toe) - V(0, 0, 1) * mix(0.34 * rise, 2, toe) + o * 2
        return bezier(base, c1, c2, t, v)
    ss = [0, 0.03, 0.07, 0.12, 0.18, 0.25, 0.31, 0.36, 0.4, 0.44, 0.47, 0.485, 0.5]
    ss += [1 - k for k in ss[-2::-1]]
    s.grid(upper, ss, [0, 0.16, 0.36, 0.6, 0.82, 1], "brown-leather", flip=True, shut_u=True)
    def lining(u, k):
        if k < 0.1:
            _, out = foot.at(u)
            return upper(u, 1) - V(out.x * 1.8, out.y * 1.8, 0.8) * (k > 0)
        v = 1 - 0.96 * k
        return upper(u, v) - looks(upper, u, v) * 2.2
    s.grid(lining, ss, [0, 0.03, 0.5, 1], "tan", flip=True, shut_u=True)
    s.flat(foot.ring(ss[:-1], 3), 26, "tan")

    def cross(y):
        """Over the instep where it is at y: from one side of the sole to the other."""
        ends = [next(k / 400 for k in (range(200) if d > 0 else range(400, 200, -1)) if foot.at(k / 400, 3)[0].y < y) for d in (1, -1)]

        def at(t):
            u = mix(*ends, t)
            lo, hi = 0.0, 1.0
            for _ in range(24):
                mid = (lo + hi) / 2
                lo, hi = (mid, hi) if upper(u, mid).y < y else (lo, mid)
            return upper(u, (lo + hi) / 2), V(*(foot.at(u)[1] * (abs(2 * t - 1) ** 3)), 0.75).normalized()
        return at
    seams = [cross(y) for y in (-44, -66, -72)]
    ts = [0.03, 0.12, 0.26, 0.42, 0.58, 0.74, 0.88, 0.97]
    band = lambda t, k: (lambda a, b: a[0].lerp(b[0], k) + a[1] * 1.7)(seams[0](t), seams[1](t))
    s.sheet(band, ts, [0, 0.5, 1], 1.8, "brown-leather")
    way = line([seams[2](t)[0] + seams[2](t)[1] * 0.2 for t in ts])
    s.rod(way, steps(9), oval(1.7, 1.7), 5, "brown-edge")
    sole(s, foot, ss, [(9, 2, "brown-edge"), (10, -1.6, "brown-edge"), (15, -1.8, "brown-edge"), (16.4, 3.6, None)], lambda y: spring(y))
    s.also(Shape().flat(foot.ring(ss[:-1], 2), 9, "outsole", down=True).bent(lambda p: p + V(0, 0, spring(p.y))))
    # The heel: under the last third, cut straight in front.
    back = [foot.at(k, 1.5)[0] for k in (*steps(6, 0.72, 0.97), 0, *steps(6, 0.03, 0.28))]
    heel = [(p.x, max(p.y, 60)) for p in back if p.y > 48]
    if sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(heel, heel[1:] + heel[:1])) < 0:
        heel = heel[::-1]
    s.plate(heel, 0, 19, "brown-edge", bevel=1)
    s.shift(V(56, 0, 0)).object("shoe", V(56, 0, 0), left)
    mirror(left, "right", V(-56, 0, 0))


def sandals():
    """Sandals: a thick sole that is hollow for the foot, two straps over it, one of them with a buckle."""
    foot = SLIPPER
    root = empty("sandals")
    left = empty("left", V(58, 0, 0), root)
    s = Shape()
    ss = [0, 0.02, 0.05, 0.1, 0.18, 0.27, 0.35, 0.41, 0.45, 0.48, 0.5]
    ss += [1 - k for k in ss[-2::-1]]
    sole(s, foot, ss, [(0, 5, "outsole"), (2, 2.5, "outsole"), (7, 2, "cork"), (22, 0.4, "cork"), (25, 2, "suede"), (24, 7, "suede"), (20, 15, None)], lambda y: 0)
    s.flat(foot.ring(ss[:-1], 15), 20, "suede")
    s.flat(foot.ring(ss[:-1], 5), 0, "outsole", down=True)

    def strap(y0, y1, high, lift=0.0):
        def at(t, k):
            y = mix(y0, y1, k)
            xs = [foot.at(j / 100, 1)[0] for j in range(100)]
            near = [p.x for p in xs if abs(p.y - y) < 7]
            lo, hi = min(near), max(near)
            a = math.pi * t
            c = math.cos(a)
            return V(mix(lo, hi, 0.5 + 0.5 * math.copysign(abs(c) ** 0.8, c)) + math.copysign(1.6, c) * (1 - abs(2 * t - 1) ** 6), y - 8 * math.sin(a), 10 + (high - 10 + lift) * math.sin(a) ** 0.62)
        return at
    ts = [0, 0.02, 0.08, 0.2, 0.35, 0.5, 0.65, 0.8, 0.92, 0.98, 1]
    s.sheet(strap(-78, -42, 58), ts, [0, 0.5, 1], 2.6, "brown-leather")
    over = strap(-26, 6, 72)
    s.sheet(over, ts, [0, 0.5, 1], 2.6, "brown-leather")
    # The buckle on the outer side, and the strap's end that goes through it.
    p = over(0.22, 0.5)
    n = (over(0.22, 0.9) - over(0.22, 0.1)).cross(over(0.3, 0.5) - over(0.14, 0.5)).normalized()
    n = n if n.z > 0 else -n
    side = V(0, 1, 0)
    up = n.cross(side).normalized()
    frame = Matrix((side, up, n)).transposed().to_4x4()
    frame.translation = p + n * 3.4
    b = Shape()
    b.plate(rounded(42, 24, 4, 2), -1.3, 1.3, "nickel", bevel=0.7, holes=[rounded(34, 15, 2, 1)])
    b.block((-1.2, -8, -1), (1.2, 10, 1.8), "nickel", 0.5)
    s.also(b.moved(frame))
    s.shift(V(58, 0, 0)).object("sandal", V(58, 0, 0), left)
    mirror(left, "right", V(-58, 0, 0))


def shoe_brush():
    """A brush for shoes: a back of wood that fits the hand, its bristles on the ground."""
    root = empty("brush")
    s = Shape()
    s.boxed(cornered(52, 168, 24, 5), rounds([(-4, 20), (0, 21, 1), (0, 32, 5), (-7, 37, 6), (-3, 44, 6), (-14, 50)], 2), "beech-up")
    s.object("back", parent=root)
    tuft_rows("tuft", root, V(0, 0, 21), 38, 148, 5, 15, 3.6, 21, "bristle-dark")


def shoe_cream():
    """A flat tin of shoe cream; the lid is turned off by the little lever at its side."""
    root = empty("tin")
    lathe("tin", [(rounds([(0, 1), (33, 1), (34, 0, 0.6), (35.6, 0, 0.8), (35.6, 12), (34.4, 12), (34.4, 2), (0, 2)]), "tin")], 40, 4, root)
    lathe("lid", [(rounds([(35.9, 0), (37, 0, 0.5), (37, 11.4, 1.4), (33, 12.6, 0.6), (32, 11.8), (0, 11.8)]), "tin"), (rounds([(31, 11.9), (0, 11.9)]), "print-dark")], 40, 4, root, V(0, 0, 7))
    k = Shape().block((-7, -40.6, 9), (7, -36.4, 10.6), "brass", 0.5)
    k.block((-3, -39, 6), (3, -35, 13), "brass", 0.5)
    k.object("lever", V(0, -37, 10), root)


def folding_umbrella():
    """A short umbrella in its sleeve: the handle with its loop at one end, the ferrule at the other."""
    root = empty("umbrella")
    s = Shape()
    way = line([(0, 92, 24), (0, -118, 24)])
    wide = table([(0, 17), (0.06, 21), (0.5, 22.6), (0.92, 19), (1, 13)])
    s.swept(way, [0, 0.04, 0.2, 0.5, 0.8, 0.94, 1], lambda t, a: (wide(t) * (1 + 0.05 * math.sin(5 * a + 3 * t)) * math.cos(a), wide(t) * (1 + 0.05 * math.sin(5 * a + 3 * t)) * math.sin(a)), ring(15), "umbrella")
    s.object("sleeve", V(0, 0, 24), root)
    h = Shape()
    h.also(placed(Shape().spun(rounds([(0, 0), (15, 0, 3), (18, 14, 8), (15, 50, 8), (12, 60)]), 20, "dark-plastic"), (0, 148, 24), (1, 0, 0), 90))
    h.also(placed(Shape().spun(rounds([(13.4, 3), (8, 3.6), (7, 6, 1), (4, 9, 1), (4, 22, 2), (0, 23)]), 12, "nickel"), (0, -115, 24), (1, 0, 0), 90))
    h.object("handle", V(0, 118, 24), root)
    r = Shape().pipe([(0, 146, 24), (10, 178, 14), (26, 206, 2.4), (6, 224, 2.2), (-16, 200, 2.4), (-6, 172, 14), (0, 147, 24)], 1.7, "dark-plastic", n=14, sides=6)
    r.object("loop", V(0, 146, 24), root)
    grounded(root)


def door_mat():
    """A mat of short stiff pile with a band sewn round it."""
    s = Shape()
    out = cornered(750, 450, 14, 2)
    s.walled(out, [(3, 0, -80, "outsole"), (0, 1, -20, "outsole"), (0, 6, 20, "outsole"), (3, 8, 60, "outsole"), (26, 8.4, 88, "outsole"), (27, 9, 120, "coir"), (31, 14, 150, "coir"), (38, 15, 88, None)])
    s.flat(out(3)[0], 0, "outsole", down=True)
    k = out(38)[0]
    s.flat(k, 15, "coir")
    s.object("mat")


def coat_hooks():
    """A board for the wall with four bent hooks. Its origin is on the wall."""
    root = empty("hooks")
    Shape().block((-300, -18, -38), (300, 0, 38), "oak", 3).object("board", parent=root)
    h = Shape()
    h.pipe([(0, -18, 14), (0, -46, 10), (0, -66, 22), (0, -72, 44)], 4.4, "nickel", bend=14, sides=8, n=9, up=(1, 0, 0), ends=(False, False))
    h.pipe([(0, -18, -12), (0, -36, -26), (0, -50, -22), (0, -54, -6)], 4, "nickel", bend=9, sides=8, n=8, up=(1, 0, 0), ends=(False, False))
    for p, r in ((V(0, -72, 46), 8), (V(0, -54, -4), 7)):
        h.also(Shape().spun([(r * math.cos(a), r * math.sin(a), math.cos(a), math.sin(a)) for a in steps(6, -math.pi / 2, math.pi / 2)], 10, "nickel").shift(p))
    h.block((-9, -21, -26), (9, -17, 26), "nickel", 1.5)
    h.many("hook", [(V(x, 0, 0),) for x in (-210, -70, 70, 210)], root)


# ---- In the pocket -----------------------------------------------------------------------------------------

def stitched(s, outline, z, mat="stitch"):
    """A seam as one thin raised line a little within an outline."""
    way = along([V(*p, z) for p in (*outline, outline[0])])
    ts, walked = [0.0], 0.0
    for a, b in zip(outline, outline[1:] + outline[:1]):
        walked += math.dist(a, b)
        ts.append(min(1.0, walked / way.length))
    return s.swept(way, ts, oval(1.1, 0.7), ring(4), mat)


def card_case():
    """A case for a pass: leather sewn round three sides, a notch from which the card is pushed."""
    root = empty("case")
    out = shaped([(-52, -36, 6), (52, -36, 6), (52, 36, 6), (14, 36, 3), (10, 27, 8), (-10, 27, 8), (-14, 36, 3), (-52, 36, 6)], 3)
    s = Shape()
    s.plate(out, 0, 1.6, "brown-leather", bevel=0.5)
    s.plate(out, 2.6, 4.2, "brown-leather", bevel=0.5)
    s.plate(inset(out, 0.6), 1.4, 2.8, "brown-edge", bevel=0)
    stitched(s, cornered(98, 66, 4, 2)()[0], 4.3)
    s.object("case", parent=root)
    Shape().plate(rounded(85.6, 54, 3, 3, 0, 3), 1.8, 2.5, "card", bevel=0.2).object("card", V(0, 3, 1.8), root)


def wallet():
    """A wallet folded in two: layers of leather with cards between them, the fold at one side."""
    root = empty("wallet")
    s = Shape()
    way = line([(46, 0, 1.2), (0, 0, 1.2), (-44, 0, 1.2), (-52, 0, 5), (-53, 0, 9), (-51, 0, 13), (-43, 0, 17.4), (0, 0, 18.4), (47, 0, 17.6)])
    s.sheet(lambda u, v: way(u) + V(0, v * 47, 0), fit(way, 11, even=0.4), [-1, -0.94, 0, 0.94, 1], 2, "brown-leather")
    for z, x, mat in ((3.6, 44, "tan"), (5.8, 42, "tan"), (8, 43, "print-green"), (10.2, 41, "card"), (12.4, 43, "tan"), (14.6, 44, "tan")):
        s.block((-44 if mat in ("tan",) else -42, -45, z), (x, 45, z + 1.9), mat, 0.5)
    stitched(s, cornered(86, 88, 5, 2)()[0], 19.4)
    s.object("wallet", parent=root)
    grounded(root)


def seal():
    """A name seal with its cap: a small round bar; nothing is cut into its face."""
    root = empty("seal")
    s = placed(Shape().spun(rounds([(0, 0), (5.2, 0, 0.6), (5.6, 2, 1), (5.6, 58, 2.4), (0, 60)]), 20, "walnut"), (0, 30, 6), (1, 0, 0), 90)
    s.object("seal", V(0, 0, 6), root)
    c = placed(Shape().spun(rounds([(5.7, 0), (6, 0), (6, 17, 1.6), (0, 18)]), 20, "dark-plastic"), (0, -19, 6), (1, 0, 0), 90)
    c.object("cap", V(0, -28, 6), root)
    grounded(root)


def seal_case():
    """A small case, round at its ends, that opens along its side; the seal goes into it."""
    root = empty("case")
    out = cornered(26, 86, 11, 4)
    for name, rows, at in (("lower", [(-7, 0), (-1.6, 2, 6), (0, 9.4), (-1.4, 9.4), (-3, 4, 3), (-8, 3)], 0), ("upper", [(-8, 16), (-3, 15, 3), (-1.4, 9.8), (0, 9.8), (-1.6, 17.6, 6), (-7, 19.6)], 9.8)):
        s = Shape().boxed(out, rounds(rows, 2), "brown-leather")
        s.object(name, V(13 if at else 0, 0, at), root)
    k = Shape().block((-14.6, -5, 7), (-12.6, 5, 13), "gold", 0.6)
    k.object("clasp", V(-13, 0, 10), root)


def wrist_watch():
    """A watch that lies on its side of the strap: glass, hands and crown, the strap closed by its buckle."""
    root = empty("watch")
    # The strap stands as a loop, the case on top of it.
    c = Shape()
    c.spun(rounds([(0, 0), (17, 0, 1), (19, 2.4, 2), (19, 7, 1), (17.4, 9), (16.2, 9), (16.2, 7.6), (0, 7.6)]), 28, "steel")
    c.flat(circle(16.1, 28), 7.7, "dial")
    c.post((18, 0, 4.6), (22.4, 0, 4.6), 2.6, 2.6, "steel", 10, 0.5, (False, True))
    for d in (-1, 1):
        for x in (-10.4, 10.4):
            c.block((x - 1.6, min(d * 15, d * 23), 0.6), (x + 1.6, max(d * 15, d * 23), 5.4), "steel", 0.7)
    top = V(0, 0, 52)
    c.shift(top).object("case", top, root)
    lathe("glass", [(rounds([(16.4, 8), (16.4, 9.2, 0.6), (14, 9.9), (0, 10)]), "lens")], 28, 4, root, top)
    m = Shape().block((-0.5, 12, 7.7), (0.5, 15, 8), "print-dark", 0, "-z")
    m.many("mark", [(top, turned_to((0, 0, 1), k * TAU / 12)) for k in range(12)], root)
    for name, long, wide, z, a in (("hour-hand", 8.6, 1.5, 8.2, 0.9), ("minute-hand", 13, 1.1, 8.6, -1.1)):
        h = Shape().block((-wide / 2, -2.4, z), (wide / 2, long, z + 0.3), "steel", 0)
        h.many(name, [(top, turned_to((0, 0, 1), a))], root)
    s = Shape()
    way = line([(0, -20, 54), (0, -29, 46), (0, -33, 28), (0, -24, 9), (0, 0, 1.4), (0, 24, 9), (0, 33, 28), (0, 29, 46), (0, 20, 54)])
    s.sheet(lambda u, v: way(u) + V(v * mix(8, 9.6, abs(2 * u - 1) ** 2), 0, 0), fit(way, 18, even=0.5), [-1, 0, 1], lambda u, v: 1.7, "brown-leather")
    s.object("strap", top, root)
    b = Shape().plate(rounded(24, 13, 3, 2), 0, 1.6, "steel", bevel=0.6, holes=[rounded(18, 7.6, 1.4, 1)])
    placed(b, (0, 0, -0.6), (0, 0, 1), 0).object("buckle", V(0, 0, 0), root)
    grounded(root)


def parcel():
    """A small parcel of brown card: the flaps meet on top under one band of plain tape."""
    s = Shape()
    x, y, z = 110.0, 80.0, 90.0
    s.block((-x, -y, 0), (x, y, z), "kraft", 0.8, "+z")
    for d in (-1, 1):
        a, b = sorted((d * y, d * 0.6))
        s.block((-x, a, z - 0.8), (x, b, z + 1.6), "kraft", 0.6)
    s.sheet(lambda u, v: V(*tape(u, x, z), v * 24).xzy, [0, 0.16, 0.17, 0.83, 0.84, 1], [-1, 1], 0.3, "card")
    s.object("parcel")


def tape(u, x, z):
    way = [(0, (-x - 0.3, z - 44)), (0.16, (-x - 0.3, z + 1.2)), (0.17, (-x + 0.5, z + 1.9)), (0.83, (x - 0.5, z + 1.9)), (0.84, (x + 0.3, z + 1.2)), (1, (x + 0.3, z - 44))]
    for (a, p), (b, q) in zip(way, way[1:]):
        if u <= b:
            return [mix(m, n, (u - a) / (b - a)) for m, n in zip(p, q)]


def shopping_bag():
    """A cloth bag folded flat, its two handles laid over it."""
    root = empty("bag")
    folds(Shape(), 190, 230, 3.4, 5, "sack").object("bag", parent=root)
    h = Shape()
    for x, z in ((-34, 18.4), (-22, 20)):
        way = line([(x - 26, 112, z), (x - 28, 20, z), (x - 10, -52, z + 0.6), (x + 26, -56, z + 0.6), (x + 46, 14, z), (x + 44, 112, z)])
        out = lambda t: (way(min(1, t + 0.01)) - way(max(0, t - 0.01))).cross(V(0, 0, 1)).normalized()
        h.sheet(lambda t, v: way(t) + out(t) * v * 9, fit(way, 12, even=0.4), [-1, 1], 1.7, "linen-pipe")
    h.object("handles", parent=root)


# ---- Beside the bed ----------------------------------------------------------------------------------------

def hanger():
    """A hanger of wood with a bar and a hook that turns. It hangs from its origin."""
    root = empty("hanger")
    w = Shape()
    way = line([(-212, 0, -106), (-190, 0, -92), (-110, 0, -68), (-34, 0, -50), (0, 0, -46), (34, 0, -50), (110, 0, -68), (190, 0, -92), (212, 0, -106)])
    size = table([(0, 7), (0.05, 10), (0.25, 9), (0.5, 12), (0.75, 9), (0.95, 10), (1, 7)])
    w.rod(way, [0, 0.015, 0.06, 0.16, 0.3, 0.42, 0.5, 0.58, 0.7, 0.84, 0.94, 0.985, 1], lambda t, a: (size(t) * math.cos(a), size(t) * 1.35 * math.sin(a)), 10, "beech", up=(0, 1, 0))
    w.post((-176, 0, -90), (-176, 0, -122), 4, 4, "beech-up", 8, ends=(False, True))
    w.post((176, 0, -90), (176, 0, -122), 4, 4, "beech-up", 8, ends=(False, True))
    w.post((-180, 0, -120), (180, 0, -120), 5, 5, "beech", 10, 1)
    w.object("wood", parent=root)
    h = Shape().pipe([(0, 0, -40), (0, 0, -24), (4, 0, -14), (20, 0, 4), (17, 0, 24), (0, 0, 32), (-17, 0, 24), (-21, 0, 8)], 1.7, "steel", n=14, sides=7, up=(0, 1, 0))
    h.shift(V(0, 0, -33.8)).object("hook", V(0, 0, -50), root)


def socks():
    """A pair of socks laid together and folded once, the ribbed ends uppermost."""
    root = empty("socks")
    s = Shape()
    way = line([(0, 52, 4), (0, -10, 4), (0, -66, 5), (0, -78, 12), (0, -66, 19), (0, -10, 21), (0, 44, 22)])
    wide = table([(0, 34), (0.08, 41), (0.3, 42), (0.44, 38), (0.6, 37), (0.8, 35), (1, 36)])
    s.rod(way, [0, 0.03, 0.1, 0.24, 0.36, 0.45, 0.487, 0.516, 0.545, 0.585, 0.78, 0.9, 1], lambda t, a: ((2.6 + 0.7 * math.sin(a * 2 + t * 6) * ease(abs(t - 0.5), 0.1, 0.3)) * math.sin(a), -wide(t) * math.copysign(abs(math.cos(a)) ** 0.6, math.cos(a)) * (0.86 if t < 0.02 else 1)), 10, "sock", up=(1, 0, 0))
    s.rod(line([(3, 47, 11.6), (3, -8, 11.8), (3, -52, 12)]), [0, 0.06, 0.5, 0.94, 1], lambda t, a: (37 * math.copysign(abs(math.cos(a)) ** 0.6, math.cos(a)), 3 * math.sin(a)), 10, "sock", up=(0, 0, 1))
    s.object("socks", parent=root)
    grounded(root)


def pyjamas():
    """Pyjamas folded: the trousers below, above them the jacket with its collar, piping and three buttons."""
    root = empty("pyjamas")
    folds(Shape(), 250, 300, 9, 3, "pyjama").object("trousers", parent=root)
    j = folds(Shape(), 252, 290, 9, 2, "pyjama", -1).shift(V(0, 0, 27.6))
    # The front's edge, and the collar laid open.
    j.sheet(lambda u, v: V(v * 9 - 2, 140 - 280 * u, 46 + 0.8 * math.cos(v)), steps(3), [-1, 0, 1], 1.8, "pyjama")
    for d in (-1, 1):
        leaf = shaped([(0, 0), (d * 78, 34), (d * 66, -40, 6), (d * 12, -66, 4)][::-d], 2)
        j.also(Shape().plate(leaf, 0, 3.2, "pyjama", bevel=1.2).shift(V(-2, 104, 46.4)))
        way = along([V(-2 + d * x, 104 + y, 49.4) for x, y in ((78, 34), (66, -40), (12, -66), (0, 0))])
        j.rod(way, [0, 0.45, 0.78, 1], oval(2.4, 2.4), 5, "hanky-band")
    j.object("jacket", V(0, 0, 27.6), root)
    b = Shape().spun(rounds([(0, 0), (5.4, 0), (5.8, 1.6, 0.8), (4, 2.2), (0, 1.4)]), 14, "button")
    b.many("button", [(V(-2, y, 47.4),) for y in (24, -36, -96)], root)
    grounded(root)


def eye_mask():
    """A mask for the eyes: padded cloth with a bound edge, its band of elastic in a loop behind it."""
    root = empty("mask")
    out = line([(0, 20, 0), (30, 32, 0), (72, 36, 0), (98, 16, 0), (92, -18, 0), (58, -38, 0), (24, -26, 0), (0, -8, 0), (-24, -26, 0), (-58, -38, 0), (-92, -18, 0), (-98, 16, 0), (-72, 36, 0), (-30, 32, 0)], closed=True)
    s = Shape()
    us = fit(out, 30, even=0.5)

    def at(u, k, up):
        p = out(u)
        q = V(p.x * k, p.y * k + 2 * (1 - k), 0)
        full = (1 - k ** 4) ** 0.7
        return q + V(0, 0, 5 + (1.4 + 3.6 * full if up else -1.4 - 1.2 * full))
    s.grid(lambda u, k: at(u, k, 1), us, [1, 0.94, 0.75, 0.4, 0], "nap-blue", shut_u=True, flip=True)
    s.grid(lambda u, k: at(u, k, 0), us, [1, 0.94, 0.5, 0], "cotton-blue", shut_u=True)
    s.swept(lambda t: out(t) + V(0, 0, 5), us, oval(4, 5), ring(6), "lining", closed=True)
    s.object("mask", parent=root)
    b = Shape()
    way = line([(96, 0, 5), (112, 24, 6), (84, 66, 7), (0, 84, 7), (-84, 66, 7), (-112, 24, 6), (-96, 0, 5)])
    b.sheet(lambda u, v: way(u) + V(0, 0, v * 5.6 * ease(min(u, 1 - u), 0, 0.12) + 0.001 * v), steps(16), [-1, 1], 1.2, "lining")
    b.object("band", parent=root)
    grounded(root)


def hand_cream():
    """A tube that lies: flat where it is pressed together, round at its neck, with a screw cap."""
    root = empty("tube")
    s = Shape()

    def at(t, a):
        r = 17.5
        k = ease(t, 0.075, 0.8) ** 0.7
        w, h = mix(27.4, r, k), mix(0.45, r, k)
        return V(w * math.cos(a), 62 - 112 * t, h * math.sin(a) + mix(9, r, k))
    s.grid(at, [0, 0.075, 0.08, 0.2, 0.4, 0.62, 0.82, 1], steps(18, 0, TAU), lambda t, a: "print-green" if 0.2 < t < 0.4 else "white-plastic", shut_v=True, flip=True)
    s.face([s.put(at(0, a), V(0, 1, 0)) for a in steps(18, 0, TAU)[:-1]], "white-plastic", flip=True)
    s.also(placed(Shape().spun(rounds([(17.5, 0), (15, 4, 3), (8, 6)]), 18, "white-plastic"), (0, -50, 17.5), (1, 0, 0), 90))
    s.object("tube", parent=root)
    c = placed(Shape().spun(rounds([(0, 0), (13, 0, 0.6), (12, 19, 2), (0, 20)]), 18, "white-body"), (0, -56, 17.5), (1, 0, 0), 90)
    c.object("cap", V(0, -56, 17.5), root)
    grounded(root)


def hair_brush():
    """A hair brush with an oval cushion; bundles of bristles stand in it."""
    root = empty("brush")
    s = Shape()
    s.boxed(cornered(62, 104, 30, 5), rounds([(-12, 0), (0, 5, 8), (0, 9, 3), (-5, 12), (-6, 12)], 2), "walnut", head=False)
    s.boxed(cornered(62, 104, 30, 5), rounds([(-5, 11.4), (-9, 14, 4), (-22, 16)], 2), "outsole", foot=False)
    s.pipe([(0, 48, 7), (0, 70, 8), (0, 110, 9), (0, 150, 9)], lambda t: 7.4 + 2.4 * math.sin(t * 2.6), "walnut", n=6, sides=10, up=(1, 0, 0))
    s.object("handle", parent=root)
    t = Shape().post((0, 0, 0), (0, 0, 17), 1.5, 1, "bristle-dark", 5, 0.8, (False, True))
    t.many("tuft", [(V(x, y, 14.6 - 0.002 * (x * x + y * y * 0.3)), turned_to((-y, x, 0), 0.006 * math.hypot(x, y))) for x in (-16, -8, 0, 8, 16) for y in range(-38, 39, 11) if (x / 22) ** 2 + (y / 42) ** 2 < 1], root)
    grounded(root)


def hair_tie():
    """A plain band for the hair; it lies in a ring that is not quite round."""
    way = line([(26 * math.cos(a) * (1 + 0.06 * math.sin(2 * a)), 24 * math.sin(a), 2.4 + 0.5 * math.sin(3 * a)) for a in steps(18, 0, TAU)[:-1]], closed=True)
    s = Shape().swept(way, steps(28), oval(4.6, 4.6), ring(8), "nap-blue", closed=True)
    s.set_down().object("tie")


def hair_clip():
    """A clip with two rows of teeth that a spring shuts; its wings are pressed to open it."""
    root = empty("clip")
    h = Shape()
    way = table([(0, 30), (0.3, 12), (0.45, 3.6), (0.62, 14), (0.85, 13), (1, 2)])
    high = table([(0, 47), (0.3, 36), (0.45, 29), (0.62, 21), (0.85, 9), (1, 2)])
    h.sheet(lambda u, v: V(v * mix(13, 41, ease(u, 0.25, 0.6)) * (1 - 0.1 * u), -way(u), high(u)), [0, 0.15, 0.3, 0.45, 0.62, 0.75], [-1, -0.5, 0, 0.5, 1], 2.4, "tortoise")
    for k in range(6):
        x = -33 + 13.2 * k
        h.pipe([(x, -14.4, 14.6), (x, -13, 9), (x * 0.98, -2, 2)], lambda t: 2.8 - 1.5 * t, "tortoise", n=4, sides=5, up=(1, 0, 0))
    h.many("half", [(V(),), (V(5, 0, 0), turned_to((0, 0, 1), math.pi))], root)
    s = Shape().pipe([((a - 9) * 0.9, 4.4 * math.cos(a * 1.6), 29 + 4.4 * math.sin(a * 1.6)) for a in range(19)], 0.7, "steel", n=26, sides=4, up=(1, 0, 0))
    s.object("spring", V(0, 0, 29), root)
    grounded(root)


def perfume():
    """A square bottle of thick glass, a collar with its spray head, and the cap over them."""
    root = empty("perfume")
    out = cornered(48, 30, 4, 3)
    b = Shape()
    b.boxed(out, rounds([(-2, 0), (0, 0, 1.6), (0, 62, 5), (-12, 66)]), "glass", head=False)
    b.boxed(out, rounds([(-12, 66), (-3, 58, 4), (-3, 9, 3), (-12, 8)]), "glass", foot=False)
    b.object("bottle", parent=root)
    f = Shape().boxed(cornered(41.6, 23.6, 2, 2), rounds([(-3, 0), (0, 2, 1), (0, 38), (-1, 38)]), "amber")
    f.shift(V(0, 0, 8.4)).object("scent", V(0, 0, 8.4), root)
    lathe("spray", [(rounds([(0, 65), (8.4, 65), (8.4, 72, 1), (4.4, 73), (4.4, 77), (6, 77, 0.6), (6, 84, 1.4), (0, 85)]), "gold")], 20, 4, root)
    c = Shape().boxed(cornered(24, 24, 3, 3), rounds([(-1.4, 88), (-1.4, 67), (0, 67), (0, 94, 1.6), (-3, 95)]), "dark-plastic", foot=False)
    c.object("cap", V(0, 0, 67), root)


def jewel_box():
    """A little box with a soft lining and two rolls for rings; its lid stands on two hinges."""
    root = empty("box")
    out = cornered(100, 100, 9, 3)
    b = Shape()
    b.boxed(out, rounds([(-2, 0), (0, 2, 1), (0, 26), (-3, 26)]), "brown-leather", foot=True, head=False)
    b.boxed(out, rounds([(-3, 26), (-3.6, 8, 2), (-9, 6)]), "nap-blue", foot=False)
    b.object("box", parent=root)
    r = placed(Shape().spun(rounds([(0, 0), (7, 0, 3), (7, 88, 3), (0, 88)]), 10, "nap-blue"), (-44, 0, 14), (0, 1, 0), 90)
    r.many("roll", [(V(0, y, 0),) for y in (-30, -15.4, -0.8)], root)
    l = Shape()
    l.boxed(out, rounds([(-9, 45), (-3.6, 43, 2), (-3, 27), (0, 27), (0, 47, 3), (-6, 50)]), "brown-leather", foot=False)
    l.flat(out(9)[0], 45, "nap-blue", down=True)
    l.object("lid", V(0, 50, 26.5), root)
    k = Shape().block((-5, -52.4, 21), (5, -49.6, 32), "gold", 0.6)
    k.object("clasp", V(0, -50, 27), root)


def finger_ring():
    """A narrow ring with a small stone in four claws; it lies."""
    root = empty("ring")
    s = Shape()
    s.grid(lambda u, a: V((9.2 + (0.95 + 0.35 * max(0, math.cos(u))) * math.cos(a)) * math.cos(u), (9.2 + 0.95 * math.cos(a)) * math.sin(u), 1.3 * math.sin(a)), steps(36, 0, TAU), steps(8, 0, TAU), "gold", shut_u=True, shut_v=True)
    for k in range(4):
        a = k * TAU / 4 + TAU / 8
        s.pipe([(9.8, 0.4 * math.cos(a), 0.4 * math.sin(a)), (11.6, 1.7 * math.cos(a), 1.7 * math.sin(a)), (13, 1.8 * math.cos(a), 1.8 * math.sin(a))], 0.32, "gold", n=3, sides=5, up=(0, 0, 1))
    s.object("ring", parent=root)
    g = Shape()
    rows = [(0, 0), (1.9, 1.9), (2.1, 2.3), (1.3, 3.1), (0, 3.1)]
    for (r0, z0), (r1, z1) in zip(rows, rows[1:]):
        for k in range(8):
            a, b = k * TAU / 8, (k + 1) * TAU / 8
            p = [V(r0 * math.cos(a), r0 * math.sin(a), z0), V(r0 * math.cos(b), r0 * math.sin(b), z0), V(r1 * math.cos(b), r1 * math.sin(b), z1), V(r1 * math.cos(a), r1 * math.sin(a), z1)]
            p = [q for i, q in enumerate(p) if not (i and (q - p[i - 1]).length < 1e-6)]
            if (p[-1] - p[0]).length < 1e-6:
                p.pop()
            n = (p[1] - p[0]).cross(p[2] - p[0]).normalized()
            g.face([g.put(q, n) for q in p], "gem")
    placed(g, (10.6, 0, 0), (0, 1, 0), 90).object("stone", V(10.6, 0, 0), root)
    grounded(root)


def thimble():
    """A thimble: its many small pits are drawn by its material; round its foot goes a rolled rim."""
    s = Shape()
    s.spun(rounds([(8.4, 0), (9.6, 0, 0.5), (9.8, 1.4, 0.7), (8.9, 2.4), (7.5, 16.5, 7), (4.6, 21.6, 3.4), (0, 22.4)], 2), 24, "nickel")
    s.spun(rounds([(0, 21.4), (4, 20.6), (6.7, 16), (8, 2), (8.4, 0)], 1), 24, "steel")
    s.object("thimble")


def tape_measure():
    """A tape measure rolled up loosely: plain marks, and a metal end that lies beside it."""
    root = empty("tape")
    s = Shape()
    turns = 5.5

    def way(t):
        a = t * turns * TAU
        r = 11 + 2.3 * t * turns
        if t > 0.94:
            k = (t - 0.94) / 0.06
            a0 = 0.94 * turns * TAU
            p = V((11 + 2.3 * 0.94 * turns) * math.cos(a0), (11 + 2.3 * 0.94 * turns) * math.sin(a0), 0)
            d = V(-math.sin(a0), math.cos(a0), 0)
            return p + d * 46 * k + V(math.cos(a0), math.sin(a0), 0) * 5 * k * k
        return V(r * math.cos(a), r * math.sin(a), 0)
    ts = [*(0.94 * k / 62 for k in range(63)), 0.97, 1]
    s.sheet(lambda t, v: way(t) + V(0, 0, 8 + 7.6 * v), ts, [-1, 1], 0.6, "cushion-red", under="card")
    s.object("tape", parent=root)
    e = Shape()
    p, d = way(1), (way(1) - way(0.98)).normalized()
    side = V(-d.y, d.x, 0)
    e.block((0, -0.8, 0.2), (6, 0.8, 15.8), "brass", 0.2)
    e.moved(Matrix.Translation(p) @ Matrix(((d.x, side.x, 0, 0), (d.y, side.y, 0, 0), (0, 0, 1, 0), (0, 0, 0, 1))))
    e.object("end", p, root)
    grounded(root)
