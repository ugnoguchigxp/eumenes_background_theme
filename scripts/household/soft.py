"""Cloth, wool and what is stuffed: in the living room, in the bedroom and on the line in the garden."""
import math
import random

from kit import TAU, V, Shape, curve, ease, empty, fit, line, mirror, mix, oval, ring, steps, table, turned_to
from kitchen import draped, sway


def yarn_ball():
    """A ball of wool: bundles of strands wound one across another, and a short end that has come loose."""
    random.seed(15)
    r = 40.0
    root = empty("ball")
    core = Shape().spun(curve([(0, -r + 3.2), (r * 0.7, -r * 0.63), (r - 3.2, 0), (r * 0.7, r * 0.63), (0, r - 3.2)], 8), 14, "yarn-deep")
    core.shift(V(0, 0, r)).object("core", parent=root)
    s = Shape()
    # Five turns side by side; each bundle lies a little higher or lower than the last.
    for k in range(5):
        up = (k - 2) * 4.0
        q = math.sqrt((r - 2.1) ** 2 - up * up)
        way = lambda t, q=q, up=up: V(q * math.cos(t * TAU), q * math.sin(t * TAU), up + 1.2 * math.sin(t * TAU + k))
        s.swept(way, steps(18), oval(4.2, 4.2), ring(4, math.pi / 4), "yarn", closed=True)
    places = []
    golden = math.pi * (3 - math.sqrt(5))
    count = 11
    for i in range(count):
        z = 1 - (i + 0.5) / count
        axis = V(math.sqrt(1 - z * z) * math.cos(golden * i), math.sqrt(1 - z * z) * math.sin(golden * i), z)
        k = 1 - 0.052 * random.random()
        places.append((V(0, 0, r), V(0, 0, 1).rotation_difference(axis) @ turned_to((0, 0, 1), i), (k, k, k)))
    s.many("strands", places, root)
    end = line([(30, -20, 60), (38, -26, 40), (42, -30, 16), (47, -36, 3), (60, -44, 2.2), (72, -36, 2.2), (84, -40, 2.2)])
    loose = Shape().rod(end, fit(end, 12, even=0.4), oval(4, 4), 5, "yarn")
    loose.object("end", parent=root)


def throw():
    """A thick knitted throw over the arm of a sofa, 130 mm wide. Its last row is still open: a loop on every rib.
    Its origin is the middle of the arm's top."""
    random.seed(6)
    pitch, high = 21.0, 14.0
    root = empty("throw")
    way = line([(0, -80, -410), (0, -76, -230), (0, -74, -60), (0, -66, -14), (0, -38, 6), (0, 0, high / 2 + 0.6), (0, 38, 6), (0, 66, -14), (0, 74, -60), (0, 78, -160), (0, 84, -262)])
    s = Shape()
    # A rib is a row of thick stitches, one out of another: each is wide where it opens and narrow where it is drawn through.
    stitches = 23
    swell = lambda t: abs(math.sin(math.pi * t * stitches)) ** 0.7
    ts = [k / stitches / 2 for k in range(2 * stitches + 1)]
    s.rod(way, ts, lambda t, a: (high / 2 * (0.72 + 0.34 * swell(t)) * math.cos(a), pitch / 2 * (0.86 + 0.36 * swell(t)) * math.sin(a) + 2.2 * math.sin(math.pi * t * stitches)), 6, "knit", up=(1, 0, 0), uv=lambda t, a: (t * way.length, a * 6))
    loop = line([(-6, 84, -258), (-7, 85, -270), (0, 86, -279), (7, 85, -270), (6, 84, -258)])
    s.rod(loop, fit(loop, 7), oval(4.6, 4.6), 5, "knit", up=(0, 1, 0), uv=lambda t, a: (t * 40, a * 2), ends=(False, False))
    count = 16
    spots = []
    for i in range(count):
        x = (i - (count - 1) / 2) * pitch
        spots.append((V(x, 1.6 * math.sin(i * 1.1), 0), turned_to((0, 0, 1), 0), (1, 1 + 0.02 * math.sin(i * 0.8 + 1), 1 + 0.016 * math.sin(i * 0.5) + random.uniform(-0.006, 0.006))))
    s.many("rib", spots, root)


