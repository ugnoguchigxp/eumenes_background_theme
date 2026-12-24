"""The furniture of the living room, the study, the bedroom and the children's room."""
import math

from mathutils import Matrix

from fittings import carcass, handle, leaf, pair, tray
from kit import TAU, V, Shape, again, along, bends, circle, cornered, empty, fit, grounded, lathe, line, mirror, rounded, rounds, set_so, shaped, turned_to, wire

#: Turns what is drawn flat so that its x is still wide and its y is high; its thickness goes to the front.
UPRIGHT = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
#: The same for the side of a thing: its x is deep, its y high and its thickness wide.
SIDEWAYS = Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1)))


def moved_to(x, y, z):
    return Matrix.Translation(V(x, y, z))


def slab(s, wide, deep, z0, z1, mat="oak", corner=10.0, bevel=3.0, at=(0, 0), parts=3):
    """A top or a shelf with round corners."""
    return s.plate(rounded(wide, deep, corner, parts, *at), z0, z1, mat, bevel=bevel)


def legs(name, places, high, r0, r1, root, splay=0.0, sides=12):
    """Round legs, r0 thick above and r1 at the floor, that stand out by `splay` there."""
    s = Shape()
    s.post((0, 0, 0), (0, 0, high), r1, r0, "oak-up", sides, 1.5, (True, False))
    s.moved(Matrix(((1, 0, -splay / high, 0), (0, 1, 0, 0), (0, 0, 1, 0), (0, 0, 0, 1))))
    s.many(name, [(V(x, y, 0), turned_to((0, 0, 1), math.atan2(y, x)) if splay else None) for x, y in places], root)


# ---- The living room ---------------------------------------------------------------------------------------

def sofa():
    """A sofa for two on wooden legs: loose cushions with piping, arms as thick as the throw is made for, a dark cloth under it."""
    root = empty("sofa")
    wide, deep, arm = 1760.0, 840.0, 124.0
    b = Shape()
    b.also(Shape().padded(wide - 2 * arm + 20, deep - 60, 160, 14, 0, "upholstery", corner=2).shift(V(0, -10, 130)))
    b.flat(rounded(wide - 60, deep - 80, 20, 2), 129, "lining", down=True)
    b.also(Shape().padded(wide - 2 * arm + 20, 170, 610, 42, 10, "upholstery", corner=3).shift(V(0, deep / 2 - 85, 130)))
    b.object("frame", parent=root)
    a = Shape().padded(arm, deep, 450, 26, 3, "upholstery", "piping", 3)
    a.many("arm", [(V(s * (wide - arm) / 2, 0, 130),) for s in (-1, 1)], root)
    room = (wide - 2 * arm) / 2
    c = Shape().padded(room - 3, 640, 150, 44, 16, "upholstery", "piping", 3)
    c.many("seat", [(V(s * room / 2, -88, 290),) for s in (-1, 1)], root)
    lean = turned_to((1, 0, 0), math.radians(-12))
    p = Shape().padded(room - 8, 150, 370, 58, 14, "upholstery", corner=3)
    p.many("back", [(V(s * room / 2, 155, 452), lean) for s in (-1, 1)], root)
    legs("leg", [(x * 780, y * 320) for x in (-1, 1) for y in (-1, 1)], 131, 24, 15, root, 14)


def coffee_table():
    """A round top on four legs that stand out; below it the cross that holds them is seen from the floor."""
    root = empty("table")
    t = Shape()
    t.boxed(cornered(900, 900, 450, 16), rounds([(-24, 352), (0, 366, 12), (0, 380, 5), (-12, 380)], 2), "oak")
    for turn, mat in ((0, "oak"), (1, "oak-in")):
        size = V(330, 27, 0) if not turn else V(27, 330, 0)
        t.block(V(-size.x, -size.y, 322), V(size.x, size.y, 352), mat, 2, "+z")
    t.object("top", parent=root)
    legs("leg", [(300, 0), (0, 300), (-300, 0), (0, -300)], 340, 23, 14, root, 46)


def side_table():
    """A small table with round corners and a low shelf between its legs."""
    root = empty("table")
    s = Shape()
    slab(s, 460, 460, 498, 520, corner=56, parts=5)
    slab(s, 392, 392, 150, 168, corner=30, bevel=2)
    for y in (-150, 150):
        s.block((-160, y - 9, 462), (160, y + 9, 498), "oak", 1.2, "+z")
    s.object("top", parent=root)
    legs("leg", [(x * 172, y * 172) for x in (-1, 1) for y in (-1, 1)], 500, 15, 12, root)


