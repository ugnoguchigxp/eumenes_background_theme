"""The basket and what is in it: thread, buttons, pins, the little shears, and the knitting needles. And a cable."""
import math

from mathutils import Matrix

from kit import MM, TAU, V, Shape, again, circle, cornered, curve, empty, fit, lathe, line, mix, oval, ring, rounds, set_so, steps, table, turned_to


def basket():
    """An open oval basket: round stakes, weavers that go before and behind them, and a border of two twisted ones."""
    parts, stakes, rows, high = 8, 4, 8, 84.0
    a = TAU / parts
    r = lambda z: mix(82, 98, (z / high) ** 0.8)
    root = empty("basket")
    s = Shape()
    pitch = (high - 12) / rows
    for j in range(rows):
        z = 7 + pitch * (j + 0.5)
        def way(t, j=j, z=z):
            k = t * a
            # Before one stake and behind the next one.
            q = r(z) + 2.5 * math.cos(k * parts * stakes / 2 + math.pi * (j % 2))
            return V(q * math.cos(k), q * math.sin(k), z)
        s.grid(lambda t, k: way(t) + V(math.cos(t * a), math.sin(t * a)) * 1.5 * math.sin(k) - V(0, 0, math.cos(k) * pitch * 0.52), steps(8), ring(4), "wicker", shut_v=True)
    for i in range(stakes):
        k = (i + 0.5) * a / stakes
        foot, top = V(r(0) * math.cos(k), r(0) * math.sin(k), 2.4), V(r(high) * math.cos(k), r(high) * math.sin(k), high)
        s.rod(line([foot, (foot + top) / 2 + V(math.cos(k), math.sin(k)) * 1.2, top]), [0, 1], oval(3.4, 3.4), 4, "wicker-dark", ends=(False, False))
    for side in (0, 1):
        def twist(t, side=side):
            k = t * a
            b = k * parts * 2 + math.pi * side
            q = r(high) + 3 * math.cos(b)
            return V(q * math.cos(k), q * math.sin(k), high + 0.4 + 3 * math.sin(b))
        s.swept(twist, steps(10), oval(6.4, 6.4), ring(5), "wicker")
    # The bottom, wound from the middle outward, and the ring that it stands on.
    n = 7
    coil = [(84, 5.2), *[p for k in range(n, 0, -1) for p in ((k * 12 - 1, 5.6), (k * 12 - 6, 7.4))], (0, 6.4)]
    s.spun(curve(coil, 26, even=0.6), 6, "wicker", a)
    s.spun(rounds([(0, 3), (78, 3), (80, 0, 1.6), (87, 0.4, 2.4), (87, 7, 2), (82, 8), (82, 4.4)]), 6, "wicker-dark", a)
    held = empty("oval", parent=root)
    held.scale = (1.42, 1.04, 1)
    s.many("part", [(V(), turned_to((0, 0, 1), k * a)) for k in range(parts)], held)


def spool():
    """A wooden reel of thread, its end caught and hanging loose."""
    root = empty("spool")
    lathe("reel", [
        (rounds([(4, 30.4), (4, 0, 0.8), (13.4, 0, 1), (14.4, 1.6, 1), (14.4, 4, 0.8), (9.5, 6.4)]), "beech-up"),
        (curve([(9.5, 6.2), (12.2, 6.9), (12.9, 11), (13, 20), (12.8, 29), (12.1, 33), (9.5, 33.8)], 8), "spool-thread"),
        (rounds([(9.5, 33.6), (14.4, 36, 0.8), (14.4, 38.4, 1), (13.4, 40, 1), (4, 40, 0.8), (4, 30)]), "beech-up")], 32, 4, root)
    way = line([(-3, -13, 27), (4, -13.4, 25), (10, -13, 17), (15, -15, 6), (19, -20, 0.7), (27, -23, 0.5), (34, -19, 0.5)])
    Shape().rod(way, fit(way, 11, even=0.4), oval(0.9, 0.9), 4, "spool-thread").object("end", parent=root)


