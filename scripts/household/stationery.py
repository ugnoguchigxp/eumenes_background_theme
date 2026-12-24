"""What one writes, cuts and keeps papers with."""
import math

from cookware import scissors
from furniture import SIDEWAYS, UPRIGHT
from kit import TAU, V, Shape, circle, cornered, empty, grounded, line, placed, rounded, rounds, shaped, table, turned_to


def ruler():
    """A ruler of clear plastic: one edge slopes down to the paper; it has strokes and no figures."""
    root = empty("ruler")
    s = Shape()
    side = [(-15, 0, 0.2), (15, 0, 0.3), (15, 2.6, 0.3), (-4, 2.6, 1), (-15, 0.9, 0.2)]
    s.plate(shaped(side, 1), -155, 155, "clear", bevel=0.2)
    s.moved(SIDEWAYS).object("ruler", parent=root)
    m = Shape()
    slope = lambda y: 0.95 + (y + 15) * (2.6 - 0.9) / 11
    for k in range(10):
        long = 7 if k == 0 else 5.2 if k == 5 else 3.4
        m.outward([m.put(V(x, y, slope(y)), V(0, -0.15, 1)) for x, y in ((k - 0.1, -14.4), (k + 0.1, -14.4), (k + 0.1, long - 14.4), (k - 0.1, long - 14.4))], V(0, 0, 1), "print-dark")
    m.many("centimetre", [(V(-150 + 10 * k, 0, 0),) for k in range(30)], root)


def fountain_pen():
    """A fountain pen with its cap taken off: the split nib over its feed, the cap with its clip beside it."""
    root = empty("pen")
    pen = empty("pen", V(0, 10, 0), root)
    lie = lambda s, x, y, z: placed(s, (x, y, z), (0, 1, 0), 90)
    b = Shape()
    b.spun(rounds([(0, 0), (4.4, 0.4, 2), (5.9, 14, 8), (6.3, 60)], 2), 14, "ink")
    b.spun(rounds([(6.3, 60), (6.5, 60.4), (6.5, 62.6), (6.2, 63), (5.1, 63)], 1), 14, "gold")
    b.spun(rounds([(5.2, 63), (4.6, 80), (5.1, 84, 1), (4.4, 85), (0, 85)], 1), 14, "ink")
    lie(b, -58, 10, 6.5).object("barrel", V(0, 10, 6.5), pen)
    n = Shape()
    half = table([(0, 4.1), (0.3, 4.3), (0.5, 3.6), (0.85, 1), (1, 0.35)])
    curl = table([(0, 1.15), (0.4, 0.9), (0.8, 0.45), (1, 0.2)])

    def nib(t, k):
        a = curl(t) * k
        r = half(t) / math.sin(curl(t))
        return V(27 + 21 * t, 10 + r * math.sin(a), 6.5 + 4 - 2.6 * t - r * (1 - math.cos(a)))
    n.sheet(nib, [0, 0.25, 0.45, 0.62, 0.85, 1], [-1, -0.5, 0, 0.5, 1], 0.4, "gold")
    n.outward([n.put(V(x, 10 + y, 6.5 + 4 - 2.6 * t + 0.27), V(0, 0, 1)) for x, y, t in ((37, -0.16, 10 / 21), (47.6, -0.05, 20.6 / 21), (47.6, 0.05, 20.6 / 21), (37, 0.16, 10 / 21))], V(0, 0, 1), "well")
    n.post((26, 10, 6.4), (44, 10, 7.2), 2.9, 0.9, "dark-plastic", 8, 0.3, (False, True))
    n.object("nib", V(27, 10, 6.5), pen)
    c = Shape()
    c.spun(rounds([(5.9, 1.4), (6.6, 0, 0.5), (7.2, 0.4), (7.2, 5)], 1), 14, "gold")
    c.spun(rounds([(7.2, 5), (7.3, 44, 8), (6, 58, 3), (0, 60)], 2), 14, "ink")
    c.spun(rounds([(0, 40), (5.9, 40), (5.9, 1.4)], 1), 14, "ink")
    lie(c, 8, -12, 7.3).object("cap", V(38, -12, 7.3), root)
    k = Shape().block((22, -13.6, 15.4), (62, -10.4, 16.4), "gold", 0.4)
    k.block((59, -13.4, 11), (62.6, -10.6, 16.2), "gold", 0.4)
    k.also(Shape().spun(rounds([(0, -1.4), (1.4, -1, 0.8), (1.4, 1, 0.8), (0, 1.4)], 2), 8, "gold").shift(V(23.6, -12, 15.2)))
    k.object("clip", V(38, -12, 7.3), root)
    grounded(root)


