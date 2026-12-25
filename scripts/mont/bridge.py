"""The bridge of 2014 over the sand, as wide and as high as the survey has it, and the way that the visitor takes over it
and up the causeway."""
import numpy as np

from frame import BAY, GROUND, features
from shapes import lot, prism, put, right_of, turned, unit
from survey import BRIDGE_LINE, near

# By the metres left to the end of its line: its west side, where the lane for the shuttles lies between the two walks of
# oak, and its east side (metres to the right of the line); the lane's height, and how much higher the walks are.
SECTIONS = np.array([
    (17, -7.7, -3.6, 2.0, 2.9, 7.14, 0.0), (28, -7.7, -3.6, 2.0, 2.9, 7.33, 0.05), (60, -8.2, -3.6, 2.0, 3.2, 7.70, 0.07),
    (100, -8.9, -3.8, 2.1, 4.0, 8.14, 0.08), (130, -9.1, -4.0, 2.3, 5.2, 8.48, 0.12), (175, -9.8, -4.2, 2.5, 5.7, 8.97, 0.2),
    (220, -10.6, -4.5, 2.6, 5.7, 9.41, 0.26), (420, -11.2, -4.6, 2.6, 5.6, 9.41, 0.27),
])
# Where the walk over it begins, and where one is after it: up the causeway towards the gate.
BEGINS = 205
CAUSEWAY = [(-46.0, -196.0), (-52.6, -178.0), (-58.4, -158.0), (-62.6, -140.0), (-63.6, -124.0), (-60.0, -112.0)]


class Line:
    """The bridge's line, by the metres left to its end."""

    def __init__(self):
        self.places = np.array(features("lines.json")[BRIDGE_LINE])
        self.along = np.r_[0, np.cumsum(np.hypot(*np.diff(self.places, axis=0).T))]

    def at(self, left, aside=0.0):
        """The place, moved so far to the right, and the way on there."""
        def on(d):
            return np.array([np.interp(d, self.along, self.places[:, k]) for k in (0, 1)])

        d = self.along[-1] - left
        way = unit(on(min(d + 4, self.along[-1])) - on(d - 4))
        return on(d) + right_of(way) * aside, way


def section(left):
    return [np.interp(left, SECTIONS[:, 0], SECTIONS[:, k]) for k in range(1, 7)]


def bridge():
    line = Line()
    lot[0] = 0
    stations = np.arange(SECTIONS[0, 0], SECTIONS[-1, 0] + 1, 6.0)[::-1]
    strips = {"timber": [], "asphalt": [], "steel": []}
    for left in stations:
        west, lane0, lane1, east, z, walk = section(left)
        place, way = line.at(left)
        out = right_of(way)

        def row(*places):
            return [(*(place + out * x), y) for x, y in places]

        high = z + walk
        strips["timber"].append((row((west, high - 0.24), (west, high), (lane0, high), (lane0, z)),
                                 row((lane1, z), (lane1, high), (east, high), (east, high - 0.24))))
        strips["asphalt"].append((row((lane0, z), (lane1, z)),))
        strips["steel"].append((row((east, high - 0.24), (1.6, z - 0.8), (-3.2, z - 0.8), (west, high - 0.24)),))
    for kind, rows in strips.items():
        for part in range(len(rows[0])):
            many = len(rows[0][part])
            put(kind, [corner for row in rows for corner in row[part]],
                [(k * many + j, k * many + many + j, k * many + many + j + 1, k * many + j + 1)
                 for k in range(len(rows) - 1) for j in range(many - 1)])
    # Two slender legs every 12 m, of steel, down into the sand.
    for left in np.arange(34, 420, 12.0):
        z = section(left)[4]
        for aside in (-2.9, 1.3):
            (x, y), _ = line.at(left, aside)
            ground = float((GROUND if y > -298 else BAY).at(x, y))
            turned("steel", (x, y), [(0.13, ground - 1), (0.13, z - 0.8)], 8)
    # The rails outside the walks: a post every 1.5 m, wires, and a hand rail of oak.
    for a, b in zip(stations, stations[1:]):
        for side in (0, 3):
            ends = []
            for left in (a, b):
                own = section(left)
                place, _ = line.at(left, own[side] + (0.12 if side == 0 else -0.12))
                ends.append(np.array([*place, own[4] + own[5]]))
            start, end = ends
            # (One long piece, not boards laid across: so the theme is told.)
            lot[0] = 1
            beam("timber", start, end, 1.08, 0.11, 0.05)
            lot[0] = 0
            for high in (0.82, 0.56, 0.30):
                # (So thin a wire has no sides to be seen, only a height.)
                put("steel", [(*p[:2], p[2] + high + up) for p, up in ((start, 0), (end, 0), (end, 0.02), (start, 0.02))],
                    [(0, 1, 2, 3)])
            for k in range(4):
                p = start + (end - start) * (k + 0.5) / 4
                for x, y in np.array((unit((end - start)[:2]) * 0.012, right_of(unit((end - start)[:2])) * 0.035)):
                    put("steel", [(p[0] + s * x, p[1] + s * y, p[2] + up) for s, up in ((-1, 0), (1, 0), (1, 1.08), (-1, 1.08))],
                        [(0, 1, 2, 3)])
    # Where it comes to the causeway a wall bears it.
    corners = [line.at(left, aside)[0] for left, aside in ((29, -7.6), (29, 2.8), (15, 2.8), (15, -7.6))]
    prism("rubble", corners, 3.5, 6.95)


def beam(kind, start, end, high, wide, thick):
    """A straight piece between two places that need not be level."""
    out = right_of(unit((end - start)[:2])) * wide / 2
    corners = [(*(p[:2] + out * s), p[2] + high + t) for p in (start, end)
               for s, t in ((1, 0), (1, thick), (-1, thick), (-1, 0))]
    put(kind, corners, [(j, 4 + j, 4 + (j + 1) % 4, (j + 1) % 4) for j in range(4)])


def way():
    """The visitor's way: places a metre apart, on the west walk and then up the causeway."""
    line = Line()
    corners = []
    for left in np.arange(BEGINS, 19, -5.0):
        own = section(left)
        corners.append(line.at(left, (own[0] + own[1]) / 2)[0])
    corners = np.array([*corners, *CAUSEWAY])
    for _ in range(3):
        # Its corners are cut, and cut again, until it bends evenly.
        a, b = corners[:-1], corners[1:]
        cut = np.stack([a * 0.75 + b * 0.25, a * 0.25 + b * 0.75], 1).reshape(-1, 2)
        corners = np.array([corners[0], *cut[1:-1], corners[-1]])
    along = np.r_[0, np.cumsum(np.hypot(*np.diff(corners, axis=0).T))]
    steps = np.linspace(0, along[-1], round(along[-1]) + 1)
    return np.stack([np.interp(steps, along, corners[:, k]) for k in (0, 1)], 1)


def beside(places, x, y, metres):
    return near([tuple(p) for p in places], x, y, metres)