def pillowed(size, high, corner, flat, dent):
    """The upper and the lower face of something stuffed, u and v from -1 to 1. Its corners stand out, its sides are
    drawn in; it is flat below where it lies."""
    w, d = size[0] / 2, size[1] / 2
    def at(u, v, up):
        x = u * (w - corner * (1 - v * v))
        y = v * (d - corner * (1 - u * u))
        k = (max(0.0, 1 - u * u) * max(0.0, 1 - v * v)) ** 0.42
        crease = 1 + 0.05 * math.sin(7 * math.atan2(v, u) + 1.3 * up) * (u * u + v * v)
        if up:
            z = flat + (high - flat) * k * crease - dent * math.exp(-((u * 1.9) ** 2 + (v * 1.9 - 0.1) ** 2))
        else:
            z = flat - flat * min(1.0, k * 1.35) * (2 - min(1.0, k * 1.35))
        return V(x, y, z)
    return at


def cushion():
    """A cushion in linen with piping round it and a zip along one side; someone has leaned on it."""
    root = empty("cushion")
    at = pillowed((436, 436), 150, 15, 48, 17)
    n = [-1, -0.955, -0.82, -0.58, -0.28, 0, 0.28, 0.58, 0.82, 0.955, 1]
    s = Shape()
    for up in (1, 0):
        s.grid(lambda u, v: at(u, v, up), n, n, "linen", uv=lambda u, v: (u * 216, v * 216), flip=not up)
    s.object("cover", parent=root)
    p = Shape()
    rim = [at(u, -1, 1) for u in steps(8, -1, 1)[:-1]] + [at(1, v, 1) for v in steps(8, -1, 1)[:-1]] + [at(-u, 1, 1) for u in steps(8, -1, 1)[:-1]] + [at(-1, -v, 1) for v in steps(8, -1, 1)[:-1]]
    way = line(rim, closed=True, dense=6)
    p.swept(way, fit(way, 36, even=0.7), oval(7, 7), ring(5), "linen-pipe", closed=True)
    # The zip, under the piping at the back.
    zip_ = lambda x, k: at(x, 1, 0) + V(0, mix(0.6, -3.4, k), mix(-3, -9.4, k))
    p.grid(zip_, steps(6, -0.72, 0.72), [0, 1], "linen-pipe")
    a = at(0.72, 1, 0) + V(0, -0.6, -6)
    p.sheet(lambda u, v: a + V(u * 3 + 2, 1.6 + 1.2 * v, -9 * v), [-1, 1], [0, 1], 1.4, "tin")
    p.object("piping", parent=root)


def pillow():
    """A pillow in its case: the case is open at one end, where its hem stands out, and a head has lain on it."""
    root = empty("pillow")
    at = pillowed((600, 420), 128, 13, 30, 22)
    us, vs = [-1, -0.965, -0.84, -0.6, -0.3, 0, 0.3, 0.6, 0.84, 0.965, 1], [-1, -0.95, -0.76, -0.4, 0, 0.4, 0.76, 0.95, 1]
    s = Shape()
    place = lambda u, v: (u * 300, v * 210)
    for up in (1, 0):
        s.grid(lambda u, v: at(u, v, up), us, vs, "sheet", uv=place, flip=not up)
    # The hem: two layers of cloth beyond the end of the pillow, which gape a little.
    for up in (1, -1):
        def lip(t, v, up=up):
            p = at(1, v, 1)
            gape = 9 * max(0, 1 - v * v) * ease(t, 0, 1) * (1 + 0.4 * math.sin(v * 5 + up))
            return V(p.x - 2 + 56 * t, p.y * (1 + 0.012 * t), 30 + up * (1.2 + gape) - 11 * t * t + 3 * math.sin(v * 6 + 1) * t)
        s.sheet(lip, [0, 0.42, 0.45, 1], vs, lambda t, v: 0.9 if t < 0.44 else 1.9, "sheet", uv=lambda t, v: (300 + 56 * t, v * 210))
    s.object("case", parent=root)


