"""What is left on the floor of the children's room."""
import math

from mathutils import Matrix

from kit import MM, TAU, V, Shape, again, circle, cornered, curve, ease, empty, fit, line, mirror, mix, oval, rounds, set_so, shaped, steps, table, turned_to

UPRIGHT = Matrix.Rotation(math.pi / 2, 4, "X")


def train():
    """A wooden engine: the body is one sawn block, the four wheels turn on two axles and are parts of their own."""
    root = empty("train")
    side = shaped([(-55, 13, 3), (55, 13, 3), (55, 44, 9), (4, 50, 2), (4, 80, 5), (-55, 80, 5)], 2)
    window = shaped([(-40, 53, 6), (-12, 53, 6), (-12, 70, 6), (-40, 70, 6)], 3)
    s = Shape().plate(side, -23, 23, "paint-green", bevel=2.2, holes=[window], hard=50)
    s.moved(UPRIGHT)
    chimney = Shape().spun(rounds([(8.4, 45), (8.4, 68, 1), (5.6, 68, 0.8), (5.6, 63)]), 18, "beech-up")
    chimney.spun(rounds([(5.6, 63), (0, 63)]), 18, "beech-end")
    s.also(chimney.shift(V(34, 0, 0)))
    s.object("body", parent=root)
    axle, r = 20.0, 20.0
    a = Shape()
    for x in (-32, 32):
        rod = Shape().spun(rounds([(0, -39), (3.2, -39, 0.9), (3.2, 39, 0.9), (0, 39)], 1), 10, "axle")
        a.also(rod.moved(UPRIGHT).shift(V(x, 0, axle)))
    a.object("axles", parent=root)
    w = Shape().spun(rounds([(3.6, 0.6), (8, 0.6), (8, 1.4), (14, 1.4), (15, 0, 0.6), (r, 0, 1.6), (r, 10, 1.6), (3.6, 10, 0.4), (3.6, 7)]), 26, "beech")
    w.moved(UPRIGHT)
    first = None
    for name, x, y, turn in (("front-left", 32, -25, 0.3), ("rear-left", -32, -25, 1.4), ("front-right", 32, 25, 2.2), ("rear-right", -32, 25, 0.9)):
        # (The side with the hollow is to the body.)
        spin = turned_to((0, 1, 0), turn) @ turned_to((0, 0, 1), 0 if y < 0 else math.pi)
        o = again(first, V()) if first else w.object(name, parent=root)
        first = first or o
        o.name = name
        o["own"] = True
        o.location = V(x, y, axle) * MM
        set_so(o, spin)


def block_cube():
    """A block of 40 mm; the end of the grain is above and below."""
    s = Shape().boxed(cornered(40, 40, 1.6, 1), rounds([(-1.6, 0), (0, 0, 1.6), (0, 40, 1.6), (-1.6, 40)]), "beech-up", foot=False, head=False)
    out = cornered(40, 40, 1.6, 1)(1.6)[0]
    s.flat(out, 0, "beech-end", down=True).flat(out, 40, "beech-end")
    s.object("block")


def block_plank():
    """A plank of the same set, its grain along it."""
    outline = cornered(80, 40, 1.6, 1)(0)[0]
    Shape().plate(outline, 0, 20, "beech", bevel=1.6, side=lambda n: "beech-end" if abs(n.x) > 0.8 else "beech").object("plank")


def crayon():
    """A wax crayon in its paper, whose edge has come off a little; it lies on its side."""
    root = empty("crayon")
    turn = Matrix.Rotation(math.pi / 2, 4, "Y")
    c = Shape().spun(rounds([(0, 0), (4.3, 0, 0.7), (4.3, 70), (3.1, 72.5), (1.9, 83.6), (1.4, 85, 0.8), (0, 85)]), 14, "wax")
    r = 4.7
    c.moved(turn).shift(V(-42.5, 0, r)).object("wax", parent=root)
    start = 0.9
    def wrap(a, z):
        t = (a - start) / TAU
        q = r - 0.12 + 0.13 * t + 1.1 * max(0, (t - 0.97) / 0.1) ** 1.6 * (1 + 0.4 * math.sin(z * 0.1))
        return V(q * math.cos(a), q * math.sin(a), z)
    p = Shape()
    turns = [start + TAU * k / 16 for k in range(16)] + [start + TAU * k for k in (0.985, 1.025, 1.07)]
    p.sheet(wrap, turns, [5, 11, 14, 54, 57, 63], 0.24, lambda a, z: "print-dark" if 11 < z < 14 or 54 < z < 57 else "print-orange")
    p.moved(turn).shift(V(-42.5, 0, r)).object("paper", parent=root)


