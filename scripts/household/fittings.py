"""What is built into the kitchen, and the machines that stand in it."""
import math

from mathutils import Matrix

from kit import TAU, V, Shape, along, bends, circle, cornered, curve, empty, fit, lathe, line, mirror, mix, oval, ring, rounded, rounds, shaped, table, turned_to

#: The run of units: how deep and how high they are, and the hole in the worktop with what hangs in it.
DEEP, TOP = 600.0, 820.0
HOLE = (700.0, 400.0, 36.0)


def handle(root, places, long=130.0, mat="nickel", upright=False):
    """A bar on two feet, as every door and drawer here has one. `places`: its middle on the front. Answers the last."""
    s = Shape()
    x = long / 2
    s.post((-x, -26, 0), (x, -26, 0), 5, 5, mat, 8, 1)
    for end in (-1, 1):
        s.post((end * (x - 18), 0, 0), (end * (x - 18), -23, 0), 4, 4, mat, 6, ends=(False, False))
    turn = turned_to((0, 1, 0), math.pi / 2) if upright else None
    return s.many("handle", [(V(*at), turn) for at in places], root)


def leaf(name, x0, x1, z0, z1, front, parent, mat="oak-up", thick=19.0, bevel=1.2, at=None):
    """A door or the front of a drawer: a board before the plane y = `front`, its origin at its hinge."""
    return Shape().block((x0, front - thick, z0), (x1, front, z1), mat, bevel).object(name, at or V(x0, front, z0), parent)


def carcass(wide, deep, low, high, mat, inside, shelves=(), t=18.0, back=True, head=True):
    """Sides, foot, shelves, back and, if it has one, the head of a cupboard; its front is open, at -deep / 2."""
    s = Shape()
    x, y = wide / 2, deep / 2
    for end in (-1, 1):
        a, b = sorted((end * x, end * (x - t)))
        s.block((a, -y, low), (b, y, high), mat, 1)
    for z in (low, high - t)[:2 if head else 1]:
        s.block((t - x, -y, z), (x - t, y, z + t), mat, 0, "-x +x")
    if back:
        s.block((t - x, y - 8, low + t), (x - t, y, high - t), lambda n: inside if n.y < 0 else mat, 0, "-x +x -z +z")
    for z in shelves:
        s.block((t - x, 12 - y, z), (x - t, y - 8, z + t), inside, 0.8, "-x +x +y")
    return s


def worktop():
    """The worktop in one piece, with the hole for the sink; it lies on two units and stands out a little before them."""
    hole = rounded(HOLE[0], HOLE[1], HOLE[2], 5, -450, 0)
    Shape().plate(rounded(1820, 650, 3, 1), 0, 30, "quartz", bevel=2.5, holes=[hole]).object("worktop")


def sink():
    """A pressed bowl that hangs under the worktop; the middle of its rim is its origin. Its drain takes the drain's cover."""
    s = Shape()
    wide, deep, r = HOLE[0] + 60, HOLE[1] + 60, HOLE[2] + 24
    out = cornered(wide, deep, r, 4)
    rows = rounds([(-60, -193), (-32.6, -192, 27), (-27.6, -1.4, 3), (0, -1.4), (0, 0), (-29, 0, 4), (-34, -190, 26), (-72, -191)], 3)
    s.boxed(out, rows, "steel", foot=False, head=False)
    drain = circle(72, 28)
    s.flat(out(72)[0], -191, "steel", holes=[drain])
    s.flat(out(60)[0], -193, "steel", holes=[drain], down=True)
    s.spun(rounds([(72, -191), (68.6, -193, 1.6), (68, -206, 2), (58, -207, 2), (54, -250, 4), (0, -252)], 2), 28, "steel")
    s.spun(rounds([(0, -254), (56, -252, 4), (72, -205, 2), (72, -193)]), 28, "steel")
    s.object("sink")


def mixer_tap():
    """A tap whose tall neck comes over the sink; one lever at its side mixes and opens."""
    root = empty("mixer")
    s = Shape()
    s.spun(rounds([(0, 0), (27, 0), (27, 5, 1.6), (22, 6.4, 1), (21.6, 96, 5), (13, 101)], 2), 24, "steel")
    way = along(bends([(0, 0, 96), (0, 0, 335), (0, -190, 335), (0, -190, 250)], 95, 16))
    ts = [0, *(t for t in fit(way, 18, even=0.05) if 0 < t < 0.97), 0.985, 1]
    s.swept(way, ts, lambda t, a: ((13 if t > 0.98 else 12) * math.cos(a), (13 if t > 0.98 else 12) * math.sin(a)), ring(12), "steel", up=(1, 0, 0))
    end = V(0, -190, 0)
    s.also(Shape().spun(rounds([(10, 262), (10, 250), (13, 250)]), 12, "dark-plastic").shift(end))
    s.also(Shape().spun(rounds([(0, 260), (10, 260)]), 12, "well").shift(end))
    s.object("body", parent=root)
    k = Shape()
    k.post((14, 0, 66), (47, 0, 66), 15, 14, "steel", 16, 2, (False, True))
    k.post((38, 0, 72), (48, -8, 150), 5, 4, "steel", 8, 1.5)
    k.object("lever", V(33, 0, 66), root)


