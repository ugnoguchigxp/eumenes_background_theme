"""The shoes: sneakers, a child's rubber boots, slippers. One of each pair is built, the left, and the right is its mirror
image. A shoe is drawn from two loops that run round it from the middle of the heel: where it meets the sole, and
the edge that a foot goes in by; its upper is stretched between them. x < 0 is the inner side of the left foot.
"""
import math
from functools import cache

from mathutils import Vector

from kit import TAU, V, Shape, again, ease, empty, facing, fit, line, mirror, mix, oval, ring, table


class Foot:
    """The outline of a sole, from the heel at y = long/2 to the toe at -long/2, drawn from rows of (part of the length, inner, outer)."""

    def __init__(self, long, rows):
        self.long = long
        inner = [(x, long * (0.5 - p)) for p, x, _ in rows]
        outer = [(x, long * (0.5 - p)) for p, _, x in rows[1:-1]]
        self.line = line([*inner[::-1][-1:], *outer, inner[-1], *inner[1:-1][::-1]], closed=True)

    def at(self, s, inward=0.0):
        """Where it is at s, once round from the heel by the outer side; and which way is out."""
        p = self.line(s)
        h = 2e-3
        d = self.line((s + h) % 1) - self.line((s - h) % 1)
        out = Vector((-d.y, d.x)).normalized()
        # (It runs clockwise seen from above or the other way: out is away from the middle.)
        if out.dot(p - Vector((0, max(-self.long * 0.3, min(self.long * 0.3, p.y))))) < 0:
            out = -out
        return p - out * inward, out

    def ring(self, ss, inward=0.0):
        return [self.at(s, inward)[0] for s in ss]


def sole(shape, foot, ss, rows, lift, uv=False):
    """The side of a sole as one round surface: `rows` of (height, how far in, material above it), lifted by lift(y)."""
    profile = [Vector((r[1], r[0])) for r in rows]
    normals = []
    for i in range(len(profile)):
        a, b = profile[max(0, i - 1)], profile[min(len(profile) - 1, i + 1)]
        normals.append(b - a)
    ids = {}
    for i, s in enumerate(ss):
        for k, (d, z) in enumerate(profile):
            p, out = foot.at(s, d)
            # Up the profile, `d` goes in and z up: the normal is out and up by as much.
            n = V(out.x * normals[k].y, out.y * normals[k].y, normals[k].x)
            ids[i, k] = shape.put(V(p.x, p.y, z + lift(p.y)), n, (s * foot.line.length, z) if uv else None)
    for i in range(len(ss) - 1):
        j = i + 1 if uv else (i + 1) % (len(ss) - 1)
        for k in range(len(rows) - 1):
            mat = rows[k][2]
            if mat:
                shape.face((ids[i, k], ids[j, k], ids[j, k + 1], ids[i, k + 1]), mat, flip=True)


def bezier(a, b, c, d, t):
    s = 1 - t
    return a * (s * s * s) + b * (3 * s * s * t) + c * (3 * s * t * t) + d * (t * t * t)


def loop(stations):
    """The edge of an opening: rows of (s on the sole, point), the first at the heel."""
    pts = [p for _, p in stations]
    edge = line(pts, closed=True, dense=40)
    where, low = [], 0.0
    for p in pts:
        best = min((k / 2000 for k in range(int(low * 2000), 2000)), key=lambda t: (edge(t) - Vector(p)).length)
        where.append(best)
        low = best
    way = table([(s, t) for (s, _), t in zip(stations, where)] + [(1.0, 1.0)])
    return lambda s: V(*edge(way(s)))


# ---- Sneakers ----------------------------------------------------------------------------------------------

SNEAKER = Foot(260, [(0, 0, 0), (0.03, -19, 19), (0.12, -32, 32), (0.26, -34, 35), (0.42, -33, 40), (0.58, -42, 46), (0.71, -48, 48), (0.83, -45, 42), (0.92, -37, 32), (0.975, -25, 17), (1, -5, -5)])
#: The eyelets of one side, from the toe up: the places of the outer ones; the inner ones are across from them.
EYES = 6
THROAT = (V(13.5, -44, 65), V(23, 22, 97))


