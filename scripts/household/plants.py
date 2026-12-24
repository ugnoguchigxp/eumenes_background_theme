"""What grows, what is eaten of it, and the ground of the garden."""
import math
import random

from mathutils import Matrix

from kit import TAU, V, Shape, along, curve, ease, empty, fit, lathe, line, mix, rounds, turned_to


def between(rows, k):
    """The row at k, and what lies between two of them."""
    i = min(int(k), len(rows) - 2)
    return [mix(a, b, k - i) for a, b in zip(rows[i], rows[i + 1])]


def lumps(n, seed, high):
    """Chance heights at whole places, straight from one to the next, that begin again after n."""
    luck = random.Random(seed)
    rows = [[luck.uniform(-high, high) for _ in range(n)] for _ in range(n)]

    def at(x, y):
        i, j = math.floor(x), math.floor(y)
        a, b = (mix(rows[k % n][j % n], rows[k % n][(j + 1) % n], y - j) for k in (i, i + 1))
        return mix(a, b, x - i)
    return at


def leaf(s, long, wide, mat="leaf", bend=0.25, fold=0.18, thick=0.5, heart=0.0, us=7, vs=(-1, -0.55, 0, 0.55, 1), tip=1.0, root_at=0.0):
    """A leaf from its stalk at the origin to its tip on -y: hollow along its midrib, its tip bent down. `heart`: how far
    its lobes go back beyond the stalk; `tip`: how slender it ends."""
    def at(u, v):
        k = u ** 0.85
        half = wide / 2 * math.sin(math.pi * min(1, 0.06 + 0.94 * k) ** (0.62 if heart else 0.8)) ** (0.75 * tip)
        back = heart * long * (1 - k) ** 2 * abs(v) ** 1.2
        y = -(root_at + long * k) + back
        droop = bend * long * k * k
        return V(v * half, y, fold * abs(v) * half - droop - 0.06 * long * back / max(long, 1))
    s.sheet(at, [i / (us - 1) for i in range(us)], list(vs), thick, mat)
    return s


# ---- In the kitchen ----------------------------------------------------------------------------------------

def lemon():
    """A lemon as it lies: a blunt knob at one end, the star of its stalk at the other."""
    s = Shape()
    side = curve([(0, -46), (4.6, -45), (7.4, -41), (12, -37.4), (21, -30), (27.6, -16), (29.4, 0), (27.4, 15), (20.6, 28), (11, 36), (6.6, 39.4), (4.4, 40.6), (0, 40)], 14)
    s.spun(side, 20, "lemon")
    s.moved(turned_to((0, 1, 0), math.pi / 2).to_matrix().to_4x4())
    s.bent(lambda p: V(p.x, p.y * (1 + 0.03 * math.sin(p.x * 0.07)), p.z * (0.97 + 0.02 * math.sin(p.x * 0.09 + 1)) + 29.1 - 1.2 * math.cos(p.x * 0.03)))
    star = Shape().spun(rounds([(3.6, 0), (3, 1.6, 0.8), (0, 1.8)], 1), 5, "stem")
    s.also(star.moved(Matrix.Translation(V(40, 0, 28.3)) @ turned_to((0, 1, 0), math.pi / 2).to_matrix().to_4x4()))
    s.set_down()
    s.object("lemon")


def tomato():
    """A tomato off its truss: shallow furrows run into the hollow in which its green star sits."""
    root = empty("tomato")
    s = Shape()
    side = curve([(0, 2.6), (12, 0.6), (18, 0), (27, 4.4), (33.4, 15), (34.6, 27), (31, 39.6), (22, 47.6), (13, 48.8), (6, 45.6), (0, 43.6)], 12)
    n = 25

    def at(k, a):
        r, z = between([p[:2] for p in side], k)
        r *= 1 - 0.045 * ease(z, 14, 46) * (0.5 + 0.5 * math.cos(5 * a)) ** 3
        return V(r * math.cos(a), r * math.sin(a), z)
    s.grid(at, list(range(len(side))), [TAU * i / n for i in range(n + 1)], "tomato", shut_v=True, flip=True)
    s.object("fruit", parent=root)
    c = Shape()
    c.sheet(lambda u, v: V(v * 4.4 * math.sin(math.pi * min(1, 0.2 + 0.8 * u)) ** 0.8, -2 - 24 * u, 46.2 + 5.6 * math.sin(math.pi * min(1, u * 1.1)) - 1.4 * u + 1.3 * abs(v)), [0, 0.3, 0.6, 0.85, 1], [-1, 0, 1], 0.7, "stem")
    c.many("sepal", [(V(), turned_to((0, 0, 1), k * TAU / 5 + (0.12, -0.1, 0.05, 0.16, -0.14)[k]), (1, (1, 0.86, 1.06, 0.92, 0.98)[k], 1)) for k in range(5)], root)
    way = line([(0, 0, 44), (0.6, 0, 52), (3, 0.6, 60)])
    Shape().rod(way, [0, 0.5, 0.92, 1], lambda t, a: ((2.4 if t < 0.8 else 3) * math.cos(a), (2.4 if t < 0.8 else 3) * math.sin(a)), 7, "stem", up=(1, 0, 0), ends=(False, True)).object("stalk", V(0, 0, 44), root)


