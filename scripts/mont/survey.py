"""What the survey says of the village, as a table that ./build.py builds from: the houses' roofs, the trees, the ramparts
with their towers. (The abbey has a table of its own, ./abbey.py.)"""
import json
import math

import numpy as np

import roofs
from frame import GROUND, SURFACE, features

# The map's numbers of what is no house of the village.
TOWERS = {
    "BATIMENT0000000024585744": "arcade", "BATIMENT0000000024585757": "liberty", "BATIMENT0000000301499744": "west",
    "BATIMENT0000000301499753": "gabriel", "BATIMENT0000000301499765": "north", "BATIMENT0000000024585740": "low",
    "BATIMENT0000000301499766": "king",
}
ABBEY = {f"BATIMENT00000003014997{k}" for k in ("71", "50", "49", "52", "54", "67", "68", "69", "48")}
# Sheds, a cistern and what else has no roof to be seen; and the half moon of the ramparts, which is a part of them.
OTHERS = {f"BATIMENT00000003014997{k}" for k in ("60", "55", "51", "62", "73")}
_WALL = "CONSLINE0000000"
BRIDGE_LINE = "CONSLINE0000000337483212"
# Each way along the ramparts, with what lies outside on its right.
WALLS = {
    "south": ["024298893", "358217127", "024298898", "229691996", "024298897", "229691992", "024298891"],
    "east": ["024298890"], "gate": ["024298894"], "west": ["024298899"], "fore": ["-024298896"], "fanils": ["229692064"],
}


def region(x0, x1, y0, y1):
    x, y, top = SURFACE.window(x0, x1, y0, y1)
    return x, y, top, GROUND.window(x0, x1, y0, y1)[2]


def cells_of(poly):
    p = np.array(poly)
    x, y, top, ground = region(*(math.floor(p[:, 0].min() - 1), math.ceil(p[:, 0].max() + 1)),
                               *(math.floor(p[:, 1].min() - 1), math.ceil(p[:, 1].max() + 1)))
    return x, y, top, ground, roofs.within(poly, x, y)


def axes_of(poly):
    """The way the house lies, by its longest walls, and across it."""
    p = np.array(poly)
    side = np.roll(p, -1, 0) - p
    turn = np.angle((np.hypot(*side.T) * np.exp(4j * np.arctan2(side[:, 1], side[:, 0]))).sum()) / 4
    return turn, [(math.cos(turn), math.sin(turn)), (-math.sin(turn), math.cos(turn))]


def foot(poly):
    """The lowest ground round it."""
    around = [(x + dx, y + dy) for x, y in poly for dx, dy in ((1.5, 0), (-1.5, 0), (0, 1.5), (0, -1.5))]
    return float(GROUND.at(*np.array(around).T).min())


def chimneys(x, y, over):
    """Where something narrow stands over the roof."""
    found = []
    over = over.copy()
    while len(found) < 4 and over.max() > 0.8:
        k = over.argmax()
        near = np.hypot(x - x[k], y - y[k]) < 1.6
        high = near & (over > 0.5)
        if 2 <= high.sum() <= 16:
            found.append((float(x[high].mean()), float(y[high].mean()), float(np.percentile(over[high], 80))))
        over[near] = 0
    return found


def house(poly):
    poly = roofs.wound(poly)
    turn, axes = axes_of(poly)
    x, y, top, ground, inside = cells_of(poly)
    own = roofs.shrunk(inside)
    # (A court within the walls is no roof.)
    built = own & (top > ground + 2.2)
    own = built if built.sum() > 0.4 * own.sum() else own
    x, y, z = x[own], y[own], top[own]
    if len(z) < 12:
        return None
    parts, roof = [], np.full(len(z), np.nan)
    for part, planes in roofs.parted(poly, (x, y, z), axes, 4):
        if len(part) < 3 or abs(roofs.area(part)) < 2:
            continue
        there = roofs.within(part, x, y)
        roof[there] = roofs.height(planes, x[there], y[there])
        low, high = np.percentile(z[there], [3, 97]) if there.sum() > 5 else (z.min(), z.max())
        parts.append(dict(poly=part, planes=planes, low=float(low), high=float(high)))
    stacks = [(a, b, float(roofs.height([[0, 0, 0]], a, b)) + c, c) for a, b, c in
              chimneys(x, y, np.nan_to_num(z - roof, nan=0.0))]
    stacks = [(a, b, float(np.max(z[np.hypot(x - a, y - b) < 1.2], initial=0)), c) for a, b, _, c in stacks]
    return dict(foot=foot(poly), axis=float(turn), parts=parts, stacks=[s[:3] for s in stacks])


def trees(built, abbey):
    """Crowns: the highest place, then the next that lies outside those found; [x, y, ground, high, radius]."""
    x, y, top, ground = region(-180, 100, -108, 118)
    over = np.where(built(x, y), 0, top - ground)
    thin = np.pad(over, 2)
    for _ in range(2):
        # (A wall is high but thin.)
        thin[1:-1, 1:-1] = np.minimum.reduce(
            [thin[1:-1, 1:-1], thin[:-2, 1:-1], thin[2:, 1:-1], thin[1:-1, :-2], thin[1:-1, 2:]])
    # (What is higher than that is a wall, though not one that is known here; and on the steep side of the rock a tree's
    # top stands far over the ground under it.)
    most = np.where(abbey(x, y), 15, 27)
    left = np.where((thin[2:-2, 2:-2] > 1.2) & (over < most), over, 0)
    found = []
    while left.max() > 1.6 and len(found) < 1300:
        k = np.unravel_index(left.argmax(), left.shape)
        high = float(left[k])
        radius = min(0.9 + 0.32 * high, 4.2)
        found.append([float(x[k]), float(y[k]), float(ground[k]), high, radius])
        left[np.hypot(x - x[k], y - y[k]) < radius * 0.95] = 0
    return found