def duvet():
    """A quilt in its cover on a bed 1408 mm wide: it hangs over both sides, and its upper end is folded back. It is fuller
    between the seams than on them. Its origin is on the mattress, under its middle."""
    layer, half, bend, drop = 74.0, 704.0, 42.0, 190.0
    way = line([(-725, 5), (-590, layer / 2), (-375, layer / 2), (0, layer / 2), (400, layer / 2), (640, layer / 2 + 2), (712, layer * 0.72), (730, layer * 1.15), (700, layer * 1.6), (620, layer * 1.78), (470, layer * 1.66), (285, layer * 1.16)])
    long, flat = way.length, half - bend
    broad = flat + bend * math.pi / 2 + drop

    def full(u, t):
        edge = min(1.0, (1 - abs(u)) * 7) * min(1.0, t * long / 150, (1 - t) * long / 150)
        quilt = 0.3 + 0.7 * (abs(math.sin(u * math.pi * 2)) * abs(math.sin(t * math.pi * 4))) ** 0.6
        return 7 + layer * 1.07 * (max(0.0, edge) ** 0.5) * quilt

    def at(u, t):
        y, high = way(t)
        side, out = math.copysign(1, u), abs(u) * broad
        high = max(high + 3.5 * math.sin(u * 4 + t * 9) * math.sin(t * math.pi), full(u, t) / 2 + 0.6)
        turn = min(max(0.0, out - flat) / bend, math.pi / 2)
        down = max(0.0, out - flat - bend * math.pi / 2)
        # What hangs stands off in slow waves, and its hem is not quite level.
        high += ease(down, 0, drop) * (17 + 11 * math.sin(y * 0.0085 + side) + 6 * math.sin(y * 0.021 + 2 * side))
        down *= 1 + 0.07 * math.sin(y * 0.006 + 2.2 * side)
        x = min(out, flat) + (bend + high + 7 * math.sin(2 * turn)) * math.sin(turn)
        return V(side * x + 9 * math.sin(t * 13 + u), y + 16 * math.sin(u * 3.1 + 0.6) * ease(t, 0.55, 1), (bend + high + 7 * math.sin(2 * turn)) * math.cos(turn) - bend - down)
    us = [0, 0.25, 0.5, flat / broad, (flat + bend * 0.8) / broad, (flat + bend * math.pi / 2) / broad, 0.9, 0.975, 1]
    ts = [0, 0.025, 0.07, 0.15, 0.28, 0.42, 0.56, 0.66, 0.715, 0.745, 0.765, 0.79, 0.84, 0.97, 1]
    Shape().sheet(at, [*(-u for u in us[:0:-1]), *us], ts, full, "quilt", uv=lambda u, t: (u * broad, t * long)).object("duvet")


def handkerchief():
    """A handkerchief folded twice, its hems showing at one side."""
    side = 300.0
    across, layer = side / 2, 0.55
    x0, x1 = -side / 4, side / 4
    gap = 1.7
    way = [(x1 - 3, gap * 1.1), (x0 + 30, gap), (x0 + 3, gap * 1.02), (x0 + 0.5, gap * 0.75), (x0 + 0.5, gap * 0.3), (x0 + 3, 0.1), (x0 + 30, 0), (x1, 0)]
    def lay(p):
        full = 1 + 0.35 * math.exp(-(((p.x - x0) / 9) ** 2)) + 0.18 * sway(p.x * 1.4, p.y * 1.3)
        lift = 4.5 * ease(p.x + p.y, 96, 150) * ease(p.z, 0.8, gap)
        return V(p.x + sway(p.y, p.z * 9, 0.5), p.y + sway(p.x, p.z * 7, 0.5), p.z * full + lift)
    draped(line([(x, 0, z + layer) for x, z in way]), 12, across, layer, (75, 110), lay, stands=True, bands=((9.4, 17),), mats=("hanky", "hanky-band"))


