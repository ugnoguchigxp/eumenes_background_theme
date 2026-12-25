"""The island's own frame: metres east (x) and north (y) of Lambert-93 (367800, 6846800), heights as the survey has them
(IGN69). What ./sources.ts fetched, and Corroyer's plan of 1877 laid on it."""
import json
import math
from pathlib import Path

import numpy as np

SOURCES = Path(__file__).parents[2] / "verification-reports/mont/sources"
E0, N0 = 367800.0, 6846800.0


def lambert(lon, lat):
    """Degrees (RGF93) to metres in the frame."""
    n, c, xs, ys = 0.7256077650532670, 11754255.426096, 700000.0, 12655612.049876
    e, middle = 0.0818191910428158, math.radians(3)
    p = math.radians(lat)
    up = math.log(math.tan(math.pi / 4 + p / 2) * ((1 - e * math.sin(p)) / (1 + e * math.sin(p))) ** (e / 2))
    r, g = c * math.exp(-n * up), n * (math.radians(lon) - middle)
    return xs + r * math.sin(g) - E0, ys - r * math.cos(g) - N0


class Heights:
    """A square of heights: its west and north sides, and metres to a cell."""

    def __init__(self, name, west, north, cell):
        cells = np.fromfile(SOURCES / name, "<f4")
        side = math.isqrt(len(cells))
        self.cells = cells.reshape(side, side).astype(float)
        self.west, self.north, self.cell = west, north, cell

    def at(self, x, y):
        """The height at x, y, between the cells."""
        side = len(self.cells)
        c = np.clip((np.asarray(x, float) - self.west) / self.cell - 0.5, 0, side - 1.001)
        r = np.clip((self.north - np.asarray(y, float)) / self.cell - 0.5, 0, side - 1.001)
        i, j = np.floor(c).astype(int), np.floor(r).astype(int)
        u, v, m = c - i, r - j, self.cells
        return (m[j, i] * (1 - u) + m[j, i + 1] * u) * (1 - v) + (m[j + 1, i] * (1 - u) + m[j + 1, i + 1] * u) * v

    def window(self, x0, x1, y0, y1):
        """The cells of a part of it, with the places of their middles."""
        c = slice(round((x0 - self.west) / self.cell), round((x1 - self.west) / self.cell))
        r = slice(round((self.north - y1) / self.cell), round((self.north - y0) / self.cell))
        side = len(self.cells)
        x = self.west + (np.arange(side)[c] + 0.5) * self.cell
        y = self.north - (np.arange(side)[r] + 0.5) * self.cell
        return (*np.meshgrid(x, y), self.cells[r, c])


# What stands there and the ground under it; the bridge's south; the ground of the bay.
SURFACE = Heights("surface.bil", -300, 300, 0.5)
GROUND = Heights("ground.bil", -300, 300, 0.5)
BRIDGE = Heights("bridge.bil", -100, -300, 0.5)
BAY = Heights("bay.bil", -1500, 1500, 3)


def things(name):
    """The map's things: of each what is said of it, and its places in the frame."""
    for one in json.loads((SOURCES / name).read_text())["features"]:
        at = one["geometry"]["coordinates"]
        while not isinstance(at[0][0], (int, float)):
            at = at[0]
        yield one["properties"], [lambert(*place[:2]) for place in at]


def features(name):
    """The same by their numbers (`cleabs`)."""
    return {said["cleabs"]: places for said, places in things(name)}


# Corroyer's fig. 17 (the abbey at the height of the church) on the survey: corners of the outer walls, first as pixels
# of the cut and turned scan, then where they stand.
CORNERS = [
    ((2150, 812), (-2.86, 52.34)), ((2110, 1015), (-1.71, 39.51)), ((868, 1180), (-69.94, 11.14)),
    ((893, 1512), (-65.34, -7.27)), ((1290, 1690), (-39.82, -11.61)), ((1490, 1680), (-29.01, -9.35)),
    ((683, 1640), (-75.35, -17.58)), ((885, 1505), (-64.13, -8.21)),
]
_from = np.array([complex(x, -y) for (x, y), _ in CORNERS])
_to = np.array([complex(*place) for _, place in CORNERS])
_turn = ((_to - _to.mean()) * np.conj(_from - _from.mean())).sum() / (abs(_from - _from.mean()) ** 2).sum()
# The way the church lies: radians from east towards north.
TURN = float(np.angle(_turn))
# The middle of its crossing tower.
TOWER = np.array([-39.36, 10.2])
EAST = np.array([math.cos(TURN), math.sin(TURN)])
NORTH = np.array([-EAST[1], EAST[0]])


def church(u, v):
    """A place in the church: metres towards its choir and towards its north side, from the middle of the tower."""
    return TOWER + EAST * u + NORTH * v