def near(path, x, y, metres):
    """Which places lie so near to a way."""
    close = np.zeros(np.shape(x), bool)
    for (ax, ay), (bx, by) in zip(path, path[1:]):
        dx, dy = bx - ax, by - ay
        t = np.clip(((x - ax) * dx + (y - ay) * dy) / max(dx * dx + dy * dy, 1e-9), 0, 1)
        close |= np.hypot(x - ax - dx * t, y - ay - dy * t) < metres
    return close


def wall(path):
    """Along the ramparts, every 2.5 m: [x, y, the walk on it, how thick it is, how far its parapet goes up, how
    far outside the map's line it ends, the ground there, 1 where trees hide it]."""
    places, found = [], []
    for (ax, ay), (bx, by) in zip(path, path[1:]):
        length = math.hypot(bx - ax, by - ay)
        nx, ny = (by - ay) / length, -(bx - ax) / length

        def off(of, *metres):
            m = np.array(metres)
            return of.at(x + nx * m, y + ny * m)

        for k in range(steps := max(1, round(length / 2.5))):
            x, y = ax + (bx - ax) * k / steps, ay + (by - ay) * k / steps
            walk = float(np.median(off(SURFACE, -1.5, -1, -0.5, 0)))
            inside = float(np.median(off(GROUND, -3, -2.5, -2)))
            # What is as high outside is a tree, and one sees nothing of the wall: it holds the ground inside. So is what
            # hangs far over the wall, if it hangs over what lies outside too; else the wall is as high as that.
            beside, under = off(SURFACE, 2, 2.5, 3), off(GROUND, 2, 2.5, 3)
            hidden = beside.min() > walk - 1.5 or (walk > inside + 12 and np.median(beside - under) > 6)
            walk = inside + 0.2 if hidden else walk
            across = off(SURFACE, *np.arange(-0.5, -3.1, -0.5))
            low = across < walk - 1
            thick = 2.8 if hidden or not low.any() else 0.7 + 0.5 * int(low.argmax())
            over = 1.0 if hidden else float(off(SURFACE, 0, 0.5, 1).max() - walk)
            stands = off(SURFACE, *np.arange(-0.75, 1.3, 0.25)) > walk - 1.2
            edge = 0.5 if hidden else -0.75 + 0.25 * (len(stands) if stands.all() else int(stands.argmin()))
            outside = float(off(GROUND, *np.arange(2, 5.1, 0.5)).min())
            places.append((x, y))
            found.append((walk, thick, over, edge, outside, float(hidden)))
    of = np.array(found)
    # (What leans on the wall here and there is no part of it.)
    even = np.array([np.median(of[max(0, k - 2):k + 3], 0) for k in range(len(of))])
    even[:, 4:] = of[:, 4:]
    return [[*place, *map(float, row)] for place, row in zip([*places, path[-1]], [*even, even[-1]])]


def lines(known):
    """The ways along the ramparts, by their names."""
    ways = {}
    for name, numbers in WALLS.items():
        way = []
        for number in numbers:
            part = known[_WALL + number.lstrip("-")]
            part = part[::-1] if number.startswith("-") else part
            way += part[1:] if way else part
        ways[name] = way
    return ways


def tower(poly):
    x, y, top, _, inside = cells_of(poly)
    own = roofs.shrunk(inside)
    return dict(poly=roofs.wound(poly), floor=float(np.median(top[own])), top=float(np.percentile(top[inside], 90)),
                foot=float(GROUND.at(*np.array(poly).T).min()))


def table(abbey):
    """`abbey`: what stands of it, for the map draws the bushes at its foot into it too."""
    outlines = {number: poly[:-1] for number, poly in features("houses.json").items()}
    known = features("lines.json")
    ways = lines(known)

    def built(x, y):
        found = np.zeros(np.shape(x), bool)
        for poly in [*(poly for number, poly in outlines.items() if number not in ABBEY), *abbey]:
            found |= roofs.within(poly, x, y)
            found |= near([*poly, poly[0]], x, y, 1.3)
        for number, way in known.items():
            if number != BRIDGE_LINE:
                found |= near(way, x, y, 1.2)
        for way in ways.values():
            found |= near(way, x, y, 3.4)
        return found

    def framed(x, y):
        return np.logical_or.reduce([roofs.within(outlines[number], x, y) for number in ABBEY])

    houses = [house(poly) for number, poly in outlines.items() if number not in {*TOWERS, *ABBEY, *OTHERS}]
    return dict(
        houses=[one for one in houses if one],
        trees=trees(built, framed),
        # The map's outline of the abbey, and what stands there.
        abbey=[outlines[number] for number in sorted(ABBEY)],
        standing=[list(poly) for poly in abbey],
        walls={name: wall(way) for name, way in ways.items()},
        towers={name: tower(outlines[number]) for number, name in TOWERS.items()},
        bridge=[list(place) for place in known[BRIDGE_LINE]],
    )
