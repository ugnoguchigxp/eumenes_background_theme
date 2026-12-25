"""The street from the outer gate up to the abbey: its middle, how wide it is between the houses, its floor with its steps.
The map has only a line; the walls, as the survey has them, say where one goes between them."""

import numpy as np

from floors import UNDER
from roofs import within
from shapes import inset, lot, put, right_of

EAVES = 0.32
# From the causeway through the outer gate and the second one, under the king's gate, along the street, up to where the
# great stairs begin.
LINE = [(-60.0, -112.0), (-52.0, -111.0), (-46.0, -110.6), (-40.5, -109.6), (-37.4, -106.5), (-35.5, -103.0), (-32.0, -100.4), (-27.0, -98.8),
        (-20.4, -98.4), (-12.0, -101.6), (-4.0, -103.7), (1.6, -103.3), (5.6, -101.7), (9.6, -100.0), (14.0, -97.7), (18.6, -96.8),
        (25.0, -95.6), (31.1, -94.2), (36.0, -92.7), (41.5, -90.8), (45.6, -88.4), (48.6, -84.6), (51.6, -79.4), (56.5, -70.3),
        (61.4, -61.2), (64.9, -53.0), (68.5, -43.8), (72.0, -34.4), (73.4, -29.0), (73.9, -23.8), (73.5, -16.3), (72.75, -3.0),
        (72.2, 9.9), (70.65, 16.0), (68.4, 24.8), (63.6, 34.0), (57.5, 47.1), (52.6, 54.0), (45.0, 61.9), (39.0, 69.6), (33.8, 76.6),
        (30.0, 77.2), (24.0, 75.8), (17.0, 74.4), (12.2, 73.0), (11.1, 69.0), (10.6, 62.0), (10.1, 54.3), (9.7, 48.6), (9.0, 46.0)]
# From the ramparts down to it again, inside the king's gate: along the wall.
DOWN = [(38.0, -97.1, 15.0), (36.4, -95.9, 15.0), (35.4, -95.5, 14.6), (26.9, -98.9, 9.1), (24.6, -97.4, 8.2)]
# The houses that stand over it, by their numbers in the table: the king's gate, and one that joins both its sides.
OVER = (43, 30)
STEP = 0.5
# A rise to a metre from which on there are steps, and how high one is.
STEEP, RISER = 0.19, 0.16
# How wide its floor is to a side at most, and how much of what the walls leave one goes by.
WIDEST = 3.6


def drawn(places, step=STEP, rounds=3):
    """The line with its corners cut round, in places evenly apart."""
    p = np.array(places, float)
    for _ in range(rounds):
        a, b = p[:-1], p[1:]
        cut = np.stack([a * 0.75 + b * 0.25, a * 0.25 + b * 0.75], 1).reshape(-1, p.shape[1])
        p = np.array([p[0], *cut[1:-1], p[-1]])
    along = np.r_[0, np.cumsum(np.hypot(*np.diff(p[:, :2], axis=0).T))]
    at = np.linspace(0, along[-1], round(along[-1] / step) + 1)
    return np.stack([np.interp(at, along, p[:, k]) for k in range(p.shape[1])], 1)


def ways(p):
    d = np.gradient(p[:, :2], axis=0)
    return d / np.linalg.norm(d, axis=1)[:, None]


def smooth(values, metres):
    n = max(1, round(metres / STEP / 2))
    kernel = np.hanning(2 * n + 3)[1:-1]
    return np.convolve(np.pad(np.asarray(values, float), n, "edge"), kernel / kernel.sum(), "valid")


def clear(p, out, sides, most):
    """From each place how far one can go along `out` until one comes to one of the sides."""
    a, b = sides[:, 0], sides[:, 1]
    found = np.full(len(p), most)
    for k, (q, d) in enumerate(zip(p[:, :2], out)):
        e, f = b - a, a - q
        under = d[0] * e[:, 1] - d[1] * e[:, 0]
        under = np.where(np.abs(under) < 1e-9, 1e-9, under)
        far = (f[:, 0] * e[:, 1] - f[:, 1] * e[:, 0]) / under
        on = (f[:, 0] * d[1] - f[:, 1] * d[0]) / under
        hit = far[(on >= 0) & (on <= 1) & (far > 0)]
        found[k] = min(most, hit.min(initial=most))
    return found