def tv_stand():
    """A long low cupboard: a door at either end, between them a shelf; a round hole at the back lets the cables through."""
    root = empty("stand")
    wide, deep, z0, z1 = 1500.0, 400.0, 110.0, 420.0
    front, x = 20 - deep / 2, wide / 2
    s = carcass(wide, deep, z0, z1, "oak-up", "oak-up", back=False)
    for k in (-280, 280):
        s.block((k - 9, front, z0 + 18), (k + 9, deep / 2, z1 - 18), "oak-up", 0.8, "+y -z +z")
    s.block((-271, front + 6, 262), (271, deep / 2 - 30, 280), "oak", 0.8, "-x +x")
    back = Shape().plate(rounded(wide - 36, z1 - z0 - 36, 0.5, 1), 0, 8, "oak", bevel=0, holes=[circle(30, 20, 0, -60)])
    s.also(back.moved(moved_to(0, deep / 2 - 2, (z0 + z1) / 2) @ UPRIGHT))
    s.object("case", parent=root)
    left = empty("door-left", V(20 - x, front, z0 + 20), root)
    leaf("leaf", 20 - x, -290, z0 + 20, z1 - 20, front, left)
    handle(left, [(-330, front - 19, 265)], 110, upright=True)
    mirror(left, "door-right", V(x - 20, front, z0 + 20))
    legs("leg", [(a * 660, b * 140) for a in (-1, 1) for b in (-1, 1)], 111, 20, 14, root)


def rug():
    """A thin rug that does not lie quite flat: under its edge there is a little room. A yarn goes over and over its edge."""
    root = empty("rug")
    wide, deep = 1700.0, 1150.0

    def lies(u, v):
        x, y = u * wide / 2, v * deep / 2
        edge = max(abs(u), abs(v)) ** 24
        corner = (max(0.0, u + v - 1.2) / 0.8) ** 2
        return V(x, y, 3.6 + edge * (1.6 + 1.6 * math.sin(x * 0.0082 + 1) * math.sin(y * 0.011 + x * 0.004)) + 7 * corner)
    us, vs = [-1, -0.94, -0.6, -0.2, 0.2, 0.55, 0.8, 0.92, 1], [-1, -0.92, -0.5, 0, 0.45, 0.75, 0.9, 1]
    s = Shape()
    s.sheet(lies, us, vs, 7, "rug-pile", under="canvas")
    s.object("rug", parent=root)
    rim = [(u, -1) for u in us] + [(1, v) for v in vs[1:]] + [(u, 1) for u in us[-2::-1]] + [(-1, v) for v in vs[-2:0:-1]]
    points = [lies(*p) for p in rim]
    wire("edge", points, 7.2, "rug-edge", 9, True, parent=root, sides=5, corner=2)


# ---- The study ---------------------------------------------------------------------------------------------

def writing_desk():
    """A desk with one wide drawer. Under its top the rails and the bars that stiffen it are seen."""
    root = empty("desk")
    s = Shape()
    slab(s, 1200, 600, 692, 720, corner=16, bevel=4)
    for y in (-250, 250):
        if y > 0:
            s.block((-540, y - 11, 602), (540, y + 11, 692), "oak", 1.2, "-x +x +z")
        else:
            for a, b in ((-540, -422), (422, 540)):
                s.block((a, y - 11, 602), (b, y + 11, 692), "oak", 1.2, "-x +x +z")
            s.block((-422, y - 11, 684), (422, y + 11, 692), "oak", 0.8, "-x +x +z")
    for x in (-540, 540):
        s.block((x - 11, -250, 602), (x + 11, 250, 692), "oak-in", 1.2, "-y +y +z")
    for x in (-436, 0, 436):
        s.block((x - 14, -238, 664 if x else 680), (x + 14, 238, 692), "oak-in", 1.2, "-y +y +z")
    s.object("top", parent=root)
    legs("leg", [(x * 540, y * 250) for x in (-1, 1) for y in (-1, 1)], 692, 27, 17, root)
    drawer = empty("drawer", V(0, -261, 602), root)
    d = Shape().block((-420, -261, 604), (420, -242, 682), "oak", 1.2)
    tray(d, 405, -242, 130, 612, 660).object("box", V(0, -261, 602), drawer)
    handle(drawer, [(0, -261, 643)])