def drawing_paper():
    """A sheet of thick paper that has been drawn on and does not lie quite flat. (The drawing is up to its material.)"""
    wide, deep = 380.0, 270.0
    def at(u, v):
        lift = 15 * max(0, u * v) ** 5 * (u > 0) + 9 * max(0, -u * v) ** 6 * (v > 0) + 3 * ease(u, 0.5, 1) * (1 - v * v)
        wave = 1.2 * (1 + math.sin(u * 3 + v * 2)) * (u * u + v * v) / 2
        return V(u * wide / 2, v * deep / 2, 0.25 + lift + wave)
    s = Shape().sheet(at, [-1, -0.88, -0.65, -0.25, 0.2, 0.55, 0.75, 0.9, 1], [-1, -0.85, -0.55, 0, 0.45, 0.72, 0.88, 1], 0.45, "paper")
    low = min(p.z for p in s.v)
    s.shift(V(0, 0, -low)).object("paper")


def crayon_box():
    """A folded box of card for twelve crayons, open; a rail with hollows keeps them apart. The lid lies behind it."""
    root = empty("box")
    wide, deep, high, wall = 119.0, 94.0, 15.0, 0.9
    out = cornered(wide, deep, 0.7, 1)
    s = Shape()
    s.boxed(out, rounds([(0, 0), (0, high), (-wall, high), (-wall, wall)]), "print-blue", head=False)
    s.flat(out(wall)[0], wall, "card")
    # The lid: up from the back, over, and down on the table, with the flap that is tucked in.
    y = deep / 2
    way = line([(0, y - 0.4, 9), (0, y + 0.5, high - 1), (0, y + 3, high + 1), (0, y + 9, high - 1), (0, y + 34, 7.4), (0, y + 88, 1), (0, y + 93, 1.4), (0, y + 97, 5), (0, y + 101, 12)])
    s.sheet(lambda x, t: way(t) + V(x, 0, 0), [-wide / 2 + 0.6, wide / 2 - 0.6], fit(way, 11, even=0.25), 0.8, "card", under="print-blue")
    # Plain signs on the front.
    for k, m in enumerate(("print-orange", "memo", "print-green")):
        s.also(Shape().flat(circle(4.2, 14, 14 * k - 14), 0, m).moved(UPRIGHT).shift(V(0, -deep / 2 - 0.12, 7.6)))
    s.object("tray", parent=root)
    unit = 9.6
    n = Shape()
    # (A crayon is 9.6 thick, and lies 2.6 above the ground.)
    hollow = [(-unit / 2, 4.6), *[(4.8 * math.sin(a), 7.4 - 4.8 * math.cos(a)) for a in steps(6, -0.94, 0.94)], (unit / 2, 4.6)]
    for y_, d in ((-0.9, V(0, -1, 0)), (0.9, V(0, 1, 0))):
        top = [n.put(V(x, y_, z), d) for x, z in hollow]
        foot = [n.put(V(x, y_, wall), d) for x in (-unit / 2, unit / 2)]
        n.strip(foot, top, "card", flip=y_ > 0)
    for (x1, z1), (x2, z2) in zip(hollow, hollow[1:]):
        d = V(-(z2 - z1), 0, x2 - x1).normalized()
        n.face([n.put(p, d) for p in (V(x1, -0.9, z1), V(x2, -0.9, z2), V(x2, 0.9, z2), V(x1, 0.9, z1))], "card")
    n.many("rail", [(V((k - 5.5) * unit, y_, 0),) for y_ in (-22, 26) for k in range(12)], root)


def blob(s, middle, size, mat, rows=8, sides=12, turn=None):
    """A stuffed part: an egg of three half-widths."""
    egg = Shape().spun(curve([(0, -1), (0.7071, -0.7071), (1, 0), (0.7071, 0.7071), (0, 1)], rows), sides, mat)
    m = Matrix.Translation(V(*middle)) @ (turn.to_matrix().to_4x4() if turn else Matrix()) @ Matrix.Diagonal((*size, 1))
    return s.also(egg.moved(m))


