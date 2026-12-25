"""What the island is put together from: lists of corners and faces, one pair for each thing that is drawn its own way."""
import math
from collections import defaultdict

import numpy as np

from frame import GROUND

faces = defaultdict(lambda: ([], [], [], []))
# What tells the house that is being built from its neighbours: 0…1.
lot = [0.0]
# What is shown and hidden together, and what file it goes into (./build.py): "" stands there from the first picture on.
group = [""]


def put(kind, corners, sides, uv=None):
    """Faces of `kind`: their corners, and for each face the numbers of its own, so that they run round to the left.
    `uv`: metres along the courses of its stones and across them, for what is bent."""
    held, all_sides, lots, places = faces[f"{kind}@{group[0]}" if group[0] else kind]
    first = len(held)
    held.extend(tuple(float(k) for k in corner) for corner in corners)
    lots.extend([lot[0]] * (len(held) - first))
    places.extend([(0.0, 0.0)] * (len(held) - first) if uv is None else [tuple(map(float, q)) for q in uv])
    all_sides.extend(tuple(k + first for k in side) for side in sides)


def unit(v):
    v = np.array(v, float)
    return v / np.linalg.norm(v)


def right_of(way):
    return np.array([way[1], -way[0]])


def anticlockwise(poly):
    p = np.array(poly, float)
    q = np.roll(p, -1, 0)
    return p if (p[:, 0] * q[:, 1] - q[:, 0] * p[:, 1]).sum() > 0 else p[::-1]


def inset(poly, by):
    """The polygon with every side moved inwards."""
    p = anticlockwise(poly)
    n = len(p)
    out = []
    for k in range(n):
        before, after = unit(p[k] - p[k - 1]), unit(p[(k + 1) % n] - p[k])
        middle = -(right_of(before) + right_of(after))
        size = np.linalg.norm(middle)
        # (Two sides in one line: their common corner goes straight in.)
        out.append(p[k] + middle / max(size * size / 2, 0.2) * by)
    return out


def prism(kind, poly, low, high, top=None, spread=0.0):
    """Walls round a polygon, so much wider at their foot, and what lies on them."""
    p = anticlockwise(poly)
    n = len(p)
    foot = np.array(inset(p, -spread)) if spread else p
    put(kind, [(*q, low) for q in foot] + [(*q, high) for q in p],
        [(k, (k + 1) % n, n + (k + 1) % n, n + k) for k in range(n)])
    if top:
        put(top, [(*q, high) for q in p], [tuple(range(n))])


def block(kind, middle, along, length, wide, low, high, open_=False):
    """A squared stone, its long side `along`; `open_`: something lies on it, and hides its top."""
    c, d = np.array(middle, float), np.array(along, float)
    e = right_of(d) * wide / 2
    d = d * length / 2
    prism(kind, [c - d + e, c + d + e, c + d - e, c - d - e], low, high, None if open_ else kind)


def turned(kind, middle, profile, sides=8, turn=0.0):
    """Something round (or square, with 4 sides) about an upright line: (radius, height) from its foot up."""
    corners = [(middle[0] + r * math.cos(turn + 2 * math.pi * k / sides),
                middle[1] + r * math.sin(turn + 2 * math.pi * k / sides), z) for r, z in profile for k in range(sides)]
    put(kind, corners, [(i * sides + k, i * sides + (k + 1) % sides, (i + 1) * sides + (k + 1) % sides,
                         (i + 1) * sides + k) for i in range(len(profile) - 1) for k in range(sides)])


def head(wide, rise, steps=3):
    """The arch over an opening, from its left springing to its right: (across, up)."""
    half = wide / 2
    out = []
    for k in range(-steps, steps + 1):
        if rise <= half * 1.02:
            x = half * math.sin(k / steps * math.pi / 2)
            y = math.sqrt(max(half * half - x * x, 0)) * rise / half
        else:
            x, radius = half * k / steps, (rise * rise + half * half) / wide
            y = math.sqrt(max(radius * radius - (abs(x) + radius - half) ** 2, 0))
        out.append((x, y))
    return out


