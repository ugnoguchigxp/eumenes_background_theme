"""More of what belongs to a child: to play with, and to paint and paste with."""
import math

from furniture import UPRIGHT
from kit import TAU, V, Shape, again, circle, cornered, ease, empty, fit, grounded, inset, lathe, line, mix, placed, ring, rounded, rounds, shaped, steps, turned_to


# ---- To play with ------------------------------------------------------------------------------------------

def toy_car():
    """A round little car of wood, one sees through its window; the four wheels turn on two axles."""
    root = empty("car")
    side = shaped([(-52, 14, 6), (52, 14, 8), (54, 34, 12), (28, 44, 10), (14, 66, 14), (-30, 66, 18), (-54, 42, 16)], 3)
    window = shaped([(-28, 44, 6), (8, 44, 5), (2, 58, 6), (-22, 58, 8)], 2)
    s = Shape().plate(side, -24, 24, "beech", bevel=4, holes=[window], hard=50).moved(UPRIGHT)
    s.object("body", parent=root)
    a = Shape().post((0, -33, 14.5), (0, 33, 14.5), 3.4, 3.4, "beech-up", 10, 0.8)
    a.many("axle", [(V(x, 0, 0),) for x in (-30, 30)], root)
    w = Shape().spun(rounds([(3.6, 0.6), (13, 0.6), (14.5, 2, 1), (14.5, 7, 2), (11, 9, 2), (3.6, 8)], 1), 20, "walnut")
    w.moved(UPRIGHT)
    first = None
    for name, x, y in (("front-left", 30, -24.4), ("rear-left", -30, -24.4), ("front-right", 30, 24.4), ("rear-right", -30, 24.4)):
        at, turn = V(x, y, 14.5), turned_to((0, 0, 1), 0 if y < 0 else math.pi)
        o = again(first, at, turn) if first else w.many(name, [(at, turn)], root)
        first = first or o
        o.name = name
        o["own"] = True


def ball():
    """A soft ball sewn from six pieces; it rests on a small flat."""
    root = empty("ball")
    r = 92.0
    s = Shape()

    def gore(k):
        def at(u, v):
            a = (k + u) * TAU / 6
            b = math.pi * v - math.pi / 2
            deep = 1.6 * math.exp(-(((min(u, 1 - u)) / 0.05) ** 2)) * math.cos(b) ** 0.5 if 0.001 < v < 0.999 else 0
            q = r - deep
            return V(q * math.cos(b) * math.cos(a), q * math.cos(b) * math.sin(a), max(1.2, r + q * math.sin(b)) - 1.2)
        return at
    vs = [0, 0.07, 0.14, 0.24, 0.34, 0.44, 0.56, 0.66, 0.76, 0.86, 0.94, 1]
    for k, mat in enumerate(("cushion-red", "eggshell")):
        s.grid(gore(k), [0, 0.07, 0.36, 0.64, 0.93, 1], vs, mat)
    s.many("pieces", [(V(), turned_to((0, 0, 1), k * TAU / 3)) for k in range(3)], root)
    d = Shape().boxed(cornered(17, 17, 8.4, 4), rounds([(0, 2 * r - 3), (0, 2 * r - 0.8, 0.8), (-2, 2 * r - 0.5)], 1), "eggshell", foot=False)
    d.object("valve", V(0, 0, 2 * r - 3), root)


def shape_puzzle():
    """A board with five hollows and the five shapes that fit in them, each with a knob to take it by."""
    root = empty("puzzle")
    out = cornered(240, 180, 12, 3)
    shapes = [
        ("round", circle(27, 20, -72, 38), "paint-blue", (-72, 38)),
        ("square", rounded(50, 50, 4, 2, 0, 38), "cushion-red", (0, 38)),
        ("triangle", shaped([(46, 14, 5), (98, 14, 5), (72, 62, 5)], 2), "paint-green", (72, 30)),
        ("arch", shaped([(-88, -62, 4), (-16, -62, 4), (-16, -40, 28), (-52, -8, 30), (-88, -40, 28)], 3), "print-orange", (-52, -36)),
        ("wave", shaped([(8, -62, 5), (92, -62, 5), (92, -26, 12), (64, -12, 14), (44, -34, 14), (22, -12, 12), (8, -20, 8)], 3), "walnut", (52, -44)),
    ]
    b = Shape()
    b.boxed(out, rounds([(-1.4, 0), (0, 1, 0.6), (0, 14, 1.6), (-3, 14)], 1), "beech-up", head=False)
    holes = [inset(ring_, -0.9) for _, ring_, _, _ in shapes]
    b.flat(out(3)[0], 14, "beech-up", holes=holes)
    for h in holes:
        b.hollow(h, 14, 6, "beech")
    b.object("board", parent=root)
    k = Shape().spun(rounds([(3, 0), (3, 5), (7, 8, 3), (6.4, 13, 3), (0, 14)], 1), 12, "beech-end")
    first = None
    for name, ring_, mat, (x, y) in shapes:
        piece = empty(name, V(x, y, 8), root)
        Shape().plate(ring_, 8.1, 18, mat, bevel=1).object("piece", V(x, y, 8), piece)
        at = V(x, y, 18)
        first = again(first, at, parent=piece) if first else k.many("knob", [(at,)], piece)


