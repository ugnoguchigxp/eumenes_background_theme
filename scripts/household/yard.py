"""What stands and lies in the garden, for its beds and for the washing."""
import math
import random

from furniture import UPRIGHT
from kit import TAU, V, Shape, along, bends, circle, cornered, ease, empty, fit, frames, grounded, line, mirror, mix, oval, placed, ring, rounded, rounds, shaped, steps, table, turned_to
from plants import leaf


# ---- To work with ------------------------------------------------------------------------------------------

def hose_reel():
    """A reel for a hose, with none on it: a drum between two frames, and the crank that turns it."""
    root = empty("reel")
    f = Shape()
    way = along(bends([(0, -170, 8), (0, -96, 8), (0, -40, 330), (0, 40, 330), (0, 96, 8), (0, 170, 8)], 28, 12))
    f.rod(way, [0, *(t for t in fit(way, 14, even=0.1) if 0 < t < 1), 1], oval(16, 16), 8, "paint-green", up=(1, 0, 0))
    f.post((0, -70, 180), (0, 70, 180), 7, 7, "paint-green", 8, ends=(False, False))
    f.many("frame", [(V(x, 0, 0),) for x in (-172, 172)], root)
    b = Shape().post((-172, 0, 8), (172, 0, 8), 7, 7, "paint-green", 8, ends=(False, False))
    b.many("bar", [(V(0, y, 0),) for y in (-150, 150)], root)
    axle = V(0, 0, 180)
    drum = empty("drum", axle, root)
    d = Shape()
    d.spun(rounds([(58, 0), (140, 0, 3), (146, 4, 4), (140, 9, 3), (126, 5), (58, 5), (58, 0)], 1), 28, "grey-body")
    side = turned_to((0, 1, 0), math.pi / 2)
    d.many("disc", [(axle + V(142, 0, 0), side), (axle - V(142, 0, 0), side @ turned_to((1, 0, 0), math.pi))], drum)
    c = Shape()
    c.spun(rounds([(58, -143), (58, 143)], 1), 24, "grey-body")
    for z in (-143, 143):
        c.also(Shape().spun(rounds([(0, z), (58, z)] if z < 0 else [(58, z), (0, z)], 1), 24, "grey-body"))
    c.spun(rounds([(0, -190), (9, -190, 1), (9, 206, 1), (0, 206)], 1), 12, "steel")
    c.many("core", [(axle, side)], drum)
    k = Shape()
    k.block((198, -9, 172), (204, 9, 272), "steel", 1.5)
    k.also(placed(Shape().spun(rounds([(0, 0), (9, 0, 2), (12, 26, 10), (11, 64, 4), (0, 67)], 2), 12, "dark-plastic"), (204, 0, 262), (0, 1, 0), 90))
    k.object("crank", axle, drum)


def trowel():
    """A hand trowel that lies on its back: a hollow blade with a rib, its bent neck, a short handle of wood."""
    root = empty("trowel")
    b = Shape()
    half = table([(0, 12), (0.12, 28), (0.35, 37), (0.65, 34), (0.86, 22), (0.97, 7), (1, 1.5)])

    def blade(t, v):
        w = half(t)
        return V(w * math.sin(v * 1.15) / math.sin(1.15), -10 - 150 * t, 2 + 17 * (1 - ease(t, 0, 0.5)) + 15 * (w / 37) * (1 - math.cos(v * 1.15)) / (1 - math.cos(1.15)))
    b.sheet(blade, [0, 0.06, 0.14, 0.3, 0.5, 0.7, 0.86, 0.95, 1], [-1, -0.6, -0.2, 0.2, 0.6, 1], 1.6, "steel")
    b.pipe([(0, -26, 19), (0, 0, 22), (0, 22, 34), (0, 46, 36), (0, 62, 36)], lambda t: 5.4 + 1.2 * t, "steel", n=8, sides=10, up=(1, 0, 0), ends=(True, False))
    b.object("blade", parent=root)
    h = placed(Shape().spun(rounds([(0, 0), (10, 0, 1), (10.4, 10), (14, 40, 20), (12, 84, 20), (15.4, 112, 8), (9, 122, 6), (0, 123)], 2), 16, "beech"), (0, 58, 36), (1, 0, 0), -90)
    h.object("handle", V(0, 58, 36), root)
    c = placed(Shape().spun(rounds([(10, 0), (11.4, 0, 0.4), (11.4, 14, 0.4), (10.6, 14.4)], 1), 16, "nickel"), (0, 57, 36), (1, 0, 0), -90)
    c.object("collar", V(0, 57, 36), root)
    grounded(root)