def oatmeal():
    """What is in the jar: a body of oats, and flakes laid on its top and on the side one looks at."""
    root = empty("oatmeal")
    r, high = 36.6, 74.0
    s = Shape()
    s.spun(rounds([(0, 0), (r - 5, 0), (r - 1, 6), (r - 1, high - 5, 2), (r * 0.6, high - 1.5), (0, high)], 1), 24, "oat")
    s.object("body", parent=root)
    f = Shape()
    f.spun([(0, 0, 0, -1), (4.7, 0.4, 0.9, 0.1), (2.4, 1.1, 0.1, 1), (0, 0.8, 0, 1)], 7, "oat")
    f.bent(lambda p: V(p.x * 0.78, p.y, p.z + 0.05 * p.x * p.x))
    luck = random.Random(4)
    places = []
    for _ in range(46):
        a, k = luck.uniform(0, TAU), math.sqrt(luck.random()) * (r - 6)
        places.append((V(k * math.cos(a), k * math.sin(a), high - 0.6 - 3.8 * (k / r) ** 2.4), turned_to((luck.uniform(-1, 1), luck.uniform(-1, 1), 0.01), luck.uniform(0, 0.5)) @ turned_to((0, 0, 1), luck.uniform(0, TAU))))
    for _ in range(54):
        a, z = -math.pi / 2 + luck.uniform(-1.25, 1.25), luck.uniform(5, high - 8)
        out = V(math.cos(a), math.sin(a), 0)
        places.append((out * (r - 1.6) + V(0, 0, z), turned_to((0, 0, 1), a) @ turned_to((0, 1, 0), math.pi / 2 + luck.uniform(-0.16, 0.16)) @ turned_to((0, 0, 1), luck.uniform(0, TAU))))
    f.many("flake", places, root)


# ---- In the rooms ------------------------------------------------------------------------------------------

def cut_branch():
    """A twig for the vase: it leans, and holds seven leaves on short stalks. Its origin is its cut end."""
    root = empty("branch")
    s = Shape()
    way = line([(0, 0, 0), (2, 0, 60), (6, -2, 130), (22, -6, 200), (48, -8, 262), (82, -14, 312)])
    ts = fit(way, 8, even=0.4)
    s.rod(way, ts, lambda t, a: (mix(2.6, 0.9, t) * math.cos(a), mix(2.6, 0.9, t) * math.sin(a)), 7, "bark", up=(0, 1, 0))
    side = line([way(0.52), way(0.52) + V(-22, 8, 34), way(0.52) + V(-40, 14, 74)])
    s.rod(side, [0, 0.35, 0.7, 1], lambda t, a: (mix(1.7, 0.7, t) * math.cos(a), mix(1.7, 0.7, t) * math.sin(a)), 6, "bark", up=(0, 1, 0), ends=(False, True))
    s.object("twig", parent=root)
    f = Shape()
    stalk = line([(0, 0, 0), (0, -6, 2.4), (0, -13, 2.2)])
    f.rod(stalk, [0, 0.5, 1], lambda t, a: (0.8 * math.cos(a), 0.8 * math.sin(a)), 5, "stem", up=(1, 0, 0), ends=(False, False))
    f.also(leaf(Shape(), 66, 40, root_at=12, us=8).shift(V(0, 0, 2.2)))
    places = []
    for path, t, turn, rise, big in ((way, 0.6, 1.9, 0.5, 0.86), (way, 0.72, -1.4, 0.35, 1), (way, 0.84, 2.6, 0.5, 0.92), (way, 0.93, 0.2, 0.2, 0.84), (way, 0.995, 1.35, 0.55, 0.72), (side, 0.55, -2.2, 0.4, 0.84), (side, 0.98, -1.0, 0.6, 0.78)):
        places.append((path(t), turned_to((0, 0, 1), turn) @ turned_to((1, 0, 0), -rise), (big, big, big)))
    f.many("leaf", places, root)