def button():
    """A shirt's button with four holes, hollowed on both sides."""
    # A quarter of it, with one of the holes, four times.
    a = math.pi / 2
    hole = circle(1.05, 8, 1.75, 1.75)
    quarter = [(0, 0), *[(4.8 * math.cos(a * k / 7), 4.8 * math.sin(a * k / 7)) for k in range(8)]]
    wall = Shape().spun(rounds([(1.05, 2.2), (1.05, 0.9)]), 8, "button")
    s = Shape().also(Shape().flat(quarter, 2.2, "button", [hole])).also(Shape().flat(quarter, 0.9, "button", [hole], down=True)).also(wall.shift(V(1.75, 1.75, 0)))
    s.spun(rounds([(4.8, 0.9), (5.4, 0.1, 0.4), (6.2, 0, 0.5), (7, 1.1, 0.5), (7, 2.1, 0.6), (6, 3, 0.7), (5.4, 2.9, 0.4), (4.8, 2.2)]), 7, "button", a)
    root = empty("button")
    s.many("quarter", [(V(), turned_to((0, 0, 1), k * a)) for k in range(4)], root)


def snips():
    """Little shears without rings, as a tailor has them: one strip of steel bent into a spring, ground to two blades."""
    way = line([(60, 0.9, 0), (40, 2.2, 0), (18, 5.4, 0), (4, 9, 0), (-20, 11, 0), (-38, 9.6, 0), (-46.4, 5, 0), (-48.6, 0, 0), (-46.4, -5, 0), (-38, -9.6, 0), (-20, -11, 0), (4, -9, 0), (18, -5.4, 0), (40, -2.2, 0), (60, -0.9, 0)])
    tall = table([(0, 0.4), (0.05, 3.4), (0.13, 7.8), (0.19, 10.4), (0.205, 7.4), (0.24, 8.4), (0.4, 9.4), (0.5, 10)])
    thick = table([(0, 0.6), (0.1, 1.4), (0.2, 2), (0.24, 2.6), (0.4, 2.2), (0.5, 1.5)])
    fold = lambda t: min(t, 1 - t)
    def section(t, a):
        c, z = math.cos(a), math.sin(a)
        flat = lambda v: math.copysign(abs(v) ** 0.45, v)
        h = tall(fold(t))
        return thick(fold(t)) / 2 * flat(c), h / 2 * flat(z) + h / 2
    half = [0, 0.05, 0.12, 0.19, 0.205, 0.24, 0.32, 0.4, 0.43, 0.455, 0.478]
    s = Shape()
    s.rod(way, [*half, 0.5, *[1 - t for t in half[::-1]]], section, 8, lambda t, a: "polished" if fold(t) < 0.2 else "black-steel")
    s.object("snips")


def pincushion():
    """A dome of cloth, drawn in by its thread to a button, in a wooden cup."""
    root = empty("cushion")
    lathe("cup", [(rounds([(0, 1), (22, 1), (23, 0, 0.6), (28, 0, 2), (35, 17, 5), (35, 23, 1.6), (31.4, 23, 1.2), (30, 18)], 2), "beech-up")], 32, 4, root)
    parts = 8
    a = TAU / parts
    top = line([(31.6, 0, 20), (34.4, 0, 27), (32.6, 0, 38), (24, 0, 48.6), (12, 0, 53), (4.4, 0, 50.4), (2.4, 0, 47.4)])
    def lobe(t, k):
        p = top(t)
        drawn = 1 - (0.05 + 0.12 * t) * abs(math.cos(k * math.pi)) ** 5
        q = p.x * drawn
        return V(q * math.cos(k * a), q * math.sin(k * a), p.z - 3.4 * t * abs(math.cos(k * math.pi)) ** 5)
    s = Shape().grid(lobe, fit(top, 8, even=0.4), [0, 0.1, 0.28, 0.5, 0.72, 0.9, 1], "cushion-red", flip=True)
    s.many("lobe", [(V(), turned_to((0, 0, 1), k * a)) for k in range(parts)], root)
    lathe("button", [(curve([(3, 47.4), (5, 49.4), (5, 51), (3.4, 52.4), (0, 52.8)], 5), "button")], 14, 1, root)