def pair(root, wide, z0, z1, front, high, mat="oak-up"):
    """Two doors that meet in the middle, each with its handle at `high`."""
    x, gap = wide / 2, 1.5
    left = empty("door-left", V(gap - x, front, z0), root)
    leaf("leaf", gap - x, -gap, z0, z1, front, left, mat)
    handle(left, [(-90, front - 19, high)])
    mirror(left, "door-right", V(x - gap, front, z0))


def tray(s, x, front, back, z0, z1, mat="inside"):
    """The box of a drawer behind its front."""
    s.block((-x, front, z0), (12 - x, back, z1), mat, 0.6, "-y")
    s.block((x - 12, front, z0), (x, back, z1), mat, 0.6, "-y")
    s.block((12 - x, back - 12, z0), (x - 12, back, z1), mat, 0.6, "-x +x")
    s.block((12 - x, front, z0 + 4), (x - 12, back - 12, z0 + 14), mat, 0, "-x +x -y +y")
    return s


def base_unit():
    """A unit under the worktop: a drawer over two doors, and a plinth that is set back for the feet. Under a sink the
    drawer's `box` is left out, and only its front stays."""
    root = empty("unit")
    wide, front = 900.0, 20 - DEEP / 2
    s = carcass(wide, DEEP - 20, 100, TOP, "oak-up", "inside", (400,), head=False).shift(V(0, 10, 0))
    # The worktop lies on two rails: between them hangs the sink.
    for a, b in ((front + 1, front + 40), (DEEP / 2 - 60, DEEP / 2 - 9)):
        s.block((18 - wide / 2, a, TOP - 18), (wide / 2 - 18, b, TOP), "oak", 0, "-x +x")
    s.block((-wide / 2, front + 50, 0), (wide / 2, DEEP / 2, 100), "dark-plastic", 0, "+z")
    s.block((18 - wide / 2, front + 1, 632), (wide / 2 - 18, front + 40, 650), "inside", 0, "-x +x")
    s.object("carcass", parent=root)
    x = wide / 2 - 1.5
    drawer = empty("drawer", V(0, front, 643), root)
    Shape().block((-x, front - 19, 643), (x, front, TOP - 4), "oak", 1.2).object("front", V(0, front, 643), drawer)
    tray(Shape(), wide / 2 - 30, front, front + 480, 662, 780).object("box", V(0, front, 643), drawer)
    handle(drawer, [(0, front - 19, 730)])
    pair(root, wide, 104, 640, front, 590)


def wall_unit():
    """A cupboard that hangs on the wall: its foot is what one sees from below, with a groove for the light."""
    root = empty("unit")
    wide, deep, high = 900.0, 350.0, 600.0
    front = 20 - deep / 2
    s = carcass(wide, deep - 20, 0, high, "oak-up", "inside", (290,)).shift(V(0, 10, 0))
    s.object("carcass", parent=root)
    pair(root, wide, -8, high - 2, front, 40)


def crockery_cupboard():
    """A tall cupboard: doors with glass over two shelves, a niche to put things down in, a drawer and doors below."""
    root = empty("cupboard")
    wide, deep, high = 900.0, 420.0, 1800.0
    front, x = 20 - deep / 2, wide / 2 - 1.5
    s = carcass(wide, deep - 20, 60, high, "oak-up", "inside", (420, 800, 1100, 1330, 1560)).shift(V(0, 10, 0))
    s.block((20 - wide / 2, front + 30, 0), (wide / 2 - 20, deep / 2, 60), "dark-plastic", 0, "+z")
    s.object("carcass", parent=root)
    pair(root, wide, 64, 808, front, 740)
    left = empty("glass-door-left", V(-x, front, 1110), root)
    f = Shape()
    for a, b in ((-x, 55 - x), (-56.5, -1.5)):
        f.block((a, front - 19, 1110), (b, front, high - 2), "oak-up", 1.2)
    for a, b in ((1110, 1165), (high - 57, high - 2)):
        f.block((55 - x, front - 19, a), (-56.5, front, b), "oak", 1.2, "-x +x")
    f.object("frame", V(-x, front, 1110), left)
    Shape().block((50 - x, front - 12, 1160), (-52, front - 8, high - 52), "pane", 0, "-x +x -z +z").object("pane", V(-x, front, 1110), left)
    handle(left, [(-30, front - 19, 1230)], 110, upright=True)
    mirror(left, "glass-door-right", V(x, front, 1110))