def spring(y):
    """How far the toe and, a little, the heel are off the ground."""
    return 9 * ease(-y, 52, 142) ** 1.3 + 2.5 * ease(y, 108, 134)


def sneaker_edge():
    lo, hi = THROAT
    half = [(0.0, V(0, 120, 91)), (0.035, V(14, 115.5, 88.5)), (0.085, V(26, 101, 82)), (0.16, V(33, 78, 74)), (0.235, V(31, 48, 81)), (0.29, V(hi.x, hi.y, hi.z)), (0.345, lo.lerp(hi, 0.5)), (0.40, V(lo.x, lo.y, lo.z)), (0.455, V(6.5, lo.y - 7.5, 61.5))]
    return loop(half + [(0.5, V(0, lo.y - 9, 60.5))] + [(1 - s, V(-p.x, p.y, p.z)) for s, p in half[:0:-1]])


#: Where the sole's band ends, and the middle of the left shoe.
TOP, LEFT = 23.0, V(56, 0, 0)


@cache
def sneaker_upper():
    """The canvas: a function of (once round from the heel, from the sole to the edge of the opening), and that edge."""
    edge = sneaker_edge()

    def upper(u, v):
        b, out = SNEAKER.at(u, 2.6)
        base = V(b.x, b.y, TOP - 3 + spring(b.y))
        t = edge(u)
        o = V(out.x, out.y, 0)
        flat = V(t.x - base.x, t.y - base.y, 0)
        reach, rise = flat.length, t.z - base.z
        toe = ease(-b.y, 40, 118)
        c1 = base + V(0, 0, 1) * mix(0.42 * rise, 24, toe) + o * mix(3.5, 1.5, toe)
        c2 = t - flat * mix(0.10, 0.55, toe) - V(0, 0, 1) * mix(0.34 * rise, 4 - 0.06 * reach, toe) + o * 2.5
        p = bezier(base, c1, c2, t, v)
        # A few shallow creases where the foot bends.
        bend = math.exp(-(((p.y + 38) / 17) ** 2)) * math.sin(math.pi * v) ** 2
        return p + o * (0.9 * math.sin(p.y * 0.42 + 0.8 * v) * bend) + V(0, 0, 1) * (0.7 * math.sin(p.y * 0.42) * bend)
    return upper, edge


def looks(f, u, v, h=2e-3):
    """Which way the canvas looks there."""
    return (f(u - h, v) - f(u + h, v)).cross(f(u, v + h) - f(u, v - h)).normalized()


@cache
def eyelet(i, side):
    """The middle of an eyelet of the left shoe, from the toe up, and which way it looks; it is 8 mm from the edge."""
    upper, edge = sneaker_upper()
    at = lambda u: u if side > 0 else 1 - u
    y = mix(THROAT[0].y, THROAT[1].y, (i + 0.45) / EYES)
    lo, hi = 0.28, 0.41
    for _ in range(24):
        u = (lo + hi) / 2
        lo, hi = (u, hi) if edge(at(u)).y > y else (lo, u)
    near, far = 1.0, 0.5
    for _ in range(24):
        v = (near + far) / 2
        near, far = (v, far) if (upper(at(u), v) - edge(at(u))).length < 8 else (near, v)
    look = looks(upper, at(u), v)
    return upper(at(u), v) + LEFT, look if look.z > 0 else -look


