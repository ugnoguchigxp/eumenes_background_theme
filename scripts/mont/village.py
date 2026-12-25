"""The village and its ramparts, from the survey's table (./survey.py). Its roofs, chimneys and walls stand where they were
measured. Windows, doors and what the walls are made of are not known from the air: they are made up, in the manner of
the place."""
import random

import numpy as np

import ramparts
import roofs
from frame import GROUND, SURFACE
from fronts import front
from gates import YARDS, kings_gate, slopes, under
from shapes import anticlockwise, block, crenels, group, inset, lot, prism, put, right_of, turned, unit, window
from street import EAVES, OVER, drawn


def covered(poly, planes, at, foot, wall, roof, eaves=EAVES, raised=None):
    """Walls up to a roof that is the lowest of its planes everywhere: `at(x, y)` is its height. Returns the walls' sides,
    seen from outside: from, to, and the least height of the roof there. `raised`: puts up a wall itself, if it says so."""
    def bits(whole):
        """The part of the polygon under each of the planes; the walls are parted there too, or a gable would lose its
        point."""
        for k, (a, b, c) in enumerate(planes):
            bit = [tuple(p) for p in whole]
            for j, (d, e, f) in enumerate(planes):
                if j != k:
                    bit = roofs.clipped(bit, (a - d, b - e), f - c)
            if len(bit) > 2:
                yield (a, b, c), bit

    def ridge(own, a, b):
        """Whether the line lies where two planes meet."""
        return any(all(abs(roofs.height([own], *p) - roofs.height([other], *p)) < 1e-3 for p in (a, b))
                   for other in map(tuple, planes) if other != own)

    for _, bit in bits(poly):
        put(roof, [(*p, at(*p) + 0.06) for p in bit], [tuple(range(len(bit)))])
    sides = []
    for own, bit in bits(inset(poly, eaves) if eaves else poly):
        for a, b in zip(bit, [*bit[1:], bit[0]]):
            if np.hypot(b[0] - a[0], b[1] - a[1]) < 0.15 or ridge(own, a, b):
                continue
            tops = at(*a), at(*b)
            if raised and raised(np.array(a), np.array(b), tops):
                continue
            put(wall, [(*a, foot), (*b, foot), (*b, tops[1]), (*a, tops[0])], [(0, 1, 2, 3)])
            sides.append((np.array(a), np.array(b), min(tops)))
    return sides


def openings(a, b, top, luck):
    """Windows by the storeys that stand free, and here and there a door."""
    length = np.linalg.norm(b - a)
    if length < 1.9:
        return
    way = (b - a) / length
    out = right_of(way)
    middle = (a + b) / 2
    # (Its own eaves may reach further out than most do.)
    clear = max(min(float(SURFACE.at(*(middle + out * by))) for by in (1.4, 2.2)), float(GROUND.at(*(middle + out * 2.4))))
    ground = float(GROUND.at(*(middle + out * 0.8)))
    many = max(1, int(length / 2.9))
    storey = 0
    while top - 1.95 - storey * 2.85 > max(clear, ground) + 0.5 and storey < 6:
        for k in range(many):
            if luck.random() < 0.84:
                window(a + way * length * (k + 0.5) / many, out, luck.choice((0.75, 0.85, 0.95)), 1.35,
                       top - 2.0 - storey * 2.85, "flat", "rubble", 0.13)
        storey += 1
    if ground - clear > -2.6 and top - ground > 3.7:
        window(a + way * length * (luck.random() * 0.5 + 0.25), out, 1.1, 2.05, ground + 0.05, "low", "rubble")


def crossed(a, b, street):
    """Where the street goes through between a and b: metres from a, and the street's place there."""
    p, q = street.at[:-1], street.at[1:]
    d, e = q - p, b - a
    under_ = d[:, 0] * e[1] - d[:, 1] * e[0]
    under_ = np.where(np.abs(under_) < 1e-9, 1e-9, under_)
    t = ((a[0] - p[:, 0]) * e[1] - (a[1] - p[:, 1]) * e[0]) / under_
    s = ((a[0] - p[:, 0]) * d[:, 1] - (a[1] - p[:, 1]) * d[:, 0]) / under_
    on = np.nonzero((t >= 0) & (t < 1) & (s > 0) & (s < 1))[0]
    return (float(s[on[0]] * np.hypot(*e)), int(on[0])) if len(on) else None


