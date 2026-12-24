"""More for the kitchen: what one cooks and lays the table with, and what keeps it."""
import math

from kit import TAU, V, Shape, circle, cornered, curve, ease, empty, grounded, lathe, line, mix, oval, rounded, rounds, shaped, steps, table, turned_to
from mathutils import Matrix


def tines(name, root, places, r0, r1, high, mat, sides=5):
    """Many small things alike that hang down from their places: tufts of bristles, teeth."""
    Shape().post((0, 0, 0), (0, 0, -high), r0, r1, mat, sides, high * 0.06, (False, True)).many(name, [(V(*at),) for at in places], root)


def disc_places(r, rings, z=0.0):
    """Places in rings, evenly over a disc."""
    return [(0, 0, z)] + [(r * k / rings * math.cos(TAU * i / (6 * k)), r * k / rings * math.sin(TAU * i / (6 * k)), z) for k in range(1, rings + 1) for i in range(6 * k)]


# ---- To wash up and to serve -------------------------------------------------------------------------------

def dish_brush():
    """A brush with a round head and a wooden handle; it stands on its bristles."""
    root = empty("brush")
    s = Shape()
    s.boxed(cornered(58, 58, 29, 5), rounds([(-3, 20), (0, 21.5, 1), (0, 28, 3), (-16, 32)]), "beech")
    s.pipe([(0, 18, 27), (0, 60, 33), (0, 120, 42), (0, 190, 46)], lambda t: 6.5 + 3 * ease(t, 0.3, 0.9), "beech", n=6, up=(1, 0, 0))
    s.object("handle", parent=root)
    tines("tuft", root, disc_places(23, 3, 20.6), 2.6, 4.2, 20.6, "bristle")


def chopstick_rest():
    """A small bar of porcelain with a hollow in its middle."""
    flat = lambda v: math.copysign(abs(v) ** 0.55, v)
    s = Shape().rod(line([(-28, 0, 5.4), (28, 0, 5.4)]), [0, 0.012, 0.06, 0.2, 0.32, 0.41, 0.5, 0.59, 0.68, 0.8, 0.94, 0.988, 1], lambda t, a: ((9 - 2.2 * (abs(2 * t - 1) ** 18)) * flat(math.cos(a)), (5.4 - 1.8 * (abs(2 * t - 1) ** 18)) * flat(math.sin(a))), 12, "glaze", up=(0, 0, 1))
    s.bent(lambda p: V(p.x, p.y, p.z * (1 - 0.34 * math.exp(-((p.x / 12) ** 2)))))
    s.set_down().object("rest")


def butter_knife():
    """A small knife with a round end that is hardly sharp; it lies on its side."""
    wide = table([(0, 7), (0.1, 9.6), (0.35, 8.4), (0.47, 7), (0.54, 9), (0.72, 15.6), (0.9, 17), (0.97, 11), (1, 3)])
    thick = table([(0, 2.6), (0.4, 3.4), (0.5, 2.8), (0.7, 1.5), (1, 0.9)])
    s = Shape()
    ts = [0, 0.03, 0.1, 0.25, 0.4, 0.47, 0.54, 0.63, 0.72, 0.82, 0.9, 0.95, 0.98, 1]
    s.sheet(lambda u, v: V(v * wide(u) / 2 + 2 * ease(u, 0.5, 0.75), 80 - 160 * u, 1.7 + 3.2 * math.sin(math.pi * u) ** 2 * (1 - u)), ts, [-1, -0.7, 0, 0.7, 1], lambda u, v: thick(u) * (1 - 0.5 * abs(v) ** 3), "polished")
    s.set_down().object("knife")


def teapot():
    """A small pot of red clay: its handle stands out at its side, its lid with a knob comes off."""
    root = empty("teapot")
    b = Shape()
    b.spun(curve([(0, 2.4), (28, 2.4), (30, 0), (33, 0.6), (47, 14), (52, 32), (47, 50), (36, 60), (30, 62)], 13), 32, "clay-red")
    b.spun(rounds([(30, 62), (29, 58), (44, 48)]), 32, "clay-red")
    b.pipe([(0, -44, 28), (0, -60, 38), (0, -72, 54), (0, -80, 60)], lambda t: mix(11, 6, ease(t, 0, 0.6)), "clay-red", n=6, sides=10, up=(1, 0, 0), ends=(False, True))
    b.pipe([(0, -72, 54), (0, -80.15, 60.1)], 4.6, "well", n=1, sides=10, up=(1, 0, 0), ends=(False, True))
    b.pipe([(46, 0, 40), (72, 0, 48), (112, 0, 62)], lambda t: mix(7.5, 11, t), "clay-red", n=5, sides=12)
    b.object("pot", parent=root)
    lathe("lid", [(rounds([(0, 0), (28.6, 0), (32, 1, 1), (31, 5, 2), (8, 10), (6, 13, 2), (9.6, 19, 3), (7, 24, 3), (0, 25)]), "clay-red")], 32, 4, root, V(0, 0, 62))