def side_desk():
    """Drawers as high as the desk beside which they stand, under a top as thick as its own."""
    root = empty("side-desk")
    wide, deep = 400.0, 600.0
    front = 26 - deep / 2
    s = carcass(wide - 12, deep - 12, 60, 692, "oak-up", "inside").shift(V(0, 6, 0))
    slab(s, wide, deep, 692, 720, corner=16, bevel=4)
    s.block((30 - wide / 2, front + 30, 0), (wide / 2 - 30, deep / 2 - 10, 60), "dark-plastic", 0, "+z")
    s.object("case", parent=root)
    z = 80.0
    boxes, bar = {}, None
    for k, high in enumerate((286, 150, 150)):
        at = V(0, front, z)
        drawer = empty(f"drawer-{3 - k}", at, root)
        grip = V(0, front - 19, z + high - 46)
        bar = again(bar, grip, parent=drawer) if bar else handle(drawer, [grip], 110)
        if high in boxes:
            again(boxes[high], at, parent=drawer)
        else:
            d = Shape().block((-174, front - 19, z), (174, front, z + high - 3), "oak", 1.2)
            boxes[high] = tray(d, 166, front, front + 460, z + 14, z + high - 40).object("box", at, drawer)
        z += high


def bookshelf():
    """A shelf for books: thin boards whose edges stand a little behind those of the sides."""
    s = carcass(800, 280, 60, 1500, "oak-up", "oak", (430, 740, 1010, 1260))
    s.block((-382, -118, 0), (382, 136, 60), "oak", 0, "+z")
    s.object("bookshelf")


def chair():
    """A chair of round bars, its back high enough for a shirt to hang from it without touching the seat much."""
    root = empty("chair")
    s = Shape()
    seat = shaped([(-190, 190, 26), (-216, -196, 50), (216, -196, 50), (190, 190, 26)], 4)
    s.plate(seat, 408, 436, "oak-in", bevel=5)
    rail = Shape().plate(shaped([(-9, 926), (9, 926), (9, 1000, 8), (-9, 1000, 8)], 3), -212, 212, "oak", bevel=3)
    s.also(rail.moved(moved_to(0, 168, 0) @ SIDEWAYS))
    s.object("seat", parent=root)
    b = Shape()
    way = along(bends([(0, 196, 0.8), (0, 168, 400), (0, 168, 940)], 160, 8))
    b.rod(way, [0, 0.004, *(t for t in fit(way, 6, even=0.2) if 0.01 < t < 0.99), 1], lambda t, a: ((12.4 if t else 11) * math.cos(a), (12.4 if t else 11) * math.sin(a)), 10, "oak-up", up=(1, 0, 0))
    b.many("post", [(V(x, 0, 0),) for x in (-184, 184)], root)
    legs("leg", [(x, -168) for x in (-184, 184)], 410, 16, 12, root)
    p = Shape().post((0, 168, 430), (0, 168, 930), 6, 6, "oak-up", 8, ends=(False, False))
    p.many("spindle", [(V(x, 0, 0),) for x in (-108, -36, 36, 108)], root)
    r = Shape()
    r.post((-184, -168, 236), (-184, 180, 236), 8, 8, "oak-in", 8, ends=(False, False))
    r.many("stretcher", [(V(k, 0, 0),) for k in (0, 368)], root)
    Shape().post((-184, 10, 236), (184, 10, 236), 8, 8, "oak", 8, ends=(False, False)).object("bar", V(0, 10, 236), root)


# ---- The bedroom -------------------------------------------------------------------------------------------

BED = (1400.0, 1950.0)


