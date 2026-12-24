"""What lies about in the living room: for the hands, for tea, for the ears."""
import math

from kit import TAU, V, Shape, along, circle, cornered, ease, empty, fit, grounded, lathe, line, mirror, mix, oval, placed, ring, rounds, steps, table, turned_to


def crochet_hook():
    """A crochet hook: a soft handle that is flat where the thumb lies, a thin shaft, the little hook at its end."""
    root = empty("hook")
    size = table([(0, 3.4), (0.06, 5), (0.3, 5.4), (0.62, 4.8), (0.8, 5.6), (0.96, 3.6), (1, 2.4)])
    h = Shape().rod(line([(0, 74, 5), (0, -16, 5)]), [0, 0.02, 0.1, 0.3, 0.45, 0.62, 0.8, 0.94, 1], lambda t, a: (size(t) * 1.08 * math.cos(a), size(t) * (1 - 0.3 * math.exp(-(((t - 0.62) / 0.12) ** 2))) * math.sin(a)), 12, "nap-blue")
    h.object("handle", parent=root)
    s = Shape().post((0, -12, 5), (0, -66, 5), 1.9, 1.9, "alu", 10, ends=(False, False))
    s.pipe([(0, -66, 5), (0, -69, 4.7), (0, -72.6, 4.6), (0, -75.4, 5.2), (0, -75.8, 6.3), (0, -74, 6.8)], table([(0, 1.9), (0.3, 1.25), (0.55, 1.4), (0.8, 1.2), (1, 0.5)]), "alu", n=8, sides=8, up=(1, 0, 0), ends=(False, True))
    s.object("shaft", V(0, -12, 5), root)
    grounded(root)


def yarn_label():
    """The paper band of a ball of yarn, taken off it; the colours on it are fields, not words."""
    way = line([(34 * math.cos(a), 0, 19.6 + 19.4 * math.sin(a) * (1 - 0.12 * math.cos(a))) for a in steps(20, 0.2, TAU + 0.2)[:-1]], closed=True)
    mats = lambda t, v: "print-green" if v < -0.55 else "print-orange" if 0.05 < v < 0.2 and 0.05 < t < 0.45 else "card"
    s = Shape().sheet(lambda t, v: way((t * 1.04) % 1) * (1 + 0.012 * t) + V(0, v * 27, 0), steps(24), [-1, -0.55, 0.05, 0.2, 1], 0.3, "paper", under=mats)
    s.set_down().object("label")


def magazine():
    """A magazine: a thin back, a cover of fields of colour, and the corner of its leaves a little curled up."""
    root = empty("magazine")
    x, y = 105.0, 140.0
    curl = lambda u, v: 13 * ease(u * 0.6 + v * 0.7, 0.62, 1.32) ** 1.6
    b = Shape()
    b.block((-x + 0.6, -y + 0.6, 0.5), (x - 1, y - 0.6, 3.6), "pages", 0, "-z -x")
    for k, z in ((0.55, 3.8), (0.8, 4.1)):
        b.sheet(lambda u, v, k=k, z=z: V(u * (x - 1), v * (y - 0.6), z + k * curl(u, v)), [-1, 0, 0.55, 0.8, 1], [-1, -0.1, 0.35, 0.7, 1], 0.16, "paper")
    b.object("leaves", parent=root)
    c = Shape()
    way = along([V(x, 0, 0.25), V(-x + 1, 0, 0.25), V(-x, 0, 1.2), V(-x, 0, 3.6), V(-x + 1, 0, 4.6), V(x, 0, 4.6)])
    top = way.length - (2 * x - 1)

    def cover(t, v):
        p = way(t)
        return p + V(0, v * y, curl(p.x / x, v) * 1.06 if t > top / way.length else 0)
    start = top / way.length
    ts = [0, (2 * x - 1) / way.length, 0.493, 0.505, start, *(mix(start, 1, k) for k in (0.08, 0.5, 0.775, 0.9, 1))]

    def field(t, v):
        if t < start:
            return "print-dark"
        if v > 0.62:
            return "print-dark" if v > 0.92 or t < mix(start, 1, 0.08) else "card"
        return "print-orange" if t > mix(start, 1, 0.5) and v < -0.1 else "print-blue"
    c.sheet(cover, sorted(ts), [-1, -0.55, -0.1, 0.35, 0.62, 0.92, 1], 0.3, field, under="paper")
    c.object("cover", V(-x, 0, 2), root)