# ---- By electricity ----------------------------------------------------------------------------------------

def hob():
    """A plate of black glass with three places to cook on, thin rings and a few marks printed on it."""
    root = empty("hob")
    g = Shape()
    g.plate(rounded(595, 505, 8, 3), 0, 6, "black-glass", bevel=1.2)
    g.object("glass", parent=root)
    r = Shape()
    r.flat(circle(100, 36), 0, "print", holes=[circle(98.2, 36)])
    for a in range(4):
        c, k = math.cos(a * TAU / 4), math.sin(a * TAU / 4)
        r.flat([(c * p - k * q, k * p + c * q) for p, q in ((-9, -0.9), (9, -0.9), (9, 0.9), (-9, 0.9))], 0, "print")
    r.many("ring", [(V(-150, 30, 6.2),), (V(150, 30, 6.2),), (V(0, 170, 6.2), None, (0.62, 0.62, 1))], root)
    m = Shape()
    m.flat(circle(5, 10), 0, "print", holes=[circle(3.8, 10)])
    m.flat([(12, -0.8), (20, -0.8), (20, 0.8), (12, 0.8)], 0, "print")
    m.many("mark", [(V(k, -215, 6.2),) for k in (-180, -140, -20, 20, 140, 180)], root)


def range_hood():
    """A hood over the hob: seen from below, its two filters of slats in their frame and the two lamps before them."""
    root = empty("hood")
    s = Shape()
    x, y = 300.0, 300.0
    # Seen from the side: a low front, and a slope up to the box that is on the wall.
    side = Shape().plate(shaped([(-y, 30), (y, 30), (y, 420), (-20, 420, 6), (-y, 74, 10)], 2), -x, x, "white-body", bevel=2)
    s.also(side.moved(Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1)))))
    s.boxed(cornered(2 * x, 2 * y, 2, 1), [(-2, 0, 0, -1), (0, 2, 1, 0), (0, 30, 1, 0)], "white-body", foot=False, head=False)
    rim, inner = rounded(2 * x - 4, 2 * y - 4, 1, 1), rounded(540, 420, 6, 2, 0, 50)
    lamps = [circle(32, 14, k, -225) for k in (-190, 190)]
    s.flat(rim, 0, "white-body", holes=[inner, *lamps], down=True)
    s.walled(lambda d: (inner[::-1], [(-p[0] / 540 * 2, -(p[1] - 50) / 420 * 2) for p in inner[::-1]]), [(0, 0, 0, "white-body"), (0, 22, 0, None)])
    s.block((-270, -160, 22), (270, 260, 30), "well", 0, "+z -x +x -y +y")
    for k in (-190, 190):
        s.flat(circle(32, 14, k, -225), 3, "opal", down=True)
        s.also(Shape().spun(rounds([(32, 3), (32, 0), (37, 0), (37, -1.6), (30, -1.6), (30, 3)][::-1]), 14, "alu").shift(V(k, -225, 0)))
    s.object("case", parent=root)
    f = Shape()
    for a, b, c, d in ((-128, -200, 128, -186), (-128, 186, 128, 200), (-128, -186, -114, 186), (114, -186, 128, 186)):
        f.block((a, b, 0), (c, d, 8), "alu", 1)
    f.many("filter", [(V(k, 50, 6),) for k in (-133, 133)], root)
    b = Shape()
    b.block((-114, -5, 0), (114, 5, 3), "alu", 0.8, "-x +x")
    b.many("slat", [(V(k, 50 - 172 + 21.5 * i, 8),) for k in (-133, 133) for i in range(17)], root)