def bed_frame():
    """A bed for two: boards on round legs, slats, a beam below them and a low head. The mattress lies flush with its sides."""
    root = empty("bed")
    wide, long = BED
    x, y = wide / 2, long / 2
    s = Shape()
    for k in (-1, 1):
        a, b = sorted((k * x, k * (x - 24)))
        s.block((a, -y, 150), (b, y, 250), "oak-in", 3)
    s.block((24 - x, -y, 150), (x - 24, 24 - y, 250), "oak", 3, "-x +x")
    s.block((-34, 24 - y, 160), (34, y, 231), "oak-in", 1.5, "-y +y")
    for k in (24 - x, x - 54):
        s.block((k, 24 - y, 199), (k + 30, y, 231), "oak-in", 1, "-y +y")
    s.plate(rounded(wide, 26, 8, 2, 0, y + 13), 150, 820, "oak", bevel=5)
    s.object("frame", parent=root)
    b = Shape().block((26 - x, -38, 231), (x - 26, 38, 250), "oak", 1.5)
    b.many("slat", [(V(0, 90 - y + k * (long - 156) / 13, 0),) for k in range(14)], root)
    legs("leg", [*((a * (x - 60), b * (y - 60)) for a in (-1, 1) for b in (-1, 1)), (0, 0)], 160, 31, 24, root, sides=16)


def mattress():
    """A mattress: tape is sewn round its upper and lower edges, and a line of stitches goes round its sides."""
    wide, long = BED
    s = Shape()
    out = cornered(wide, long, 70, 4)

    def tape(z):
        return [(1, z - 5, 0, "ticking"), (-4, z - 3.6, -30, "piping"), (-4, z + 3.6, 30, "piping"), (1, z + 5, 0, "ticking")]
    rows = [(26, 0, -84, "ticking"), (6, 9, -50, "ticking"), *tape(24), (-3, 64, 0, "ticking"), (0, 106, 14, "ticking"), (1.4, 110, 0, "stitch"), (0, 114, -14, "ticking"), (-3, 156, 0, "ticking"), *tape(196), (6, 211, 50, "ticking"), (26, 218, 78, "ticking"), (90, 220, 90, None)]
    s.walled(out, rows)
    s.flat(out(26)[0], 0, "ticking", down=True)
    s.flat(out(90)[0], 220, "ticking")
    s.object("mattress")


def night_table():
    """A table for the bedside: a drawer, below it an open shelf, on four short round legs."""
    root = empty("night-table")
    wide, deep = 440.0, 380.0
    front = 24 - deep / 2
    s = carcass(wide - 16, deep - 8, 120, 452, "oak-up", "oak", (286,)).shift(V(0, 4, 0))
    slab(s, wide, deep, 452, 474, corner=18, bevel=4)
    s.object("case", parent=root)
    drawer = empty("drawer", V(0, front, 307), root)
    d = Shape().block((-192, front - 20, 307), (192, front - 2, 449), "oak", 1.2)
    tray(d, 180, front - 2, front + 300, 312, 410).object("box", V(0, front, 307), drawer)
    handle(drawer, [(0, front - 20, 378)], 110)
    legs("leg", [(x * 180, y * 148) for x in (-1, 1) for y in (-1, 1)], 121, 19, 13, root)


def bedside_lamp():
    """A small lamp: a foot of wood with its switch, a thin stem, a drum of cloth, and in it a bulb that keeps its form unlit."""
    root = empty("lamp")
    b = Shape()
    b.boxed(cornered(128, 128, 64, 5), rounds([(-3, 0), (0, 3), (0, 20, 5), (-52, 24)], 2), "oak")
    b.post((0, 0, 23), (0, 0, 176), 5, 5, "brass", 10, 1, (False, False))
    b.also(Shape().spun(rounds([(5, 170), (15, 172, 2), (15, 204, 2), (11, 206)]), 14, "brass"))
    b.object("foot", parent=root)
    s = Shape()
    # A third of it, with one of the wires that carry it.
    s.spun(rounds([(97.6, -56), (100, -56, 1), (78, 104, 1), (75.6, 104), (97.6, -56)], 1), 9, "shade", TAU / 3)
    s.post((13, 0, 0), (80, 0, 90), 1.3, 1.3, "brass", 4, ends=(False, False))
    shade = empty("shade", V(0, 0, 200), root)
    s.many("third", [(V(0, 0, 200), turned_to((0, 0, 1), k * TAU / 3)) for k in range(3)], shade)
    lathe("bulb", [(rounds([(11, 204), (12, 214, 4), (25, 238, 14), (24, 262, 16), (0, 268)], 3), "opal")], 16, 4, root)
    Shape().boxed(cornered(17, 17, 8.4, 3), rounds([(0, 21), (0, 29, 2), (-3, 30)]), "brass", foot=False).shift(V(0, -45, 0)).object("switch", V(0, -45, 23), root)


# ---- The children's room -----------------------------------------------------------------------------------

