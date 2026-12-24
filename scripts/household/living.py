"""What lies on the low table: the remote control, the box of tissues and the coaster."""
import math
import random

from kit import TAU, V, Shape, circle, cornered, ease, empty, mix, set_so, steps, table, turned_to


def remote():
    """A remote control of two shells with rubber buttons; what is printed on them are signs that no one can read."""
    wide, long, top = 46.0, 180.0, 17.0
    root = empty("remote")
    s = Shape()
    body = cornered(wide, long, 8, 3)
    s.walled(body, [(6.5, 0, -90, "shell-low"), (2.6, 1.0, -58, "shell-low"), (0.5, 4.4, -14, "shell-low"), (0, 8.2, 0, None)])
    s.walled(body, [(0, 8.2, -30, "well"), (0.8, 8.7, 0, "well"), (0, 9.2, 30, None)])
    s.walled(body, [(0, 9.2, 0, "shell"), (0, 14.0, 6, "shell"), (0.8, 16.2, 42, "shell"), (2.8, top, 90, None)])
    s.flat(body(6.5)[0], 0, "shell-low", down=True)
    s.flat(body(2.8)[0], top, "shell")
    s.object("body", parent=root)

    def button(w, d, r, corner, crown):
        b = Shape()
        out = cornered(w, d, r, corner)
        b.flat(out(-0.6)[0], top + 0.1, "well")
        b.walled(out, [(0, top, 0, "key-rubber"), (0.1, top + 1.0, 12, "key-rubber"), (1.0, top + crown, 70, None)])
        b.flat(out(1.0)[0], top + crown, "key-rubber")
        return b
    columns = (-13, 0, 13)
    keys = [V(x, y) for y in (57, 45.5, 34, 22.5) for x in columns] + [V(x, y) for y in (-27, -38.5) for x in columns] + [V(13, 73), V(0, -57), V(0, -70)]
    button(10.4, 7.4, 3.4, 2, 1.6).many("button", [(p,) for p in keys], root)
    big = Shape()
    for (x, y), size in (((0, -3), (33, 25, 9, 3)), ((-13, 73), (10.8, 10.8, 5.3, 2)), ((-13, -63.5), (9.6, 21, 4.4, 2)), ((13, -63.5), (9.6, 21, 4.4, 2))):
        big.also(button(*size, 1.7).shift(V(x, y)))

    # The signs, a tenth of a millimetre above the buttons.
    marks = [
        [[(-1.6, -1.2), (1.6, 0), (-1.6, 1.2)]],
        [[(-1.6, -1.1), (-0.5, -1.1), (-0.5, 1.1), (-1.6, 1.1)], [(0.5, -1.1), (1.6, -1.1), (1.6, 1.1), (0.5, 1.1)]],
        [[(-1.7, -0.35), (1.7, -0.35), (1.7, 0.35), (-1.7, 0.35)]],
        [[(-1.5, -1.1), (1.5, -1.1), (0, 1.3)]],
        [[(-1.7, 0.4), (0.6, 0.4), (0.6, 1.1), (-1.7, 1.1)], [(-0.6, -1.1), (1.7, -1.1), (1.7, -0.4), (-0.6, -0.4)]],
        [[(-0.9, -0.9), (0.9, -0.9), (0.9, 0.9), (-0.9, 0.9)]],
        [[(1.6, 1.2), (-1.6, 0), (1.6, -1.2)]],
    ]
    signs = [(p, marks[(i * 3 + i // 7) % len(marks)], 1.0, 1.6) for i, p in enumerate(keys)]
    signs += [(V(-13, 73), marks[2], 1.0, 1.7), (V(-13, -56.5), marks[3], 1.1, 1.7), (V(13, -56.5), marks[3], 1.1, 1.7), (V(-13, -70.5), marks[2], 1.0, 1.7), (V(13, -70.5), marks[2], 1.0, 1.7), (V(-11.5, -3), marks[6], 1.0, 1.7), (V(11.5, -3), marks[0], 1.0, 1.7), (V(0, 82), marks[5], 0.7, 0.0)]
    for at, shapes, size, crown in signs:
        for poly in shapes:
            big.flat([(at.x + x * size, at.y + y * size) for x, y in poly], top + crown + 0.1, "print")
    big.object("large", parent=root)


def tissues():
    """A box covered in cloth, a film with a slit across its mouth, and the first tissue half out."""
    wide, deep, high = 230.0, 118.0, 84.0
    mouth_w, mouth_d = 132.0, 36.0
    root = empty("tissue-box")
    s = Shape()
    box = cornered(wide, deep, 5, 2)
    s.walled(box, [(2.4, 0, -80, "box-cloth"), (0, 2.4, 0, "box-cloth"), (0, high - 3.4, 0, "box-cloth"), (1.1, high - 1.1, 45, "box-cloth"), (4, high, 90, None)], cloth=True)
    s.flat(box(2.4)[0], 0, "box-cloth", down=True, uv=True)
    mouth = cornered(mouth_w, mouth_d, mouth_d / 2 - 0.1, 3)
    s.flat(box(4)[0], high, "box-cloth", [mouth(-2.2)[0]], uv=True)
    s.walled(mouth, [(-2.2, high, 90, "box-cloth"), (-0.7, high - 0.7, 135, "box-cloth"), (0, high - 2.4, 180, "box-cloth"), (0, high - 24, 180, None)], cloth=True)
    s.flat(mouth(0)[0], high - 24, "tissue")
    s.object("box", parent=root)

    f = Shape()
    level = high - 5.4
    def film(side):
        # From the edge of the mouth to the slit, which the tissue holds open.
        def at(t, k):
            x = t * mouth_w / 2 * 0.998
            edge = mouth_d / 2 * math.sqrt(max(0.0, 1 - max(0.0, (abs(x) - (mouth_w - mouth_d) / 2) / (mouth_d / 2)) ** 2))
            slit = 7.0 * max(0.0, 1 - (x / 46) ** 2) ** 0.8
            y = mix(edge, min(edge, slit + 0.2), k)
            rise = 5.0 * k**2 * max(0.0, 1 - (x / 50) ** 2)
            return V(x, side * y, level + rise + 0.8 * math.sin(x * 0.21 + side) * k * (1 - k) * 4)
        return at
    for side in (1, -1):
        f.grid(film(side), [-1, -0.93, -0.78, -0.5, 0, 0.5, 0.78, 0.93, 1], [0, 0.55, 1], "film", flip=side > 0)
    f.object("film", parent=root)

    p = Shape()
    def sheet(u, v):
        # Gathered where it comes through the slit; above it the paper opens into soft folds and one side falls over.
        open_ = ease(v, 0.05, 0.75)
        x = u * mix(30, 56, open_) * (1 - 0.10 * v * v)
        fold = math.sin(u * 5.6 + 0.5) * mix(3.4, 8.5, open_) + math.sin(u * 11.5 + 1.2) * mix(2.2, 3.0, open_)
        peak = 74 * (1 - 0.22 * u * u - 0.12 * math.sin(u * 4.1 + 0.7) - 0.05 * math.cos(u * 9))
        z = level - 14 + (peak + 14) * math.sin(min(1.0, v) * 1.42) / math.sin(1.42)
        fall = ease(v, 0.55, 1.0) * (15 + 9 * math.sin(u * 2.6 + 0.4))
        return V(x + 3 * math.sin(v * 5 + u * 3) * open_, fold * (1 - 0.35 * v) - fall, z - 0.34 * fall)
    p.grid(sheet, steps(15, -1, 1), [0, 0.22, 0.42, 0.62, 0.78, 0.9, 1], "tissue")
    set_so(p.object("tissue", V(0, 0, level), root))


def coaster():
    """A coaster of plaited straw, sewn into a flat spiral; its end is tucked in at the edge."""
    random.seed(16)
    pitch, step, inner, outer = 9.4, 6.4, 5.2, 45.2
    root = empty("coaster")
    # One crossing of the plait: a strand from either side comes up at the edge, goes over and dives in the middle.
    s = Shape()
    half, w, h, yaw = 6.5, 2.85, 2.3, math.radians(34)
    width = table([(-1, 0), (-0.8, 0.62), (-0.4, 0.96), (0.15, 1), (0.7, 0.7), (1, 0)])
    for side in (1, -1):
        def strand(t, a, side=side):
            k = width(t)
            x, y = t * half, w * k * math.cos(a)
            up = math.copysign(abs(math.sin(a)) ** 0.8, math.sin(a))
            z = h * k**0.6 * up + 1.1 * (1 - (t + 0.1) ** 2) - 0.5 * math.cos(a) * k
            return V(x * math.cos(yaw) + y * math.sin(yaw) - (step / 2 if side < 0 else 0), side * (2.35 - x * math.sin(yaw) + y * math.cos(yaw)), z)
        s.grid(strand, [-1, -0.8, -0.4, 0.15, 0.7, 1], [0, 0.7, math.pi / 2, math.pi - 0.7, math.pi, math.pi * 1.5, TAU], "straw", uv=lambda t, a: (t * half, w * a), shut_v=True, flip=side > 0)
    places, r, a = [], inner, 0.4
    while r < outer:
        places.append((r, a))
        a += step / r
        r += pitch * (step / r) / TAU
    count = len(places)
    spots = [(V(-0.6, 0.4, 0), turned_to((0, 0, 1), 1.1), (0.85, 0.8, 1))]
    for i, (r, a) in enumerate(places):
        last = ease(i, count - 5, count - 1)
        size = (1 + random.uniform(-0.06, 0.06)) * mix(1, 0.6, last)
        r -= 3.6 * last
        turn = turned_to((0, 0, 1), a + math.pi / 2 - 0.12 * last + random.uniform(-0.05, 0.05)) @ turned_to((1, 0, 0), random.uniform(-0.05, 0.05))
        spots.append((V(r * math.cos(a), r * math.sin(a), 0), turn, (mix(1, 0.8, last), size, size)))
    low = min((at + turn @ V(*(c * k for c, k in zip(p, size)))).z for at, turn, size in spots for p in s.v)
    s.many("plait", [(at - V(0, 0, low), turn, size) for at, turn, size in spots], root)
    # What is seen between the strands.
    under = Shape()
    disc = circle(41, 18)
    under.flat(disc, 2.2, "straw-dark")
    under.flat(disc, 1.0, "straw-dark", down=True)
    under.object("ground", parent=root)