def kettle():
    """A kettle of enamelled steel on its base: a short beak, a lid with a knob, a handle with the switch at its foot."""
    root = empty("kettle")
    lathe("base", [(rounds([(0, 0), (76, 0, 2), (78, 14, 4), (70, 18), (0, 18)]), "dark-plastic")], 32, 4, root)
    b = Shape()
    way = table([(0, 74), (0.12, 75), (0.5, 70), (0.85, 62), (1, 59)])

    def side(z, a, within=0.0):
        # The beak grows out of the wall below the rim, in front.
        t = (z - 20) / 170
        near = max(0.0, math.cos(a + math.pi / 2)) ** 14
        out = way(t) + near * 26 * max(0, (t - 0.55) / 0.45) ** 1.5
        out = mix(out, out - 1.6, within) if within <= 1 else mix(out - 1.6, 51, within - 1)
        return V(out * math.cos(a), out * math.sin(a), z + near * 8 * max(0, (t - 0.8) / 0.2))
    turns = [-math.pi / 2 + TAU * k for k in (0, 0.03, 0.07, *(0.13 + 0.74 * i / 11 for i in range(12)), 0.93, 0.97, 1)]
    b.grid(side, [20, 80, 130, 165, 181, 190], turns, "enamel", flip=True, shut_v=True)
    b.grid(lambda t, a: side(190, a, t), [0, 1], turns, "enamel", flip=True, shut_v=True)
    b.grid(lambda t, a: side(190 - 16 * t, a, 1 + t), [0, 1], turns, "steel", flip=True, shut_v=True)
    b.spun(rounds([(51, 174), (68, 28)]), 24, "steel")
    b.flat(circle(68, 24), 28, "steel")
    b.flat([(74 * math.cos(a), 74 * math.sin(a)) for a in turns[:-1]], 20, "dark-plastic", down=True)
    b.object("body", V(0, 0, 18), root)
    lathe("lid", [(rounds([(0, 0), (54, 0), (56, 7, 2), (40, 13, 20), (8, 15)]), "enamel"), (rounds([(8, 15), (7, 22, 2), (13, 28, 3), (12, 35, 3), (0, 36)]), "dark-plastic")], 24, 4, root, V(0, 0, 184))
    h = Shape()
    bow = line([(0, 56, 178), (0, 78, 186), (0, 104, 178), (0, 113, 150), (0, 111, 100), (0, 98, 60), (0, 74, 50)])
    h.rod(bow, fit(bow, 11, even=0.4), oval(20, 13), 8, "enamel", up=(1, 0, 0), ends=(False, False))
    h.object("handle", V(0, 0, 18), root)
    Shape().block((-9, 96, 34), (9, 116, 42), "dark-plastic", 2).object("switch", V(0, 98, 40), root)


def rice_cooker():
    """A round-shouldered cooker with a lid on a hinge, the place where steam comes out, its button, panel and carrying bar."""
    root = empty("cooker")
    wide, deep = 246.0, 300.0
    out = cornered(wide, deep, 92, 4)
    b = Shape()
    b.boxed(out, rounds([(-14, 0), (-8, 4, 4), (0, 40), (0, 138, 2), (-3, 141)], 2), "white-body", head=False)
    b.boxed(out, rounds([(-3, 141), (-5, 141), (-5, 145)], 1), "well", foot=False, head=False)
    b.block((-44, -deep / 2 - 3, 66), (44, 6 - deep / 2, 118), "black-glass", 2.5, "+y")
    b.object("body", parent=root)
    d = Shape()
    d.post((0, -deep / 2 - 5.4, 56), (0, -deep / 2 + 4, 56), 5, 5, "grey-body", 12, 1, (True, False))
    d.many("button", [(V(x, 0, 0),) for x in (-30, -10, 10, 30)], root)
    l = Shape()
    l.boxed(out, rounds([(-5, 145), (0, 145, 1), (-1, 172, 14), (-34, 196, 60), (-86, 203)], 3), "white-body", foot=False)
    l.also(Shape().spun(rounds([(22, 200), (21, 208, 2), (13, 208, 1), (12, 203)], 1), 18, "grey-body").shift(V(0, 62, 0)))
    l.flat(circle(12, 18, 0, 62), 203.4, "well")
    l.block((-24, -deep / 2 + 6, 176), (24, -deep / 2 + 42, 193), "grey-body", 4, "-z +y")
    l.object("lid", V(0, deep / 2 - 20, 143), root)
    g = Shape()
    x = wide / 2
    bar = line([(x - 2, 30, 128), (x + 7, 30, 140), (x + 5, 30, 176), (x - 36, 30, 212), (0, 30, 219), (36 - x, 30, 212), (-x - 5, 30, 176), (-x - 7, 30, 140), (2 - x, 30, 128)])
    g.rod(bar, fit(bar, 16, even=0.3), oval(16, 7), 6, "grey-body", up=(0, 1, 0))
    g.object("bar", V(0, 30, 134), root)