def rabbit():
    """A plain stuffed rabbit, sitting. It has sunk into itself a little; its long ears hang down."""
    root = empty("rabbit")
    s = Shape()
    body = Shape().spun(curve([(0, 0), (34, 0), (52, 9), (61, 32), (58, 62), (47, 94), (35, 120), (27, 138), (0, 142)], 12), 16, "plush")
    body.moved(Matrix.Diagonal((1, 0.84, 1, 1)))
    body.bent(lambda p: V(p.x, p.y + 0.06 * p.z - 7 * math.exp(-(((p.z - 45) / 34) ** 2)) * ease(-p.y, 0, 30), p.z))
    s.also(body)
    blob(s, (0, -2, 172), (45, 42, 43), "plush", 9, 16)
    blob(s, (0, -34, 160), (24, 17, 17), "plush", 6, 12)
    blob(s, (0, 46, 24), (17, 15, 16), "plush", 5, 9)
    # Its nose, sewn on, and the seam of the mouth.
    s.sheet(lambda u, v: V(u * mix(5.6, 0.8, v), -50.6 + 1.2 * abs(u) + 0.6 * v, mix(169, 162, v)), [-1, 0, 1], [0, 1], 1.6, "plush-pink")
    s.object("body", parent=root)
    right = empty("side", V(), root)
    m = Shape()
    ear = line([(12, 2, 206), (27, 2, 216), (44, 0, 209), (54, -4, 184), (58, -9, 146), (56, -13, 110), (53, -14, 96)])
    wide = table([(0, 24), (0.12, 27), (0.35, 36), (0.62, 42), (0.85, 34), (0.96, 18), (1, 5)])
    thick = table([(0, 11), (0.3, 9), (0.8, 9), (1, 4)])
    ts = [0, 0.1, 0.22, 0.36, 0.52, 0.68, 0.83, 0.93, 0.98, 1]
    m.rod(ear, ts, lambda t, a: (wide(t) / 2 * math.cos(a), thick(t) / 2 * math.sin(a)), 8, "plush", up=(1, 0, 0.3))
    # The pink inside of it, which looks forward.
    m.swept(ear, ts[1:9], lambda t, a: (wide(t) / 2 * math.cos(a), (thick(t) / 2 + 0.5) * math.sin(a)), [k * math.pi / 4 for k in (5, 6, 7)], "plush-pink", up=(1, 0, 0.3), whole=False)
    arm = line([(30, -8, 126), (46, -22, 108), (56, -36, 80), (56, -44, 60), (54, -46, 50)])
    m.rod(arm, [0, 0.25, 0.5, 0.72, 0.88, 0.97, 1], oval(lambda t: 2 * table([(0, 11), (0.6, 14), (0.85, 15), (0.96, 10), (1, 4)])(t), lambda t: 2 * table([(0, 11), (0.6, 13), (0.85, 14), (0.96, 9), (1, 4)])(t)), 9, "plush")
    leg = line([(28, -8, 28), (42, -40, 24.2), (50, -72, 23.4), (54, -92, 25.4)])
    m.rod(leg, [0, 0.3, 0.6, 0.85, 0.96, 1], oval(lambda t: 2 * table([(0, 26), (0.5, 21), (0.85, 23), (0.96, 20), (1, 16)])(t), lambda t: 2 * table([(0, 26), (0.5, 21), (0.85, 24), (0.96, 22), (1, 18)])(t)), 11, "plush")
    d = (leg(1) - leg(0.96)).normalized()
    pad = Shape().spun(curve([(12.6, 0), (9, 1.6), (0, 2.4)], 3), 11, "plush-pink")
    m.also(pad.moved(Matrix.Translation(leg(1)) @ V(0, 0, 1).rotation_difference(d).to_matrix().to_4x4() @ Matrix.Diagonal((1, 1.12, 1, 1))))
    blob(m, (19, -40.4, 180), (3.6, 2.6, 3.8), "black-steel", 4, 8)
    m.object("limbs", parent=right)
    mirror(right, "other-side", V())