def play_mat():
    """A thick woven mat with round corners; its edge is bound with a band."""
    s = Shape()
    out = cornered(1200, 1200, 60, 5)
    s.walled(out, [(26, 0, -90, "rug-edge"), (3, 0.6, -60, "rug-edge"), (0, 5, -10, "rug-edge"), (0, 13, 10, "rug-edge"), (3, 17.4, 60, "rug-edge"), (24, 18.4, 90, "rug-edge"), (26, 18, 140, "rug-edge"), (27, 16.2, 140, "rug-edge"), (28, 16.2, 90, None)])
    s.flat(out(26)[0], 0, "mat-weave", down=True)
    s.flat(out(28)[0], 16.2, "mat-weave")
    s.object("mat")


def toy_box():
    """A box of plain boards with a hole at either end to lift it by, and a lid on hinges."""
    root = empty("box")
    wide, deep, high = 640.0, 400.0, 360.0
    x, y = wide / 2, deep / 2
    s = Shape()
    row = (high - 12) / 3
    for k in range(3):
        for a in (-1, 1):
            c, d = sorted((a * y, a * (y - 15)))
            s.block((-x, c, 12 + k * row), (x, d, 12 + (k + 1) * row - 0.6), "oak", 2)
    for a in (-1, 1):
        end = Shape().plate(rounded(deep - 30, high - 12, 0.5, 1), 0, 15, "oak-in", bevel=0, holes=[rounded(104, 32, 15.9, 4, 0, 90)])
        s.also(end.moved(moved_to(a * (x - 7.5) - 7.5, 0, (high + 12) / 2) @ SIDEWAYS))
    s.block((15 - x, 15 - y, 14), (x - 15, y - 15, 26), "oak", 0, "-x +x -y +y")
    for a in (-1, 1):
        s.block((a * 270 - 20, 4 - y, 0), (a * 270 + 20, y - 4, 13), "oak-in", 1.5, "+z")
    s.object("case", parent=root)
    l = Shape()
    slab(l, wide + 16, deep + 16, high + 1, high + 18, corner=10)
    for a in (-1, 1):
        l.block((a * 200 - 16, 40 - y, high - 12), (a * 200 + 16, y - 40, high + 1), "oak-in", 1.2, "+z")
    l.object("lid", V(0, y + 4, high + 2), root)


def book_rack():
    """A low rack that shows the fronts of picture books: on each step they lean on a board behind a bar."""
    root = empty("rack")
    wide = 760.0
    side = Shape().plate(shaped([(-180, 0, 6), (180, 0, 6), (180, 620, 30), (120, 620, 30), (-180, 230, 40)], 4), 0, 18, "oak-up", bevel=2)
    side.moved(SIDEWAYS).many("side", [(V(x, 0, 0),) for x in (-wide / 2, wide / 2 - 18)], root)
    x = wide / 2 - 18
    t = Shape()
    t.block((-x, -150, 0), (x, -58, 14), "oak", 1.2, "-x +x")
    t.block((-x, -156, 0), (x, -142, 74), "oak", 2, "-x +x")
    lean = Shape().block((-x, -6, 0), (x, 6, 246), "oak", 1.5, "-x +x")
    t.also(lean.moved(moved_to(0, -58, 10) @ Matrix.Rotation(math.radians(-12), 4, "X")))
    t.many("step", [(V(0, k * 88, 52 + k * 150),) for k in range(3)], root)


# ---- More furniture ----------------------------------------------------------------------------------------

def dining_table():
    """A table for four: under its top the rails stand high enough for the chairs' seats and the knees."""
    root = empty("table")
    s = Shape()
    slab(s, 1400, 800, 690, 720, corner=24, bevel=5, parts=4)
    for y in (-330, 330):
        s.block((-620, y - 12, 610), (620, y + 12, 690), "oak", 1.5, "-x +x +z")
    for x in (-620, 0, 620):
        s.block((x - 12, -330, 610 if x else 640), (x + 12, 330, 690), "oak-in", 1.5, "-y +y +z")
    s.object("top", parent=root)
    legs("leg", [(x * 620, y * 330) for x in (-1, 1) for y in (-1, 1)], 690, 31, 19, root, sides=16)