def house_plant():
    """A plant with large hanging leaves in a pot that comes off. Every leaf stands on a stalk of its own."""
    root = empty("plant")
    pot = [(rounds([(0, 4), (70, 4, 2), (74, 0), (79, 0, 1.5), (104, 178, 3), (108, 180, 2), (108, 200, 2), (100, 200, 2), (97, 176)], 2), "porcelain")]
    lathe("pot", pot, 36, 4, root)
    g = Shape()
    g.grid(lambda k, a: V(k * 98 * math.cos(a), k * 98 * math.sin(a), 178 + 7 * (1 - k * k) + 2.4 * math.sin(3 * a + 5 * k) * k), [0, 0.35, 0.7, 1], [TAU * i / 18 for i in range(19)], "soil", shut_v=True)
    g.object("soil", V(0, 0, 178), root)
    f = Shape()
    leaf(f, 178, 150, heart=0.34, bend=0.3, fold=0.16, thick=0.7, us=9, vs=(-1, -0.72, -0.36, 0, 0.36, 0.72, 1), tip=1.15)
    luck = random.Random(11)
    stalks, places = Shape(), []
    for k in range(10):
        a = k * 2.4 + luck.uniform(-0.2, 0.2)
        reach, up = mix(150, 60, k / 9) * luck.uniform(0.92, 1.08), mix(330, 610, k / 9)
        out = V(math.cos(a), math.sin(a), 0)
        foot = out * 16 + V(0, 0, 176)
        top = out * reach + V(0, 0, up)
        way = line([foot, foot.lerp(top, 0.5) + V(0, 0, 46) - out * 10, top, top + out * 14 - V(0, 0, 3)])
        stalks.rod(way, [0, 0.3, 0.6, 0.85, 1], lambda t, b: (mix(4, 2, t) * math.cos(b), mix(4, 2, t) * math.sin(b)), 6, "stem", up=(-out.y, out.x, 0), ends=(False, True))
        big = mix(1, 0.7, k / 9)
        places.append((way(1), turned_to((0, 0, 1), a + math.pi / 2) @ turned_to((1, 0, 0), luck.uniform(0.35, 0.75)), (big, big, big)))
    stalks.object("stalks", V(0, 0, 176), root)
    f.many("leaf", places, root)


# ---- In the garden -----------------------------------------------------------------------------------------

def clover():
    """A little plant of clover to be seen from quite near: four stalks, on each three leaflets that are cut in at the end.
    `dew-1` to `dew-3` are the places at the tips where a drop hangs."""
    root = empty("clover")

    def leaflet(u, v):
        k = u ** 0.9
        half = 8.4 * math.sin(math.pi * min(1, 0.05 + 0.8 * k) ** 0.95) ** 0.8
        notch = 2.1 * k ** 6 * (1 - abs(v)) ** 1.4
        return V(v * half, -(0.6 + 16 * k - notch) + 2.6 * k ** 3 * v * v, 0.26 * abs(v) * half + 1.8 * math.sin(k * 2.4) - 1.6 * k * k)
    f = Shape().sheet(leaflet, [0, 0.12, 0.32, 0.55, 0.78, 0.92, 1], [-1, -0.62, -0.25, 0, 0.25, 0.62, 1], 0.32, "leaf")
    stalks, places, drops = Shape(), [], []
    for k, (a, reach, up, big) in enumerate(((-1.9, 16, 62, 1), (0.2, 24, 47, 0.86), (2.1, 20, 54, 0.92), (3.6, 30, 34, 0.7))):
        out = V(math.cos(a), math.sin(a), 0)
        foot, top = out * 2 + V(0, 0, 0.4), out * reach + V(0, 0, up)
        way = line([foot, foot.lerp(top, 0.5) + V(0, 0, 5) - out * 3, top])
        stalks.rod(way, [0, 0.33, 0.66, 1], lambda t, b: (mix(0.85, 0.6, t) * math.cos(b), mix(0.85, 0.6, t) * math.sin(b)), 6, "stem", up=(-out.y, out.x, 0))
        lean = turned_to((-out.y, out.x, 0), 0.24)
        for j in range(3):
            turn = lean @ turned_to((0, 0, 1), a + j * TAU / 3 + 0.3) @ turned_to((1, 0, 0), 0.1 * (j - 1))
            places.append((top - V(0, 0, 0.4), turn, (big, big, big)))
            if j == 0 and k < 3:
                drops.append(top + turn @ (leaflet(0.97, 0.45) * big))
    stalks.object("stalks", parent=root)
    f.many("leaflet", places, root)
    for k, at in enumerate(drops):
        empty(f"dew-{k + 1}", at, root)


