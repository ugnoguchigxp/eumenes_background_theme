"""In the garden, and on the line there: the can, the hose with its nozzle, and a clothespin."""
import math

from mathutils import Matrix

from kit import MM, TAU, V, Shape, again, along, circle, ease, empty, fit, frames, grounded, lathe, line, mix, oval, ring, rounds, set_so, steps, table, turned_to
from desk import UPRIGHT


def watering_can():
    """A watering can of painted zinc, its spout to +x: a seam down its side, half of the top closed, a rose with holes."""
    root = empty("can")
    high = 212.0
    lathe("body", [(rounds([(0, 5), (84, 5), (86, 0, 1.6), (90, 0, 1.6), (91, 5, 1.4), (88, 9, 2), (85, high - 16), (88, high - 13, 2), (88, high - 9, 2), (84.6, high - 6), (84.4, high - 1), (86.6, high + 1, 1.2), (84, high + 2.6, 1), (82.6, high, 0.6), (83.6, 9), (0, 8)], 2), "zinc")], 32, 4, root)
    s = Shape()
    # The hood over the front half of the opening.
    def hood(u, v):
        a = mix(-1.62, 1.62, u)
        q = 85 * (1 - v)
        x = q * math.cos(a) + (4 if v else 0) * v
        return V(x, q * math.sin(a) * (1 - 0.2 * v * v), high + 1 + 21 * math.sin(v * 1.35) * (0.35 + 0.65 * max(0, math.cos(a * 0.94))))
    s.sheet(hood, steps(8), [0, 0.35, 0.7, 0.97], 1.1, "zinc")
    # Where the sheet of the body overlaps itself.
    for a in (2.2,):
        d, e = V(math.cos(a), math.sin(a)), V(-math.sin(a), math.cos(a))
        s.sheet(lambda u, z: d * (mix(88, 85, (z - 9) / (high - 25)) + 0.7 - 0.5 * abs(u)) + e * u * 5 + V(0, 0, z), [-1, 0, 1], [10, high - 17], 0.9, "zinc")
    # The handle: up from low on the back, over, and down to the front of the opening.
    way = line([(-86, 0, 58), (-112, 0, 86), (-134, 0, 152), (-134, 0, 232), (-104, 0, 300), (-44, 0, 334), (20, 0, 316), (54, 0, 270), (66, 0, 222)])
    s.rod(way, fit(way, 16, even=0.35), oval(17, 11), 8, "zinc", up=(0, 1, 0))
    # The spout, wide where it comes out of the body, and its brace.
    spout = line([(78, 0, 46), (112, 0, 74), (152, 0, 132), (198, 0, 206), (212, 0, 226)])
    thick = table([(0, 40), (0.3, 29), (0.7, 21), (1, 19)])
    s.rod(spout, [0, 0.12, 0.3, 0.5, 0.75, 1], oval(thick, thick), 12, "zinc", up=(0, 1, 0), ends=(False, True))
    s.rod(line([(84, 0, 168), (166, 0, 160)]), [0, 1], oval(4, 9), 6, "zinc")
    s.object("sheet", parent=root)
    # The rose: a flat cone, and a face like a shallow dish with holes in it.
    at = frames(spout, (0, 1, 0))
    rose = empty("rose", parent=root)
    p = at(1)[0]
    d = (spout(1) - spout(0.97)).normalized()
    rose.location = p * MM
    set_so(rose, V(0, 0, 1).rotation_difference(d))
    r = Shape()
    a = TAU / 6
    r.spun(rounds([(9, -16), (11.6, -16, 0.6), (11.6, 0, 3), (27, 25, 1), (29, 26, 0.6), (29, 29.4, 1), (26.4, 30, 0.8)]), 4, "zinc", a)
    rim = [(26.4 * math.cos(a * k / 4), 26.4 * math.sin(a * k / 4)) for k in range(5)]
    holes = [circle(1.5, 6, q * math.cos(t * a), q * math.sin(t * a)) for q, t in ((8, 0.5), (15, 0.25), (15, 0.75), (22, 0.17), (22, 0.5), (22, 0.83))]
    r.flat([(0, 0), *rim], 30, "zinc", holes)
    r.flat([(0, 0), *rim], 28.6, "well")
    r.many("sixth", [(V(), turned_to((0, 0, 1), k * a)) for k in range(6)], rose)