def fridge():
    """A fridge with a door and two drawers; grips are let into their edges, and the seal is seen in the gaps."""
    root = empty("fridge")
    x, y, high = 300.0, 325.0, 1700.0
    s = Shape()
    s.block((-x, 60 - y, 30), (x, y, high), "white-body", 6)
    s.block((20 - x, 50 - y, 40), (x - 20, 60 - y, high - 10), "gasket", 0, "+y")
    s.block((10 - x, 80 - y, 6), (x - 10, y - 40, 30), "dark-plastic", 0, "+z")
    for a in (-1, 1):
        for b in (110 - y, y - 90):
            s.post((a * (x - 50), b, 0), (a * (x - 50), b, 8), 18, 18, "dark-plastic", 10, 1, (True, False))
    s.object("body", parent=root)
    for name, z0, z1, up in (("door", 762, high, False), ("drawer", 402, 756, True), ("freezer", 36, 396, True)):
        d = Shape()
        d.block((-x, -y, z0), (x, 50 - y, z1), "white-body", 5)
        z = z1 - 7 if up else z0 + 7
        d.block((-x + 60, -y - 1.4, z - 5), (x - 60, -y + 4, z + 5), "alu", 1, "+y")
        d.object(name, V(-x if name == "door" else 0, 50 - y, z0), root)


def microwave():
    """A small oven: a window with its frame in a door that opens to the side, a knob and buttons beside it."""
    root = empty("oven")
    x, y, high = 240.0, 180.0, 280.0
    b = Shape()
    b.block((-x, 26 - y, 8), (x, y, high), "white-body", 4)
    for a in (-1, 1):
        for c in (60 - y, y - 40):
            b.post((a * (x - 40), c, 0), (a * (x - 40), c, 10), 12, 12, "dark-plastic", 10, 1, (True, False))
    b.block((x - 108, 4 - y, 12), (x - 2, 28 - y, high - 4), "white-body", 3, "+y")
    b.block((x - 94, 2.6 - y, 206), (x - 16, 6 - y, 248), "black-glass", 1, "+y")
    b.object("body", parent=root)
    d = Shape()
    d.plate(rounded(366, 262, 5, 2), 0, 22, "white-body", bevel=2.5, holes=[rounded(268, 168, 8, 3, 8, 0)])
    d.block((-128, -86, 6), (144, 86, 12), "black-glass", 0, "-x +x -y +y")
    d.moved(Matrix.Translation(V(-55, 25 - y, 143)) @ turned_to((1, 0, 0), math.pi / 2).to_matrix().to_4x4())
    d.object("door", V(-x + 2, 25 - y, 12), root)
    handle(root, [(112, 3 - y, 143)], 170, "alu", True)
    k = Shape()
    k.post((x - 55, 5 - y, 160), (x - 55, -14 - y, 160), 19, 17, "alu", 20, 2, (False, True))
    k.object("knob", V(x - 55, 5 - y, 160), root)
    t = Shape()
    t.block((-15, -2.4, -6), (15, 1, 6), "grey-body", 1.2, "+y")
    t.many("button", [(V(x - 55 + i, 4 - y, z),) for i in (-18, 18) for z in (112, 88, 64, 40)], root)


def television():
    """A television on two feet: a thin edge round black glass, and at its back the thicker part with its slits and plugs."""
    root = empty("television")
    x, z0, z1 = 550.0, 70.0, 700.0
    s = Shape()
    s.block((-x, -8, z0), (x, 10, z1), "dark-plastic", 1.6)
    s.also(Shape().plate(rounded(760, 330, 24, 3), 0, 38, "dark-plastic", bevel=5).moved(Matrix.Translation(V(0, 10, 270)) @ turned_to((1, 0, 0), -math.pi / 2).to_matrix().to_4x4()))
    s.block((-x + 6, -9.4, z0 + 14), (x - 6, -7, z1 - 6), "black-glass", 0.5, "+y")
    s.object("panel", V(0, 0, z0), root)
    v = Shape().block((-60, 47.4, -2), (60, 49, 2), "well", 0, "-y")
    v.many("slit", [(V(a, 0, 330 + 12 * k),) for a in (-180, 180) for k in range(7)], root)
    f = Shape()
    way = along(bends([(0, -110, 4.5), (0, 0, 4.5), (0, 0, 84)], 12, 14))
    f.rod(way, [0, *(t for t in fit(way, 8, even=0.1) if 0 < t < 1), 1], oval(9, 26), 8, "dark-plastic", up=(1, 0, 0))
    f.also(Shape().rod(along([V(0, 0, 4.5), V(0, 120, 4.5)]), [0, 1], oval(9, 26), 8, "dark-plastic", up=(1, 0, 0)))
    f.many("foot", [(V(a, 0, 0),) for a in (-380, 380)], root)