class Street:
    """Of each place: `at`, the way on, how wide the floor is to the left and to the right, and its height."""

    def __init__(self, known):
        sides = []
        for k, own in enumerate(known["houses"]):
            if k in OVER:
                continue
            for part in own["parts"]:
                poly = np.array(inset(part["poly"], EAVES))
                sides += [(a, b) for a, b in zip(poly, np.roll(poly, -1, 0))]
        for name in ("fore", "gate", "south"):
            for a, b in zip(known["walls"][name], known["walls"][name][1:]):
                out = right_of(np.subtract(b[:2], a[:2]) / max(np.hypot(*np.subtract(b[:2], a[:2])), 1e-6))
                sides.append((np.array(a[:2]) - out * a[3], np.array(b[:2]) - out * b[3]))
        for name in ("arcade", "king"):
            poly = np.array(inset(known["towers"][name]["poly"], -EAVES))
            sides += [(a, b) for a, b in zip(poly, np.roll(poly, -1, 0))]
        middle = drawn(LINE)
        for own in known["floors"]:
            # (Terraces that stand higher than the ground beside them; what the survey saw over the street itself is none.)
            if within(own["poly"], *middle[:, :2].T).any():
                continue
            poly = np.array(own["poly"], float)
            over = poly @ own["plane"][:2] + own["plane"][2] - UNDER.at(*poly.T) > 0.5
            q = np.roll(poly, -1, 0)
            sides += [(a, b) for a, b, both in zip(poly, q, over & np.roll(over, -1)) if both]
        # (The stairs down from the ramparts stand on it.)
        sides += [(np.array(a[:2]) - (0.35, -0.85), np.array(b[:2]) - (0.35, -0.85)) for a, b in zip(DOWN[1:], DOWN[2:-1])]
        sides = np.array(sides, float)
        p = drawn(LINE)
        for _ in range(3):
            # One goes in the middle, where walls stand so near that there is one.
            d = ways(p)
            left = np.stack([-d[:, 1], d[:, 0]], 1)
            a, b = clear(p, left, sides, 3.4), clear(p, -left, sides, 3.4)
            aside = np.where((a < 2.4) | (b < 2.4), np.clip((a - b) / 2, -0.6, 0.6), 0)
            p = drawn(p + left * smooth(aside, 5)[:, None], rounds=0)
        self.at = p
        self.way = ways(p)
        self.left = np.stack([-self.way[:, 1], self.way[:, 0]], 1)
        self.free = [clear(p, side, sides, 6.0) for side in (self.left, -self.left)]
        self.along = np.arange(len(p)) * STEP
        across = np.linspace(-0.6, 0.6, 5)
        raw = np.median([UNDER.at(*(p + self.left * k).T) for k in across], 0)
        self.high = smooth(np.median(np.lib.stride_tricks.sliding_window_view(np.pad(raw, 3, "edge"), 7), 1), 4)
        # The flights: where it is steep its floor goes up in steps, else evenly.
        grade = smooth(np.abs(np.gradient(self.high, STEP)), 3)
        self.steps = grade > STEEP
        self.wide = [smooth(np.minimum(free + 0.3, WIDEST), 1) for free in self.free]

    def near(self, x, y):
        """The place on it nearest to another."""
        return int(np.hypot(self.at[:, 0] - x, self.at[:, 1] - y).argmin())


def rows(street, k, z, low=None):
    """The floor's edge to edge at one place."""
    p, left = street.at[k], street.left[k]
    a, b = street.wide[0][k], street.wide[1][k]
    return [(*(p + left * a), z if low is None else low), (*(p - left * b), z if low is None else low)]


def pave(street, first, last):
    """The floor from one place to another: a ramp of setts, and flights of broad steps."""
    lot[0] = 0.5
    k = first
    while k < last:
        end = k
        while end < last and street.steps[end] == street.steps[k]:
            end += 1
        if not street.steps[k]:
            corners = [c for j in range(k, end + 1) for c in rows(street, j, street.high[j])]
            put("setts", corners, [(2 * j, 2 * j + 1, 2 * j + 3, 2 * j + 2) for j in range(end - k)])
        else:
            flight(street, k, end)
        k = max(end, k + 1)


def flight(street, k, end):
    """Steps, each level, as many as the rise asks for."""
    rise = street.high[end] - street.high[k]
    many = max(1, round(abs(rise) / RISER))
    # (Where each of them begins, by its height.)
    way = np.sign(rise) or 1
    heights = np.maximum.accumulate(way * street.high[k:end + 1])
    starts = np.interp(way * street.high[k] + np.arange(many + 1) * abs(rise) / many, heights, np.arange(k, end + 1))

    def edge(at, z):
        j = min(int(at), end - 1)
        t = at - j
        a, b = np.array(rows(street, j, z)), np.array(rows(street, j + 1, z))
        return [tuple(c) for c in a * (1 - t) + b * t]

    for i in range(many):
        low = street.high[k] + rise * i / many
        high = low + rise / many
        tread = high if way > 0 else low
        put("paved", edge(starts[i], tread) + edge(starts[i + 1], tread), [(0, 1, 3, 2)])
        at = starts[i] if way > 0 else starts[i + 1]
        put("paved", edge(at, min(low, high) - 0.02) + edge(at, max(low, high)), [(0, 1, 3, 2)])


def laid(street, first, last):
    """For places x, y: how near they lie to the street's floor, and its height there: 1 on it and a metre beside it, since the ground's
    net (./land.py) is no finer than that, 0 two strides beside it."""
    cell, half = 0.5, 150
    side = int(2 * half / cell) + 1
    best = np.full((side, side), 9.0)
    high = np.zeros((side, side))
    span = np.arange(-14, 15)
    for k in range(first, last + 1):
        x, y = street.at[k]
        i, j = round((x + half) / cell), round((y + half) / cell)
        gi, gj = np.meshgrid(i + span, j + span)
        px, py = gi * cell - half - x, gj * cell - half - y
        on, off = px * street.way[k][0] + py * street.way[k][1], px * street.left[k][0] + py * street.left[k][1]
        beyond = np.maximum(np.where(off > 0, off - street.wide[0][k], -off - street.wide[1][k]), np.abs(on) - 0.4)
        nearer = beyond < best[gj, gi]
        best[gj, gi] = np.where(nearer, beyond, best[gj, gi])
        high[gj, gi] = np.where(nearer, street.high[k], high[gj, gi])

    def at(x, y):
        i = np.clip(np.round((np.asarray(x) + half) / cell).astype(int), 0, side - 1)
        j = np.clip(np.round((np.asarray(y) + half) / cell).astype(int), 0, side - 1)
        return np.clip(1 - (best[j, i] - 1) / 1.4, 0, 1), high[j, i]
    return at