HEADS = {"round": 0.5, "pointed": 0.8, "low": 0.25}


def window(at, out, wide, high, low, shape="flat", frame="abbey", surround=0.16):
    """An opening in a wall at `at` that looks towards `out`: dark, with stones round it that stand proud (a house's
    hardly do: they are drawn without sides)."""
    p, o = np.array(at, float), np.array(out, float)
    a = -right_of(o)
    top = [(-wide / 2, 0), (wide / 2, 0)] if shape == "flat" else head(wide, wide * HEADS[shape])
    inner = [(-wide / 2, 0), *((x, high + y) for x, y in top), (wide / 2, 0)]
    outer = [(x + math.copysign(surround, x) * (abs(x) > 1e-6), y + (surround if y > 1e-6 else -surround * 0.8))
             for x, y in inner]
    n = len(inner)

    def lifted(line, by):
        return [(*(p + a * x + o * by), low + y) for x, y in line]

    put("opening", lifted(inner, 0.05), [tuple(range(n))[::-1]])
    if frame != "abbey":
        put(frame, lifted(inner, 0.07) + lifted(outer, 0.07), [(i, n + i, n + (i + 1) % n, (i + 1) % n) for i in range(n)])
        return
    rim = lifted(inner, 0.13) + lifted(outer, 0.13) + lifted(outer, -0.02) + lifted(inner, 0.05)
    put(frame, rim, [side for i in range(n) for j in [(i + 1) % n] for side in (
        (i, n + i, n + j, j), (n + i, 2 * n + i, 2 * n + j, n + j), (3 * n + i, i, j, 3 * n + j))])


def buttress(at, out, wide, proud, low, high, steps=3, kind="abbey"):
    """Stands against a wall at `at`; it draws in by a sloping ledge at each step, and ends in one."""
    p, o = np.array(at, float), np.array(out, float)
    a = right_of(o)
    side = [(0, low)]
    from_ = low
    for k in range(steps):
        deep = proud * (1 - k / steps * 0.55)
        next_ = proud * (1 - (k + 1) / steps * 0.55) if k < steps - 1 else 0
        end = low + (high - low) * ((k + 1) / steps) ** 0.8
        side += [(deep, from_), (deep, end - (deep - next_) * 1.5)]
        from_ = end
    side.append((0, high))
    n = len(side)
    put(kind, [(*(p + a * s * wide / 2 + o * d), z) for s in (1, -1) for d, z in side],
        [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1)), *((i, n + i, n + i + 1, i + 1) for i in range(n - 1))])


def crenels(kind, a, b, z, high=0.9, merlon=1.5, gap=0.7, thick=0.45):
    """Teeth along a line, or a balustrade, if they are thin."""
    a, b = np.array(a, float), np.array(b, float)
    length = np.linalg.norm(b - a)
    if length < 0.5:
        return
    way = (b - a) / length
    count = max(1, round(length / (merlon + gap)))
    for k in range(count):
        block(kind, a + way * length * (k + 0.5) / count, way, length / count - gap, thick, z, z + high)


def dressed(a, b, low, high, bay=5.0, pier=1.1, proud=1.0, steps=3, ends=True, rows=()):
    """A side of the abbey from a to b, its outside on the right: buttresses a bay apart, and rows of windows between
    them, each (wide, high, the height of its sill, its head, how many to a bay)."""
    a, b = np.array(a, float), np.array(b, float)
    length = np.linalg.norm(b - a)
    way = (b - a) / length
    out = right_of(way)
    bays = max(1, round(length / bay))
    for k in range(bays + 1):
        if proud and (ends or 0 < k < bays):
            p = a + way * length * k / bays
            buttress(p, out, pier, proud, min(low, float(GROUND.at(*(p + out * proud))) - 1), high, steps)
    for k in range(bays):
        for wide, tall, sill, shape, many in rows:
            for j in range(many):
                window(a + way * length * (k + (j + 0.5) / many) / bays, out, wide, tall, sill, shape)