def pin():
    """A dressmaker's pin, upright on its point; it goes into the cushion as deep as one likes."""
    s = Shape()
    s.spun(rounds([(0, 0), (0.32, 4), (0.32, 35)]), 6, "polished")
    s.spun(curve([(0, 34), (1.5, 34.7), (2.2, 36.3), (1.6, 37.9), (0, 38.6)], 6), 10, "wax")
    s.object("pin")


def knitting_needles():
    """A pair of bamboo needles with a round knob at the end of each."""
    root = empty("needles")
    long = 330.0
    s = Shape()
    shape = curve([(0, 0), (0.7, 0.7), (1.2, 4), (2.6, 17), (2.7, 60), (2.7, long - 9)], 8, even=0.1)
    s.spun(shape, 10, "bamboo")
    s.spun(curve([(2.7, long - 10), (4.4, long - 9), (5.6, long - 5), (4.4, long - 1), (0, long)], 6), 10, "walnut")
    s.moved(Matrix.Rotation(math.pi / 2, 4, "Y")).laid(long / 2)
    one = s.object("one", parent=root)
    other = again(one, V())
    other.name = "other"
    one.location, other.location = V(0, 9, 0) * MM, V(14, -9, 0) * MM
    set_so(one, turned_to((0, 0, 1), 0.03))
    set_so(other, turned_to((0, 0, 1), -0.05))


def charging_cable():
    """A charging cable wound up and held by a band, with a plug at each end."""
    root = empty("cable")
    thick, z = 3.4, 1.7
    points = [(-38, -74, 3.2), (-40, -56, 2.6), (-41, -36, z)]
    turns, first = 2.25, 180
    n = round(turns * 9)
    for i in range(n + 1):
        t = i / n
        q = 41 - 3.7 * turns * t
        b = math.radians(first - 360 * turns * t)
        points.append((q * 1.12 * math.cos(b), q * math.sin(b) - 6, z))
    points += [(14, 27.6, z + 1.6), (27, 30, z + 3.7), (42, 35, z + 3.2), (54, 44, 3.4), (62, 55, 3.2)]
    way = line(points)
    c = Shape().rod(way, fit(way, 52, even=0.8), oval(thick, thick), 6, "white-plastic", ends=(False, False))
    c.object("cable", parent=root)
    p = Shape()
    # A plug, along +x: a sleeve, the body, and the flat metal tongue.
    turn = Matrix.Rotation(math.pi / 2, 4, "Y")
    sleeve = Shape().spun(rounds([(1.7, -9), (2.4, -9, 0.4), (3, 0.5)]), 10, "white-plastic")
    body = Shape().boxed(cornered(6.4, 11, 2.8, 2), rounds([(-1, 0), (0, 0, 0.8), (0, 17, 1), (-1.4, 17)], 1), "white-plastic")
    tongue = Shape().boxed(cornered(2.5, 8.3, 1.2, 2), rounds([(0, 16.8), (0, 23.4), (-0.4, 23.4), (-0.4, 22.4)]), "tin", foot=False, head=False)
    tongue.flat(cornered(2.5, 8.3, 1.2, 2)(0.4)[0], 22.6, "well")
    p.also(sleeve).also(body).also(tongue)
    p.moved(turn).shift(V(0, 0, 3.2))
    for name, at, to in (("plug", points[-1], points[-2]), ("other-plug", points[0], points[1])):
        d = V(*at) - V(*to)
        o = p.object(name, parent=root) if name == "plug" else again(root.children[1], V())
        o.name = name
        o.location = V(at[0], at[1], 0) * MM
        set_so(o, turned_to((0, 0, 1), math.atan2(d.y, d.x)))
    # The band round the windings.
    b = Shape()
    x = 38.6
    around = line([(x - 11, 0, z), (x - 8, 0, 4.2), (x, 0, 4.6), (x + 8, 0, 4.2), (x + 11, 0, z), (x + 8, 0, 0.6), (x, 0, 0.5), (x - 8, 0, 0.6)], closed=True)
    b.swept(around, fit(around, 12, even=0.4), lambda t, a: (6 * math.cos(a), 0.45 * math.sin(a)), ring(4, math.pi / 4), "dark-plastic", up=(1, 0, 0.2), closed=True)
    b.shift(V(0, -6, 0)).object("band", parent=root)