def garden_shears():
    """Shears for twigs: a curved blade that passes a hooked one, a spring between their grips, the little lock."""
    root = empty("shears")
    left, right = empty("cutter", parent=root), empty("hook", parent=root)
    s = Shape()
    s.plate(shaped([(-9, 12, 6), (9, 12, 6), (14, -12, 10), (13, -40, 26), (3, -62, 2), (-6, -40, 26), (-9, -10, 8)][::-1], 3), 12.2, 15, "steel", bevel=0.6)
    s.object("blade", parent=left)
    grip = Shape()
    way = line([(-3, 8, 13), (-20, 28, 13), (-31, 62, 13), (-31, 104, 13), (-26, 134, 13)])
    wide = table([(0, 7), (0.2, 7.4), (0.6, 8.6), (0.9, 8), (1, 5)])
    grip.rod(way, [0, 0.1, 0.25, 0.45, 0.65, 0.82, 0.95, 1], lambda t, a: (wide(t) * math.cos(a), 6.2 * math.sin(a)), 10, "cushion-red")
    grip.object("grip", parent=left)
    k = Shape()
    k.plate(shaped([(-9, 12, 6), (9, 12, 6), (8, -8, 8), (0, -24, 14), (-7, -44, 6), (-1, -56, 5), (-10, -58, 5), (-17, -42, 12), (-13, -14, 14)][::-1], 3), 8.4, 12, "steel", bevel=0.8)
    k.object("jaw", parent=right)
    other = Shape()
    way2 = line([(3, 8, 13), (20, 28, 13), (31, 62, 13), (33, 104, 13), (30, 138, 13)])
    other.rod(way2, [0, 0.1, 0.25, 0.45, 0.65, 0.82, 0.95, 1], lambda t, a: (wide(t) * math.cos(a), 6.2 * math.sin(a)), 10, "cushion-red")
    other.object("grip", parent=right)
    p = Shape().spun(rounds([(0, 5.4), (6, 5.4, 1), (6, 18, 1.4), (0, 19)], 1), 14, "nickel")
    p.object("pivot", V(0, 0, 5), root)
    coil = line([(-15 + 30 * i / 44, 40 + 5 * math.cos(i * 0.92), 13 + 5 * math.sin(i * 0.92)) for i in range(45)], dense=6)
    Shape().rod(coil, steps(54), oval(1.5, 1.5), 4, "nickel", up=(1, 0, 0)).object("spring", V(0, 40, 13), root)
    c = Shape().plate(shaped([(4, 14, 3), (13, 18, 3), (17, 34, 3), (12, 36, 3), (8, 22, 3)], 2), 18.4, 20.6, "dark-plastic", bevel=0.5)
    c.object("lock", V(8, 18, 18.4), root)
    grounded(root)


