"""Smoked tiles: a length of the eaves' edge, and what closes a ridge."""
import math

from joinery import crisp, fresh, loft
from kit import Stuff, ink, shade

clay = ink(92, 95, 98, stuff=Stuff.PAINT)
# From one round tile to the next: the garden's walls are roofed to the same measure.
PITCH = 0.24
COUNT = 4


def round_tile():
    """One round tile and its end, with three commas that chase each other."""
    m = fresh()
    r, y = 0.07, 0.075
    arch = lambda z, out: [(math.cos(t) * r * out, y + math.sin(t) * r * out, z)
                           for t in (math.pi * k / 8 for k in range(9))]
    loft(m, [arch(0.175, 0.93), arch(-0.175, 0.93)], crisp(clay, 0.0), closed=False)
    # The end: a rim, and a sunken face.
    ring = lambda q, z: [(math.cos(math.tau * k / 12) * q, y + math.sin(math.tau * k / 12) * q, z) for k in range(12)]
    loft(m, [ring(0.066, 0.158), ring(0.075, 0.162), ring(0.075, 0.178), ring(0.062, 0.18), ring(0.059, 0.171)],
         crisp(clay, 0.5), last=True)
    for i in range(3):
        rows = []
        for k in range(5):
            s = k / 4
            t = math.tau * i / 3 + 2.6 * s
            q = 0.012 + 0.036 * s ** 0.8
            wide = 0.0115 * (1 - s) ** 0.7 + 0.0008
            way = (math.cos(t), math.sin(t))
            rows.append([(way[0] * (q + w), y + way[1] * (q + w), z) for w, z in
                         ((-wide, 0.171), (0, 0.171 + 0.4 * wide + 0.002), (wide, 0.171))])
        loft(m, rows, crisp(shade(clay, 1.12), 0.3), closed=False)
    return m


def eaves_edge(size, far):
    """Four round tiles wide, to be laid end to end; the flat ones between them sag."""
    m = fresh()
    steps = 4 if far else 24
    rows = []
    for z, up in ((0.165, -0.042), (0.165, 0.0), (-0.175, 0.0)):
        rows.append([(-size[0] / 2 + size[0] * k / steps,
                      0.042 + up + (0.012 if far else 0.028 * (1 - abs(math.cos(math.pi * COUNT * k / steps)))), z)
                     for k in range(steps + 1)])
    loft(m, rows, crisp(shade(clay, 0.9), 0.5), closed=False)
    if far:
        for i in range(COUNT):
            x = (i - (COUNT - 1) / 2) * PITCH
            loft(m, [[(x - 0.07, 0.05, z), (x, 0.15, z), (x + 0.07, 0.05, z)] for z in (0.17, -0.175)], crisp(clay), closed=False)
            m.face([(x - 0.07, 0.05, 0.171), (x + 0.07, 0.05, 0.171), (x, 0.15, 0.171)], crisp(clay), (0, 0, 1))
        return m
    m.repeat(round_tile(), [((i - (COUNT - 1) / 2) * PITCH, 0, 0, 0, 0, 1, 1) for i in range(COUNT)])
    return m


def bent(points, step, by):
    """A smooth line through the points (each of any numbers), with a place at least every `step` metres and wherever it
    has turned `by`."""
    rows = []
    for i in range(len(points) - 1):
        a, b, c, d = (points[min(len(points) - 1, max(0, i + k))] for k in (-1, 0, 1, 2))
        ways = [math.atan2(t[1] - s[1], t[0] - s[0]) for s, t in ((a, c), (b, d)) if s != t]
        turned = abs(math.remainder(ways[-1] - ways[0], math.tau))
        many = max(1, round(math.hypot(c[0] - b[0], c[1] - b[1]) / step), round(turned / by))
        for k in range(many):
            t = k / many
            rows.append(tuple(0.5 * (2 * q + (r - p) * t + (2 * p - 5 * q + 4 * r - u) * t * t + (3 * q - p - 3 * r + u) * t ** 3)
                              for p, q, r, u in zip(a, b, c, d)))
    return [*rows, points[-1]]


