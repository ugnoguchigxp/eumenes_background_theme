"""Roofs out of the survey's heights: the planes z = a x + b y + c that a house's cells lie on."""
import math

import numpy as np

# Steeper is a wall that a cell half lies on, and no roof.
STEEP = 1.7


def area(poly):
    p = np.array(poly, float)
    q = np.roll(p, -1, 0)
    return float((p[:, 0] * q[:, 1] - q[:, 0] * p[:, 1]).sum() / 2)


def wound(poly):
    """The same places, so that inside lies on the left as one goes round."""
    return list(poly) if area(poly) > 0 else list(poly)[::-1]


def within(poly, x, y):
    """Which of the places x, y lie in the polygon."""
    inside = np.zeros(np.shape(x), bool)
    for (ax, ay), (bx, by) in zip(poly, [*poly[1:], poly[0]]):
        if ay != by:
            inside ^= ((ay > y) != (by > y)) & (x < (bx - ax) * (y - ay) / (by - ay) + ax)
    return inside


def shrunk(mask):
    """Without its outermost cells, where a wall may have a share; all of it, if it is too small for that."""
    m = np.pad(mask, 1)
    less = m[1:-1, 1:-1] & m[:-2, 1:-1] & m[2:, 1:-1] & m[1:-1, :-2] & m[1:-1, 2:]
    return less if less.sum() > 12 else mask


def clipped(poly, normal, most):
    """The part of the polygon where normal . p <= most."""
    out = []
    for a, b in zip(poly, [*poly[1:], poly[0]]):
        u, v = (a[0] * normal[0] + a[1] * normal[1] - most, b[0] * normal[0] + b[1] * normal[1] - most)
        if u <= 0:
            out.append((float(a[0]), float(a[1])))
        if u * v < 0:
            t = u / (u - v)
            out.append((float(a[0] + (b[0] - a[0]) * t), float(a[1] + (b[1] - a[1]) * t)))
    return out


def solve(terms, z):
    """The least sum of misses, not of their squares: chimneys and the like do not pull at a roof."""
    weight = np.ones(len(z))
    for _ in range(5):
        found = np.linalg.lstsq(terms * weight[:, None], z * weight, rcond=None)[0]
        miss = np.abs(z - terms @ found)
        weight = 1 / np.sqrt(np.maximum(miss, 0.06))
    return found, miss


def height(planes, x, y):
    return np.min([a * np.asarray(x) + b * np.asarray(y) + c for a, b, c in planes], 0)


def gabled(x, y, z, along, shares, rising=False):
    """Two slopes that meet over a line along `along`: the misses, the planes, and where the ridge lies across and how high;
    none if that is no roof."""
    across = (-along[1], along[0])
    d, t = x * across[0] + y * across[1], x * along[0] + y * along[1]
    low, high = np.percentile(d, [2, 98])
    if high - low < 2.5:
        return None
    best = None
    for ridge in low + (high - low) * np.asarray(shares):
        terms = [np.ones(len(d)), np.maximum(ridge - d, 0), np.maximum(d - ridge, 0)]
        found, miss = solve(np.stack([*terms, t] if rising else terms, 1), z)
        top, left, right = found[:3]
        rise = found[3] if rising else 0.0
        if not (-STEEP < left < -0.12 and -STEEP < right < -0.12):
            continue
        if best is None or np.minimum(miss, 1.5).sum() < np.minimum(best[0], 1.5).sum():
            slope = [rise * k for k in along]
            best = (miss, [
                [slope[0] - left * across[0], slope[1] - left * across[1], top + left * ridge],
                [slope[0] + right * across[0], slope[1] + right * across[1], top - right * ridge],
            ], (ridge, top, rise))
    return best


def hipped(x, y, z, along, found):
    """The planes of a gable (what `gabled` found), with one more at an end where the roof slopes down there as well."""
    miss, planes, (_, top, rise) = found
    t = x * along[0] + y * along[1]
    low, high = np.percentile(t, [1, 99])
    planes = list(planes)
    for sign, end in ((1, high), (-1, low)):
        best = None
        inside = (miss < 0.4).sum()
        for back in np.arange(1.0, min(8.0, (high - low) * 0.6), 0.5):
            start = end - sign * back
            for slope in (0.5, 0.7, 0.9, 1.1, 1.35, 1.6, 2.0, 2.6):
                # z = the ridge's height at `start`, less the slope from there on.
                tilt = -sign * slope
                plane = [tilt * along[0], tilt * along[1], top + rise * start - tilt * start]
                count = (np.abs(z - np.minimum(height(planes, x, y), height([plane], x, y))) < 0.4).sum()
                if count > inside + max(8, 0.05 * len(z)) and (best is None or count > best[0]):
                    best = (count, plane)
        if best:
            planes.append(best[1])
            miss = np.abs(z - height(planes, x, y))
    return planes


def sloping(x, y, z):
    found, miss = solve(np.stack([x, y, np.ones(len(x))], 1), z)
    return miss, [[float(k) for k in found]]


def level(z):
    middle = float(np.median(z))
    return np.abs(z - middle), [[0.0, 0.0, middle]]


def single(x, y, z, axes, hips=False):
    """The best single slope or gable along one of the axes: how many cells it explains, and its planes."""
    miss, planes = sloping(x, y, z)
    if math.hypot(*planes[0][:2]) > STEEP:
        miss, planes = level(z)
    best = (int((miss < 0.4).sum()), planes)
    for along in axes:
        found = gabled(x, y, z, along, (0.3, 0.4, 0.5, 0.6, 0.7))
        if found and (found[0] < 0.4).sum() > best[0] + len(z) * 0.03:
            best = (int((found[0] < 0.4).sum()), hipped(x, y, z, along, found) if hips else found[1])
    return best


def parted(poly, cells, axes, depth):
    """Parts a house along its own axes until one slope or one gable fits each part: [(polygon, planes)]."""
    x, y, z = cells
    whole = single(x, y, z, axes)
    if depth == 0 or len(z) < 90 or whole[0] > 0.86 * len(z):
        return [(poly, single(x, y, z, axes, hips=True)[1])]
    best = None
    for axis in axes:
        d = x * axis[0] + y * axis[1]
        for cut in np.arange(d.min() + 2.5, d.max() - 2.4, max(1.0, (d.max() - d.min()) / 9)):
            left = d < cut
            if min(left.sum(), (~left).sum()) < 35:
                continue
            score = single(x[left], y[left], z[left], axes)[0] + single(x[~left], y[~left], z[~left], axes)[0]
            if best is None or score > best[0]:
                best = (score, axis, cut, left)
    if best is None or best[0] < whole[0] + 0.07 * len(z):
        return [(poly, single(x, y, z, axes, hips=True)[1])]
    _, axis, cut, left = best
    return [
        *parted(clipped(poly, axis, cut), (x[left], y[left], z[left]), axes, depth - 1),
        *parted(clipped(poly, (-axis[0], -axis[1]), -cut), (x[~left], y[~left], z[~left]), axes, depth - 1),
    ]
