"""The rock, the sand and the bay a kilometre and a half round, as one net without a gap: fine where the ground bends or one
comes near, wide where it is level. Its edge is level all round: from there on the theme has sand out to the sky's edge."""
import numpy as np
from mathutils import Vector
from mathutils.geometry import delaunay_2d_cdt

import roofs
from abbey import PIECES
from bridge import beside
from floors import UNDER
from frame import BAY, things

HALF = 1536.0
LEVEL = 3.6
# Metres to what lies outside the finer heights.
_inner = 285.0


# What is laid over it, and how: the street (./street.py), which ./build.py says.
floors = []


def ground(x, y):
    """The survey's ground; under the abbey's own floors a little lower, so that it does not come through them."""
    x, y = np.asarray(x, float), np.asarray(y, float)
    fine = UNDER.at(x, y)
    for own in PIECES.values():
        fine = np.where(roofs.within(own.poly, x, y), np.minimum(fine, own.foot + 8), fine)
    for at in floors:
        # (It goes up or down to the street's edge, and lies a little lower under it.)
        near, high = at(x, y)
        fine = np.where(near > 0, fine * (1 - near) + (high - 0.18) * near, fine)
    out = np.maximum(np.abs(x), np.abs(y))
    share = np.clip((out - _inner) / 12, 0, 1)
    high = fine * (1 - share) + BAY.at(x, y) * share
    edge = np.clip((out - 1150) / 330, 0, 1)
    return high * (1 - edge) + LEVEL * edge


def net(way):
    """Its corners and triangles: a square is parted in four as long as the ground leaves its middle by too much."""
    places = set()
    squares = [(x, y, 192.0) for x in np.arange(-HALF, HALF, 192) for y in np.arange(-HALF, HALF, 192)]
    while squares:
        x, y, size = np.array(squares).T
        t = np.linspace(0, 1, 9)
        u, v = np.meshgrid(t, t)
        px = x[:, None, None] + u * size[:, None, None]
        py = y[:, None, None] + v * size[:, None, None]
        h = ground(px, py)
        flat = (h[:, :1, :1] * (1 - u) + h[:, :1, -1:] * u) * (1 - v) + (h[:, -1:, :1] * (1 - u) + h[:, -1:, -1:] * u) * v
        off = np.abs(h - flat).max((1, 2))
        middle = x + size / 2, y + size / 2
        by_way = beside(way, *middle, 14) | (size > 24) & beside(way, *middle, 60)
        rock = h.max((1, 2)) > 7.8
        far = np.maximum(np.abs(middle[0]), np.abs(middle[1])) > 300
        most = np.where(by_way, 0.05, np.where(rock, 0.55, np.where(far, 0.4, 0.2)))
        least = np.where(by_way, 1.5, np.where(rock, 1.5, np.where(far, 24.0, 6.0)))
        parted = (off > most) & (size > least)
        for a, b, s in zip(x, y, size):
            places.update(((a, b), (a + s, b), (a, b + s), (a + s, b + s)))
        squares = [(a + i * s / 2, b + j * s / 2, s / 2) for a, b, s in zip(x[parted], y[parted], size[parted])
                   for i in (0, 1) for j in (0, 1)]
    flat = np.array(sorted(places))
    corners, _, triangles, *_ = delaunay_2d_cdt([Vector(p) for p in flat], [], [], 0, 1e-4)
    corners = np.array([tuple(p) for p in corners])
    return np.c_[corners, ground(*corners.T)], triangles


def paved(way):
    """Where the ground is a street or the causeway's lane: 0…1 at places x, y."""
    streets = [(places, (said["largeur_de_chaussee"] or 2.6) / 2) for said, places in things("roads.json")
               if said["nature"] not in ("Sentier",)]

    def at(x, y):
        found = beside(way, x, y, 3.2)
        for places, half in streets:
            found |= beside(places, x, y, half + 0.7)
        return found.astype(float)
    return at