def magazine_rack():
    """A rack for magazines: two crossed legs at either end, and a cloth that hangs between its upper bars."""
    root = empty("rack")
    f = Shape()
    for d in (-1, 1):
        f.also(Shape().block((-9, -7, -232), (9, 7, 214), "beech", 2.5).moved(turned_to((1, 0, 0), d * 0.62).to_matrix().to_4x4()).shift(V(d * 9.5, 0, 188)))
    f.also(placed(Shape().spun(rounds([(0, 0), (5, 0, 1), (5, 41, 1), (0, 42)]), 10, "nickel"), (-21, 0, 188), (0, 1, 0), 90))
    f.many("legs", [(V(x, 0, 0),) for x in (-178, 178)], root)
    r = Shape().post((-200, 0, 0), (200, 0, 0), 9, 9, "beech-up", 12, 2)
    top = [V(0, d * 126, 368) for d in (-1, 1)]
    r.many("bar", [(p,) for p in top], root)
    c = Shape()
    way = line([(0, -115, 366), (0, -126, 379.5), (0, -138, 367), (0, -118, 322), (0, -72, 160), (0, -26, 110), (0, 26, 110), (0, 72, 160), (0, 118, 322), (0, 138, 367), (0, 126, 379.5), (0, 115, 366)])
    ts = fit(way, 22, even=0.35)
    c.sheet(lambda t, v: way(t) + V(v * 160, 0, -7 * (1 - v * v) * math.sin(math.pi * t) ** 2), ts, [-1, -0.93, -0.4, 0.4, 0.93, 1], 1.6, "canvas", uv=lambda t, v: (v * 160, t * way.length))
    c.object("cloth", V(0, 0, 366), root)
    grounded(root)


def pouch():
    """A little bag of cloth, full and tied: folds run into its neck, the string goes round it and hangs down."""
    root = empty("pouch")
    s = Shape()
    out = line([(24, 0, 0), (41, 0, 2), (52, 0, 22), (50, 0, 50), (36, 0, 78), (15, 0, 96), (11, 0, 101), (15, 0, 107), (27, 0, 122), (33, 0, 134)])
    deep = table([(0, 0.0), (0.3, 0.02), (0.55, 0.06), (0.75, 0.16), (0.82, 0.16), (1, 0.14)])
    n = 11

    def side(t, a, inward=0.0):
        p = out(t)
        wave = math.cos(n * a) * deep(t) + 0.03 * math.sin(3 * a + 4 * t)
        r = (p.x - inward) * (1 + wave)
        return V(r * 1.06 * math.cos(a), r * 0.94 * math.sin(a), p.z + 3 * math.sin(2 * a + 1) * ease(t, 0.85, 1))
    around = steps(2 * n, 0, TAU)
    ts = fit(out, 11, even=0.5)
    uv = lambda t, a: (a * 40, t * out.length)
    s.grid(side, ts, around, "hanky", uv=uv, shut_v=True, flip=True)
    s.grid(lambda t, a: side(1 - 0.19 * t, a, 1.2 if t else 0), [0, 0.02, 0.35, 0.65, 1], around, "hanky", uv=uv, shut_v=True, flip=True)
    s.flat([tuple(side(0, a).xy) for a in around[:-1]], 0, "hanky", down=True, uv=True)
    s.flat([tuple(side(0.81, a, 1.2).xy) for a in around[:-1]], out(0.81).z, "hanky", uv=True)
    s.object("bag", parent=root)
    t = Shape()
    loop = [(14.6 * math.cos(a), 13 * math.sin(a), 101 + 0.6 * math.sin(a)) for a in steps(12, 0, TAU)[:-1]]
    t.swept(line(loop, closed=True), steps(16), oval(3.6, 3.6), ring(6), "linen-pipe", closed=True)
    for d in (-1, 1):
        t.pipe([(d * 3, -13, 101), (d * 9, -25, 96), (d * 14, -43, 74), (d * 17, -53, 44), (d * 20, -55, 26)], 1.6, "linen-pipe", n=8, sides=6)
        t.also(Shape().spun(rounds([(0, -5), (3, -4, 2), (3.4, 2, 2), (0, 5)]), 8, "linen-pipe").shift(V(d * 20.4, -55, 23)))
    t.also(Shape().spun(rounds([(0, -3.4), (3.6, -1.6, 2), (3.6, 1.6, 2), (0, 3.4)], 1), 8, "linen-pipe").shift(V(0, -14.6, 101)))
    t.object("string", V(0, -13, 101), root)