def sneakers():
    """Canvas sneakers with a rubber sole; their laces are a file of their own (`sneaker_laces`)."""
    foot = SNEAKER
    upper, edge = sneaker_upper()
    root = empty("sneakers")
    left = empty("left", LEFT, root)
    s = Shape()
    around = [0, 0.022, 0.048, 0.08, 0.13, 0.19, 0.25, 0.30, 0.345, 0.39, 0.425, 0.455, 0.479, 0.5]
    around += [1 - a for a in around[-2::-1]]
    along = foot.line.length
    s.grid(upper, around, [0, 0.13, 0.27, 0.43, 0.67, 1], "canvas", uv=lambda u, v: (u * along, v * 74), shut_u=True, flip=True)

    # Over the edge and down the inside, as far as one looks in.
    def inner(u, v):
        t, h = edge(u), 1e-3
        a, b = upper(u, 1), upper(u, 1 - h)
        down = (b - a).normalized()
        side = (edge((u + h) % 1) - edge((u - h) % 1)).normalized()
        within = side.cross(down)
        middle = V(0, t.y * 0.55, t.z)
        if within.dot(middle - t) < 0:
            within = -within
        if v <= 1:
            a = math.pi * v
            return t + within * (1.7 * (1 - math.cos(a))) - down * (1.7 * math.sin(a))
        base, _ = foot.at(u, 9)
        return (t + within * 3.4).lerp(V(base.x, base.y, 36), (v - 1) * 0.98)
    s.grid(inner, around, [0, 0.5, 1], "canvas", uv=lambda u, v: (u * along, 74 + v * 5), shut_u=True, flip=True)
    behind = [a for a in around if a <= 0.30 or a >= 0.70]
    back = [a - 1 for a in behind if a >= 0.7] + [a for a in behind if 0 < a <= 0.3]
    s.grid(lambda u, v: inner(u % 1, v), back, [1, 1.5, 2], "lining", uv=lambda u, v: (u * along, 80 + v * 40), flip=True)
    # What closes the shoe under the tongue: one looks no farther in.
    s.grid(lambda t, v: inner(0.30, v).lerp(inner(0.70, v), t), [0, 1], [1.22, 2], "lining", uv=lambda t, v: (t * 60, v * 40), flip=True)
    floor = [foot.at(u % 1, 9)[0] for u in back]
    s.flat(floor, 37, "lining", uv=True)

    # The tongue comes out of the throat and stands a little above it.
    path = line([(0, -64, 56), (0, -51, 62.8), (0, -40, 67.5), (0, -8, 82), (0, 22, 98), (0, 40, 109), (0, 46, 114)])
    wide = table([(0, 30), (0.4, 47), (0.72, 58), (0.93, 54), (0.985, 47), (1, 38)])
    thick = table([(0, 3), (0.7, 5), (0.9, 5.6), (0.985, 3.6), (1, 0.4)])
    tongue = lambda t, a: (wide(t) / 2 * math.cos(a), thick(t) / 2 * math.sin(a) - 7.5 * math.cos(a) ** 2)
    ring_ = [0, 0.5, math.pi / 2, math.pi - 0.5, math.pi, math.pi * 1.5, TAU]
    s.swept(path, [0, 0.4, 0.7, 0.9, 0.97, 1], tongue, ring_, "canvas", uv=lambda t, a: (wide(t) / 2 * math.cos(a), t * path.length))

    # The sole: a band of rubber with a line pressed into it, and what it treads on.
    ss = around
    rows = [(0, 9, "sole"), (1.4, 4.4, "sole"), (5.5, 1.6, "sole"), (14, 0, "sole"), (15.4, 0.9, "sole"), (16.8, 0.2, "sole"), (TOP - 1.4, 0.7, "sole"), (TOP, 2.9, None)]
    sole(s, foot, ss, rows, spring)
    under = Shape()
    under.flat(foot.ring(ss[:-1], 9), 0, "sole", down=True)
    s.also(under.bent(lambda p: p + V(0, 0, spring(p.y))))
    s.shift(LEFT).object("shoe", LEFT, left)

    # Eyelets, and the seam that runs round them and down to the sole.
    e = Shape()
    rim = table([(0, 1.9), (0.5, 2.6), (1, 4.2), (1.5, 5.0)])
    e.grid(lambda t, a: V(rim(t) * math.cos(a), rim(t) * math.sin(a), 1.5 * math.sin(math.pi * min(1, t / 1.5)) - 0.4 + (-1.2 if t == 0 else 0)), [0, 0.5, 1, 1.5], ring(9), "eyelet", shut_v=True)
    hole = Shape().flat([(2.1 * math.cos(a), 2.1 * math.sin(a)) for a in ring(9)[:-1]], -0.2, "well")
    e.also(hole)
    spots = [eyelet(i, side) for side in (1, -1) for i in range(EYES)]
    e.many("eyelet", [(p, V(0, 0, 1).rotation_difference(look)) for p, look in spots], left)
    one = Shape()
    one.grid(lambda t, a: V(t * 1.35, 0.42 * math.cos(a) * (1 - t * t * 0.75), 0.34 * math.sin(a) * (1 - t * t * 0.9)), [-1, 0, 1], [0, math.pi / 3, 2 * math.pi / 3, math.pi], "thread", flip=True)
    places = []
    seam = [(0.012, 0.91), (0.06, 0.90), (0.13, 0.88), (0.20, 0.87), (0.262, 0.86), (0.30, 0.80), (0.345, 0.76), (0.39, 0.70), (0.412, 0.60), (0.413, 0.40), (0.405, 0.12)]
    for side in (1, -1):
        on = line([(u if side > 0 else 1 - u, v) for u, v in seam])
        way = lambda t: upper(*on(t))
        long = sum((way(k / 60) - way((k + 1) / 60)).length for k in range(60))
        count = int(long / 4.6)
        for k in range(count):
            t = (k + 0.5) / count
            u, v = on(t)
            n = looks(upper, u, v)
            places.append((way(t) + n * 0.15 + LEFT, facing(way(t + 0.004) - way(t - 0.004), n)))
    one.many("stitch", places, left)
    mirror(left, "right", V(-56, 0, 0))