def marbles():
    """Three marbles of clear glass, in each a twisted ribbon of another colour."""
    root = empty("marbles")
    r = 8.4
    g = Shape().spun([(r * math.cos(a), r * math.sin(a), math.cos(a), math.sin(a)) for a in steps(10, -math.pi / 2, math.pi / 2)], 18, "glass")
    first = None
    for k, (x, y, turn, mat) in enumerate(((-11, -4, 0.3, "print-orange"), (9, -8, 1.7, "print-blue"), (4, 13, 2.6, "print-green"))):
        at = V(x, y, r)
        one = empty(f"marble-{k + 1}", at, root)
        first = again(first, at, parent=one) if first else g.many("glass", [(at,)], one)
        s = Shape()

        def band(u, v):
            a = 2.4 * u + turn
            w = 4.6 * math.sqrt(max(0, 1 - u * u)) + 0.3
            return V(w * v * math.cos(a), w * v * math.sin(a) + 0.9 * math.sin(3 * v), 6.2 * u)
        s.sheet(band, steps(7, -1, 1), [-1, -0.4, 0.4, 1], 0.7, mat)
        s.many("ribbon", [(at, turned_to((1, 0.6, 0), turn))], one)


def spinning_top():
    """A wooden top that lies on its side, on its rim and its point."""
    root = empty("top")
    s = Shape()
    bands = [(rounds([(0, 0), (2.4, 1.4, 1.4), (8, 8), (27, 22, 3)], 2), "beech-up"), (rounds([(27, 22), (29, 25, 3), (28.4, 30)], 1), "cushion-red"), (rounds([(28.4, 30), (24, 33.6), (17, 36)], 1), "beech-up"), (rounds([(17, 36), (8, 38)], 1), "paint-blue"), (rounds([(8, 38), (4.4, 41, 3), (3.4, 60), (4.4, 64, 2), (3, 67, 1), (0, 67.4)], 1), "beech-up")]
    for rows, mat in bands:
        s.spun(rows, 28, mat)
    s.many("top", [(V(),)], root)
    grounded(root, turned_to((1, 0, 0), math.pi / 2 + math.atan2(28.8, 26)))


def stacking_cups():
    """Five cups that fit in one another; they stand as a tower, each upside down on the next larger one."""
    root = empty("cups")
    z = 0.0
    for k, mat in enumerate(("paint-blue", "paint-green", "card", "print-orange", "cushion-red")):
        r, high = 39 - 5 * k, 46 - 4.0 * k
        t = 1.8
        rows = [(r, 0), (r + 1.6, 0, 0.7), (r + 1.6, 3.4, 0.7), (r, 4), (r * 0.86, high, 2.4), (0, high)]
        inner = [(0, high - t), (r * 0.86 - t, high - t, 1.5), (r - t, 0), (r, 0)]
        lathe(f"cup-{k + 1}", [(rounds(rows, 1), mat), (rounds(inner, 1), mat)], 24, 4, root, V(0, 0, z))
        z += high