def ridge_end(size, far):
    """Clouds, three rows of them one before the other, and water that curls over them. It hangs by its open back, into
    which the ridge's last tiles go."""
    # (x, y, how wide, how far out, how light) of the clouds, those of one side only.
    clouds = ((0, 0.24, 0.08, 0.062, 0.9), (0.086, 0.2, 0.06, 0.06, 0.86), (0.15, 0.118, 0.05, 0.058, 0.86), (0.183, 0.057, 0.0565, 0.066, 0.94),
              (0, 0.206, 0.06, 0.092, 1), (0.05, 0.176, 0.051, 0.086, 0.96), (0.048, 0.125, 0.05, 0.079, 0.88))
    clouds = [(s * x, *rest) for x, *rest in clouds for s in ((1, -1) if x else (1,))]
    # Its foot, between them.
    half = 0.183
    foot = [(-half, 0.0), (-half, 0.08), (-0.1, 0.16), (0.1, 0.16), (half, 0.08), (half, 0.0)]
    m = fresh()
    if far:
        out = [(-0.215, 0), (-0.235, 0.09), (-0.19, 0.16), (-0.145, 0.23), (-0.075, 0.262), (-0.04, 0.32)]
        out = [*out, *((-x, y) for x, y in out[::-1])]
        return loft(m, [[(x, y, 0) for x, y in out], [(x * 0.93, y * 0.97, 0.085) for x, y in out]], clay, last=True)
    loft(m, [[(x, y, z) for x, y in foot] for z in (0, 0.056)], shade(clay, 0.9), last=True)
    cloud = fresh()
    # (A pillow: a straight side, a round edge, and a face that swells a little.)
    rings = [[(r * math.cos(k / 12 * math.tau), r * math.sin(k / 12 * math.tau), z) for k in range(12)]
             for r, z in ((0.1, -0.06), (0.1, -0.024), (0.074, -0.003))]
    loft(cloud, rings, clay, last=True)

    # What lies over them, by the picture: 1562 of its dots to a metre, from the left and from above.
    place = lambda x, y: ((x - 418) / 1562, (572 - y) / 1562)
    # (It climbs evenly from the foot to the clouds, whatever it goes over.)
    crest = lambda y, wide: 0.068 + 0.24 * min(y, 0.2) + 0.38 * wide

    def water(points):
        """A round band."""
        path = bent([(*place(x, y), wide / 1562) for x, y, wide in points], 0.06, 0.52)
        rows = []
        for i, (x, y, wide) in enumerate(path):
            before, after = path[max(0, i - 1)], path[min(len(path) - 1, i + 1)]
            dx, dy = after[0] - before[0], after[1] - before[1]
            long = math.hypot(dx, dy)
            out = crest(y, wide)
            rows.append([(x + dy / long * wide * s, y - dx / long * wide * s, out - down) for s, down in ((-1, 0.046), (0, 0), (1, 0.046))])
        loft(m, rows, shade(clay, 1.3), first=True, last=True, closed=False)

    # One wave comes from the left under the curl there and up into the one in the middle; the other lies before it.
    water([(184, 424, 3), (124, 452, 27), (126, 512, 35), (200, 540, 32), (290, 508, 31), (365, 443, 32), (452, 396, 35), (500, 334, 33),
           (455, 281, 30), (404, 302, 24), (400, 348, 12)])
    water([(666, 422, 3), (714, 452, 27), (712, 512, 35), (645, 536, 31), (560, 505, 29), (480, 468, 29), (400, 470, 26), (335, 512, 18), (268, 560, 6)])
    for s in (-1, 1):
        water([(418 + s * x, y, wide) for x, y, wide in
               ((318, 402, 4), (268, 358, 18), (205, 350, 28), (150, 392, 29), (166, 444, 23), (204, 458, 10))])
    # And a low one runs along the foot.
    water([(214, 552, 8), (340, 546, 27), (480, 538, 27), (622, 556, 8)])
    # What the curls go round is a small round cloud, sunk deep between them.
    for x, y in ((438, 330), (418 - 206, 408), (418 + 206, 408)):
        x, y = place(x, y)
        clouds += [(x, y, wide, crest(y, 0.02) + out, 1) for wide, out in ((0.026, -0.016),)]
    m.repeat(cloud, [(x, y, out, 0, 0, wide / 0.1, light) for x, y, wide, out, light in clouds])
    return m


makers = {"tile-eaves": eaves_edge, "ridge-end": ridge_end}
