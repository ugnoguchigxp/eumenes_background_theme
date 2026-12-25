"""Floors that stand high on walls: bastions, terraces, gardens in steps. The survey's ground does not have them, for they
are no ground; its surface has them, but does not say what they are. They are told from crowns by how even they are."""
import copy

import numpy as np

import roofs
from frame import GROUND, SURFACE, features
from survey import ABBEY

# Metres that an even cell lies off the plane through it and the eight round it, at most.
EVEN = 0.05
# From even cells one goes on to those beside them as long as it is no step, and nothing rough.
STEP, ROUGH = 0.35, 0.5
# The survey's own ground, without them.
UNDER = copy.deepcopy(GROUND)
# So many cells, of a quarter of a square metre each, are a floor, if so great a share of them is even: of a crown's
# cells it is an eighth at most.
LEAST, SHARE = 40, 0.18


def unevenness(top):
    """Of each cell: how far it and the eight round it lie off one plane."""
    side = np.arange(-1, 2)
    a, b = np.meshgrid(side, side)
    round_ = np.lib.stride_tricks.sliding_window_view(np.pad(top, 1, mode="edge"), (3, 3))
    middle = round_.mean((2, 3))
    along, across = ((round_ * way).sum((2, 3)) / (way ** 2).sum() for way in (a, b))
    off = round_ - middle[..., None, None] - along[..., None, None] * a - across[..., None, None] * b
    return np.sqrt((off ** 2).mean((2, 3)))


def patches(top, even, within):
    """Each floor's cells, as (row, column)."""
    left = even & within
    seen = np.zeros_like(left)
    for start in np.argwhere(left):
        if seen[tuple(start)]:
            continue
        seen[tuple(start)] = True
        cells = [tuple(start)]
        for j, i in cells:
            for q in ((j + 1, i), (j - 1, i), (j, i + 1), (j, i - 1)):
                if within[q] and not seen[q] and abs(top[q] - top[j, i]) < STEP:
                    seen[q] = True
                    cells.append(q)
        yield np.array(cells)


def outline(cells):
    """Round the cells, as corners of theirs (row, column) one after the other, with the lattice's steps taken out."""
    held = {tuple(cell) for cell in cells}
    on = {}
    for j, i in held:
        for a, b, beside in (((j, i), (j, i + 1), (j - 1, i)), ((j, i + 1), (j + 1, i + 1), (j, i + 1)),
                             ((j + 1, i + 1), (j + 1, i), (j + 1, i)), ((j + 1, i), (j, i), (j, i - 1))):
            if beside not in held:
                on.setdefault(a, []).append(b)
    rings = []
    while on:
        ring = [next(iter(on))]
        while ring[-1] in on:
            ways = on[ring[-1]]
            next_ = ways.pop()
            if not ways:
                del on[ring[-1]]
            ring.append(next_)
        rings.append(np.array(ring[:-1], float))
    ring = max(rings, key=len)
    # From its two corners furthest apart on.
    far = int(np.hypot(*(ring - ring[0]).T).argmax())
    return [*straightened(ring[:far + 1])[:-1], *straightened(np.array([*ring[far:], ring[0]]))[:-1]]


def straightened(line, most=0.9):
    """As few of a line's places as leave none of the others so many cells away."""
    a, b = line[0], line[-1]
    way = (b - a) / max(np.hypot(*(b - a)), 1e-9)
    off = np.abs((line[:, 0] - a[0]) * way[1] - (line[:, 1] - a[1]) * way[0])
    k = int(off.argmax())
    return [a, b] if off[k] < most else [*straightened(line[:k + 1], most)[:-1], *straightened(line[k:], most)]


def lay(abbey):
    """The floors: of each its outline, the plane it lies on, and the lowest ground round it. From then on `GROUND` has
    them; what it was before is in `UNDER`. `abbey`: what stands of it, for the map draws all round it into it too."""
    x, y, top = SURFACE.window(-180, 120, -110, 118)
    ground = GROUND.window(-180, 120, -110, 118)[2]
    off = unevenness(top)
    built = np.zeros(top.shape, bool)
    for poly in [*(poly[:-1] for number, poly in features("houses.json").items() if number not in ABBEY), *abbey]:
        built |= roofs.within(poly, x, y)
    within = (top > ground + 1.5) & (off < ROUGH) & ~built
    within[[0, -1]] = within[:, [0, -1]] = False
    found, high = [], np.full(top.shape, np.nan)
    for cells in patches(top, off < EVEN, within):
        rows, columns = cells.T
        if len(cells) < LEAST or (off[rows, columns] < EVEN).mean() < SHARE:
            continue
        places = np.c_[x[rows, columns], y[rows, columns], np.ones(len(cells))]
        heights, near = top[rows, columns], np.ones(len(cells), bool)
        for _ in range(4):
            # (What stands on it, or the wall that it goes up to, is not of it.)
            plane = np.linalg.lstsq(places[near], heights[near], rcond=None)[0]
            away = np.abs(places @ plane - heights)
            near = away < max(0.15, 2 * np.median(away))
        poly = [(float(x[0, 0] + (i - 0.5) / 2), float(y[0, 0] - (j - 0.5) / 2)) for j, i in outline(cells)]
        found.append(dict(poly=roofs.wound(poly), plane=[float(v) for v in plane],
                          foot=float(min(UNDER.at(*place) for place in poly))))
        high[rows, columns] = heights
    ground[:] = np.where(np.isnan(high), ground, np.maximum(ground, high))
    return found