def smartphone():
    """A telephone that lies on its face, so that one sees the cameras stand out; its buttons are on its sides."""
    root = empty("phone")
    out = cornered(71, 147, 10.5, 4)
    s = Shape()
    s.boxed(out, rounds([(-3, 0), (-0.6, 0, 1), (0, 1.4, 1), (0, 6.6, 1.2), (-1.4, 8)], 2), "grey-body", foot=False, head=False)
    s.flat(out(3)[0], 0, "black-glass", down=True)
    s.flat(out(1.4)[0], 8, "blue-plastic")
    bump = Shape().boxed(cornered(27, 32, 7, 3), rounds([(0, 7.9), (0, 9.6, 0.8), (-1, 9.8)], 1), "blue-plastic", foot=False)
    s.also(bump.shift(V(-18.6, 53.4, 0)))
    s.object("body", parent=root)
    c = Shape().spun(rounds([(6.6, 9.6), (6.6, 11.2, 0.6), (5.2, 11.2), (5, 10.4), (0, 10.4)], 1), 16, "black-glass")
    c.many("camera", [(V(-18.6 + a, 53.4 + b, 0),) for a, b in ((-5.4, 8), (-5.4, -7.6), (6.6, 0))], root)
    k = Shape().block((-0.6, -6, 2.8), (0.9, 6, 5.2), "grey-body", 0.4, "-x")
    k.many("button", [(V(35.5, 34, 0), None, (1, 1.3, 1)), (V(-35.5, 40, 0), turned_to((0, 0, 1), math.pi)), (V(-35.5, 24, 0), turned_to((0, 0, 1), math.pi))], root)


def desk_lamp():
    """A lamp with two arms: each part hangs on the one before it by its joint, so that it can be bent."""
    root = empty("lamp")
    b = Shape()
    b.boxed(cornered(170, 170, 85, 6), rounds([(-2, 0), (0, 2), (0, 16, 5), (-66, 20)], 2), "white-body")
    b.post((0, 0, 19), (0, 0, 52), 9, 9, "white-body", 14, 1.5, (False, True))
    b.also(Shape().spun(rounds([(9, 18), (9, 22, 1.5), (0, 22.6)]), 14, "grey-body").shift(V(0, -56, 0)))
    b.object("base", parent=root)
    knee, wrist = V(0, 128, 372), V(0, -120, 556)
    foot = V(0, 0, 46)

    def pin(s, at, half=13.0):
        s.post(at - V(half, 0, 0), at + V(half, 0, 0), 9, 9, "grey-body", 12, 2)

    def arm(name, a, c, parent):
        node = empty(name, a, parent)
        s = Shape()
        for x in (-6.5, 6.5):
            s.post(a + V(x, 0, 0), c + V(x, 0, 0), 3.4, 3.4, "white-body", 8, ends=(False, False))
        pin(s, a)
        s.object("bars", a, node)
        return node
    lower = arm("arm-lower", foot, knee, root)
    upper = arm("arm-upper", knee, wrist, lower)
    head = empty("head", wrist, upper)
    s = Shape()
    pin(s, wrist)
    way = turned_to((1, 0, 0), math.radians(-28)).to_matrix().to_4x4()
    c = Shape()
    c.spun(rounds([(0, 14), (17, 14, 3), (19, -10, 6), (30, -28, 12), (70, -92), (68.4, -92), (28, -30, 12), (17, -14, 4), (0, -14)][::-1], 2), 24, "white-body")
    c.spun(rounds([(0, -62), (17, -52, 12), (18, -34, 10), (12, -14)], 2), 14, "opal")
    s.also(c.moved(Matrix.Translation(wrist + V(0, -16, -8)) @ way))
    s.object("shade", wrist, head)


# ---- More for the kitchen ----------------------------------------------------------------------------------

def towel_bar():
    """A bar for a cloth that hangs on the upper edge of a door 19 mm thick. Its origin is on that edge, in the middle."""
    root = empty("bar")
    s = Shape()
    s.sheet(lambda u, v: V(v * 9, *hook(u)), [0, 0.12, 0.24, 0.26, 0.36, 0.38, 0.5, 0.75, 1], [-1, 1], 1.6, "steel")
    s.many("hook", [(V(x, 0, 0),) for x in (-130, 130)], root)
    b = Shape().post((-160, -34, -62), (160, -34, -62), 6, 6, "steel", 12, 1.5)
    b.object("rod", V(0, -34, -62), root)


def hook(u):
    """From behind the door over its edge and down before it, then out to the rod: (y, z)."""
    way = [(0, (10.4, -30)), (0.24, (10.4, -1)), (0.26, (9.6, 0.9)), (0.36, (-9.6, 0.9)), (0.38, (-10.4, 0)), (0.75, (-10.4, -56)), (1, (-30, -62))]
    for (a, p), (b, q) in zip(way, way[1:]):
        if u <= b:
            return [mix(m, n, (u - a) / (b - a)) for m, n in zip(p, q)]