def beside(a, b, street):
    """The street's place that the side from a to b looks at from close by, if it does."""
    middle = (a + b) / 2
    k = street.near(*middle)
    to = street.at[k] - middle
    far = np.hypot(*to)
    side = 0 if np.dot(street.left[k], -to) > 0 else 1
    seen = np.dot(right_of(unit(b - a)), to) > 0.6 * far and far < street.free[side][k] + 0.8
    return k if seen and far < 6.5 and 2 < k < len(street.at) - 3 and np.hypot(*(b - a)) > 1.2 else None


def house(own, luck, street, over):
    # (So large a house is a barrack or a hall, and all of stone.)
    large = sum(abs(roofs.area(part["poly"])) for part in own["parts"]) > 130
    wall = "rubble" if luck.random() < 0.72 or large else "plaster"
    roof = "slate" if luck.random() < 0.72 else "shingle"
    foot = own["foot"] - 1
    passed = []
    for part in own["parts"]:
        planes, low, high = part["planes"], part["low"], part["high"]

        def at(x, y):
            return float(np.clip(roofs.height(planes, x, y), low - 1.2, high + 0.5))

        def raised(a, b, tops):
            """The sides on the street stand there twice: plainly, for who is far away, and as one passes them."""
            through = crossed(a, b, street) if over else None
            k = through[1] if through else beside(a, b, street)
            if k is None:
                return False
            group[0] = "plain"
            put(wall, [(*a, foot), (*b, foot), (*b, tops[1]), (*a, tops[0])], [(0, 1, 2, 3)])
            openings(a, b, min(tops), random.Random(luck.random()))
            group[0] = "street"
            z = [float(street.high[street.near(*p)]) for p in (a, b)]
            # (A house over the street: a gate as high as the king's, or one that a cart goes under.)
            size = (2.7, 3.6) if over == OVER[0] else (2.5, 2.75)
            face = front(a, b, foot, tops, z, wall, luck, through and (through[0], *size))
            if through:
                passed.append((through[1], face, through[0], max(z)))
            group[0] = ""
            return True

        flat = max(abs(k) for plane in planes for k in plane[:2]) < 0.12
        for a, b, top in covered(part["poly"], planes, at, foot, wall, wall if flat else roof, 0 if flat else EAVES, raised):
            openings(a, b, top, luck)
    if passed:
        group[0] = "street"
        passed.sort(key=lambda one: one[0])
        size = (2.7, 3.6) if over == OVER[0] else (2.5, 2.75)
        under([one[1:] for one in passed], *size)
        if over == OVER[0]:
            kings_gate(*passed[0][1:])
        group[0] = ""
    along = (np.cos(own["axis"]), np.sin(own["axis"]))
    for x, y, z in own["stacks"]:
        wide = luck.uniform(0.9, 1.5)
        block("rubble", (x, y), along, wide, 0.62, z - 3.2, z)
        block("rubble", (x, y), along, wide + 0.16, 0.78, z - 0.35, z - 0.18)
        for k in (-1, 1):
            block("shingle", np.array((x, y)) + np.array(along) * k * wide * 0.25, along, 0.26, 0.26, z, z + 0.42)