def dice():
    """Two dice: round edges, and dots that are cut into them."""
    root = empty("dice")
    s = Shape()
    h, c = 8.0, 1.5
    dots = {1: [(0, 0)], 2: [(-1, -1), (1, 1)], 3: [(-1, -1), (0, 0), (1, 1)], 4: [(-1, -1), (1, -1), (1, 1), (-1, 1)], 5: [(-1, -1), (1, -1), (1, 1), (-1, 1), (0, 0)], 6: [(-1, -1), (-1, 0), (-1, 1), (1, -1), (1, 0), (1, 1)]}
    turns = {1: None, 6: ((1, 0, 0), 180), 2: ((1, 0, 0), 90), 5: ((1, 0, 0), -90), 3: ((0, 1, 0), 90), 4: ((0, 1, 0), -90)}
    edge = h - c
    for count, turn in turns.items():
        f = Shape()
        wide = 1.9 if count == 1 else 1.45
        spots = [circle(wide, 8, 4 * x, 4 * y) for x, y in dots[count]]
        f.flat([(-edge, -edge), (edge, -edge), (edge, edge), (-edge, edge)], h, "eggshell", holes=spots)
        for x, y in dots[count]:
            f.also(Shape().spun(rounds([(wide, h), (0, h - 0.7)], 1), 8, "cushion-red" if count == 1 else "print-dark").shift(V(4 * x, 4 * y)))
        # Half of the round edges beside this face, and its share of the corners.
        for k in range(4):
            a = turned_to((0, 0, 1), k * math.pi / 2)
            mid = V(1, 0, 1).normalized()
            q = [(V(edge, -edge, h), V(0, 0, 1)), (V(edge, edge, h), V(0, 0, 1)), (V(edge + c * mid.x, edge, edge + c * mid.z), mid), (V(edge + c * mid.x, -edge, edge + c * mid.z), mid)]
            f.outward([f.put(a @ p, a @ n) for p, n in q], a @ mid, "eggshell")
            top = V(1, 1, 1).normalized()
            one = V(0, 1, 1).normalized()
            base = V(edge, edge, edge)
            q = [(V(edge, edge, h), V(0, 0, 1)), (base + mid * c, mid), (base + top * c, top), (base + one * c, one)]
            f.outward([f.put(a @ p, a @ n) for p, n in q], a @ top, "eggshell")
        s.also(placed(f, (0, 0, 0), *turn) if turn else f)
    s.many("die", [(V(-13, 3, h), turned_to((0, 0, 1), 0.3)), (V(13, -5, h), turned_to((0, 0, 1), -0.5) @ turned_to((1, 0, 0), math.pi / 2))], root)


def kendama():
    """A kendama that lies: the handle with its point, the cross-piece with two cups, the ball with its hole, a short string."""
    root = empty("kendama")
    lie = lambda s, x, y, z: placed(s, (x, y, z), (1, 0, 0), 90)
    h = Shape().spun(rounds([(0, 0), (9, 0), (12, 0, 0.8), (13, 6, 3), (8, 30, 14), (8.4, 70, 10), (9.4, 96), (9, 112), (4, 146), (1.2, 158, 1), (0, 158.4)], 1), 16, "beech")
    lie(h, 0, 80, 22).object("handle", V(0, 80, 22), root)
    c = Shape().spun(rounds([(0, -29), (13, -34, 3), (20, -36, 1), (21.6, -34, 1), (17, -14, 10), (12, 0, 8), (15, 12, 8), (18.4, 26, 1), (17, 28, 1), (11, 26, 3), (0, 22)], 1), 20, "beech-up")
    placed(c, (0, -22, 22), (0, 1, 0), 90).object("cups", V(0, -22, 22), root)
    ball_ = empty("ball", V(62, -40, 30), root)
    r = 30.0
    b = Shape()
    hole = 0.36
    b.spun([(r * math.cos(a), r * math.sin(a), math.cos(a), math.sin(a)) for a in steps(10, -math.pi / 2, math.pi / 2 - hole)], 20, "cushion-red")
    q, z = r * math.sin(hole), r * math.cos(hole)
    b.spun(rounds([(q, z), (q - 1.4, z - 1.4), (q - 1.4, 0), (0, 0)], 1), 20, "beech-end")
    b.many("ball", [(V(62, -40, r), turned_to((0.9, -0.5, 0.2), 1.25))], ball_)
    t = Shape().pipe([(12, -10, 22), (24, 6, 9), (44, 22, 0.8), (72, 20, 0.8), (90, 0, 0.8), (86, -26, 5), (80, -36, 11)], 0.8, "linen-pipe", n=16, sides=5)
    t.object("string", V(12, -10, 22), root)
    grounded(root)


# ---- To paint and to paste ---------------------------------------------------------------------------------

