"""What one eats, one of each."""
import math

from kit import TAU, V, Shape, curve, ease, empty, fit, grounded, line, mix, rounds, shaped, steps, turned_to
from plants import leaf


def egg():
    s = Shape().spun(curve([(0, -29), (12, -26), (20.4, -15), (22, -1), (18.6, 13), (11, 24), (0, 29)], 12), 24, "eggshell")
    s.moved(turned_to((0, 1, 0), math.radians(82)).to_matrix().to_4x4()).set_down().object("egg")


def apple():
    """An apple with five low shoulders, a stalk in its upper hollow and what is left of its flower below."""
    root = empty("apple")
    side = line([(*p, 0) for p in ((0, 12), (8, 9), (17, 2.4), (27, 5), (36.6, 22), (39.6, 42), (35, 62), (22, 72), (11, 68), (4, 60), (0, 58))])
    s = Shape()

    def at(t, a):
        p = side(t)
        r = p.x * (1 + 0.028 * math.sin(5 * a) * (abs(t - 0.5) * 2) ** 1.5)
        return V(r * math.cos(a), r * math.sin(a) * 0.98, p.y + 0.05 * p.x * math.sin(a + 1))
    s.grid(at, steps(15), steps(25, 0, TAU), "apple", shut_v=True, flip=True)
    s.set_down().object("fruit", parent=root)
    t = Shape().pipe([(0, 0, 52), (1, 0, 66), (5, 1, 79)], lambda t: 1.3 + 0.7 * ease(t, 0.7, 1), "bark", n=4, sides=6, up=(0, 1, 0), ends=(False, True))
    t.object("stalk", V(0, 0, 52), root)


def bread_slice():
    """A slice of a tin loaf: the crust goes round it, and its middle has sunk a little."""
    edge = shaped([(-55, -58, 9), (55, -58, 9), (52, 26, 5), (60, 38, 14), (48, 60, 26), (-48, 60, 26), (-60, 38, 14), (-52, 26, 5)], 4)
    s = Shape().plate(edge, 0, 17, "bread", bevel=1.8, side="crust")
    s.object("slice")


def milk_carton():
    """A carton with a folded gable: the seam on top stands up, plain fields of colour round it."""
    s = Shape()
    w, high, top = 35.0, 195.0, 226.0
    base = [(-w, -w), (w, -w), (w, w), (-w, w)]
    s.flat(base, 0, "paper", down=True)
    for k in range(4):
        a, b = base[k], base[(k + 1) % 4]
        way = V((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0)
        for z0, z1, mat in ((0, 96, "paper"), (96, 150, "print-blue"), (150, high, "paper")):
            s.outward([s.put(V(*p, z), way) for p, z in ((a, z0), (b, z0), (b, z1), (a, z1))], way, mat)
    for d in (-1, 1):
        s.outward([s.put(V(x, y, z), V(0, d * 0.7, 0.7)) for x, y, z in ((-w, d * w, high), (w, d * w, high), (w, d * 0.8, top), (-w, d * 0.8, top))], V(0, d, 1), "paper")
        # The sides fold in below the roof.
        dent = V(d * (w - 24), 0, top - 3)
        for e in (-1, 1):
            corner, end = V(d * w, e * w, high), V(d * w, e * 0.8, top)
            for fold in ((corner, V(d * w, 0, high), dent), (corner, dent, end)):
                way = (fold[1] - fold[0]).cross(fold[2] - fold[0]).normalized()
                way = way if way.x * d > 0 else -way
                s.outward([s.put(p, way) for p in fold], way, "paper")
    s.block((-w, -0.9, top), (w, 0.9, top + 15), "paper", 0.3, "-z")
    s.object("carton")


def greens():
    """One head of leafy greens that lies on its side: pale ribs from one root, soft dark leaves."""
    root = empty("greens")
    r = Shape()
    way = line([(0, 0, 0), (0, -40, 7), (0, -90, 12)])
    r.rod(way, [0, 0.3, 0.7, 1], lambda t, a: (mix(8, 3, t) * math.cos(a), mix(4.4, 2, t) * math.sin(a) + 1.4 * math.cos(a) ** 2), 8, "rib", up=(0, 0, 1), ends=(True, False))
    r.also(leaf(Shape(), 118, 84, bend=0.16, fold=0.16, us=8, vs=(-1, -0.7, -0.3, 0, 0.3, 0.7, 1), root_at=62).bent(lambda p: V(p.x, p.y, p.z + 12 + 3.4 * math.sin(p.y * 0.13 + 1) * min(1, abs(p.x) / 26) * (1 if p.x > 0 else -1))))
    places = []
    for k in range(9):
        a = (k - 4) * 0.2
        up = 14 + 9 * math.cos(k * 2.2) + (4 - abs(k - 4)) * 2.6
        big = 1 - 0.05 * abs(k - 4) - 0.05 * (k % 3)
        places.append((V(6 * math.sin(a) * 2, 0, up), turned_to((0, 0, 1), a) @ turned_to((1, 0, 0), 0.05 + 0.03 * (k % 3)) @ turned_to((0, 1, 0), (k % 4 - 1.5) * 0.5), (big, big, big)))
    r.many("leaf", places, root)
    c = Shape().spun(rounds([(0, -9), (8, -8, 3), (13, 2, 5), (9, 12)], 2), 12, "rib")
    c.moved(turned_to((1, 0, 0), math.pi / 2).to_matrix().to_4x4()).shift(V(0, 6, 15)).object("root", V(0, 0, 15), root)
    grounded(root)
    # (The file keeps the turns of the leaves in few bits, and their far tips come out that much lower.)
    root.location += V(0, 0, 0.0006)


def onion():
    """An onion in its dry skin: a twisted neck above, the cut roots below."""
    root = empty("onion")
    side = line([(*p, 0) for p in ((0, 0.2), (7, -0.2), (16, 3.4), (32, 15), (38, 32), (33, 48), (18, 60), (8, 68), (5, 78), (3.6, 88), (0, 89))])
    s = Shape()

    def at(t, a):
        p = side(t)
        neck = ease(t, 0.72, 1)
        r = p.x * (1 + 0.012 * math.sin(7 * a) + 0.24 * neck * math.sin(3 * a + 5 * t))
        return V(r * math.cos(a) + 5 * neck ** 2, r * math.sin(a), p.y)
    s.grid(at, fit(side, 14, even=0.4), steps(24, 0, TAU), "onion", shut_v=True, flip=True)
    s.object("bulb", parent=root)
    h = Shape().pipe([(0, 0, 1.4), (3, 0, 0.8), (8, 1, 0.9)], 0.5, "bristle", n=2, sides=4)
    h.many("rootlet", [(V(), turned_to((0, 0, 1), k * 0.9), (1, 1, 1)) for k in range(7)], root)