def standing_mirror():
    """A tall mirror in a narrow frame that leans on a foot behind it."""
    root = empty("mirror")
    lean = Matrix.Rotation(math.radians(-7), 4, "X")
    s = Shape()
    s.also(Shape().plate(rounded(420, 1500, 8, 2), 0, 24, "oak", bevel=2.5, holes=[rounded(376, 1456, 3, 1)]).moved(UPRIGHT).shift(V(0, 0, 750)))
    s.block((-190, -9, 20), (190, -3, 1480), "oak-up", 0, "-x +x -z +z -y")
    s.moved(lean).object("frame", parent=root)
    p = Shape()
    p.outward([p.put(V(x, -14, z), V(0, -1, 0)) for x, z in ((-189, 21), (189, 21), (189, 1479), (-189, 1479))], V(0, -1, 0), "mirror")
    p.moved(lean).object("glass", parent=root)
    f = Shape()
    for x in (-150, 150):
        f.post((x, 172, 1000), (x, 400, 0), 11, 11, "oak-up", 10, 1.5, (False, True))
    f.post((-150, 330, 306), (150, 330, 306), 7, 7, "oak", 8, ends=(False, False))
    f.object("foot", V(0, 172, 1000), root)
    grounded(root)


def bench():
    """A low bench to put one's shoes on, with a shelf of slats below."""
    root = empty("bench")
    s = Shape()
    slab(s, 800, 320, 372, 400, corner=18, bevel=4)
    for y in (-110, 110):
        s.block((-330, y - 10, 322), (330, y + 10, 372), "oak", 1.2, "-x +x +z")
    s.object("top", parent=root)
    legs("leg", [(x * 342, y * 118) for x in (-1, 1) for y in (-1, 1)], 374, 20, 16, root)
    b = Shape().block((-346, -16, 118), (346, 16, 132), "oak", 2)
    b.many("slat", [(V(0, y, 0),) for y in (-104, -52, 0, 52, 104)], root)
    c = Shape().block((-10, -120, 100), (10, 120, 118), "oak-in", 1.2, "-y +y")
    c.many("rail", [(V(x, 0, 0),) for x in (-340, 340)], root)


def floor_lamp():
    """A tall lamp: a heavy foot, a thin post with its switch, a drum of cloth, the bulb in it unlit."""
    root = empty("lamp")
    lathe("foot", [(rounds([(0, 0), (138, 0, 1), (140, 5, 2), (138, 18, 5), (30, 24, 8), (9, 34), (9, 40)], 2), "black-steel")], 32, 4, root)
    b = Shape()
    b.post((0, 0, 30), (0, 0, 1420), 9, 9, "black-steel", 12, ends=(False, False))
    b.also(Shape().spun(rounds([(9, 1412), (20, 1416, 4), (20, 1462, 3), (15, 1466)], 2), 12, "brass"))
    b.object("post", parent=root)
    s = Shape()
    # A third of it, with one of the wires that carry it.
    s.spun(rounds([(216, 0), (220, 0, 1), (180, 260, 1), (176, 260), (216, 0)], 1), 11, "shade", TAU / 3)
    s.post((18, 0, 120), (194, 0, 150), 2, 2, "brass", 4, ends=(False, False))
    at = V(0, 0, 1330)
    shade = empty("shade", at, root)
    s.many("third", [(at, turned_to((0, 0, 1), k * TAU / 3)) for k in range(3)], shade)
    lathe("bulb", [(rounds([(14, 1464), (16, 1476, 4), (30, 1504, 16), (29, 1532, 20), (0, 1540)], 3), "opal")], 16, 4, root)
    k = Shape().post((0, -9, 1180), (0, -16, 1180), 4.4, 4.4, "brass", 10, 1, (False, True))
    k.object("switch", V(0, -9, 1180), root)


