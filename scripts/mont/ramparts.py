"""The walk on the ramparts, in one piece: it keeps beside the parapet where the survey has the wall's walk, and goes on
behind the towers, where the survey sees only their roofs."""
import numpy as np

import roofs
from shapes import block, crenels, inset, put, right_of, unit
from street import EAVES, clear, drawn, ways

# Roughly where it goes, with its heights: from what comes up from the great stairs to what goes down to the gate.
ALONG = [(34.2, 87.8, 36.0), (36.8, 89.1, 35.8), (40.4, 90.6, 35.4), (42.0, 88.6, 35.5), (42.6, 84.4, 35.2), (45.6, 79.4, 32.6), (48.4, 75.0, 30.0),
         (51.0, 70.9, 28.6), (54.6, 67.6, 27.4), (58.6, 64.8, 25.9), (62.8, 62.0, 24.1), (67.4, 58.6, 23.0), (71.4, 55.8, 22.2), (75.6, 52.9, 20.6),
         (80.2, 49.9, 19.1), (84.9, 50.0, 19.4), (89.9, 53.0, 19.8), (94.3, 55.6, 19.7), (98.6, 54.4, 19.7), (102.2, 52.2, 19.5), (102.2, 48.6, 19.1),
         (101.2, 44.6, 18.8), (97.2, 41.8, 18.8), (93.6, 38.6, 18.6), (94.2, 33.8, 18.1), (95.6, 28.8, 18.1), (98.2, 25.0, 18.0), (99.8, 22.6, 17.8),
         (99.4, 20.4, 18.1), (97.4, 17.4, 18.0), (95.4, 13.6, 17.3), (95.0, 8.8, 17.3), (94.8, 3.6, 17.3), (94.6, -1.6, 17.3), (94.6, -6.8, 17.3),
         (94.5, -12.0, 17.3), (94.4, -17.0, 17.2), (92.8, -23.0, 17.0), (92.0, -29.6, 16.7), (91.0, -35.4, 16.6), (89.9, -40.8, 16.5), (88.8, -45.6, 16.5),
         (87.6, -50.4, 16.5), (85.8, -54.6, 16.4), (83.0, -59.2, 16.4), (80.4, -63.2, 16.4), (77.8, -67.2, 16.4), (75.4, -71.0, 16.2),
         (73.2, -75.0, 16.0), (72.6, -79.4, 15.95), (69.6, -82.6, 15.7), (64.6, -84.2, 15.2), (59.0, -87.8, 15.1), (55.8, -90.4, 15.0), (51.2, -92.1, 15.0),
         (46.4, -93.6, 15.0), (42.0, -95.6, 15.0), (39.6, -96.6, 15.0), (38.0, -97.1, 15.0)]
# To each side, and how near to the middle nothing else may stand.
WIDE, CLEAR = 0.95, 1.1


def middle_of(walls, houses):
    """Its places half a metre apart: a metre and a bit within the parapet, where there is a wall beside it; nearer, where a
    house stands so close."""
    p = np.array(ALONG, float)
    known = []
    for way in walls:
        q = np.array(way, float)
        along = np.gradient(q[:, :2], axis=0)
        along /= np.maximum(np.linalg.norm(along, axis=1), 1e-9)[:, None]
        known.append(np.c_[q[:, :2] + np.stack([along[:, 1], -along[:, 0]], 1) * (q[:, 5] - 0.45 - WIDE)[:, None], q[:, 2]])
    known = np.concatenate(known)
    for k in range(1, len(p) - 1):
        off = np.hypot(*(known[:, :2] - p[k, :2]).T)
        j = off.argmin()
        if off[j] < 1.2 and abs(known[j, 2] - p[k, 2]) < 0.7:
            p[k] = known[j]
    fine = drawn(p, 0.5, 3)
    d = ways(fine)
    right = np.stack([d[:, 1], -d[:, 0]], 1)
    sides = np.array([(a, b) for own in houses for part in own["parts"] for poly in [np.array(inset(part["poly"], EAVES))]
                      for a, b in zip(poly, np.roll(poly, -1, 0))])
    near = np.maximum(1.2 - clear(fine, right, sides, 3.0), 0)
    near = np.array([near[max(0, k - 4):k + 5].max() for k in range(len(fine))])
    fine[:, :2] -= right * np.minimum(np.convolve(np.pad(near, 3, "edge"), np.ones(7) / 7, "valid"), 1.0)[:, None]
    fine[:, 2] = np.convolve(np.pad(fine[:, 2], 4, "edge"), np.ones(9) / 9, "valid")
    return fine


def beside(line, x, y):
    """How far places lie from the walk's middle, and how high it is there."""
    x, y = np.asarray(x, float), np.asarray(y, float)
    off = np.hypot(x[..., None] - line[:, 0], y[..., None] - line[:, 1])
    k = off.argmin(-1)
    return np.take_along_axis(off, k[..., None], -1)[..., 0], line[k, 2]