def lawn_tuft():
    """One tuft of grass: blades with a keel and some thickness, each bent another way at its tip."""
    root = empty("tuft")
    luck = random.Random(7)
    for kind, (long, wide, bend) in enumerate(((74, 3.4, 0.62), (58, 2.9, 0.3), (66, 3.1, 1.0))):
        def spot(u):
            a = bend * u * u * 1.5
            return V(0, -long * u * math.sin(a * 0.72), long * u * math.cos(a * 0.72))
        way = along([spot(i / 24) for i in range(25)])
        s = Shape()
        # Three sides: two that look up, hollow between them, and the keel below.
        s.rod(way, [0, 0.3, 0.55, 0.76, 0.9, 0.995], lambda t, a: (wide / 2 * (1 - t ** 3) ** 0.7 * math.cos(a) + 0.02, (0.55 if math.sin(a) > 0.1 else 0.16) * (1 - 0.7 * t) * (math.sin(a) or 0.001)), 4, "blade", up=(0, 1, 0), ends=(False, False))
        places = []
        for _ in range(9):
            a, out = luck.uniform(0, TAU), math.sqrt(luck.random()) * 11
            big = luck.uniform(0.7, 1.08)
            places.append((V(out * math.cos(a), out * math.sin(a), 0.04), turned_to((0, 0, 1), a + math.pi / 2 + luck.uniform(-0.7, 0.7)) @ turned_to((1, 0, 0), 0.02 * out + luck.uniform(0, 0.12)), (big, big, big)))
        s.many(f"blade-{kind + 1}", places, root)


def paving_stone():
    """One natural stone, a little round above, its rim broken. Several of them, each turned another way, make a surface."""
    s = Shape()
    n = 28
    rows = ((0, 58), (0.45, 57), (0.8, 54), (0.93, 50), (0.985, 43), (1, 30), (0.98, 8), (0.95, 0))

    def at(k, i):
        a = TAU * i / n
        c, d = math.copysign(abs(math.cos(a)) ** 0.7, math.cos(a)), math.copysign(abs(math.sin(a)) ** 0.7, math.sin(a))
        out, z = between(rows, k)
        r = out * (1 + 0.05 * math.sin(2 * a + 0.8) + 0.035 * math.sin(5 * a + 2) + 0.018 * math.sin(9 * a))
        rough = min(1, k, 7 - k) * (1.7 * math.sin(3 * a + 2 * k) + 1.1 * math.sin(7 * a + k))
        return V(208 * r * c, 158 * r * d, z + rough * mix(1, 0.6, max(0, min(1, k - 4))))
    s.grid(at, list(range(8)), list(range(n + 1)), "granite", shut_v=True)
    s.flat([tuple(at(7, i))[:2] for i in range(n)], 0, "granite", down=True)
    s.set_down()
    s.object("stone")


def bed_soil():
    """Half a metre of a flower bed: crumbs and hollows. Its edges fit to those of the next piece."""
    n, wide = 16, 500.0
    crumbled = lumps(n, 5, 3)

    def at(i, j):
        x, y = TAU * i / n, TAU * j / n
        z = 9 * math.sin(x + 1) * math.cos(y) + 5 * math.sin(2 * x + 3 * y) + 3.4 * math.sin(3 * x - 2 * y + 1) + 2.4 * math.sin(5 * x + y) * math.cos(4 * y)
        return V((i / n - 0.5) * wide + 5 * math.sin(3 * y), (j / n - 0.5) * wide + 5 * math.sin(3 * x), 24 + z + crumbled(i, j))
    s = Shape().grid(at, list(range(n + 1)), list(range(n + 1)), "soil")
    low = V(0, 0, min(p.z for p in s.v) - 3)
    s.set_down()
    s.shift(V(0, 0, 3))
    s.object("soil")
    luck = random.Random(3)
    c = Shape().spun(rounds([(0, -4), (5, -3), (7, 1), (4, 5), (0, 6)], 1), 6, "soil")
    c.bent(lambda p: V(p.x * 1.2, p.y * 0.9, p.z + 0.2 * p.x))
    places = []
    for _ in range(30):
        i, j = luck.uniform(0.5, n - 0.5), luck.uniform(0.5, n - 0.5)
        big = luck.uniform(0.35, 1.5)
        places.append((at(i, j) - low, turned_to((luck.uniform(-1, 1), luck.uniform(-1, 1), 1), luck.uniform(0, TAU)), (big, big, big)))
    c.many("crumb", places)


def pot_soil():
    """The same earth in the flower pot, a little lower at its rim. Its origin is the middle of its rim's height."""
    r = 66.0
    s = Shape()
    n = 24
    crumbled = lumps(n, 9, 1.6)

    def at(k, i):
        a = TAU * i / n
        out, = between(((0,), (0.22,), (0.45,), (0.66,), (0.85,), (1,)), k)
        return V(out * r * math.cos(a), out * r * math.sin(a), 6 * (1 - out ** 2) + min(1, k, 5 - k) * (crumbled(k, i) + 1.5 * math.sin(3 * a + 6 * out)))
    s.grid(at, list(range(6)), list(range(n + 1)), "soil", shut_v=True)
    s.object("soil")