def garden_gloves():
    """A pair of gloves laid flat: knitted, with a ribbed cuff; the palm and the fingers are dipped in rubber."""
    root = empty("gloves")
    hand = shaped([(-34, 96, 5), (34, 96, 5), (35, 50, 14), (46, 34, 16), (68, -4, 9), (56, -16, 9), (40, 4, 10), (39, -52, 3), (38, -84, 9), (22, -86, 9), (20.4, -48, 1.6), (18.6, -98, 9), (1.6, -99, 9), (0.6, -48, 1.6), (-1, -92, 9), (-17.4, -90, 9), (-18.6, -44, 1.6), (-21, -72, 8), (-35, -68, 8), (-42, -10, 24), (-38, 40, 20)][::-1], 3)
    # Points on it where the materials meet, the cuff at the wrist and the rubber over the palm.
    seams = []
    for y in (62, 9):
        ends = []
        for i in range(len(hand) - 1, -1, -1):
            a, b = hand[i], hand[(i + 1) % len(hand)]
            if (a[1] - y) * (b[1] - y) < 0:
                hand.insert(i + 1, (mix(a[0], b[0], (y - a[1]) / (b[1] - a[1])), y))
                seams = [tuple(k + 1 if k > i else k for k in pair) for pair in seams]
                ends = [*(k + 1 if k > i else k for k in ends), i + 1]
        seams.append(tuple(ends))
    s = Shape()

    def stuff(_, p):
        return "glove-rib" if p.y > 62 else "glove-grip" if p.y < 9 else "glove"
    s.lofted(hand, [(5, 0), (0.8, 2), (0, 5.4), (1, 9.4), (4, 12), (6.6, 13)], stuff, seams)
    left = empty("left", V(-76, 0, 0), root)
    s.bent(lambda p: V(p.x, p.y, p.z * (0.8 + 0.28 * math.exp(-((p.y - 10) / 40) ** 2))))
    s.shift(V(-76, 0, 0)).object("glove", V(-76, 0, 0), left)
    mirror(left, "right", V(76, 0, 0))
    grounded(root)


def plant_label():
    """A thin white label for a pot; its point goes into the soil, and nothing is written on it."""
    s = Shape().plate(shaped([(0, 0, 1), (8, 16, 3), (8, 98, 3), (-8, 98, 3), (-8, 16, 3)], 2), -0.6, 0.6, "white-plastic", bevel=0.25)
    s.moved(UPRIGHT).set_down().object("label")


def planter():
    """A long planter with a rim to lift it by; there are holes for the water in its bottom, and it stands on feet."""
    root = empty("planter")
    out = cornered(640, 220, 26, 4)
    s = Shape()
    holes = [circle(7, 10, x, y) for x in (-200, 0, 200) for y in (-34, 34)]
    s.boxed(out, rounds([(-34, 10), (-27, 13, 4), (-9, 160), (-9, 158), (0, 158, 1), (0, 182, 3), (-6, 184, 2), (-11, 180, 2), (-30, 16, 4), (-40, 14)], 1), "terra-plastic", foot=False, head=False)
    s.flat(out(34)[0], 10, "terra-plastic", holes=holes, down=True)
    s.flat(out(40)[0], 14, "terra-plastic", holes=holes)
    for h in holes:
        s.hollow(h, 14, 4, "terra-plastic", floor=False)
    s.object("planter", parent=root)
    f = Shape().block((-14, -70, 0), (14, 70, 11), "terra-plastic", 2, "+z")
    f.many("foot", [(V(x, 0, 0),) for x in (-240, 240)], root)


def bucket():
    """A bucket of zinc: a rolled rim with a lip to pour from, two ears, and its handle down at one side."""
    root = empty("bucket")
    s = Shape()
    s.spun(rounds([(0, 8), (88, 8), (89, 0, 1), (92, 0, 1), (94, 8), (107.7, 130), (113.8, 185), (118, 222), (122, 224, 2), (121, 229, 2), (115.6, 224), (111.4, 185), (105.3, 130), (91.6, 10, 2), (0, 9.4)], 1), 32, "zinc")

    def lip(p):
        a = math.atan2(p.y, p.x) + math.pi / 2
        k = math.exp(-((a / 0.3) ** 2)) * ease(p.z, 130, 226)
        out = math.hypot(p.x, p.y)
        return V(p.x, p.y - 20 * k, p.z + 3 * k) if out > 60 else p
    s.bent(lip).object("bucket", parent=root)
    e = Shape().block((-3, -12, -16), (2.4, 12, 14), "zinc", 1.4, "-x")
    e.also(placed(Shape().spun(rounds([(5, 0), (5, 4, 1), (0, 4.6)], 1), 10, "zinc"), (2, 0, 2), (0, 1, 0), 90))
    e.many("ear", [(V(117, 0, 202),), (V(-117, 0, 202), turned_to((0, 0, 1), math.pi))], root)
    at = V(0, 0, 204)
    lean = turned_to((1, 0, 0), math.radians(-78))
    way = line([at + lean @ V(x, 0, z) for x, z in ((-126, -4), (-124, 8), (-108, 66), (-60, 116), (0, 134), (60, 116), (108, 66), (124, 8), (126, -4))])
    h = Shape().rod(way, fit(way, 18, even=0.3), oval(5, 5), 7, "steel", up=(0, 1, 0))
    g = [way(t) for t in steps(6, 0.41, 0.59)]
    h.pipe([tuple(p) for p in g], 8.4, "beech", n=5, sides=10)
    h.object("handle", at, root)