def side_of(line, x, y):
    """How far to the right of its middle, which is towards the town."""
    p = np.stack([np.asarray(x, float), np.asarray(y, float)], -1)
    k = np.hypot(p[..., None, 0] - line[:, 0], p[..., None, 1] - line[:, 1]).argmin(-1)
    d = np.gradient(line[:, :2], axis=0)[k]
    away = p - line[k, :2]
    return (away[..., 0] * d[..., 1] - away[..., 1] * d[..., 0]) / np.maximum(np.linalg.norm(d, axis=-1), 1e-9), np.linalg.norm(away, axis=-1), k


def parapet(line, right, ground, known):
    """Along the side of the bay, where one could fall: a low wall with teeth. The survey's cells are wider than it, so its table has it only
    where it stands on a tower or a bastion; there is none here where the walk goes over those."""
    broad = [np.array(own["poly"])[:, :2] for own in (*known["towers"].values(), *known["floors"])]
    marks = list(range(0, len(line) - 4, 4)) + [len(line) - 1]
    for j, k in zip(marks, marks[1:]):
        a, b = (line[i, :2] - right[i] * (WIDE + 0.2) for i in (j, k))
        beyond = np.array([p - right[i] * d for i, p in ((j, a), (k, b)) for d in (0.0, 1.0)])
        if any(roofs.within(poly, *beyond.T).any() for poly in broad):
            continue
        low, high = sorted((line[j, 2], line[k, 2]))
        if low - ground.at(*beyond[1::2].T).max() < 1.0:
            continue
        block("rubble", (a + b) / 2, unit(b - a), np.linalg.norm(b - a) + 0.1, 0.38, low - 1.0, high + 0.85)
        crenels("rubble", a, b, high + 0.83, 0.5, 1.3, 0.6, 0.38)


def edge_of(line, ways, right, side):
    """The walk's edge on one of its sides. Where it bends short, its inner edge waits at the corner and does not run back."""
    edge = line[:, :2] + right * side * WIDE
    for j in range(1, len(edge)):
        if (edge[j] - edge[j - 1]) @ ways[j] < 0:
            edge[j] = edge[j - 1]
    return edge


def walk(line, ground, known):
    """Its floor, in steps where it is steep, what holds it, a wall towards the bay, and a rail on the side where one could fall into a
    garden."""
    from gates import stairs
    n = len(line)
    d = np.gradient(line[:, :2], axis=0)
    d /= np.linalg.norm(d, axis=1)[:, None]
    right = np.stack([d[:, 1], -d[:, 0]], 1)
    grade = np.abs(np.gradient(line[:, 2], 0.5))
    steep = np.convolve(np.pad(grade, 3, "edge"), np.ones(7) / 7, "valid") > 0.13
    parapet(line, right, ground, known)
    edges = {side: edge_of(line, d, right, side) for side in (-1, 1)}
    k = 0
    while k < n - 1:
        end = k + 1
        while end < n - 1 and steep[end] == steep[k]:
            end += 1
        if steep[k]:
            stairs("paved", line[k:end + 1], WIDE, 0.165, 0.0, 1.2)
        else:
            put("paved", [(*edges[side][j], line[j, 2]) for j in range(k, end + 1) for side in (-1, 1)],
                [(2 * j, 2 * j + 1, 2 * j + 3, 2 * j + 2) for j in range(end - k)])
        k = end
    few = np.arange(0, n - 1, 3).tolist() + [n - 1]
    for side in (-1, 1):
        edge = edges[side][few]
        low = ground.at(*(edge + right[few] * side * 0.8).T)
        foot = np.minimum(low - 0.6, line[few, 2] - 0.6)
        rows = [(*edge[j], z) for j in range(len(few)) for z in (line[few[j], 2] - (0.1 if steep[few[j]] else 0.0), foot[j])]
        put("rubble", rows, [(2 * j, 2 * j + 1, 2 * j + 3, 2 * j + 2)[::side] for j in range(len(few) - 1)])
        if side < 0:
            continue
        # (One who goes from the north round to the gate has the bay on the left.)
        fall = line[few, 2] - low > 0.7
        for j in range(len(few) - 1):
            if fall[j] and fall[j + 1] and np.linalg.norm(edge[j + 1] - edge[j]) > 0.1:
                railed(edge[j] - right[few[j]] * 0.06, edge[j + 1] - right[few[j + 1]] * 0.06, line[few[j], 2], line[few[j + 1], 2])


def railed(a, b, low, high):
    """An iron rail from one post to the next."""
    across = right_of(unit(b - a)) * 0.02
    for up, thick in ((0.98, 0.045), (0.52, 0.03)):
        rows = [(*(p + across * s), z + up + t) for p, z in ((a, low), (b, high)) for s, t in ((-1, 0), (1, 0), (1, thick), (-1, thick))]
        put("steel", rows, [(j, (j + 1) % 4, 4 + (j + 1) % 4, 4 + j) for j in range(4)])
    rows = [(*(a + across * s + unit(b - a) * t * 0.02), z) for z in (low, low + 1.0) for s, t in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    put("steel", rows, [(j, (j + 1) % 4, 4 + (j + 1) % 4, 4 + j) for j in range(4)])