def hose():
    """A garden hose in loose rings, 18 mm thick and hollow: one sees into both its ends."""
    root = empty("hose")
    r, z = 9.0, 9.0
    points = [(-60, -292, z), (-140, -262, z), (-196, -168, z)]
    turns, n = 2.5, 24
    for i in range(n + 1):
        t = i / n
        b = math.radians(205 - 360 * turns * t)
        q = 206 - 19.5 * turns * t + 7 * math.sin(3 * b + 1)
        # Where the later rings lie on the earlier ones.
        up = 15 * ease(math.cos(b - 1.1), 0.55, 1) * (t > 0.38)
        points.append((q * 1.08 * math.cos(b), q * math.sin(b), z + up))
    points += [(200, 40, z + 17), (262, 74, z + 7), (322, 92, z)]
    way = line(points)
    ts = fit(way, 80, even=0.85)
    s = Shape().swept(way, ts, oval(2 * r, 2 * r), ring(8), "hose")
    inner = 6.6
    for t, way_ in ((0, 1), (1, -1)):
        far = t + way_ * 46 / way.length
        s.swept(way, [t, far], oval(2 * inner, 2 * inner), ring(8), "well", flip=way_ > 0) if way_ > 0 else s.swept(way, [far, t], oval(2 * inner, 2 * inner), ring(8), "well", flip=True)
        p, side, over = frames(way)(t)
        n_ = side.cross(over) * way_
        rims = [[s.put(p + side * q * math.cos(a) + over * q * math.sin(a), n_) for a in ring(8)] for q in (inner, r)]
        for i in range(8):
            s.face((rims[0][i], rims[1][i], rims[1][i + 1], rims[0][i + 1]), "hose", flip=way_ < 0)
    s.object("hose", parent=root)
    grounded(root)


def hose_nozzle():
    """A trigger nozzle for that hose, on its side: the lever and the ring at its mouth are parts of their own."""
    root = empty("nozzle")
    b = Shape()
    barrel = Shape().spun(rounds([(0, -34), (9, -34, 3), (14, -26, 4), (15, 18, 3), (11.4, 26, 2), (11.4, 52), (9, 52), (8, 40), (0, 40)]), 18, "green-plastic")
    b.also(barrel.moved(Matrix.Rotation(math.pi / 2, 4, "Y")))
    grip = line([(-18, 0, -4), (-24, 0, -40), (-34, 0, -78), (-44, 0, -106)])
    b.rod(grip, [0, 0.12, 0.3, 0.5, 0.7, 0.88, 1], lambda t, a: ((mix(12.4, 10.6, t) + 0.5 * math.sin(t * 26)) * math.sin(a), (mix(15, 12.4, t) + 1.1 * math.sin(t * 26 + 1)) * -math.cos(a)), 12, "dark-plastic", up=(1, 0, 0), ends=(False, True))
    # The union that the hose goes into: 18 mm wide inside.
    d = (grip(1) - grip(0.96)).normalized()
    join = Shape().spun(rounds([(8, -4), (13.6, -4, 1), (13.6, 6, 0.8), (12.6, 7), (13.6, 8, 0.8), (13.6, 24, 1), (9.1, 24, 0.6), (9.1, 6)]), 16, "green-plastic").spun(rounds([(9.1, 6), (0, 6)]), 16, "well")
    join.moved(Matrix.Translation(grip(1)) @ V(0, 0, 1).rotation_difference(d).to_matrix().to_4x4())
    b.also(join)
    b.object("body", parent=root)
    # The ring that one turns, with its ridges: a twelfth, twelve times.
    collar = empty("ring", parent=root)
    collar.location = V(36, 0, 0) * MM
    set_so(collar, turned_to((0, 1, 0), math.pi / 2))
    a = TAU / 12
    ridge = Shape()
    rows = rounds([(11.6, 0), (15, 0, 0.8), (16.6, 2.4, 1), (16.6, 14, 1), (14.4, 18, 1), (10, 18.4, 0.5), (9, 15), (0, 13)], 1)
    def mouth(t, k):
        q, h, *_ = rows[int(t)]
        q -= 1.3 * ease(q, 14.4, 16.6) * abs(math.cos(k * math.pi))
        return V(q * math.cos(k * a), q * math.sin(k * a), h)
    look = lambda t, k: -V(rows[int(t)][2] * math.cos(k * a), rows[int(t)][2] * math.sin(k * a), rows[int(t)][3])
    ridge.grid(mouth, list(range(len(rows))), [0, 0.25, 0.75, 1], lambda t, k: "well" if t > len(rows) - 2 else "dark-plastic", flip=True, normal=look)
    ridge.many("ridge", [(V(), turned_to((0, 0, 1), k * a)) for k in range(12)], collar)
    # The lever, hung under the barrel in front of the grip.
    lever = Shape()
    way = line([(12, 0, -10), (4, 0, -22), (-1, 0, -44), (-10, 0, -70), (-12, 0, -84)])
    wide = table([(0, 15), (0.3, 13), (0.8, 15), (1, 11)])
    lever.rod(way, [0, 0.15, 0.35, 0.6, 0.85, 1], lambda t, a: (wide(t) / 2 * math.copysign(abs(math.cos(a)) ** 0.6, math.cos(a)), 1.9 * math.copysign(abs(math.sin(a)) ** 0.6, math.sin(a))), 8, "nickel", up=(1, 0, 0))
    lever.object("lever", parent=root)
    grounded(root, turned_to((1, 0, 0), math.pi / 2))