def paint_tube():
    """A small tube of paint, its end folded over, a band of its colour round it; it lies."""
    root = empty("tube")
    s = Shape()
    r = 9.4

    def at(t, a):
        k = ease(t, 0.06, 0.85) ** 0.75
        w, h = mix(14.4, r, k), mix(0.8, r, k)
        dent = 1.6 * math.exp(-(((t - 0.5) / 0.09) ** 2)) * max(0, math.sin(a))
        return V(w * math.cos(a), 36 - 62 * t, (h - dent) * math.sin(a) + mix(5.6, r, k))
    s.grid(at, [0, 0.06, 0.2, 0.36, 0.5, 0.64, 0.85, 1], steps(16, 0, TAU), lambda t, a: "print-orange" if 0.36 < t < 0.85 else "white-plastic", shut_v=True, flip=True)
    s.block((-14.4, 31, 4.6), (14.4, 37, 7), "white-plastic", 0.5)
    s.also(placed(Shape().spun(rounds([(r, 0), (8, 2.6, 2), (4, 4)], 2), 16, "white-plastic"), (0, -26, r), (1, 0, 0), 90))
    s.object("tube", parent=root)
    c = placed(Shape().spun(rounds([(0, 0), (6, 0, 0.5), (5.4, 11, 1), (0, 11.6)], 1), 12, "white-body"), (0, -29.4, r), (1, 0, 0), 90)
    c.object("cap", V(0, -29.4, r), root)
    grounded(root)


def paint_brush():
    """A brush for paint: a handle of wood that swells, a ferrule with its grooves, a tuft that comes to a point."""
    root = empty("brush")
    parts = [(rounds([(0, 0), (1.4, 0.6, 1), (2, 20), (3.4, 80, 40), (4.3, 118, 14), (2.9, 138, 6), (2.8, 142)], 2), "beech"), (rounds([(2.9, 141), (3.1, 141, 0.2), (3.1, 146), (2.7, 147), (3.1, 148), (3.2, 164), (2.8, 172)], 1), "nickel"), (rounds([(2.7, 171), (3.4, 178, 5), (2.4, 188, 6), (0.3, 197), (0, 197.4)], 2), "bristle-dark")]
    s = Shape()
    for rows, mat in parts:
        s.spun(rows, 12, mat)
    s.many("brush", [(V(0, 98, 4), turned_to((1, 0, 0), math.pi / 2))], root)
    grounded(root)


def palette():
    """A palette of white plastic: seven shallow wells and a hole for the thumb."""
    root = empty("palette")
    out = line([(-118, -20, 0), (-104, 46, 0), (-40, 80, 0), (44, 78, 0), (106, 42, 0), (118, -18, 0), (84, -64, 0), (44, -52, 0), (6, -40, 0), (-34, -62, 0), (-84, -68, 0)], closed=True)
    edge = [(p.x, p.y) for p in (out(t) for t in fit(out, 30, even=0.5)[:-1])]
    if sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(edge, edge[1:] + edge[:1])) < 0:
        edge = edge[::-1]
    wells = [(-86, 22), (-56, 50), (-18, 58), (22, 57), (60, 44), (88, 14), (-10, 4)]
    r = 15.0
    s = Shape()
    s.plate(edge, 5, 6.8, "white-plastic", bevel=0.6, holes=[circle(r, 16, x, y) for x, y in wells] + [circle(13, 16, -72, -32)])
    s.object("plate", parent=root)
    b = Shape()
    b.spun(rounds([(r - 0.1, 6.3), (9, 1.6, 6), (0, 1)], 2), 16, "white-plastic")
    b.spun(rounds([(0, 0), (9, 0.5, 6), (r + 0.4, 5.2)], 2), 16, "white-plastic")
    b.many("well", [(V(x, y, 0),) for x, y in wells], root)


def glue_stick():
    """A stick of glue that stands: a cap over its upper half, a ring below that turns the stick up."""
    root = empty("glue")
    lathe("tube", [(rounds([(0, 9), (12, 9), (12, 48), (11, 48), (11, 60), (10, 60), (10, 57)], 1), "white-plastic")], 24, 4, root)
    lathe("band", [(rounds([(12.1, 14), (12.1, 44)], 1), "print-green")], 24, 4, root)
    lathe("stick", [(rounds([(9.9, 57), (9.9, 61, 1), (0, 61.6)], 1), "eggshell")], 24, 4, root)
    lathe("cap", [(rounds([(11.1, 0), (12.3, 0), (12.3, 35.7, 2), (0, 37.1)], 2), "print-green"), (rounds([(0, 33.7), (11.1, 31.7), (11.1, 0)], 1), "white-plastic")], 24, 4, root, V(0, 0, 48.3))
    k = Shape()
    n = 8
    rows = rounds([(0, 0), (10, 0, 0.8), (11.6, 1, 0.8), (11.6, 8, 0.6), (9, 9), (0, 9)], 1)
    for one, two in zip(rows, rows[1:]):
        for i in range(n):
            quad = []
            for (q, z, nr, nz), j in ((one, i), (one, i + 1), (two, i + 1), (two, i)):
                a = j * TAU / 32
                d = 0.7 if j % 2 and q > 11.4 else 0
                quad.append(k.put(V((q - d) * math.cos(a), (q - d) * math.sin(a), z), V(nr * math.cos(a), nr * math.sin(a), nz)))
            quad = quad[:3] if two[0] < 0.01 else [quad[0], *quad[2:]] if one[0] < 0.01 else quad
            k.face(quad, "white-body")
    k.many("dial", [(V(), turned_to((0, 0, 1), j * TAU / 4)) for j in range(4)], root)