def sneaker_laces():
    """The laces of the sneakers, tied: they are put where the sneakers are."""
    root = empty("laces")
    left = empty("left", LEFT, root)
    flat, high = 5.6, 2.4
    side_ = ring(6)

    def cord(shape, points, rows, even=0.5, loose=False):
        path = line(points)
        ts = fit(path, rows, even=even)
        if loose:
            # (Its end is seen, and closed.)
            ts = [*ts[:-1], 0.985, 1]
        full = lambda t: 0 if loose and t == 1 else 1
        shape.swept(path, ts, oval(lambda t: flat * full(t), lambda t: high * full(t)), side_, "lace", uv=lambda t, a: (t * path.length, a / TAU * 13))
        return path

    # From an eyelet up over its edge, across the tongue, and under the other edge: all alike but for their width.
    def crossing(side, i, over):
        a, look = eyelet(i, side)
        b, _ = eyelet(i + 1, -side)
        edge_b = b + V(side * 5.5, 0, 2.2)
        mid = a.lerp(b, 0.5)
        mid = V(mid.x, mid.y, (a.z + b.z) / 2 + 9.5 + over)
        pts = [a - look * 2, a + look * 1.7 - V(side * 0.8, 0, 0), a.lerp(b, 0.25) + V(0, 0, 6.6 + over * 0.6), mid, a.lerp(b, 0.74) + V(0, 0, 6.8 + over * 0.5), edge_b + V(0, 0, 1.0), b + V(side * 1.0, 0, -2.6)]
        return pts
    for side, over in ((1, 0.0), (-1, 2.0)):
        first = None
        for i in range(EYES - 1):
            origin = (eyelet(i, 1)[0] + eyelet(i, -1)[0]) / 2
            if first is None:
                s = Shape()
                cord(s, crossing(side, i, over), 6)
                first = s.object(f"cross-{'a' if side > 0 else 'b'}", origin, left)
                wide = (eyelet(0, 1)[0] - eyelet(1, -1)[0]).x
            else:
                again(first, origin, scale=((eyelet(i, 1)[0] - eyelet(i + 1, -1)[0]).x / wide, 1, 1))
    s = Shape()
    a, look = eyelet(0, 1)
    b, look_b = eyelet(0, -1)
    cord(s, [p + V(0, -3, 0) for p in (a - look * 2.4, a + look * 0.9, V(LEFT.x, a.y - 3, a.z + 7), b + look_b * 0.9, b - look_b * 2.4)], 6)
    # The bow: two loops, two ends and the knot.
    k = V(56, 17, 108)
    top_a, top_b = eyelet(EYES - 1, 1), eyelet(EYES - 1, -1)
    cord(s, [top_a[0] - top_a[1] * 2, top_a[0] + top_a[1] * 1.6, k + V(9, 1, -2), k + V(-2, 0, 0.5)], 4)
    cord(s, [top_b[0] - top_b[1] * 2, top_b[0] + top_b[1] * 1.6, k + V(-9, 1, -2), k + V(2, 0, 0)], 4)
    loop_ = lambda x, pts: [k + V(x * p[0], p[1], p[2]) for p in pts]
    cord(s, loop_(1, [(-2, 0, 1), (10, 4, 7), (26, 11, 13), (41, 14, 9), (45, 9, -1), (36, 1, -8), (21, -4, -6), (8, -2, 0), (-1, 0, 1)]), 11, even=0.35)
    cord(s, loop_(-1, [(-2, 0, 1), (9, 5, 9), (22, 14, 17), (36, 20, 14), (42, 15, 3), (34, 5, -6), (20, -3, -5), (8, -3, 0), (-1, 0, 1)]), 11, even=0.35)
    cord(s, loop_(1, [(1, -1, 0), (8, -9, 2), (16, -21, -6), (26, -31, -19), (33, -36, -33)]), 6, loose=True)
    cord(s, loop_(-1, [(1, -1, 0), (7, -10, 1), (13, -23, -8), (18, -36, -20), (27, -44, -34)]), 6, loose=True)
    knot = line([k + V(*p) for p in ((-1.5, -5.2, -2), (-0.6, -3.6, 3.6), (0, 1, 5.2), (0.6, 4.8, 2.6), (1.4, 4.6, -2.5))])
    s.swept(knot, [0, 0.25, 0.5, 0.75, 1], oval(9, 3.4), side_, "lace", up=(1, 0, 0), uv=lambda t, a: (t * knot.length, a / TAU * 18))
    s.object("bow", LEFT, left)
    mirror(left, "right", V(-56, 0, 0))