def tea_cup():
    lathe("cup", [(curve([(0, 5), (19, 5), (20, 0), (23, 0), (24, 5), (34, 13), (37.6, 34), (38.4, 60), (39, 80), (37.8, 81.4), (36.4, 80), (35.6, 60), (34.6, 36), (28, 16), (0, 11)], 20), "glaze")], 40, 4)


def serving_tray():
    """A tray with a rim; a slot at either end is there for the hands."""
    root = empty("tray")
    s = Shape()
    s.plate(rounded(380, 270, 10, 3), 0, 9, "oak", bevel=1.5)
    for y in (-1, 1):
        a, b = sorted((y * 135, y * 124))
        s.block((-182, a, 7), (182, b, 34), "oak", 2, "-x +x")
    for x in (-1, 1):
        e = Shape().plate(shaped([(-135, 7, 2), (135, 7, 2), (135, 34, 8), (76, 46, 30), (-76, 46, 30), (-135, 34, 8)], 3), 0, 11, "oak-in", bevel=2, holes=[rounded(96, 17, 8.4, 4, 0, 30)])
        s.also(e.moved(Matrix.Translation(V(x * 187.5 - 5.5, 0, 0)) @ Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1)))))
    s.object("tray", parent=root)


def knife_block():
    """A block with slots of three widths for the knives."""
    slots = [rounded(5, w, 0.6, 1, x, y) for x, y, w in ((-30, 0, 62), (-12, 0, 54), (6, 6, 42), (24, 18, 26), (24, -18, 26))]
    s = Shape()
    wall = cornered(100, 90, 9, 3)
    s.boxed(wall, rounds([(-2, 0), (0, 2), (0, 222, 3), (-3, 225)], 2), "oak-up", head=False)
    s.flat(wall(3)[0], 225, "oak", slots)
    for hole in slots:
        s.hollow(hole, 225, 60, "well")
    s.object("block")


def strainer():
    """A round strainer: its fine mesh is one skin, the wires round it and its three feet are made."""
    root = empty("strainer")
    m = Shape()
    m.spun(curve([(0, 14), (50, 15), (88, 28), (108, 58), (113, 88)], 7), 36, "mesh")
    m.object("mesh", parent=root)
    w = Shape()
    for r, z, thick in ((114, 89, 3), (62, 14.6, 1.6)):
        w.spun([(r + thick * math.cos(a), z + thick * math.sin(a), math.cos(a), math.sin(a)) for a in (k * TAU / 6 for k in range(7))], 36, "steel")
    w.object("rims", parent=root)
    f = Shape().pipe([(-14, 62, 14), (-12, 70, 1.56), (12, 70, 1.56), (14, 62, 14)], 1.8, "steel", bend=6, sides=6, n=7, up=(0, 1, 0), ends=(False, False))
    f.many("foot", [(V(), turned_to((0, 0, 1), k * TAU / 3)) for k in range(3)], root)


def measuring_spoons():
    """Four spoons, each smaller than the last, that lie in one another on a ring."""
    root = empty("spoons")
    s = Shape()
    bowl = curve([(0, 0), (12, 2.2), (19, 8.4), (21.6, 16), (22.6, 16.4), (22.6, 17.4), (20.8, 17.2), (18, 9.4), (11.4, 3.4), (0, 1.2)], 12)
    s.spun(bowl, 24, "polished")
    handle = Shape().plate(shaped([(-6, 0), (6, 0), (7, 84, 7), (-7, 84, 7)], 4), 0, 1.4, "polished", bevel=0.4, holes=[circle(3, 8, 0, 76)])
    s.also(handle.shift(V(0, 20, 16)))
    s.many("spoon", [(V(0, 0, 0),), (V(0, 13.4, 4.2), None, (0.86, 0.86, 0.86)), (V(0, 28, 8), None, (0.7, 0.7, 0.7)), (V(0, 40, 11.2), None, (0.57, 0.57, 0.57))], root)
    r = Shape().pipe([(13 * math.cos(a), 101 + 13 * math.sin(a), 18 + 8 * math.sin(a)) for a in steps(16, -math.pi / 2, 1.5 * math.pi)], 0.9, "steel", sides=5, n=14)
    r.object("ring", V(0, 101, 18), root)