def ink_bottle():
    """A bottle of ink: thick glass, most of all at its foot, a neck, and a ribbed cap that screws on."""
    root = empty("ink")
    out = cornered(58, 58, 12, 4)
    b = Shape()
    b.boxed(out, rounds([(-3, 0), (0, 0, 1.6), (0, 34, 9), (-14, 42, 3)], 2), "glass", head=False)
    b.spun(rounds([(15, 41.6), (13.6, 43), (13.6, 46)], 1), 20, "glass")
    b.object("bottle", parent=root)
    f = Shape().boxed(cornered(50, 50, 9, 3), rounds([(-6, 9), (0, 11, 3), (0, 30), (-1, 30.4)], 2), "ink")
    f.object("ink", V(0, 0, 9), root)
    cap = rounds([(15, 44), (16.4, 44, 0.5), (16.4, 58, 1.6), (13, 60), (0, 60)], 2)
    s = Shape()
    sides = 40
    for one, two in zip(cap, cap[1:]):
        for i in range(sides // 4):
            quad = []
            for (r, z, nr, nz), j in ((one, i), (one, i + 1), (two, i + 1), (two, i)):
                a = j * TAU / sides
                d = 0.5 if j % 2 and r > 16 and z > 44.4 and z < 57.5 else 0
                quad.append(s.put(V((r - d) * math.cos(a), (r - d) * math.sin(a), z), V(nr * math.cos(a), nr * math.sin(a), nz)))
            if two[0] < 0.01:
                quad = quad[:3]
            s.face(quad, "dark-plastic")
    s.many("cap", [(V(), turned_to((0, 0, 1), k * TAU / 4)) for k in range(4)], root)


def stapler():
    """A stapler: a foot with its anvil, the bed for the staples and the arm over it, both on the pin behind."""
    root = empty("stapler")
    f = Shape()
    f.plate(shaped([(-66, 0, 3), (64, 0, 3), (64, 9, 3), (46, 9, 2), (40, 5, 3), (-66, 5, 2)], 2), -17, 17, "grey-body", bevel=1.2)
    f.plate([(40, 6), (60, 6), (60, 26), (52, 30), (44, 26)], -11.5, -9.7, "steel", bevel=0.2)
    f.plate([(40, 6), (60, 6), (60, 26), (52, 30), (44, 26)], 9.7, 11.5, "steel", bevel=0.2)
    f.moved(SIDEWAYS)
    f.plate(rounded(12, 8, 1.5, 1, 0, -56), 4.6, 5.8, "steel", bevel=0.2)
    f.object("foot", parent=root)
    pin = V(0, 52, 23)
    Shape().post((-12.6, 52, 23), (12.6, 52, 23), 2.6, 2.6, "nickel", 10, 0.6).object("pin", pin, root)
    bed = empty("bed", pin, root)
    b = Shape().block((-7.6, -61, 15.6), (7.6, 58, 25), "steel", 0.8)
    b.object("bed", pin, bed)
    arm = empty("arm", pin, root)
    a = Shape()
    a.plate(shaped([(58, 20, 3), (62, 30, 6), (52, 38, 10), (-40, 42, 14), (-66, 37, 5), (-66, 29, 2), (-20, 30, 10), (30, 27, 3)], 3), -10, 10, "blue-plastic", bevel=2.4)
    a.moved(SIDEWAYS).object("arm", pin, arm)


def tape_cutter():
    """A heavy stand for a roll of tape: the roll on its wheel, the tape's end over the toothed blade."""
    root = empty("cutter")
    s = Shape()
    # Seen from the side: the front, with the blade, is at -y. The roll sits in a gap between two cheeks.
    cheek = shaped([(-72, 0, 4), (62, 0, 4), (62, 14, 8), (34, 46, 14), (6, 46, 14), (-16, 22, 16), (-46, 26, 10), (-72, 36, 4)], 2)
    for d in (-1, 1):
        s.plate(cheek, d * 24, d * 14.5, "dark-plastic", bevel=2)
    s.plate(shaped([(-71, 1), (60, 1), (60, 7), (-30, 7, 4), (-50, 24, 6), (-71, 33, 3)], 1), -14.6, 14.6, "dark-plastic", bevel=0.1)
    s.moved(SIDEWAYS).object("stand", parent=root)
    middle = V(0, 20, 38)
    roll = empty("roll", middle, root)
    t = Shape()
    t.spun(rounds([(16, -9.5), (30, -9.5), (30, 9.5), (16, 9.5)], 1), 32, "clear")
    placed(t, middle, (0, 1, 0), 90).object("tape", middle, roll)
    c = Shape()
    c.spun(rounds([(13.4, -9.8), (16, -9.8), (16, 9.8), (13.4, 9.8), (13.4, -9.8)], 1), 24, "kraft")
    c.spun(rounds([(0, -13.8), (3.4, -13.8), (3.4, -8), (13.2, -8), (13.2, 8), (3.4, 8), (3.4, 13.8), (0, 13.8)], 1), 20, "grey-body")
    placed(c, middle, (0, 1, 0), 90).object("wheel", middle, roll)
    e = Shape()
    way = line([(0, -8, 49.5), (0, -40, 44), (0, -71, 38.8)])
    e.sheet(lambda t, v: way(t) + V(v * 9.5, 0, 0), [0, 0.5, 1], [-1, 1], 0.2, "clear")
    e.object("end", middle, roll)
    b = Shape()
    n = 9
    teeth = [(-11, 0), (11, 0), *((11 - 11 * k / n, 8 if k % 2 else 5.6) for k in range(2 * n + 1))]
    b.plate(teeth, 0, 0.8, "steel", bevel=0.1)
    b.moved(turned_to((1, 0, 0), math.radians(90)).to_matrix().to_4x4()).shift(V(0, -72, 31.4)).object("blade", V(0, -72, 35), root)


def paper_scissors():
    """Scissors for paper: narrower than those of the kitchen, their rings of plastic."""
    root = empty("scissors")
    scissors(root, 98, 66, 15, (12, 20), "blue-plastic", "steel", 1.4)
    grounded(root)


def file_box():
    """A box of stiff card for papers: cut away in front, a hole for the finger in its back and folds at its corners."""
    root = empty("box")
    s = Shape()
    x, y, high, low = 50.0, 125.0, 310.0, 110.0
    t = 2.2
    side = shaped([(-y, 0), (y, 0), (y, high, 6), (y - 60, high, 30), (-y, low, 10)], 3)
    for d in (-1, 1):
        s.also(Shape().plate(side, d * (x - t) if d > 0 else -x, x if d > 0 else t - x, "box-cloth", bevel=0.5).moved(SIDEWAYS))
    inner = x - t
    s.block((-inner, t - y, 0), (inner, y - t, t), "box-cloth", 0.2, "-x +x")
    s.block((-inner, -y, 0), (inner, t - y, low - 4), "box-cloth", 0.5, "-x +x")
    hole = circle(14, 16, 0, 236)
    back = Shape().plate([(-inner, 0), (inner, 0), (inner, high - 1), (-inner, high - 1)], -y, t - y, "box-cloth", bevel=0.3, holes=[hole])
    s.also(back.moved(UPRIGHT))
    s.object("box", parent=root)
    e = Shape().plate(rounded(44, 62, 3, 2, 0, 60), 0, 0.6, "card", bevel=0.1)
    e.moved(turned_to((1, 0, 0), math.pi / 2).to_matrix().to_4x4()).shift(V(0, -y, 0)).object("label", V(0, -y, 60), root)


def book_end():
    """A book end: one bent plate of steel with a window cut in it, on two strips that do not slip."""
    root = empty("book-end")
    s = Shape()
    s.plate(shaped([(-60, 0), (60, 0), (60, 160, 14), (-60, 160, 14)], 3), 48, 50, "grey-body", bevel=0.4, holes=[shaped([(-30, 40, 8), (30, 40, 8), (30, 112, 8), (-30, 112, 8)], 2)])
    s.moved(turned_to((1, 0, 0), math.pi / 2).to_matrix().to_4x4()).shift(V(0, 98, 0))
    s.plate(shaped([(-60, -50, 10), (60, -50, 10), (60, 50), (-60, 50)], 3), 1.6, 3.6, "grey-body", bevel=0.4)
    s.object("plate", parent=root)
    r = Shape().block((-44, -5, 0), (44, 5, 1.7), "outsole", 0.4, "+z")
    r.many("strip", [(V(0, y, 0),) for y in (-34, 34)], root)


def pen_case():
    """A soft case for pens: cloth with a gusset, the zip along its top, its slide and the pull that hangs from it."""
    root = empty("case")
    s = Shape()
    s.padded(200, 56, 58, 17, 2, "nap-blue", "linen-pipe", 3)
    for d in (-1, 1):
        a, b = sorted((d * 94, d * 104))
        s.block((a, -9, 27), (b, 9, 31), "linen-pipe", 1.2)
    s.object("case", parent=root)
    z = Shape()
    crown = lambda x: 59.2 + 0.9 * (1 - (x / 100) ** 2)
    z.sheet(lambda u, v: V(u * 86, v * 9, crown(u * 86) + 0.2), [-1, -0.5, 0, 0.5, 1], [-1, 1], 0.6, "linen-pipe")
    z.object("tape", V(0, 0, 60), root)
    t = Shape().block((-0.8, -2.2, 0), (0.8, 2.2, 1), "nickel", 0, "-z")
    t.many("tooth", [(V(x, 0, crown(x) + 0.4),) for x in range(-84, 85, 4)], root)
    p = Shape()
    p.block((70, -4.4, crown(74) + 1), (80, 4.4, crown(74) + 4), "nickel", 1)
    p.also(Shape().plate(shaped([(0, -3, 2), (24, -4, 3), (24, 4, 3), (0, 3, 2)], 2), 0, 1.4, "nickel", bevel=0.4, holes=[circle(2, 8, 19, 0)]).moved(turned_to((0, 1, 0), 0.1).to_matrix().to_4x4()).shift(V(75, 0, crown(74) + 4.2)))
    p.object("slide", V(75, 0, 62), root)


def pencil_sharpener():
    """A sharpener that is turned by hand: the hole for the pencil in front, the crank behind, a drawer for the shavings."""
    root = empty("sharpener")
    s = Shape()
    x, y, z = 32.0, 52.0, 104.0
    hole = circle(5.4, 16, 0, 70)
    arch = shaped([(-x, 4, 3), (x, 4, 3), (x, z, 24), (-x, z, 24)], 4)
    s.plate(arch, -y, y, "blue-plastic", bevel=3, holes=[hole])
    s.moved(UPRIGHT)
    s.block((-x - 3, -y - 4, 0), (x + 3, y + 2, 7), "dark-plastic", 1.6)
    s.object("body", parent=root)
    f = Shape()
    f.spun(rounds([(5.4, 8), (5.6, 0.6), (9.4, 0, 1), (11, -3, 2), (11.4, -5), (12.6, -5, 0.5), (12.6, 0.6)], 2), 18, "nickel")
    placed(f, (0, -y - 0.4, 70), (1, 0, 0), -90).object("mouth", V(0, -y, 70), root)
    w = Shape().flat(circle(5.6, 16, 0, 70), 0, "well").moved(turned_to((1, 0, 0), math.pi / 2).to_matrix().to_4x4()).shift(V(0, 20, 0))
    w.object("cutter", V(0, 20, 70), root)
    d = Shape().block((-24, -y - 2, 12), (24, 24 - y, 42), "clear", 1.2)
    d.block((-9, -y - 6, 34), (9, -y - 1.6, 38), "clear", 0.8, "+y")
    d.object("drawer", V(0, -y, 27), root)
    axle = V(0, y, 70)
    crank = empty("crank", axle, root)
    c = Shape()
    c.post((0, y - 2, 70), (0, y + 13, 70), 5, 5, "nickel", 12, 0.8, (False, True))
    c.block((-4.4, y + 9, 66), (4.4, y + 12, 118), "nickel", 0.9)
    c.also(placed(Shape().spun(rounds([(0, 0), (5, 0, 1), (7, 10, 5), (6.4, 26, 4), (0, 28)], 2), 14, "dark-plastic"), (0, y + 12, 112), (1, 0, 0), -90))
    c.object("handle", axle, crank)