# ---- Rubber boots ------------------------------------------------------------------------------------------

BOOT = Foot(160, [(0, 0, 0), (0.03, -13, 13), (0.12, -23, 23), (0.28, -26, 27), (0.45, -26, 29), (0.62, -31, 33), (0.76, -34, 33), (0.88, -31, 29), (0.96, -22, 18), (1, -2, -2)])


def boots():
    """A small child's rubber boots, hollow, the sole cut with grooves."""
    foot = BOOT
    root = empty("boots")
    left = empty("left", V(42, 0, 0), root)
    s = Shape()
    # Rings up the boot: back, front, half its width, height behind and before, how round it has become.
    body = table([
        (0.00, 79.0, -79.0, 1.00, 15, 17, 0.0),
        (0.10, 79.6, -79.0, 1.03, 24, 24.5, 0.0),
        (0.22, 79.0, -74.5, 1.01, 35, 33.5, 0.08),
        (0.34, 77.5, -61.0, 0.97, 46, 42.5, 0.28),
        (0.46, 76.3, -42.0, 0.95, 57, 51.5, 0.55),
        (0.58, 75.5, -26.0, 0.98, 69, 63, 0.82),
        (0.70, 75.5, -17.5, 1.05, 84, 80, 1.0),
        (0.86, 77.0, -16.0, 1.09, 108, 106, 1.0),
        (1.00, 78.0, -17.0, 1.12, 129, 131, 1.0),
    ])

    def wall(u, v, inward=0.0):
        back, front, wide, high_b, high_f, round_ = body(v)
        p, _ = foot.at(u)
        oy = p.y / 80
        a = TAU * u
        x = mix(p.x * wide, 34 * wide * math.sin(a), round_)
        y = mix(oy, math.cos(a), round_)
        half, mid = (back - front) / 2 - inward, (back + front) / 2
        w = 1 - inward / 34
        lift = 4.0 * ease(-p.y, 30, 82) * (1 - v) ** 2
        return V(x * w, mid + half * y, mix(high_f, high_b, (y + 1) / 2) + lift)

    ss = [0, 0.03, 0.065, 0.11, 0.165, 0.22, 0.28, 0.34, 0.39, 0.43, 0.462, 0.483, 0.5]
    ss += [1 - a for a in ss[-2::-1]]
    vs = [0, 0.10, 0.22, 0.32, 0.41, 0.50, 0.59, 0.69, 0.93]
    s.grid(wall, ss, vs, "rubber", shut_u=True, flip=True)
    # The cuff is a thicker band; over it and down into the leg.
    cuff = [(0.93, -0.0), (0.935, -1.4), (0.985, -1.5), (1.0, -0.9), (1.008, 0.8), (1.0, 2.2)]
    def band(u, k):
        i = min(len(cuff) - 2, int(k))
        v, d = (mix(a, b, k - i) for a, b in zip(cuff[i], cuff[i + 1]))
        p = wall(u, min(v, 1.0), d)
        return p + V(0, 0, max(0.0, v - 1) * 130)
    s.grid(band, ss, [0, 1, 2, 3, 4, 5], "rubber", shut_u=True, flip=True)
    def within(u, v):
        if v > 0.62:
            return wall(u, v, 2.4)
        p = wall(u, 0.62, 2.4)
        return V(p.x * 0.8, 30 + (p.y - 30) * 0.86, mix(24, p.z, v / 0.62))
    s.grid(within, ss, [1.0, 0.62, 0], "rubber-inside", shut_u=True, flip=True)
    s.flat([(p.x, p.y) for p in (within(u, 0) for u in ss[:-1])], 24, "rubber-inside")

    # The sole: a rim that stands out a little, and bars of tread with gaps between them, none under the arch.
    lift = lambda y: 4.0 * ease(-y, 30, 82)
    rows = [(3, 2.8, "tread"), (4.2, 0.6, "tread"), (9, -0.5, "rubber"), (15.6, -0.7, "rubber"), (17, 1.8, None)]
    sole(s, foot, ss, rows, lift)
    s.also(Shape().flat(foot.ring(ss[:-1], 2.8), 3, "tread", down=True).bent(lambda p: p + V(0, 0, lift(p.y))))
    edge = [foot.at(k / 600, 3.6)[0] for k in range(600)]

    def span(y):
        xs = [p.x for p in edge if abs(p.y - y) < 1]
        return min(xs), max(xs)
    for y0, y1 in ((76.5, 62), (57, 47), (42, 32), (2, -9), (-14, -25), (-30, -41), (-46, -57), (-62, -76.5)):
        # (Those at the heel and the toe follow the edge round.)
        ys = [mix(y0, y1, t) for t in ((0, 0.12, 0.45, 1) if y0 > 70 else (0, 0.55, 0.88, 1) if y1 < -70 else (0, 1))]
        around = [(span(y)[1], y) for y in ys] + [(span(y)[0], y) for y in reversed(ys)]
        s.also(_block(around, 0, 3.4, "tread").bent(lambda p: p + V(0, 0, lift(p.y))))
    s.shift(V(42, 0, 0)).object("boot", V(42, 0, 0), left)
    mirror(left, "right", V(-42, 0, 0))