def rampart(way, walk, paths, floors):
    """A wall with a walk on it, wider at its foot; teeth along its outer edge where the survey has a parapet. Under `walk`,
    which is laid on it, and under the `floors` it lies a little lower; where one of the `paths` goes through, it is no higher than that."""
    places = [way[0]] + [b for a, b in zip(way, way[1:]) if np.hypot(b[0] - a[0], b[1] - a[1]) > 0.3]
    p = np.array([q[:2] for q in places])
    high, thick, over, edge, outside, _ = np.array([q[2:] for q in places]).T
    along = np.gradient(p, axis=0)
    along /= np.linalg.norm(along, axis=1)[:, None]
    out = np.stack([along[:, 1], -along[:, 0]], 1)
    off, there = ramparts.beside(walk, *p.T)
    high = np.where((off < 2.4) & (np.abs(high - there) > 0.25), there, high)
    top = high - np.where(off < 3, 0.35, 0)
    for path in paths:
        off, there = (np.minimum(a, b) if k == 0 else a for k, (a, b) in enumerate(zip(
            ramparts.beside(path, *p.T), ramparts.beside(path, *(p - out * thick[:, None]).T))))
        top, over = np.where(off < 2.6, np.minimum(top, there - 0.12), top), np.where(off < 2.6, 0, over)
    for poly, (a, b, c) in floors:
        for back in (0, 0.5, 1):
            q = p - out * thick[:, None] * back
            top = np.where(roofs.within(poly, *q.T), np.minimum(top, q @ (a, b) + c - 0.15), top)
    foot = np.minimum(np.minimum(outside, high - 0.5), top - 0.5) - 1.5
    corners = []
    for k in range(len(p)):
        face = edge[k] - 0.3
        spread = face + min(0.07 * (top[k] - foot[k]), 1.2)
        for off, z in ((spread, foot[k]), (face, top[k] - 0.65), (edge[k], top[k] - 0.2), (edge[k], top[k]),
                       (-thick[k], top[k]), (-thick[k], foot[k])):
            corners.append((*(p[k] + out[k] * off), z))
    put("rubble", corners, [(6 * k + j, 6 * k + 6 + j, 6 * k + 7 + j, 6 * k + 1 + j)
                            for k in range(len(p) - 1) for j in range(5)])
    for k in range(len(p) - 1):
        length = np.linalg.norm(p[k + 1] - p[k])
        d = (p[k + 1] - p[k]) / length
        z = min(high[k], high[k + 1])
        a, b = (p[i] + out[i] * (edge[i] - 0.22) for i in (k, k + 1))
        if over[k] < 0.45 or ramparts.beside(walk, *((a + b) / 2))[0] < ramparts.CLEAR:
            continue
        block("rubble", (a + b) / 2, d, np.linalg.norm(b - a) + 0.1, 0.42, z - 0.5, z + 0.45)
        crenels("rubble", a, b, z + 0.4, min(over[k], 1.3) - 0.35, thick=0.42)
        for j in range(int(length / 0.8)):
            # What bears the parapet.
            block("rubble", p[k] + d * (j + 0.5) * 0.8 + out[k] * (edge[k] - 0.18), d, 0.28, 0.42, z - 1.15, z - 0.6, True)


def tower(name, own, walk):
    """A tower of the ramparts, wider at its foot, with teeth on what juts out at its head; some have a roof. Where the walk
    goes over it, there is no parapet."""
    foot, floor, top = own["foot"] - 1.5, own["floor"], own["top"]
    roofed = name in ("king", "arcade", "north")
    body = {"arcade": 15.6, "king": 15.5, "low": 15.85}.get(name, floor)
    poly = anticlockwise(own["poly"])
    middle = poly.mean(0)
    spread = min(0.07 * (body - foot), 1.1)
    prism("rubble", poly, foot, body - 1, None, spread)
    crown = np.array(inset(poly, -0.3))
    prism("rubble", crown, body - 1, body, "rubble")
    for a, b in zip(crown, np.roll(crown, -1, 0)):
        length = np.linalg.norm(b - a)
        if length < 0.05:
            continue
        way = unit(b - a)
        a, b = a - right_of(way) * 0.21, b - right_of(way) * 0.21
        parts = max(1, round(length / 2.2))
        for k in range(parts):
            c, d = a + (b - a) * k / parts, a + (b - a) * (k + 1) / parts
            if ramparts.beside(walk, *(np.linspace(0, 1, 5)[:, None] * (d - c) + c).T)[0].min() < ramparts.CLEAR + 0.2:
                continue
            block("rubble", (c + d) / 2, way, length / parts, 0.42, body - 0.1, body + 0.45)
            if length / parts > 1.5:
                crenels("rubble", c, d, body + 0.4, 0.6, thick=0.42)
            else:
                block("rubble", (c + d) / 2, way, length / parts * 0.62, 0.42, body + 0.4, body + 1)
    radius = np.linalg.norm(poly - middle, axis=1).mean()
    if roofed:
        turned("slate" if name == "arcade" else "shingle", middle,
               [(radius * 1.02, body + 0.3), (radius * 0.5, (body + top) / 2 + 1), (0.05, max(top, body + 4) + 1.4)], 14)
    if name == "gabriel":
        # The small light on it.
        turned("rubble", middle, [(2.0, body - 1), (2.0, body + 6.5), (2.25, body + 6.6), (2.25, body + 7.1),
                                  (1.2, body + 7.1)], 12)
        turned("lead", middle, [(1.1, body + 7.1), (1.1, body + 8.6), (1.3, body + 8.7), (0.05, body + 9.9)], 10)