# ---- To cut, to turn, to hold ------------------------------------------------------------------------------

def scissors(root, long, back, blade, ring, grip, metal="polished", thick=1.8):
    """Two halves that are one mesh laid over itself, on a pivot at the origin. `ring`: the wide and long of the finger's hole."""
    s = Shape()
    tip = shaped([(-blade * 0.5, 8), (blade * 0.5, 8), (blade * 0.42, -long * 0.6, 60), (0.6, -long, 1), (-blade * 0.5, -long + 5, 30)][::-1], 3)
    s.plate(tip, 0, thick, metal, bevel=0.5)
    s.plate(shaped([(-blade * 0.5, 7.4), (blade * 0.5, 7.4), (blade * 0.9 + 3, back * 0.45), (blade * 0.9 - 4, back * 0.45)], 2), 0, thick, metal, bevel=0.4)
    a, b = ring
    middle = V(blade * 0.9 + a * 0.32, back * 0.42 + b, thick / 2)
    loop = [middle + V(a * math.cos(k) * (1 + 0.12 * math.sin(k)), b * math.sin(k), 0) for k in steps(16, 0, TAU)]
    way = line(loop, closed=True)
    s.swept(way, steps(16), oval(6.4, 7.6), steps(8, 0, TAU), grip, up=(0, 0, 1), closed=True)
    flip = turned_to((0, 1, 0), math.pi)
    lift = 3.8 - thick / 2
    s.many("half", [(V(0, 0, lift), turned_to((0, 0, 1), -0.12)), (V(0, 0, lift + 2 * thick + 0.1), turned_to((0, 0, 1), 0.12) @ flip)], root)
    p = Shape().spun(rounds([(0, lift - 0.8), (4, lift - 0.8, 0.5), (4, lift + 2 * thick + 1, 0.6), (0, lift + 2 * thick + 1.2)]), 12, "steel")
    p.object("pivot", parent=root)


def kitchen_scissors():
    scissors(empty("scissors"), 100, 48, 19, (15, 25), "dark-plastic", thick=2.2)


def peeler():
    """A peeler: its blade turns between the two arms of the fork, and there is air behind it."""
    root = empty("peeler")
    s = Shape()
    s.pipe([(0, 106, 7), (0, 70, 8), (0, 34, 7), (0, 26, 7)], lambda t: 7 - 1.6 * ease(t, 0.7, 1), "dark-plastic", n=6, sides=10, up=(1, 0, 0))
    s.pipe([(-26, -10, 7), (-27, 14, 7), (0, 28, 7), (27, 14, 7), (26, -10, 7)], 3.4, "polished", bend=13, sides=8, n=12)
    s.object("handle", parent=root)
    b = Shape()
    for y0, y1 in ((-14, -9), (-5.4, 2)):
        b.sheet(lambda u, v: V(u * 24, mix(y0, y1, v), 7 + 3 * math.cos((mix(y0, y1, v) + 6) * 0.22)), [-1, 1], [0, 0.5, 1], 0.7, "polished")
    for x in (-1, 1):
        b.block((x * 24 - 2, -14.2, 5), (x * 24 + 2, 2.2, 9.4), "polished", 0.6)
    b.object("blade", V(0, -8, 7), root)