def wall_clock():
    """A clock for the wall with strokes and no figures. Its origin is on the wall, in its middle; it looks to -y."""
    root = empty("clock")
    # Its axis is z here, the face at the top.
    body = set_so(empty("body", parent=root), turned_to((1, 0, 0), math.pi / 2))
    r = 150.0
    lathe("case", [(rounds([(0, 0), (r - 8, 0), (r - 8, 4), (r, 6, 3), (r, 36, 5), (r - 10, 40, 4), (r - 13, 32), (r - 13, 24)], 1), "oak-up"), (rounds([(r - 13, 24), (0, 24)]), "dial")], 48, 4, body)
    lathe("glass", [(rounds([(r - 12.6, 34), (60, 35.4), (0, 35.6)], 1), "lens")], 48, 4, body)
    m = Shape().flat([(-1.5, 112), (1.5, 112), (1.5, 129), (-1.5, 129)], 24.1, "print-dark")
    m.many("stroke", [(V(), turned_to((0, 0, 1), -k * TAU / 12), (2, 1, 1) if k % 3 == 0 else (1, 1, 1)) for k in range(12)], body)
    for name, long, wide, z, turn, mat in (("hour-hand", 74, 7, 26, 305, "black-steel"), ("minute-hand", 112, 5, 28.4, 54, "black-steel"), ("second-hand", 118, 1.6, 30.8, 200, "cushion-red")):
        h = Shape().plate([(-wide / 2, -20), (wide / 2, -20), (wide / 2, long - 3), (0, long), (-wide / 2, long - 3)], z, z + 1.2, mat, bevel=0.2)
        h.spun(rounds([(6, z), (6, z + 1.8), (0, z + 2)], 1), 10, mat)
        set_so(h.object(name, parent=body), turned_to((0, 0, 1), -math.radians(turn)))


def wall_picture():
    """A picture in a thin frame: quiet fields of colour on paper with a wide edge, glass over it. Its origin is on the wall."""
    root = empty("picture")
    x, z = 210.0, 270.0
    s = Shape()
    s.also(Shape().plate([(-x, -z), (x, -z), (x, z), (-x, z)], 0, 24, "walnut", bevel=1.2, holes=[[(12 - x, 12 - z), (x - 12, 12 - z), (x - 12, z - 12), (12 - x, z - 12)]]).moved(UPRIGHT))
    s.object("frame", parent=root)
    p = Shape()
    a, c = x - 12, z - 12
    field = [(-118, -168), (118, -168), (118, 168), (-118, 168)]
    p.flat([(-a, -c), (a, -c), (a, c), (-a, c)], 12, "paper", holes=[field])
    hill = [(-118 + 236 * k / 12, -20 + 34 * math.sin(k * 0.46 + 0.4)) for k in range(13)]
    low = [(-118 + 236 * k / 12, -96 + 22 * math.sin(k * 0.6 + 2.4)) for k in range(13)]
    p.flat([*hill, (118, 168), (-118, 168)], 12, "eggshell")
    p.flat([*low, *hill[::-1]], 12, "print-green")
    p.flat([(-118, -168), (118, -168), *low[::-1]], 12, "print-blue")
    p.flat(circle(27, 24, 44, 88), 12.1, "print-orange")
    p.flat([(-a, -c), (a, -c), (a, c), (-a, c)], 3, "kraft", down=True)
    p.moved(UPRIGHT).object("print", V(0, -12, 0), root)
    g = Shape()
    g.outward([g.put(V(u, -17, v), V(0, -1, 0)) for u, v in ((-a, -c), (a, -c), (a, c), (-a, c))], V(0, -1, 0), "pane")
    g.object("glass", V(0, -17, 0), root)


def ottoman():
    """The footstool that goes with the sofa: the same cloth, piping and legs."""
    root = empty("ottoman")
    s = Shape()
    s.also(Shape().padded(640, 500, 150, 16, 0, "upholstery", corner=3).shift(V(0, 0, 130)))
    s.object("frame", parent=root)
    c = Shape().padded(644, 504, 150, 44, 16, "upholstery", "piping", 3).shift(V(0, 0, 278))
    c.object("cushion", V(0, 0, 278), root)
    legs("leg", [(x * 262, y * 196) for x in (-1, 1) for y in (-1, 1)], 131, 24, 15, root, 14)


def small_drawers():
    """A little chest for the desk's top with three drawers; each has a hollow for the finger in its upper edge."""
    root = empty("drawers")
    wide, deep, high, t = 250.0, 320.0, 236.0, 12.0
    carcass(wide, deep, 6, high, "oak-up", "oak-in", (), t).object("case", parent=root)
    room = (high - 6 - 2 * t) / 3
    x = wide / 2 - t - 1.5
    d = Shape()
    face = shaped([(-x, 0), (x, 0), (x, room - 3), (24, room - 3, 5), (14, room - 13, 9), (-14, room - 13, 9), (-24, room - 3, 5), (-x, room - 3)], 2)
    d.also(Shape().plate(face, deep / 2 - 14, deep / 2, "oak", bevel=0.8).moved(UPRIGHT))
    tray(d, x - 4, 14 - deep / 2, 130, 4, room - 16)
    for k in range(3):
        at = V(0, -deep / 2, 6 + t + 1.5 + k * room)
        d.many("drawer", [(at + V(0, deep / 2, 0),)], root).name = f"drawer-{k + 1}"
    f = Shape().spun(rounds([(0, 0), (8, 0, 1), (8, 6.4)], 1), 12, "felt")
    f.many("foot", [(V(a * 108, b * 142, 0),) for a in (-1, 1) for b in (-1, 1)], root)