def belfry():
    """The tower of the parish church, under a saddle roof: the map has it only as a part of the church."""
    poly = [(52.4, 2.6), (57.8, 3.0), (57.4, 7.8), (52.0, 7.4)]
    planes = [(-0.074, 1.0, 35.9), (0.074, -1.0, 46.2)]
    for a, b, top in covered(poly, planes, lambda x, y: float(roofs.height(planes, x, y)), 18, "rubble", "slate"):
        window((a + b) / 2, right_of(unit(b - a)), 0.9, 2.0, min(top, 38.2) - 3.4, "round", "rubble")


def floor(own, ways, lanes):
    """A bastion or a terrace: what holds it, and what lies on it. It ends beside the ramparts' walk
    and the paths: `lanes`, each with how far to its sides. Returns what it covers, and its plane."""
    a, b, c = own["plane"]
    # (It goes on a little under the wall round it.)
    poly = np.array(inset(own["poly"], -0.35))
    poly = np.concatenate([a + (b - a) * np.arange(m := max(1, round(np.hypot(*(b - a)) / 1.2)))[:, None] / m
                           for a, b in zip(poly, np.roll(poly, -1, 0))])
    for lane, wide in lanes:
        aside, off, k = ramparts.side_of(lane, *poly.T)
        there, own_high = lane[k, 2], poly @ (a, b) + c
        close = off < 7
        if not close.any() or not (off < wide + 0.1).any():
            continue
        if np.abs(own_high - there)[off < wide + 1].max(initial=0) < 0.3:
            # (One goes over it: it lies just under what is laid there.)
            c -= max(0, float((own_high - there)[off < wide + 1].max(initial=-1)) + 0.04)
            continue
        towards = 1 if np.median(aside[close]) > 0 else -1
        back = close & (aside * towards < wide + 0.1)
        d = np.gradient(lane[:, :2], axis=0)[k]
        right = np.stack([d[:, 1], -d[:, 0]], 1) / np.maximum(np.linalg.norm(d, axis=1), 1e-9)[:, None]
        poly = np.where(back[:, None], lane[k, :2] + right * towards * (wide + 0.1), poly)
    n = len(poly)
    high = poly @ (a, b) + c
    foot = min(own["foot"], high.min() - 0.5) - 1
    put("rubble", [*((*q, foot) for q in poly), *((*q, z) for q, z in zip(poly, high))],
        [(k, (k + 1) % n, n + (k + 1) % n, n + k) for k in range(n)])
    middle = poly.mean(0)
    fortified = min(np.hypot(q[0] - middle[0], q[1] - middle[1]) for way in ways for q in way) < 9
    put("paved" if fortified else "garden", [(*q, z) for q, z in zip(poly, high)], [tuple(range(n))])
    return poly, (a, b, c)


def village(table, street, walk):
    paths = [drawn(places, 0.5, 0) for places, _, _ in slopes(street)]
    lanes = [(walk, ramparts.CLEAR), (np.c_[street.at, street.high], 1.0), *((path, wide + 0.15) for path, (_, wide, _) in zip(paths, slopes(street)))]
    for number, own in enumerate(table["houses"]):
        # (By its place: so it stays as it is whatever is built beside it.)
        x, y = own["parts"][0]["poly"][0]
        luck = random.Random(round(x * 10) * 7919 + round(y * 10))
        lot[0] = luck.random()
        house(own, luck, street, number if number in OVER else 0)
    lot[0] = 0.5
    belfry()
    floors = []
    for own in table["floors"]:
        # (The street has its own, and so has the yard before the abbey's gatehouse.)
        if roofs.within(own["poly"], *street.at.T).any() or roofs.within(YARDS, *np.mean(own["poly"], 0)[:2]):
            continue
        floors.append(floor(own, table["walls"].values(), lanes))
    for name, way in table["walls"].items():
        # (Where the outer gate is, there is no walk to be seen: ./gates.py.)
        if name != "fore":
            rampart(way, walk, paths, floors)
    for name, own in table["towers"].items():
        tower(name, own, walk)