def grater():
    """A grater that lies flat: rows of teeth beside their holes, a frame and a grip."""
    root = empty("grater")
    s = Shape()
    s.plate(rounded(92, 214, 8, 3), 4, 5.2, "steel", bevel=0.3)
    for x in (-46, 46):
        s.pipe([(x, -106, 4.6), (x, 106, 4.6)], 3.4, "steel", n=1, sides=8, up=(1, 0, 0))
    s.pipe([(-46, 104, 4.6), (-46, 150, 4.6), (46, 150, 4.6), (46, 104, 4.6)], 4.6, "dark-plastic", bend=22, sides=8, n=12)
    s.object("grater", parent=root)
    t = Shape()
    t.spun([(3, 0, 1, 0.8), (1.9, 1.8, 1, 0.6), (1.5, 2, -1, 0.4), (1.4, 0.2, -1, 0)], 8, "polished")
    t.flat(circle(1.4, 8), 0.2, "well")
    t.many("tooth", [(V(x * 9.6 + (4.8 if y % 2 else 0) - 38, y * 13.4 - 90, 5.2),) for y in range(14) for x in range(9 - y % 2)], root)


def tongs():
    """Tongs of steel: two arms on a spring, their ends scalloped."""
    root = empty("tongs")
    wide = table([(0, 13), (0.3, 16), (0.72, 13), (0.84, 26), (0.94, 30), (1, 24)])
    a = Shape()
    ts = [0, 0.15, 0.4, 0.65, 0.76, 0.84, 0.9, 0.95, 1]

    def at(u, v):
        gap = 5 + 23 * math.sin(u * 2.1) - 5 * ease(u, 0.85, 1)
        scallop = 2.6 * abs(math.sin(v * 1.5 * math.pi)) * ease(u, 0.95, 1)
        return V(v * wide(u) / 2, 120 - 236 * u + scallop, gap - 4.5 * abs(v) ** 2)
    a.sheet(at, ts, [-1, -0.66, -0.33, 0, 0.33, 0.66, 1], 1.1, "polished")
    a.many("arm", [(V(0, 0, 25),), (V(0, 0, 25), turned_to((0, 1, 0), math.pi))], root)
    s = Shape().sheet(lambda u, v: V(v * 6, 118 + 9 * math.sin(u), 25 + 6 * math.cos(u)), steps(6, 0, math.pi), [-1, 1], 1.1, "polished")
    s.object("spring", V(0, 118, 25), root)
    grounded(root)


def casserole():
    """A heavy pot with a short handle at either side; its lid comes off."""
    root = empty("casserole")
    side = curve([(0, 0.8), (90, 0.8), (98, 0), (110, 6), (117, 20), (119, 112), (120, 118)], 11)
    lathe("pot", [(side, "iron"), (rounds([(120, 118), (119, 120, 1), (113, 120, 1), (112, 24, 22), (0, 6)]), "enamel")], 48, 4, root)
    lathe("lid", [(rounds([(110, -3), (111, 0.4), (121, 0.4), (122, 4, 2), (112, 9, 4), (60, 18, 40), (0, 20)]), "iron"), (rounds([(9, 18), (8, 27, 2), (18, 31, 3), (18, 38, 3), (0, 41)]), "steel")], 48, 4, root, V(0, 0, 120))
    h = Shape().pipe([(-34, 116, 98), (-36, 142, 101), (36, 142, 101), (34, 116, 98)], 7, "iron", bend=17, sides=8, n=10, ends=(False, False))
    h.many("handle", [(V(),), (V(), turned_to((0, 0, 1), math.pi))], root)


def turner():
    """A turner: a thin slotted blade, a step, and a handle with a hole to hang it by."""
    s = Shape()
    blade = shaped([(-40, -160, 6), (40, -160, 6), (33, -70, 10), (12, -58, 8), (-12, -58, 8), (-33, -70, 10)], 3)
    s.plate(blade, 0.2, 1.6, "steel", bevel=0.4, holes=[rounded(6, 58, 2.9, 3, x, -112) for x in (-20, -7, 7, 20)])
    s.sheet(lambda u, v: V(v * 8, mix(-60, 40, u), 0.9 + 38 * ease(u, 0, 1)), steps(5), [-1, 1], 1.8, "steel")
    s.pipe([(0, 30, 38), (0, 90, 48), (0, 170, 57)], oval_r(9, 8), "beech", n=5, sides=10, up=(1, 0, 0))
    s.object("turner")


def oval_r(a, b):
    return lambda t: mix(b, a, math.sin(math.pi * t) ** 0.7)


def trivet():
    """A thick mat for a hot pot, with grooves round and round."""
    s = [(0, 0), (88, 0), (90, 2, 1.6), (90, 9, 2.4)]
    for r in (76, 58, 40, 22):
        s += [(r + 5, 11), (r + 3, 7), (r - 3, 7), (r - 5, 11)]
    lathe("trivet", [(rounds([*s, (0, 11)], 2), "cork")], 48, 4)