def _block(corners, low, high, mat):
    """A bar whose top is not seen; its corners run clockwise."""
    s = Shape()
    n = len(corners)
    mid = V(sum(x for x, _ in corners) / n, sum(y for _, y in corners) / n)
    top = [s.put(V(x, y, high), V(x - mid.x, y - mid.y, 0)) for x, y in corners]
    foot = [s.put(V(x, y, low), V((x - mid.x) * 0.5, y - mid.y, -7)) for x, y in corners]
    for i in range(n):
        j = (i + 1) % n
        s.face((foot[i], foot[j], top[j], top[i]), mat, flip=True)
    s.face(foot, mat)
    return s


# ---- Slippers ----------------------------------------------------------------------------------------------

SLIPPER = Foot(270, [(0, 0, 0), (0.025, -19, 19), (0.1, -34, 34), (0.25, -41, 41), (0.45, -43, 45), (0.62, -47, 49), (0.76, -48, 48), (0.88, -43, 41), (0.96, -31, 27), (1, -3, -3)])


def slippers():
    """Cloth slippers, open at the heel, the insole a paler nap, all edges piped."""
    foot = SLIPPER
    root = empty("slippers")
    left = empty("left", V(58, 0, 0), root)
    s = Shape()
    top = 19.0
    # The upper is sewn on from here round the toe to there; its open edge is an arch over the instep.
    a, b = 0.262, 0.738
    pa, pb = (foot.at(t, 3.5)[0] for t in (a, b))
    arch = line([V(pa.x, pa.y, top), V(pa.x + 1.5, pa.y - 17, top + 17), V(34, pa.y - 44, 52), V(17, pa.y - 62, 69), V(0, pa.y - 67, 74), V(-17, pa.y - 62, 69), V(-33, pa.y - 44, 52), V(pb.x - 1.5, pb.y - 17, top + 17), V(pb.x, pb.y, top)])

    def upper(u, v, inward=0.0):
        q, out = foot.at(mix(a, b, u), 3.0 + inward)
        base = V(q.x, q.y, top - 1.5)
        t = arch(u)
        o = V(out.x, out.y, 0)
        full = math.sin(math.pi * u) ** 0.8
        t = t - V(0, 0, inward) * full - o * inward * (1 - full)
        flat = V(t.x - base.x, t.y - base.y, 0)
        rise = t.z - base.z
        c1 = base + V(0, 0, 1) * (0.62 * rise) + o * (2.5 * full)
        c2 = t - flat * 0.42 - V(0, 0, 1) * (0.05 * rise) + o * 3 * full
        p = bezier(base, c1, c2, t, v)
        crease = math.sin(math.pi * v) * full * math.exp(-(((p.y - 2) / 30) ** 2))
        return p + V(0, 0, 1) * (1.1 * math.sin(p.y * 0.21 + p.x * 0.03 + 0.7) * crease)

    us = fit(lambda t: arch(t), 14, even=0.8)
    s.grid(upper, us, [0, 0.14, 0.34, 0.6, 0.82, 1], "felt", uv=lambda u, v: (u * 330, v * 125), flip=True)
    s.grid(lambda u, v: upper(u, v, 3.2), us, [1, 0.5, 0], "felt", uv=lambda u, v: (u * 330, v * 125), flip=True)
    # The piping on the open edge, down to where it goes into the sole.
    s.swept(lambda t: arch(t) - V(0, 0, 1.2 + 3 * (1 - ease(min(t, 1 - t), 0, 0.05))), fit(arch, 16, even=0.7), oval(5.2, 5.2), ring(5), "felt", up=(0, 1, 0), uv=lambda t, k: (t * arch.length, k / TAU * 16))
    # The sole: soft, covered in the same cloth, a cord round its upper edge; the insole lies in it.
    ss = [0, 0.02, 0.045, 0.075, 0.12, 0.19, 0.27, 0.34, 0.395, 0.43, 0.458, 0.48, 0.5]
    ss += [1 - k for k in ss[-2::-1]]
    rows = [(0, 6, "outsole"), (3, 1.6, "felt"), (8, 0, "felt"), (13, 0.9, "felt"), (14.2, 2.0, "felt"), (17, 0.2, "felt"), (19.6, 2.8, "felt"), (18.6, 5.8, "insole"), (17.0, 14, None)]
    sole(s, foot, ss, rows, lambda y: 0, uv=True)
    s.also(Shape().flat(foot.ring(ss[:-1], 14), 17.0, "insole", uv=True))
    s.also(Shape().flat(foot.ring(ss[:-1], 6), 0, "outsole", down=True, uv=True))
    s.shift(V(58, 0, 0)).object("slipper", V(58, 0, 0), left)
    mirror(left, "right", V(-58, 0, 0))