def chest():
    """A chest for clothes: three wide drawers with a gap round each, on a plinth that stands back."""
    root = empty("chest")
    wide, deep = 800.0, 450.0
    front = 22 - deep / 2
    s = carcass(wide - 12, deep - 8, 64, 742, "oak-up", "inside").shift(V(0, 4, 0))
    slab(s, wide, deep, 742, 766, corner=14, bevel=4)
    s.block((40 - wide / 2, front + 34, 0), (wide / 2 - 40, deep / 2 - 12, 64), "oak-in", 0, "+z")
    s.object("case", parent=root)
    high = 219.0
    d = Shape().block((-372, front - 19, 0), (372, front - 1, high - 3), "oak", 1.4)
    tray(d, 362, front - 1, front + 380, 14, high - 34)
    bar = box = None
    for k in range(3):
        at = V(0, front, 84 + k * high)
        drawer = empty(f"drawer-{3 - k}", at, root)
        box = again(box, V(0, 0, at.z), parent=drawer) if box else d.many("box", [(V(0, 0, at.z),)], drawer)
        grip = V(0, front - 19, at.z + high - 62)
        bar = again(bar, grip, parent=drawer) if bar else handle(drawer, [grip], 190)


def coat_rack():
    """A rail for clothes on two posts; its feet are screwed to them, and a bar below holds them apart."""
    root = empty("rack")
    f = Shape()
    f.post((0, 0, 26), (0, 0, 1586), 13, 13, "black-steel", 12, ends=(False, False))
    f.block((-17, -218, 6), (17, 218, 28), "black-steel", 3)
    for y in (-196, 196):
        f.also(Shape().spun(rounds([(0, 0), (11, 0, 1), (11, 7)], 1), 10, "outsole").shift(V(0, y, 0)))
    f.also(Shape().spun(rounds([(21, 27), (21, 44, 2), (13, 48)], 1), 14, "black-steel"))
    f.many("post", [(V(x, 0, 0),) for x in (-430, 430)], root)
    b = Shape().post((-458, 0, 1590), (458, 0, 1590), 14, 14, "beech", 14, 2)
    b.object("bar", V(0, 0, 1590), root)
    Shape().post((-430, 0, 150), (430, 0, 150), 9, 9, "black-steel", 10, ends=(False, False)).object("brace", V(0, 0, 150), root)


def low_table():
    """A round table as high as a child needs, its edge thick and round, on four stout legs."""
    root = empty("table")
    lathe("top", [(rounds([(0, 384), (330, 384, 4), (350, 390, 12), (350, 414, 14), (330, 420, 6), (0, 420)], 2), "beech")], 48, 4, root)
    legs("leg", [(x * 172, y * 172) for x in (-1, 1) for y in (-1, 1)], 385, 27, 20, root, 26, 14)


def low_chair():
    """A child's chair: a seat without corners, a round back on two bars, four stout legs."""
    root = empty("chair")
    s = Shape()
    s.plate(shaped([(-142, -140, 46), (142, -140, 46), (128, 136, 46), (-128, 136, 46)], 4), 238, 260, "beech", bevel=6)
    s.object("seat", parent=root)
    b = Shape()
    b.also(Shape().plate(shaped([(-122, 372, 40), (122, 372, 40), (112, 506, 74), (-112, 506, 74)], 4), -9, 9, "beech", bevel=5).moved(UPRIGHT).bent(lambda p: p + V(0, 132 + 0.1 * (p.z - 372) - 0.0011 * p.x * p.x, 0)))
    for x in (-72, 72):
        b.post((x, 112, 250), (x, 138, 400), 10, 10, "beech-up", 12, ends=(False, False))
    b.object("back", V(0, 112, 258), root)
    legs("leg", [(x * 104, y * 100) for x in (-1, 1) for y in (-1, 1)], 239, 18, 14, root, 18)