def clothespin():
    """A clothespin: two legs of plastic, alike, that turn on a steel spring; grooves where they bite. It lies on its side."""
    root = empty("pin")
    wide = 10.0
    # One leg from its side, its bite at -x.
    teeth = [p for k in range(3) for p in ((-32.4 + 3.4 * k, 0.1), (-31.6 + 3.4 * k, 0.9), (-30.8 + 3.4 * k, 0.9), (-30.0 + 3.4 * k, 0.1))]
    round_ = lambda x, z, r, lo, hi, n: [(x + r * math.cos(a), z + r * math.sin(a)) for a in steps(n, math.radians(lo), math.radians(hi))]
    # (Anticlockwise: along the inner side to the tail, and back over the outer side.)
    inner = [(-37.3, 0.5), *teeth, (-22, 0.1), *round_(-17.6, 0.1, 2.6, 180, 0, 4)[1:], (-6.2, 0.3), *round_(-2, 0.5, 4, 176, 12, 5), (4.6, 1.4), (37, 7.2)]
    outer = [(37.5, 8.6), (36.6, 10.4), (20, 9.3), (4, 8.6), (-12.4, 7.6), (-12.9, 6.6), (-15.1, 6.5), (-15.6, 7.3), (-26, 5.6), (-36, 3), (-37.5, 1.8)]
    leg = Shape().plate([*inner, *outer], -wide / 2, wide / 2, "blue-plastic", bevel=0.5, hard=40).moved(UPRIGHT)
    first = leg.object("leg", parent=root)
    other = again(first, V())
    other.name = "other-leg"
    first["own"] = other["own"] = True
    set_so(other, turned_to((1, 0, 0), math.pi))
    # The spring: across the back of one leg, three turns between them, and across the other.
    y, w, r = wide / 2 + 0.75, 1.4, 3.1
    coil = [(-2 + r * math.cos(a), mix(-y, y, k / 24), 0 + r * math.sin(a)) for k in range(25) for a in (math.pi * 0.62 - TAU * 2.76 * k / 24,)]
    path = [(-14, 3.4, 7.3), (-14, -y + 1.2, 7.3), (-13.4, -y, 6.6), *coil, (-13.4, y, -6.6), (-14, y - 1.2, -7.3), (-14, -3.4, -7.3)]
    way = line(path, dense=10)
    spring = Shape().rod(way, fit(way, 40, even=0.35), oval(w, w), 5, "polished", up=(1, 0, 0))
    spring.object("spring", parent=root)
    grounded(root, turned_to((1, 0, 0), math.pi / 2))