def paper_crane():
    """A crane folded from a square of paper: coloured outside, and white where one sees under its wings."""
    root = empty("crane")
    s = Shape()

    def fold(points, lined):
        """A flat piece of the paper; its front is the side from which the points go round anticlockwise."""
        pts = [V(*p) for p in points]
        n = (pts[1] - pts[0]).cross(pts[2] - pts[0]).normalized()
        for d, mat in ((1, "fold-orange"), (-1, "paper"))[:1 + lined]:
            s.outward([s.put(p + n * 0.1 * d, n * d) for p in pts], n * d, mat)

    for d in (1, -1):
        def both(*points, lined=False):
            pts = [(d * x, y, z) for x, y, z in points]
            fold(pts if d > 0 else pts[::-1], lined)
        # The body: a keel below, a ridge above.
        both((0, 0, 0), (0, 30, 24), (9, 0, 27))
        both((0, 0, 0), (9, 0, 27), (0, -30, 24))
        both((9, 0, 27), (0, 30, 24), (0, 0, 38))
        both((9, 0, 27), (0, 0, 38), (0, -30, 24))
        # The neck, the head bent down from it, and the tail: each folded along its upper edge.
        both((3.4, -16, 15), (0, -30, 26), (0, -62, 70))
        both((3.4, -16, 15), (0, -62, 70), (1.2, -58, 72), (4.4, -12, 25))
        both((0.4, -60, 72), (0, -83, 57), (2.4, -61, 63))
        both((3.4, 16, 15), (0, 68, 76), (0, 30, 26))
        both((3.4, 16, 15), (4.4, 12, 25), (0, 68, 76))
        # A wing: its inner half rises, its outer half bends down again.
        both((6, -23, 25), (44, -15, 40.6), (44, 13, 40.6), (6, 23, 25), lined=True)
        both((44, -15, 40.6), (86, -4, 43), (44, 13, 40.6), lined=True)
    s.object("crane", parent=root)
    grounded(root)


def school_bag():
    """A child's bag: a stiff yellow body, a flap with two straps over its front, the shoulder strap laid behind it."""
    root = empty("bag")
    s = Shape()
    b = Shape().padded(250, 178, 62, 12, 3, "bag-yellow", "piping", 3)
    s.also(b.moved(UPRIGHT).shift(V(0, 31, 89.4)))
    s.object("body", parent=root)
    f = Shape()
    way = line([(0, 27, 172), (0, 10, 181), (0, -16, 181), (0, -36, 172), (0, -40.4, 140), (0, -40, 84)])
    f.sheet(lambda t, v: way(t) + V(v * mix(122, 118, t) * (1 - 0.13 * max(0, t - 0.86) / 0.14 * abs(v) ** 6), 0, 14 * ease(abs(v), 0.7, 1) ** 2 * ease(t, 0.8, 1)), fit(way, 11, even=0.4), [-1, -0.9, -0.5, 0, 0.5, 0.9, 1], 2, "bag-yellow")
    f.object("flap", V(0, 27, 172), root)
    p = Shape()
    p.block((-9, -44.6, 58), (9, -41.4, 132), "tan", 0.8)
    p.also(Shape().plate(rounded(26, 22, 4, 2), 0, 3, "nickel", bevel=0.8, holes=[rounded(17, 13, 2, 1)]).moved(UPRIGHT).shift(V(0, -43.8, 74)))
    p.many("strap", [(V(x, 0, 0),) for x in (-62, 62)], root)
    t = Shape()
    loop = line([(-118, 36, 150), (-124, 48, 176), (-96, 60, 196), (-20, 66, 176), (60, 70, 186), (112, 58, 190), (124, 46, 172), (118, 36, 146)])
    t.sheet(lambda k, v: loop(k) + V(0, v * 1.4, v * 11), fit(loop, 18, even=0.4), [-1, 1], 2.2, "linen-pipe")
    t.object("shoulder-strap", V(-118, 36, 150), root)
    grounded(root)