def wagon():
    """A wagon with three shelves in a frame of tubes, on four castors."""
    root = empty("wagon")
    t = Shape()
    t.boxed(cornered(420, 300, 24, 3), rounds([(-3, 0), (0, 2, 2), (0, 46), (-2, 46), (-2, 4, 2), (-8, 3)], 1), "white-metal")
    t.many("shelf", [(V(0, 0, z),) for z in (110, 400, 690)], root)
    p = Shape()
    p.pipe([(0, -136, 74), (0, -136, 790), (0, 136, 790), (0, 136, 74)], 9, "white-metal", bend=30, sides=10, n=12, up=(1, 0, 0))
    p.many("frame", [(V(x, 0, 0),) for x in (-219, 219)], root)
    c = Shape()
    c.post((-9, 0, 27), (9, 0, 27), 27, 27, "dark-plastic", 18, 4)
    c.block((-13, -9, 26), (-10, 12, 70), "steel", 0.8)
    c.block((10, -9, 26), (13, 12, 70), "steel", 0.8)
    c.block((-13, -9, 66), (13, 12, 75), "steel", 1)
    c.many("castor", [(V(x, y, 0), turned_to((0, 0, 1), k)) for x, y, k in ((-219, -136, 0.3), (219, -136, -0.5), (-219, 136, 1.2), (219, 136, 0.1))], root)


def pedal_bin():
    """A bin with its lid shut; the pedal at its foot opens it."""
    root = empty("bin")
    out = cornered(260, 300, 60, 5)
    b = Shape()
    b.boxed(out, rounds([(-8, 0), (-6, 14), (0, 14), (0, 16), (0, 424, 2), (-4, 428)], 2), "white-metal", head=False)
    b.boxed(out, rounds([(-6, 14), (0, 14)], 1), "dark-plastic", foot=False, head=False)
    b.object("body", parent=root)
    l = Shape()
    l.boxed(out, rounds([(-4, 428), (0, 429, 1), (0, 446, 8), (-20, 456, 30), (-60, 459)], 3), "white-metal", foot=False)
    l.object("lid", V(0, 140, 432), root)
    p = Shape().block((-40, -182, 6), (40, -138, 13), "dark-plastic", 3)
    p.object("pedal", V(0, -120, 10), root)


def toaster_oven():
    """A small oven whose rack is seen through the glass of its door; two knobs beside it."""
    root = empty("oven")
    x, y, z0, z1 = 175.0, 135.0, 14.0, 218.0
    s = Shape()
    s.block((-x, 6 - y, z0), (x, y, z1), "white-body", 6, "-y")
    # The front: a rim round the opening, and the opening's walls.
    front = Shape().flat(rounded(2 * x - 12, z1 - z0 - 12, 3, 2), 0, "white-body", [rounded(236, 150, 6, 2, -44, 0)])
    front.boxed(cornered(2 * x, z1 - z0, 6, 2), [(0, -6, 0.7, 0.7), (-6, 0, 0, 1)], "white-body", foot=False, head=False)
    front.hollow(rounded(236, 150, 6, 2, -44, 0), 0, 220, "steel")
    s.also(front.moved(Matrix.Translation(V(0, -y, (z0 + z1) / 2)) @ turned_to((1, 0, 0), math.pi / 2).to_matrix().to_4x4()))
    for a in (-1, 1):
        for b in (-1, 1):
            s.post((a * 145, b * 105, 0), (a * 145, b * 105, 16), 9, 10, "dark-plastic", 10, 1, (True, False))
    s.object("body", parent=root)
    d = Shape().plate(rounded(246, 160, 8, 3), 0, 9, "steel", bevel=1.5, holes=[rounded(214, 122, 4, 2, 0, -4)])
    d.block((-108, -66, 3), (108, 58, 6), "pane", 0, "-x +x -y +y")
    at = V(-44, -y - 0.5, 116)
    d.moved(Matrix.Translation(at) @ turned_to((1, 0, 0), math.pi / 2).to_matrix().to_4x4()).object("door", at + V(0, 0, -80), root)
    handle(root, [(-44, -y - 9.5, 186)], 170, "steel")
    k = Shape()
    k.post((0, 0, 0), (0, -17, 0), 17, 15, "dark-plastic", 18, 2, (False, True))
    k.block((-1.4, -18.4, 2), (1.4, -14, 15), "print", 0.5)
    k.many("knob", [(V(124, -y, 152),), (V(124, -y, 90), turned_to((0, 1, 0), 0.7))], root)
    g = Shape().post((-114, 0, 0), (114, 0, 0), 1.6, 1.6, "steel", 5, ends=(False, False))
    g.many("wire", [(V(-44, -104 + 23 * i, 98),) for i in range(10)], root)