def bed_sheet():
    """A sheet that falls over the edge of a bed, with one of its corners. The hem is of two layers and stiffer.
    Its origin is the edge of the mattress."""
    tip, half = -90.0, 470.0
    deep = lambda x: mix(330, 214, min(1, (tip - x) / (half + tip)) ** 0.94) if x < tip else mix(330, 150, min(1, (x - tip) / (half - tip)) ** 0.9)
    lies = 70.0
    hem = 27.0
    def at(x, v):
        # v: 0 on the mattress, 1 over its edge, 2 where the hem begins, 3 at its end.
        d = deep(x)
        if v <= 1:
            a = max(0.0, (v - 0.55) / 0.45) * math.pi / 2
            y = lies * (1 - v / 0.55) if v < 0.55 else -14 * math.sin(a)
            z = 0 if v < 0.55 else -14 * (1 - math.cos(a))
            return V(x, y, z + 0.6)
        fall = 14 + (d - hem - 14) * (v - 1) if v <= 2 else d - hem + hem * (v - 2)
        k = ease(fall, 0, 300)
        fold = 30 * k * math.sin(x * 0.0165 + 0.4) + 13 * k * math.sin(x * 0.041 + 1.7) + 4 * math.sin(x * 0.03 + fall * 0.024) * k
        swing = 18 * k * math.sin(x * 0.0165 + 1.9)
        return V(x + swing - (x - tip) * 0.10 * k, -14 - max(-8.0, fold + 16 * k), -fall)
    xs = [-half, -400, -330, -270, -210, -155, -120, tip, -55, -10, 45, 100, 155, 210, 270, 335, 405, half]
    vs = [0, 0.55, 0.78, 1, 1.35, 1.7, 1.99, 2.02, 2.5, 3]
    s = Shape().sheet(at, xs, vs, lambda x, v: 0.8 if v < 2 else 1.9, "sheet", uv=lambda x, v: (x, v * 110))
    s.object("sheet")


def towel():
    """A white towel over a pole 28 mm thick; two pegs will hold it where it lies close. Its origin is the pole's axis."""
    wide, r = 340.0, 15.6
    front, back = 390.0, 330.0
    way = line([(0, -r - 2, -front), (0, -r - 1.5, -front * 0.6), (0, -r - 0.4, -front * 0.2), (0, -r, 0), (0, -r * 0.71, r * 0.71), (0, 0, r), (0, r * 0.71, r * 0.71), (0, r, 0), (0, r + 0.6, -back * 0.25), (0, r + 2, -back * 0.65), (0, r + 3, -back)])
    long = way.length
    def at(x, t):
        p = way(t)
        side = -1 if p.y < 0 else 1
        down = ease(-p.z, 10, 330)
        near = min(abs(abs(x) - 130), 60) / 60
        fold = (13 * math.sin(x * 0.036 + side) + 6 * math.sin(x * 0.083 + 2 * side)) * down
        slack = 3.5 * near * (1 - ease(-p.z, -16, 30)) if p.z > -30 else 0
        return V(x * (1 - 0.045 * down) - p.z * 0.03 * side, p.y + side * max(-5.0, fold + 5 * down), p.z + slack + 5 * math.sin(x * 0.02 + side) * down)
    ts = sorted({0, 13 / long, 15 / long, 46 / long, 62 / long, 0.2, 0.32, 0.43, 0.487, 0.51, 0.535, 0.558, 0.58, 0.66, 0.78, 0.9, 1 - 15 / long, 1})
    woven = lambda x, t: "sheet" if 46 / long < t < 62 / long else "towel"
    thick = lambda x, t: 4.4 if min(t, 1 - t) * long < 14 else 2.0 if 46.1 / long < t < 61.9 / long else 3.2
    s = Shape().sheet(at, [-wide / 2, -152, -112, -72, -30, 12, 54, 96, 134, wide / 2], ts, thick, woven, uv=lambda x, t: (x, t * long))
    s.object("towel")