def pot_holder():
    """A quilted square to take hold of what is hot, bound round its edge, with a loop."""
    root = empty("pot-holder")

    def at(u, v, up):
        edge = min(1.0, (1 - max(abs(u), abs(v))) * 7) ** 0.5
        quilt = 0.45 + 0.55 * abs(math.sin((u + v) * math.pi * 1.5) * math.sin((u - v) * math.pi * 1.5)) ** 0.5
        warp = 5 * (u * u - 0.4) * (0.5 + 0.5 * v)
        return V(u * 90, v * 90, 4.2 + max(0, warp) + (1.6 + 5.4 * edge * quilt if up else -(1.6 + 2.6 * edge * quilt)))
    k = steps(12, -1, 1)
    s = Shape()
    s.grid(lambda u, v: at(u, v, 1), k, k, "mitt")
    s.grid(lambda u, v: at(u, v, 0), k, k, "mitt", flip=True)
    s.object("pad", parent=root)
    rim = [(-1, x) for x in (-0.95, 0, 0.95)] + [(x, 1) for x in (-0.95, 0, 0.95)] + [(1, x) for x in (0.95, 0, -0.95)] + [(x, -1) for x in (0.95, 0, -0.95)]
    way = line([(at(u, v, 1) + at(u, v, 0)) / 2 for u, v in rim], closed=True)
    e = Shape().swept(way, steps(28), oval(5, 6.4), steps(6, 0, TAU), "linen-pipe", closed=True)
    e.pipe([(84, 86, 6), (100, 112, 7), (112, 100, 7), (86, 84, 6)], 1.9, "linen-pipe", n=8, sides=6)
    e.object("binding", parent=root)


# ---- To keep things in -------------------------------------------------------------------------------------

def salt_shaker():
    """A little glass with a lid of metal that has seven holes."""
    root = empty("shaker")
    lathe("glass", [(rounds([(0, 3), (15, 0, 2), (20, 1, 2), (21, 46, 10), (15, 60), (13.4, 60), (18.6, 45, 9), (17.6, 7, 3), (0, 6)]), "glass")], 32, 4, root)
    l = Shape().spun(rounds([(0, 56), (17.6, 56), (17.8, 64, 1), (15, 73, 7), (0, 76)], 3), 28, "steel")
    l.object("lid", V(0, 0, 56), root)
    h = Shape().flat(circle(0.95, 7), 0, "well")
    h.many("hole", [(V(5.6 * math.cos(k), 5.6 * math.sin(k), 75.6), turned_to((-math.sin(k), math.cos(k), 0), 0.17)) for k in (i * TAU / 6 for i in range(6))] + [(V(0, 0, 76.3),)], root)


def soy_bottle():
    """A small jug for soy sauce with a beak, a ring to hold it and a lid; what is in it is drawn apart."""
    root = empty("jug")
    b = Shape()
    way = table([(0, 22), (0.12, 30), (0.4, 33), (0.7, 25), (0.86, 19), (1, 19.6)])

    def side(t, a, d=0.0):
        near = max(0.0, -math.sin(a)) ** 12 * ease(t, 0.72, 1)
        r = way(t) - d + near * 13
        return V(r * math.cos(a), r * math.sin(a), 3 + 71 * t - (3 if d and t < 0.1 else 0) + 5 * near)
    turns = [-math.pi / 2 + TAU * k for k in (0, 0.03, 0.07, *(0.13 + 0.74 * i / 9 for i in range(10)), 0.93, 0.97, 1)]
    ts = [0, 0.08, 0.22, 0.42, 0.64, 0.8, 0.9, 1]
    b.grid(side, ts, turns, "glaze", flip=True, shut_v=True)
    b.grid(lambda t, a: side(1 - t, a, 1.8 if t else 0), [0, 0.02, 0.1, 0.2, 0.36], turns, "glaze", flip=True, shut_v=True)
    b.flat([(22 * math.cos(a), 22 * math.sin(a)) for a in turns[:-1]], 3, "glaze", down=True)
    b.flat(circle(25, 14), 46, "well")
    b.pipe([(0, 18, 62), (0, 36, 66), (0, 46, 48), (0, 34, 30), (0, 28, 28)], 3.8, "glaze", n=9, sides=8, up=(1, 0, 0), ends=(False, False))
    b.shift(V(0, 0, -3)).object("jug", parent=root)
    lathe("lid", [(rounds([(0, -4), (15, -4), (16, 0), (18.4, 0.4, 0.6), (17, 3, 2), (5, 6), (4.4, 8, 1), (6, 12, 2), (0, 14)]), "glaze")], 24, 4, root, V(0, 0, 72))