def laundry_basket():
    """A basket for the washing: bars all round between a closed foot and a thick rim, two holes to lift it by."""
    root = empty("basket")
    out = cornered(440, 320, 70, 5)
    s = Shape()
    s.boxed(out, rounds([(-46, 0), (-34, 3, 6), (-29, 44), (-31, 44), (-36, 6, 6), (-50, 3)], 1), "white-plastic")
    s.boxed(out, rounds([(-3, 236), (0, 236), (0, 262, 5), (-6, 266, 3), (-12, 262, 3), (-12, 236), (-3, 236)], 1), "white-plastic", foot=False, head=False)
    s.boxed(out, rounds([(-18.6, 132), (-15.6, 132, 0.6), (-14.6, 142, 0.6), (-17.6, 142), (-18.6, 132)], 1), "white-plastic", foot=False, head=False)
    s.object("basket", parent=root)
    b = Shape().rod(along([V(0, 25, 0), V(0, 0, 196)]), [0, 1], oval(9, 3), 6, "white-plastic", up=(0, 1, 0), ends=(False, False))
    edge = line([V(*p, 0) for p in out(6)[0]], closed=True)
    n = 60
    places = []
    for k in range(n):
        p, d = edge(k / n), (edge((k + 0.4) / n) - edge((k - 0.4) / n)).normalized()
        o = V(d.y, -d.x, 0)
        o = o if o.dot(p) > 0 else -o
        places.append((V(p.x, p.y, 42), turned_to((0, 0, 1), math.atan2(o.y, o.x) + math.pi / 2)))
    b.many("bar", places, root)
    g = Shape().boxed(cornered(120, 16, 8, 3), rounds([(-3, -10), (0, -7, 3), (0, 7, 3), (-3, 10)], 1), "white-plastic")
    g.many("grip", [(V(x, 0, 272), turned_to((0, 0, 1), math.pi / 2)) for x in (-213, 213)], root)


def pinch_hanger():
    """A frame with pegs for small washing; it hangs by its hook, which is its origin, from four cords."""
    root = empty("hanger")
    low = -300.0
    f = Shape()
    edge = [V(x, y, low) for x, y in rounded(620, 340, 40, 3)]
    way = line(edge, closed=True)
    ts = fit(way, 21, even=0.05)
    f.swept(way, ts, oval(9, 9), ring(6), "white-plastic", closed=True)
    for x in (-155, 0, 155):
        f.post((x, -168, low), (x, 168, low), 3.6, 3.6, "white-plastic", 6, ends=(False, False))
    f.object("frame", V(0, 0, low), root)
    h = Shape()
    h.pipe([(0, 0, -74), (0, 0, -40), (4, 0, -30), (22, 0, -10), (18, 0, 12), (0, 0, 20), (-17, 0, 12), (-21, 0, -4)], 3.6, "blue-plastic", n=14, sides=8, up=(0, 1, 0))
    h.also(Shape().spun(rounds([(0, -84), (12, -82, 3), (12, -72, 3), (4, -66), (0, -66)], 1), 10, "blue-plastic"))
    h.shift(V(0, 0, -23.6)).object("hook", parent=root)
    c = Shape()
    for x in (-1, 1):
        for y in (-1, 1):
            c.post((x * 8, y * 8, -104), (x * 262, y * 160, low + 4), 1.3, 1.3, "linen-pipe", 5, ends=(False, False))
    c.object("cords", V(0, 0, -104), root)
    p = Shape()
    leg = [(-4.4, 0), (-0.4, 0), (-0.8, -26), (-0.2, -44), (-5, -44), (-6, -26), (-7.4, -6)]
    p.plate(leg[::-1], -5, 5, "blue-plastic", bevel=0.5)
    p.plate([(-x, z) for x, z in leg], -5, 5, "blue-plastic", bevel=0.5)
    p.moved(UPRIGHT)
    p.also(placed(Shape().spun(rounds([(3.4, -5.6), (3.4, 5.6)], 1), 8, "steel"), (0, 0, -20), (1, 0, 0), 90))
    p.post((0, 0, 0), (0, 0, 10), 1, 1, "linen-pipe", 5, ends=(False, False))
    pegs = [(V(x, y, low - 11), turned_to((0, 0, 1), math.pi / 2)) for x in (-155, 0, 155) for y in (-120, -40, 40, 120)]
    pegs += [(V(x, y, low - 11), None) for y in (-170, 170) for x in (-240, -78, 78, 240)] + [(V(x, y, low - 11), turned_to((0, 0, 1), math.pi / 2)) for x in (-310, 310) for y in (-70, 70)]
    p.many("peg", pegs, root)