def shirt():
    """A shirt hung over the back of a chair that is 420 mm wide, its front to -y; origin: the middle of the rail's top."""
    root = empty("shirt")
    s = Shape()
    front, back = 545.0, 575.0
    # Across the rail, seen from the side: front hem, up, over, down to the hem at the back.
    way = line([(0, -26, -front), (0, -24, -front * 0.6), (0, -21, -120), (0, -17, -30), (0, -12, -9), (0, -7, 0.8), (0, 0, 3.2), (0, 7, 0.8), (0, 12, -9), (0, 17, -30), (0, 21, -140), (0, 24, -back * 0.6), (0, 26, -back)])
    long = way.length
    def cloth(u, t):
        p = way(t)
        side = -1 if p.y < 0 else 1
        down = ease(-p.z, 20, 520)
        slope = 30 * ease(abs(u), 0.89, 1) * (1 - 0.6 * down)
        w = mix(243, 266, down)
        fold = (12 * math.sin(u * 9 + side * 0.8 + p.z * 0.004) + 6 * math.sin(u * 19 + side)) * down * (0.35 if abs(u) < 0.08 and side < 0 else 1)
        tail = 34 * (abs(u) ** 2.4) * ease(-p.z, 380, 545)
        return V(u * w + 5 * math.sin(p.z * 0.02 + u * 4) * down, p.y + side * max(-6.0, fold + 5 * down), p.z - slope + tail)
    us = [-1, -0.89, -0.66, -0.44, -0.24, -0.075, 0.075, 0.24, 0.44, 0.66, 0.89, 1]
    ts = [0, 0.012, 0.12, 0.24, 0.36, 0.45, 0.4707, 0.4804, 0.4869, 0.4933, 0.503, 0.524, 0.64, 0.8, 1]
    s.sheet(cloth, us, ts, 0.9, "shirt", uv=lambda u, t: (u * 250, t * long))
    # The band that the buttons are on.
    out = lambda x, t, k: cloth(x / 245, t) + V(0, -k, 0)
    s.sheet(lambda x, t: out(x, t, 1.5), [-16, 0, 16], [0.002, 0.12, 0.24, 0.36, 0.44], 1.2, "shirt", uv=lambda x, t: (x, t * long))
    # A pocket on the breast.
    s.sheet(lambda x, t: out(x, t, 1.4), [76, 120, 164], [0.288, 0.3, 0.36, 0.39], 1.2, "shirt", uv=lambda x, t: (x, t * long))
    # The collar stands up round the neck and falls over itself; its points are at the front.
    def collar(a, v):
        # a: from one point round the back to the other.
        turn = -math.pi / 2 + 0.17 + a * (TAU - 0.34)
        x, y = 66 * math.cos(turn), 27 * math.sin(turn)
        front_ = ease(abs(2 * a - 1), 0.66, 1)
        if v <= 1:
            return V(x, y, -8 * front_ + 30 * v)
        fall = v - 1
        n = V(math.cos(turn) * 0.8, math.sin(turn), 0).normalized()
        reach = mix(38, 58, front_)
        return V(x, y, 30 - 8 * front_) + n * (3 + 15 * fall) + V((18 if x > 0 else -18) * front_ * fall, -9 * front_ * fall, 2.5 * math.sin(math.pi * min(1, fall * 3)) - reach * fall)
    s.sheet(collar, [0, 0.03, 0.1, 0.2, 0.34, 0.5, 0.66, 0.8, 0.9, 0.97, 1], [0, 1, 1.12, 2], 1.3, "shirt", uv=lambda a, v: (a * 400, v * 36))
    s.object("body", parent=root)
    # One sleeve, open at the cuff; the other is the same, turned left for right.
    right = empty("right", V(), root)
    arm = Shape()
    path = line([(229, 0, -7), (246, 0, -50), (255, -3, -150), (261, -9, -280), (267, -15, -410), (270, -19, -520)])
    broad = table([(0, 22), (0.03, 40), (0.09, 74), (0.2, 100), (0.4, 106), (0.7, 96), (0.86, 88), (0.875, 74), (1, 74)])
    flat = table([(0, 24), (0.04, 42), (0.12, 56), (0.5, 50), (0.86, 42), (0.875, 28), (1, 30)])
    crease = lambda t, a: 1 + 0.10 * math.sin(3 * a + t * 17) * math.sin(math.pi * min(1, t * 1.1))
    tube = lambda t, a: (broad(t) / 2 * math.cos(a) * crease(t, a), flat(t) / 2 * math.sin(a) * crease(t, a))
    arm.rod(path, [0, 0.03, 0.09, 0.2, 0.34, 0.48, 0.62, 0.76, 0.86, 0.878, 1], tube, 10, "shirt", up=(0, 1, 0), uv=lambda t, a: (a * 40, t * path.length), ends=(True, False))
    arm.object("sleeve", parent=right)
    mirror(right, "left", V())
    b = Shape().spun(curve([(5.6, 0), (5.8, 1.2), (4.6, 2), (3.4, 1.4), (0, 1.2)], 5), 12, "button")
    spots = []
    for t in (0.06, 0.135, 0.21, 0.285, 0.36, 0.425):
        p = out(0, t, 2.1)
        d = out(0, t + 0.01, 2.1) - out(0, t - 0.01, 2.1)
        spots.append((p, V(0, 0, 1).rotation_difference(V(0, -d.z, d.y).normalized())))
    b.many("button", spots, root)