def spice_rack():
    """Two steps for small jars; a low rail keeps them from falling."""
    root = empty("rack")
    s = Shape()
    for x in (-1, 1):
        a = min(x * 150, x * 139)
        e = Shape().plate(shaped([(-80, 0, 3), (80, 0, 3), (80, 140, 10), (-4, 140, 10), (-6, 62, 14), (-80, 62, 10)], 3), 0, 11, "oak", bevel=1.5)
        s.also(e.moved(Matrix.Translation(V(a, 0, 0)) @ Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1)))))
    s.object("sides", parent=root)
    t = Shape()
    t.block((-139, -78, 0), (139, 0, 9), "oak", 1.2, "-x +x")
    t.block((-139, -78, 28), (139, -71, 40), "oak", 1.2, "-x +x")
    t.many("step", [(V(0, 0, 8),), (V(0, 78, 84),)], root)


def kitchen_paper():
    """A roll of paper towels that stands: its end hangs a little away from it."""
    root = empty("roll")
    s = Shape()
    way = table([(0, 56), (0.8, 56), (0.92, 58), (1, 66)])
    turns = steps(30, 0, TAU * 0.97)
    at = lambda u, k: V(way(u / (TAU * 0.97)) * math.cos(u + 1.2), way(u / (TAU * 0.97)) * math.sin(u + 1.2), k)
    s.grid(at, turns, [0, 228], "tissue")
    s.spun([(56, 0, 1, 0), (56, 228, 1, 0)], 30, "paper")
    ring = circle(56, 30)
    core = circle(20, 16)
    for z, down in ((0, True), (228, False)):
        s.flat(ring, z, "pages", [core], down=down)
    s.object("paper", parent=root)
    lathe("core", [(rounds([(18.4, 228), (18.4, 0), (20, 0), (20, 228), (18.4, 228)]), "kraft")], 16, 4, root)


def paper_stand():
    """A weight and a rod for the roll of paper, which is lifted off it."""
    lathe("stand", [(rounds([(0, 0), (72, 0, 1.5), (74, 3, 2), (72, 12, 4), (12, 15), (7, 18, 3), (7, 296), (6.4, 300), (13, 306, 4), (12, 318, 6), (0, 321)]), "oak-up")], 32, 4)


def coffee_tin():
    """A tin with a lid that is pushed over it."""
    root = empty("tin")
    lathe("tin", [(rounds([(0, 2), (47, 2), (48, 0), (50, 0, 1), (50, 132), (48.8, 132), (48.8, 3), (0, 3)]), "print-dark")], 40, 4, root)
    lathe("lid", [(rounds([(49.2, 0), (51.2, 0), (51.4, 1.4, 0.8), (51.4, 24, 2), (47, 25.4), (46, 23.6, 0.6), (0, 24)]), "tin")], 40, 4, root, V(0, 0, 111))


def rice_bin():
    """A bin for rice for the back of a cupboard: the front half of its lid goes up on a hinge."""
    root = empty("bin")
    out = cornered(230, 340, 24, 3)
    b = Shape()
    b.boxed(out, rounds([(-6, 0), (-2, 3, 3), (0, 246, 0), (2, 247), (2, 252), (-2.6, 252), (-6, 6, 4), (-12, 5)], 1), "white-plastic")
    b.object("bin", parent=root)
    for name, y0, y1, at in (("lid", -174, 20, 20), ("lid-back", 21, 174, 21)):
        l = Shape().block((-119, y0, 252), (119, y1, 270), "white-plastic", 5)
        if name == "lid":
            l.block((-32, -180, 256), (32, -170, 263), "white-plastic", 1.5)
        l.object(name, V(0, at, 262), root)
    h = Shape().post((-14, 0, 0), (14, 0, 0), 4, 4, "white-plastic", 8, 1)
    h.many("hinge", [(V(x, 20.5, 270),) for x in (-70, 70)], root)