# ---- To sit and to stand on --------------------------------------------------------------------------------

def garden_bench():
    """A low bench of boards with gaps between them, two frames below, and a brace from end to end."""
    root = empty("bench")
    b = Shape().block((-620, -43, 376), (620, 43, 404), "oak", 4)
    b.many("board", [(V(0, y, 0),) for y in (-141, -47, 47, 141)], root)
    f = Shape()
    f.block((-28, -170, 312), (28, 170, 376), "oak-in", 3)
    for y in (-130, 130):
        f.block((-32, y - 32, 0), (32, y + 32, 312), "oak-up", 3, "+z")
    f.block((-16, -98, 104), (16, 98, 150), "oak-in", 2, "-y +y")
    f.many("frame", [(V(x, 0, 0),) for x in (-470, 470)], root)
    c = Shape().block((-454, -15, 106), (454, 15, 148), "oak", 2, "-x +x")
    c.block((-442, -20, 334), (442, 20, 374), "oak", 1.5, "-x +x")
    c.object("brace", V(0, 0, 127), root)


def plant_stand():
    """A stand of thin steel for a pot: the pot hangs in the upper ring by its sides, a smaller ring ties the legs."""
    root = empty("stand")
    r = 97.0
    loop = lambda q, z, n: line([(q * math.cos(a), q * math.sin(a), z) for a in steps(n, 0, TAU)[:-1]], closed=True)
    s = Shape()
    s.swept(loop(r, 260, 24), steps(32), oval(8, 8), ring(7), "black-steel", closed=True)
    s.swept(loop(r + 5, 110, 18), steps(24), oval(6, 6), ring(6), "black-steel", closed=True)
    s.object("rings", V(0, 0, 260), root)
    t = Shape().pipe([(r + 7, 0, 268), (r + 8, 0, 200), (r + 10, 0, 40), (r + 15, 0, 5)], 4, "black-steel", n=5, sides=8, up=(0, 1, 0))
    t.also(Shape().spun(rounds([(0, 0), (6, 0, 1), (6, 9, 2), (0, 10)], 1), 10, "dark-plastic").shift(V(r + 15, 0, 0)))
    t.many("leg", [(V(), turned_to((0, 0, 1), k * TAU / 3)) for k in range(3)], root)


def fence():
    """A length of fence, 1.8 m, that can be set end to end: three boards across two posts, whose caps shed the rain."""
    root = empty("fence")
    p = Shape()
    p.block((-38, -10, 0), (38, 66, 900), "oak-in", 3, "+z")
    top = V(0, 28, 922)
    ring_ = [(-38, -10), (38, -10), (38, 66), (-38, 66)]
    for a, b in zip(ring_, ring_[1:] + ring_[:1]):
        n = (V(*b, 900) - V(*a, 900)).cross(top - V(*a, 900)).normalized()
        p.outward([p.put(q, n) for q in (V(*a, 900), V(*b, 900), top)], n, "oak-in")
    p.many("post", [(V(x, 0, 0),) for x in (-450, 450)], root)
    b = Shape().block((-899, -32, -70), (899, -10, 70), "oak", 3)
    b.many("board", [(V(0, 0, z),) for z in (190, 460, 730)], root)
    n = Shape().spun(rounds([(5, 0), (4, 2, 1), (0, 2.8)], 1), 8, "steel").moved(UPRIGHT)
    n.many("nail", [(V(x + d, -32, z + d),) for x in (-450, 450) for z in (190, 460, 730) for d in (-20, 20)], root)
    # (Its feet stand in the middle of the ground that it takes.)
    grounded(root)