# ---- For the eyes ------------------------------------------------------------------------------------------

def desk_calendar():
    """A calendar that stands as a tent: its leaves hang on rings, the days on them are only squares."""
    root = empty("calendar")
    wide, high, deep = 160.0, 118.0, 62.0
    s = Shape()
    way = along([V(0, -2, high), V(0, -deep / 2, 1), V(0, -deep / 2 + 1.6, 0.8), V(0, deep / 2 - 1.6, 0.8), V(0, deep / 2, 1), V(0, 2, high)])
    s.sheet(lambda t, v: way(t) + V(v * wide / 2, 0, 0), [0, *(t for t in fit(way, 6, even=0) if 0 < t < 1), 1], [-1, 1], 1.4, "kraft")
    s.object("stand", parent=root)
    lean = math.atan2(deep / 2 - 2, high)
    p = Shape()
    p.block((-wide / 2 + 3, -1.8, -110), (wide / 2 - 3, 0, -4), "paper", 0.1, "+y")
    p.outward([p.put(V(x, -1.86, z), V(0, -1, 0)) for x, z in ((-70, -28), (-20, -28), (-20, -14), (-70, -14))], V(0, -1, 0), "print-blue")
    hang = V(0, -3, high)
    tilt = turned_to((1, 0, 0), -lean)
    p.many("leaves", [(hang, tilt)], root)
    d = Shape()
    d.outward([d.put(V(x, -1.9, z), V(0, -1, 0)) for x, z in ((-3, -3), (3, -3), (3, 3), (-3, 3))], V(0, -1, 0), "print-dark")
    m = tilt.to_matrix()
    d.many("day", [(hang + m @ V(-60 + 20 * (k % 7), 0, -42 - 14 * (k // 7)), tilt) for k in range(2, 32)], root)
    r = Shape().swept(line([V(0, 5.4 * math.cos(a), 5.4 * math.sin(a)) for a in steps(10, 0, TAU)[:-1]], closed=True), steps(12), oval(1.3, 1.3), ring(5), "white-metal", up=(1, 0, 0), closed=True)
    r.many("ring", [(V(x, -1, high - 1),) for x in range(-66, 67, 12)], root)
    grounded(root)


def glasses_case():
    """A case for glasses, shut: a shell of leather, lined with nap, its hinge behind. The folded glasses fit in it."""
    root = empty("case")
    out = cornered(166, 66, 26, 4)
    a = Shape()
    a.boxed(out, rounds([(-14, 0), (0, 6, 12), (0, 21)], 2), "brown-leather", head=False)
    a.boxed(out, rounds([(0, 21), (-2.4, 21), (-2.8, 8, 8), (-16, 3)], 2), "nap-blue", foot=False)
    a.object("lower", parent=root)
    b = Shape()
    b.boxed(out, rounds([(0, 21.4), (0, 35, 12), (-15, 42, 8), (-26, 43)], 2), "brown-leather", foot=False)
    b.boxed(out, rounds([(-22, 40), (-14, 39, 8), (-2.8, 33, 8), (-2.4, 21.4), (0, 21.4)], 2), "nap-blue", foot=False, head=False)
    b.flat(out(22)[0], 40, "nap-blue", down=True)
    b.object("lid", V(0, 33, 21.2), root)
    h = Shape().post((-46, 33.6, 21.2), (46, 33.6, 21.2), 1.8, 1.8, "nickel", 8, 0.4)
    h.object("hinge", V(0, 33.6, 21.2), root)


def glasses_cloth():
    """A cloth to wipe glasses with: thin, wavy where it was folded, its edge cut in teeth."""
    s = Shape()
    x, y, n, m = 75.0, 90.0, 20, 24

    def at(u, v):
        return V(x * u, y * v, 1 + 2.6 * math.exp(-((u / 0.14) ** 2)) + 2.2 * math.exp(-((v / 0.12) ** 2)) + 1.6 * math.sin(2.2 * u + 1.4 * v + 0.6) ** 2 + 5 * ease(u - v, 1.3, 2) ** 2)
    us, vs = steps(10, -1, 1), steps(12, -1, 1)
    s.grid(at, us, vs, "shirt", uv=lambda u, v: (u * x, v * y))
    for along_, count in ((True, n), (False, m)):
        for end in (-1, 1):
            for k in range(count):
                a, b = (mix(-1, 1, (k + d) / count) for d in (0, 1))
                tip = 1 + 2.6 / (y if along_ else x)
                ends = [(a, end), (b, end), ((a + b) / 2, end * tip)] if along_ else [(end, a), (end, b), (end * tip, (a + b) / 2)]
                s.outward([s.put(at(*q), V(0, 0, 1), (q[0] * x, q[1] * y)) for q in ends], V(0, 0, 1), "shirt")
    s.set_down().object("cloth")


# ---- For tea -----------------------------------------------------------------------------------------------

def sweets_tin():
    """A tin for biscuits with round corners; its lid comes off, and is printed with fields of colour."""
    root = empty("tin")
    out = cornered(196, 136, 20, 4)
    b = Shape()
    b.boxed(out, rounds([(-3, 0), (0, 2, 1), (0, 60, 0.6), (-1, 60), (-1, 2), (-2, 2)], 1), "tin")
    b.object("tin", parent=root)
    l = Shape()
    l.boxed(out, rounds([(0.4, 44), (1.4, 44), (1.4, 62, 3), (-3, 64.4, 1), (-9, 63.6)], 2), "enamel", foot=False, head=False)
    l.flat(out(9)[0], 63.6, "enamel", holes=[[(20, -46), (78, -46), (78, 46), (20, 46)]])
    for ends, mat in (((20, -46, 78, -4), "print-orange"), ((20, -4, 78, 46), "print-green")):
        x0, y0, x1, y1 = ends
        l.flat([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], 63.6, mat)
    l.object("lid", V(0, 0, 44), root)


def tea_bag():
    """A tea bag: a small bag one can see through, the leaves in it, and its tag on a thread."""
    root = empty("tea-bag")
    x, y = 27.0, 32.0
    full = lambda u, v: max(0.0, (1 - u ** 4) * (1 - v ** 4)) ** 0.6
    s = Shape()
    us, vs = [-1, -0.86, -0.4, 0.2, 0.7, 0.9, 1], [-1, -0.88, -0.5, 0.1, 0.6, 0.88, 1]
    s.grid(lambda u, v: V(u * x, v * y, 3 + 3.6 * full(u, v) * (1 - 0.18 * math.sin(4 * u + 2 * v))), us, vs, "tea-paper", uv=lambda u, v: (u * x, v * y))
    s.grid(lambda u, v: V(u * x, v * y, 3 - 2.8 * full(u, v)), us, vs, "tea-paper", uv=lambda u, v: (u * x, v * y), flip=True)
    s.object("bag", parent=root)
    t = Shape()
    t.boxed(cornered(40, 38, 9, 2), rounds([(-8, 0.9), (0, 3, 2), (-9, 5.6)], 2), "bark")
    t.shift(V(0, -7, 0)).object("tea", V(0, -7, 0.9), root)
    r = Shape().pipe([(0, 31, 3), (3, 42, 0.8), (20, 52, 0.6), (38, 40, 0.6), (44, 16, 0.6), (52, 4, 0.8)], 0.42, "thread", n=14, sides=4)
    r.object("thread", V(0, 31, 3), root)
    g = Shape().plate([(41, -20), (65, -20), (65, 0), (60, 5), (46, 5), (41, 0)], 0, 0.5, "card", bevel=0.05)
    g.flat(circle(6, 14, 53, -9), 0.56, "print-green")
    g.object("tag", V(53, 4, 0.5), root)


def candle():
    """A candle in a glass with a thick foot; the wick is new and there is no flame."""
    root = empty("candle")
    g = [(rounds([(0, 0.6), (33, 0, 1), (37, 4, 3), (38, 88, 0.8), (35.6, 88, 0.8), (35, 13, 5), (0, 11)], 2), "glass")]
    lathe("glass", g, 32, 4, root)
    lathe("wax", [(rounds([(0, 11.4), (33.6, 14, 3), (34.8, 62), (33.6, 60.6, 1), (3, 59.4), (0, 60)], 1), "eggshell")], 32, 4, root)
    Shape().pipe([(0, 0, 58), (0, 0, 66), (1.4, 0.4, 72)], 0.9, "thread", n=3, sides=6).object("wick", V(0, 0, 59.4), root)


# ---- For the ears ------------------------------------------------------------------------------------------

def bud(root, name, x):
    """One of a pair of earphones: a round body, its soft tip, and the stem it is held by. It lies on its back."""
    left = empty(name, V(x, 0, 0), root)
    s = Shape()
    s.spun(rounds([(0, 0), (6, 0.4, 3), (8.2, 6, 4), (6.4, 11.4, 3), (3.4, 13.6), (3.2, 15)], 2), 14, "white-body")
    s.post((0, 4, 4.4), (1, 29, 3.4), 3.6, 3, "white-body", 10, 1, (False, True))
    s.flat([(-0.5, 14), (1.2, 14), (1.6, 22), (0, 22)], 7.7, "well")
    s.also(Shape().spun(rounds([(3, 13.8), (5.4, 14), (6, 15, 1), (4.2, 19, 2), (2.4, 19.6), (2.2, 17), (0, 17)], 2), 12, "key-rubber"))
    s.shift(V(x, -9, 0)).object("bud", V(x, 0, 0), left)
    return left


def earphones():
    """A pair of small earphones without a wire."""
    root = empty("earphones")
    mirror(bud(root, "left", 17), "right", V(-17, 0, 0))
    grounded(root)


def earphone_case():
    """The case of the earphones, shut: its lid turns on a hinge behind; under it are two wells."""
    root = empty("case")
    out = cornered(62, 25, 12, 4)
    b = Shape()
    b.boxed(out, rounds([(-8, 0), (0, 7, 7), (0, 31), (-1.5, 31), (-1.5, 28.6)], 3), "white-body", head=False)
    wells = [circle(7.4, 12, x) for x in (-14, 14)]
    b.flat(out(1.5)[0], 28.6, "grey-body", holes=wells)
    for w in wells:
        b.hollow(w, 28.6, 9, "grey-body")
    b.object("base", parent=root)
    l = Shape()
    l.boxed(out, rounds([(-1.5, 31.3), (0, 31.3), (0, 39, 8), (-8, 47)], 3), "white-body", foot=False)
    l.boxed(out, rounds([(-9, 45), (-1.8, 39, 7), (-1.5, 31.3)], 2), "grey-body", foot=False, head=False)
    l.flat(out(9)[0], 45, "grey-body", down=True)
    l.object("lid", V(0, 12, 31.2), root)
    Shape().block((-9, 11.6, 28), (9, 13, 34.6), "nickel", 0.4, "-y").object("hinge", V(0, 12, 31.2), root)
    k = Shape().also(placed(Shape().spun(rounds([(1.3, 0), (1.3, 0.3), (0, 0.4)]), 10, "print-green"), (0, -12.5, 24), (1, 0, 0), 90))
    k.object("light", V(0, -12.5, 24), root)