def coffee_maker():
    """A machine for filter coffee: the tank stands behind, the filter is over the jug of glass on its warm plate."""
    root = empty("machine")
    s = Shape()
    s.plate(rounded(180, 230, 40, 4), 0, 34, "dark-plastic", bevel=4)
    s.block((-82, 34, 30), (82, 112, 318), "dark-plastic", 12, "-z")
    s.plate(rounded(172, 204, 40, 4, 0, 8), 300, 338, "dark-plastic", bevel=5)
    s.also(Shape().spun(rounds([(60, 34), (61, 38, 1), (56, 38, 0.6), (54, 36.6), (0, 36.6)]), 28, "steel").shift(V(0, -40, 0)))
    s.object("body", parent=root)
    lathe("filter", [(rounds([(0, 0), (22, 0, 3), (56, 84, 4), (60, 86), (60, 96), (0, 96)]), "black-steel")], 28, 4, root, V(0, -40, 204))
    j = Shape()
    j.spun(curve([(0, 1), (44, 0), (56, 8), (60, 40), (54, 84), (42, 108), (44, 122), (42.6, 122), (40.6, 108), (52, 83), (58, 40), (54, 10), (0, 3.4)], 15), 24, "glass")
    j.spun(rounds([(43, 100), (46, 100), (46, 112), (43, 112)]), 24, "dark-plastic")
    j.pipe([(0, -44, 106), (0, -86, 112), (0, -92, 50), (0, -62, 26)], lambda t: 6.4, "dark-plastic", bend=22, n=10, sides=8, up=(1, 0, 0), ends=(False, True))
    j.shift(V(0, -40, 36.8)).object("jug", V(0, -40, 36.8), root)
    lathe("lid", [(rounds([(0, 0), (46, 0, 1), (45, 8, 3), (0, 11)]), "dark-plastic")], 28, 4, root, V(0, -40, 159))
    Shape().block((-10, -108.6, 12), (10, -104, 22), "grey-body", 1.4).object("switch", V(0, -106, 17), root)


def scales():
    """Kitchen scales: a flat stand with a plain window, and the plate on it."""
    root = empty("scales")
    s = Shape()
    s.plate(rounded(168, 212, 14, 4), 3, 19, "white-body", bevel=4)
    for a in (-1, 1):
        for b in (-1, 1):
            s.post((a * 64, b * 86, 0), (a * 64, b * 86, 5), 8, 8, "dark-plastic", 10, 0.6, (True, False))
    s.plate(rounded(64, 24, 3, 2, -26, -86), 18.6, 19.6, "black-glass", bevel=0.3)
    s.object("stand", parent=root)
    p = Shape()
    p.plate(rounded(158, 156, 12, 4, 0, 22), 23, 27, "steel", bevel=1)
    p.post((0, 22, 18), (0, 22, 24), 30, 30, "dark-plastic", 20, ends=(False, False))
    p.object("plate", V(0, 22, 23), root)
    b = Shape().plate(rounded(17, 11, 3, 2), 0, 1.4, "grey-body", bevel=0.5)
    b.many("button", [(V(x, -86, 18.8),) for x in (32, 58)], root)


def kitchen_timer():
    """A timer that is wound by its dial; it leans back on its foot."""
    root = empty("timer")
    lean = turned_to((1, 0, 0), math.radians(68)).to_matrix().to_4x4()
    at = Matrix.Translation(V(0, 0, 33)) @ lean
    b = Shape().spun(rounds([(0, -11), (30, -11, 4), (33, 0, 2), (31, 2), (0, 2)]), 32, "white-body")
    b.moved(at)
    b.block((-21, -18, 0), (21, 20, 6), "white-body", 2)
    b.object("case", parent=root)
    d = Shape()
    d.spun(rounds([(30.4, 2), (30.4, 9, 2), (17, 10.4), (15, 10.6), (14, 19, 2), (0, 20)]), 32, "grey-body")
    d.block((-1, 4, 19), (1, 13, 21), "print", 0.4)
    d.moved(at).object("dial", at @ V(0, 0, 2), root)
    m = Shape().block((-0.6, 19, 9.8), (0.6, 27, 10.4), "print-dark", 0, "-z")
    m.moved(lean)
    m.many("mark", [(V(0, 0, 33), turned_to(lean @ V(0, 0, 1), k * TAU / 12)) for k in range(12)], root)