# ---- What grows --------------------------------------------------------------------------------------------

def clover_flower():
    """The flower of the white clover on its stalk: many small florets, the lowest of them already hanging."""
    root = empty("flower")
    way = line([(0, 0, 0), (3, 1, 34), (1, -2, 68), (0, -1, 92)])
    s = Shape().rod(way, [0, 0.2, 0.4, 0.6, 0.8, 1], oval(1.7, 1.7), 6, "stem", up=(0, 1, 0), ends=(True, False))
    s.also(Shape().spun(rounds([(0, -4), (3.4, -1, 2), (2.6, 4, 2), (0, 6)], 1), 8, "leaf-young").shift(way(1)))
    s.object("stalk", parent=root)
    f = Shape()
    size = table([(0, 0.6), (0.35, 1.2), (0.7, 2.1), (0.9, 1.6), (1, 0.3)])
    f.rod(line([(0, 0, 0), (0, 0.5, 5), (0, -0.8, 10.4)]), [0, 0.35, 0.7, 0.9, 1], lambda t, a: (size(t) * math.cos(a), size(t) * 0.62 * math.sin(a)), 5, "petal", up=(0, 1, 0), ends=(False, False))
    places = []
    count, at = 62, way(1)
    for k in range(count):
        z = 1 - (k + 0.5) / count * 1.5
        a = k * 2.39996
        out = V(math.cos(a) * math.sqrt(max(0, 1 - z * z)), math.sin(a) * math.sqrt(max(0, 1 - z * z)), z)
        if z < -0.1:
            out = (out + V(0, 0, 1.6 * (z + 0.1))).normalized()
        big = 0.86 + 0.24 * (k % 3) / 2
        places.append((at + out * 1.6, V(0, 0, 1).rotation_difference(out), (big, big, big)))
    f.many("floret", places, root)


def herb():
    """A herb with soft, hollowed leaves in pairs on square stalks; it stands in soil or in a pot."""
    root = empty("herb")
    luck = random.Random(5)
    f = Shape()
    leaf(f, 40, 25, "leaf-young", bend=0.42, fold=-0.3, thick=0.4, us=7, vs=(-1, -0.6, 0, 0.6, 1), tip=1.05, root_at=5)
    f.pipe([(0, 0, 0), (0, -3, 0.3), (0, -7, 0)], 0.6, "stem", n=2, sides=4, ends=(False, False))
    stalks, places = Shape(), []
    for k in range(6):
        a = k * 2.4 + 0.4
        out = V(math.cos(a), math.sin(a), 0)
        high = 172 * luck.uniform(0.72, 1.05)
        reach = 22 + 26 * luck.random()
        way = line([out * 5, out * (5 + reach * 0.35) + V(0, 0, high * 0.45), out * (5 + reach) + V(0, 0, high)])
        stalks.rod(way, [0, 0.35, 0.7, 1], lambda t, b: (mix(1.9, 1, t) * math.cos(b), mix(1.9, 1, t) * math.sin(b)), 4, "stem", up=(-out.y, out.x, 0), ends=(False, True))
        for j, t in enumerate((0.34, 0.55, 0.74, 0.9, 0.99)):
            big = (1.12, 1.15, 0.95, 0.7, 0.42)[j]
            for d in (0, 1):
                turn = turned_to((0, 0, 1), a + j * math.pi / 2 + d * math.pi + luck.uniform(-0.25, 0.25)) @ turned_to((1, 0, 0), -luck.uniform(0.1, 0.4) - (0.5 if j == 4 else 0))
                places.append((way(t), turn, (big, big, big)))
    stalks.object("stalks", parent=root)
    f.many("leaf", places, root)
    grounded(root)


def fallen_leaves():
    """Three fallen leaves of other colours: dry, curled up along their edges, with their stalks."""
    root = empty("leaves")
    for k, (mat, long, wide, x, y, turn, curl) in enumerate((("leaf-fallen", 78, 46, -34, 10, 0.5, 1.0), ("leaf-rust", 66, 40, 36, 26, 2.7, 1.5), ("leaf-dry", 58, 32, 14, -36, 4.4, 2.1))):
        def at(u, v, long=long, wide=wide, curl=curl):
            half = wide / 2 * math.sin(math.pi * min(1, 0.04 + 0.96 * u ** 0.9)) ** 0.72
            z = curl * 5.2 * abs(v) ** 2.2 * (half / wide * 2) + 6 * curl * ease(u, 0.62, 1) ** 1.6 + 1.1 * math.sin(6 * u + 2.6 * v) * abs(v)
            return V(v * half * (1 - 0.1 * curl * abs(v)), long * (0.5 - u), 1 + max(z, -0.8))
        s = Shape().sheet(at, [0, 0.08, 0.2, 0.36, 0.54, 0.72, 0.88, 1], [-1, -0.7, -0.35, 0, 0.35, 0.7, 1], 0.35, mat)
        s.pipe([(0, long * 0.42, 1.2), (0, long * 0.5, 1), (2, long * 0.66, 1.6), (6, long * 0.78, 3.2)], 0.7, "bark", n=4, sides=5)
        s.set_down()
        s.many(f"leaf-{k + 1}", [(V(x, y, 0), turned_to((0, 0, 1), turn))], root)
    grounded(root)


def dry_grass():
    """A tuft of dry grass in winter: thin blades broken over, and stalks whose ears bend down."""
    root = empty("grass")
    luck = random.Random(9)

    def spread(s, name, count, out, tilt, lo, hi):
        places = []
        for _ in range(count):
            a, q = luck.uniform(0, TAU), out * math.sqrt(luck.random())
            big = luck.uniform(lo, hi)
            places.append((V(q * math.cos(a), q * math.sin(a), 0.05), turned_to((0, 0, 1), a + math.pi / 2 + luck.uniform(-0.8, 0.8)) @ turned_to((1, 0, 0), luck.uniform(0.02, tilt)), (big, big, big)))
        s.many(name, places, root)
    for k, points in enumerate(([(0, 0, 0), (0, -10, 90), (0, -44, 170), (0, -92, 196)], [(0, 0, 0), (0, -6, 110), (0, -22, 196), (0, -60, 180), (0, -78, 140)])):
        way = line([V(*p) for p in points])
        b = Shape().rod(way, [0, 0.3, 0.55, 0.75, 0.9, 0.995], lambda t, a: (2 * (1 - t ** 3) ** 0.7 * math.cos(a) + 0.02, (0.5 if math.sin(a) > 0.1 else 0.16) * (math.sin(a) or 0.001)), 4, "dry", up=(0, 1, 0), ends=(False, False))
        spread(b, f"blade-{k + 1}", 14, 20, 0.3, 0.7, 1.15)
    e = Shape()
    way = line([(0, 0, 0), (0, -5, 160), (0, -20, 290), (0, -54, 352), (0, -84, 336)])
    e.rod(way, [0, 0.35, 0.65, 0.85, 1], lambda t, a: (mix(1.3, 0.5, t) * math.cos(a), mix(1.3, 0.5, t) * math.sin(a)), 4, "dry", up=(1, 0, 0), ends=(False, False))
    at = frames(way, (1, 0, 0))
    for k in range(9):
        t = 0.72 + 0.28 * k / 8
        p = at(t)[0]
        d = (way(min(1, t + 0.02)) - way(t - 0.02)).normalized()
        side = V(1 if k % 2 else -1, 0, 0)
        tip = p + d * 13 + side * 3.6 - V(0, 0, 2)
        e.rod(along([p, p.lerp(tip, 0.45), tip]), [0, 0.45, 1], lambda t, a: ((1.7 if 0.2 < t < 0.8 else 0.25) * math.cos(a), (1.2 if 0.2 < t < 0.8 else 0.25) * math.sin(a)), 4, "straw", up=(1, 0.2, 0.1), ends=(False, False))
    spread(e, "ear", 9, 14, 0.2, 0.75, 1.1)
    grounded(root)
