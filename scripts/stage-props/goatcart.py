"""The wagon of the god of thunder, that two goats draw towards those who watch (./goats.ts makes these): a low open one
of oak and iron, in which two may stand side by side behind its front, one at the mark of the wagon and one beside them.
What moves as it goes is by itself: its `wheels`, the `pole` between the goats, and the `yoke` on their withers."""
import math
import random

from mathutils import Matrix, Vector

import kit
from kit import Part, ball, block, curve, lathe, rings, tube

# Half way between the two who stand in it, seen from the mark that it is at; how far behind that they stand.
MIDDLE = 0.48
FRONT = 0.24  # Its front board, before their knees.
BACK = 1.16
HALF = 1.06
# Where the wheels turn, how large they are, and how far out from its sides.
AXLE, ROUND, OUT = (0.74, 0.512), 0.512, 0.165
# src/props/modelled/plans.ts says the same: where the yoke lies, and where the pole is hung.
YOKE = (-1.165, 1.055)
POLE = (0.10, 0.30)
# Where the goats are to its left and right, and their straps from there: ./goats.ts ties them so high up.
GOAT, TIES = 0.46, (0.27, 0.47)
# Oak, no board like the next; and what is drawn on it, a little darker.
OAKS = [(0.50, 0.37, 0.26), (0.45, 0.33, 0.23), (0.53, 0.40, 0.29), (0.47, 0.34, 0.25)]
STUFFS = {f"oak-{i}": (rgb, 0.0) for i, rgb in enumerate(OAKS)}
STUFFS |= {f"line-{i}": (tuple(c * 0.74 for c in rgb), 0.0) for i, rgb in enumerate(OAKS)}
STUFFS |= {"beam": ((0.34, 0.23, 0.17), 0.0), "carved": ((0.28, 0.17, 0.15), 0.0)}


def bulge(a):
    """How far before its corners its front is, so far from its middle."""
    return FRONT - 0.075 * math.cos(math.pi * a / (2 * HALF))


def board(part, to, wide, high, thick, i, rng):
    """A board that stands on the middle of its foot and looks to -y, with a few lines along it."""
    at = Vector((0, 0, high / 2))
    part.add(*block((wide - 0.010, thick, high), at), f"oak-{i % 4}", to)
    lines = max(2, round(wide / 0.09))
    for k in range(lines):
        x = wide * ((k + 0.5) / lines - 0.5) + rng.uniform(-0.012, 0.012)
        long = high * rng.uniform(0.35, 0.8)
        z = rng.uniform(0.04, high - long - 0.04)
        r, bend = rng.uniform(0.0022, 0.0042), rng.uniform(-0.010, 0.010)
        n, y = 4, -thick / 2 - 0.0012
        places = []
        for j in range(n):
            t = j / (n - 1)
            own = r * math.sin(math.pi * (0.08 + 0.84 * t))
            places += [(x + bend * math.sin(math.pi * t) + s * own, y, z + long * t) for s in (-1, 1)]
        part.add(places, [(2 * j, 2 * j + 1, 2 * j + 3, 2 * j + 2) for j in range(n - 1)], f"line-{i % 4}", to)


def rail(line, wide, high, bevel=0.0):
    """A beam along a line that goes along the ground, or nearly: so wide, and so high about it. `bevel`: of its upper edges."""
    line = [Vector(p) for p in line]
    loops = []
    for i, at in enumerate(line):
        way = (line[min(i + 1, len(line) - 1)] - line[max(i - 1, 0)]).normalized()
        side = way.cross(Vector((0, 0, 1))).normalized()
        up = side.cross(way)
        w, h, b = wide / 2, high / 2, bevel
        flat = [(w, h - b), (w - b, h), (-w + b, h), (-w, h - b)] if b else [(w, h), (-w, h)]
        loops.append([at + a * side + c * up for a, c in reversed([(-w, -h), (w, -h), *flat])])
    return rings(loops)


def turned(profile, n, closed=True):
    """A ring about the line along x: `profile`, how far from that and how far along it, goes round against the clock.
    Not `closed`: nobody sees between the last and the first."""
    m = len(profile)
    places = [(x, r * math.cos(a), r * math.sin(a)) for a in (2 * math.pi * i / n for i in range(n)) for r, x in profile]
    faces = [(i * m + j, (i + 1) % n * m + j, (i + 1) % n * m + (j + 1) % m, i * m + (j + 1) % m) for i in range(n) for j in range(m if closed else m - 1)]
    return places, faces


def rivet(part, to, r=0.013):
    """Of brass, on what looks up."""
    part.add(*lathe([(r, 0), (r * 0.62, r * 0.7)], 6, False), "brass", to)


def wheel(part, x, s):
    """`s`: to which side it looks. Its felloes in an iron tyre, ten turned spokes, and a nave with rings and a cap."""
    y, z = AXLE
    to = Matrix.Translation((x, y, z)) @ Matrix.Diagonal((s, 1, 1, 1))
    r = ROUND
    part.add(*turned([(r - 0.024, -0.040), (r, -0.034), (r, 0.034), (r - 0.024, 0.040)], 24, False), "iron", to)
    part.add(*turned([(r - 0.022, 0.036), (r - 0.105, 0.036), (r - 0.105, -0.036), (r - 0.022, -0.036)], 24, False), "oak-0", to)
    for i in range(5):
        # Where one of the five felloes meets the next there is a plate on both.
        a = 2 * math.pi * i / 5 + math.pi / 10
        part.add(*block((0.082, 0.072, 0.060), (0, 0, r - 0.062)), "iron", to @ Matrix.Rotation(a, 4, "X"))
        rivet(part, to @ Matrix.Rotation(a, 4, "X") @ Matrix.Translation((0.041, 0, r - 0.062)) @ Matrix.Rotation(math.pi / 2, 4, "Y"))
    for i in range(10):
        a = 2 * math.pi * i / 10
        rows = [(0.036, 0.08), (0.027, 0.15), (0.033, 0.21), (0.025, 0.35), (0.031, r - 0.10)]
        part.add(*lathe(rows, 5, False, False), f"oak-{1 + i % 2}", to @ Matrix.Rotation(a, 4, "X"))
    flat = Matrix.Rotation(math.pi / 2, 4, "Y")
    part.add(*lathe([(0.066, -0.105), (0.080, -0.085), (0.094, -0.04), (0.094, 0.04), (0.074, 0.070), (0.064, 0.082)], 10), "beam", to @ flat)
    for a in (-0.062, 0.052):
        part.add(*turned([(0.080, a - 0.013), (0.096, a - 0.013), (0.096, a + 0.013), (0.080, a + 0.013)], 10, False), "brass", to)
    part.add(*lathe([(0.046, 0.080), (0.040, 0.090), (0.016, 0.096)], 10), "gold", to @ flat)


def skull(rows, n=10):
    """Loops along -y: rows of (how far on, half as wide, top, bottom)."""
    loops = []
    for on, wide, top, low in rows:
        loop = []
        for k in range(n):
            a = 2 * math.pi * (k + 0.5) / n
            c, s = (math.copysign(abs(f(a)) ** 0.8, f(a)) for f in (math.cos, math.sin))
            loop.append((wide * c, -on, (top + low) / 2 + (top - low) / 2 * s))
        loops.append(loop)
    return rings(loops)


def dragon(part, x, s):
    """It rises from the corner of the wagon, looks on with its mouth open, and has a mane that rolls in."""
    neck = curve([(x, FRONT + 0.03, 0.70), (x + s * 0.005, FRONT - 0.035, 0.93), (x + s * 0.02, FRONT - 0.055, 1.12), (x + s * 0.03, FRONT - 0.125, 1.275), (x + s * 0.03, FRONT - 0.235, 1.325)], 3)
    radii = curve([0.088, 0.080, 0.066, 0.062, 0.070], 3)
    part.add(*tube(neck, radii, 9), "carved")
    for i in (3, 5, 7):
        way = (neck[i + 1] - neck[i - 1]).normalized()
        ring = [neck[i] + (radii[i] + 0.002) * (math.cos(a) * Vector((1, 0, 0)) + math.sin(a) * way.cross(Vector((1, 0, 0)))) for a in (2 * math.pi * k / 10 for k in range(9))]
        part.add(*tube(ring, 0.0115, 3, True), "brass")
    head = Matrix.Translation(neck[-1]) @ Matrix.Rotation(math.radians(9), 4, "X")
    part.add(*skull([(-0.05, 0.058, 0.058, -0.052), (0.02, 0.076, 0.082, -0.030), (0.08, 0.072, 0.070, -0.018), (0.15, 0.048, 0.040, -0.016), (0.21, 0.040, 0.034, -0.018), (0.250, 0.044, 0.046, -0.020), (0.280, 0.026, 0.030, -0.010)]), "carved", head)
    jaw = head @ Matrix.Translation((0, 0.0, -0.030)) @ Matrix.Rotation(math.radians(20), 4, "X")
    part.add(*skull([(-0.03, 0.054, 0.016, -0.036), (0.06, 0.050, 0.004, -0.038), (0.15, 0.034, 0.002, -0.028), (0.215, 0.026, 0.010, -0.022), (0.235, 0.012, 0.006, -0.012)]), "carved", jaw)
    part.add(*tube([(0, -0.05, 0.010), (0, -0.14, 0.022), (0, -0.21, 0.040), (0, -0.255, 0.030)], [0.016, 0.015, 0.012, 0.003], 5), "ribbon", jaw)
    for t in (-1, 1):
        for on, wide in ((0.115, 0.053), (0.155, 0.041), (0.195, 0.036), (0.245, 0.034)):
            part.add(*lathe([(0.0095, 0), (0.001, -0.034)][::-1], 3, False, False), "bone", head @ Matrix.Translation((t * wide, -on, -0.010)))
        for on, wide in ((0.10, 0.040), (0.15, 0.030), (0.205, 0.022)):
            part.add(*lathe([(0.0085, 0), (0.001, 0.030)], 3, False, False), "bone", jaw @ Matrix.Translation((t * wide, -on, 0.0)))
        part.add(*ball(0.021, (t * 0.063, -0.072, 0.040), (0.7, 1, 1), 7, 4), "gold", head)
        part.add(*ball(0.010, (t * 0.077, -0.077, 0.040), (0.5, 0.7, 1.2), 5, 3), "ink", head)
        part.add(*tube([(t * 0.058, -0.125, 0.052), (t * 0.074, -0.075, 0.074), (t * 0.066, -0.015, 0.070)], [0.006, 0.013, 0.006], 5), "beam", head)
        part.add(*ball(0.014, (t * 0.028, -0.262, 0.040), (1, 1.1, 0.8), 5, 3), "beam", head)
        horn = curve([(t * 0.050, 0.01, 0.055), (t * 0.082, 0.085, 0.105), (t * 0.090, 0.165, 0.085), (t * 0.085, 0.175, 0.030), (t * 0.080, 0.135, 0.022)], 2)
        part.add(*tube(horn, curve([0.024, 0.023, 0.018, 0.013, 0.005], 2), 6), "brass", head)
    # The crest behind its neck.
    for i in range(3, 12):
        back = (neck[min(i + 1, 12)] - neck[i - 1]).normalized().cross(Vector((1, 0, 0))).normalized()
        back = back if back.y > 0 else -back
        way = (neck[min(i + 1, 12)] - neck[i - 1]).normalized()
        foot = neck[i] + back * (radii[i] - 0.012)
        tall = 0.055 * math.sin(math.pi * (i - 1.5) / 11.5)
        places = [foot + Vector((t * 0.012, 0, 0)) + way * w for w in (-0.036, 0.030) for t in (-1, 1)] + [foot + back * (tall + 0.012) - way * 0.020]
        part.add(places, [(0, 2, 4), (3, 1, 4), (1, 0, 4), (2, 3, 4)], "ribbon")


def woven(part, x):
    """Two cords that go over and under each other along its front."""
    waves, steps = 8, 4
    many = waves * steps
    for s in (-1, 1):
        line = []
        for i in range(many + 1):
            t = i / many
            a = (HALF - 0.075) * (2 * t - 1)
            turn = math.pi * waves * t
            line.append((x + a, bulge(a) - 0.066 - 0.007 * s * math.cos(2 * turn / 2 + (0 if s > 0 else math.pi)), 0.800 + s * 0.034 * math.sin(turn) + 0.075 * math.cos(math.pi * a / (2 * HALF))))
        part.add(*tube(line, 0.0125, 3), "brass")


def yoked(yoke, x):
    """A beam that is bent over the neck of each, with its ends rolled up."""
    y, z = YOKE
    half = curve([(0, 0.030), (0.16, 0.034), (0.31, 0.052), (GOAT, 0.092), (0.60, 0.052), (0.69, 0.040), (0.755, 0.070), (0.765, 0.118), (0.728, 0.132)], 3)
    side = [Vector((x + a.x, y, z - 0.055 + a.y)) for a in (Vector((p[0], p[1])) for p in half)]
    line = [Vector((2 * x - p.x, p.y, p.z)) for p in reversed(side[1:])] + side
    r = curve([0.047, 0.043, 0.038, 0.036, 0.038, 0.038, 0.030, 0.022, 0.010], 3)
    yoke.add(*tube(line, r[:0:-1] + r, 7), "beam")
    flat = Matrix.Rotation(math.pi / 2, 4, "Y")
    for s in (-1, 1):
        for a, up, wide in ((0.115, 0.032, 0.050), (0.29, 0.049, 0.045), (0.63, 0.047, 0.045)):
            yoke.add(*lathe([(wide, -0.014), (wide, 0.014)], 10), "brass", Matrix.Translation((x + s * a, y, z - 0.055 + up)) @ flat)
        # What it is tied to their collars with.
        for t in (-1, 1):
            at = Vector((x + s * GOAT + t * 0.062, y, z))
            ring = [at + Vector((0, 0.047 * math.cos(b), 0.055 * math.sin(b) - 0.004)) for b in (2 * math.pi * k / 10 for k in range(8))]
            yoke.add(*tube(ring, 0.012, 3, True), "ribbon")
    # The ring that the pole goes through.
    ring = [Vector((x + 0.062 * math.cos(b), y, z - 0.055 + 0.074 * math.sin(b) - 0.018)) for b in (2 * math.pi * k / 12 for k in range(10))]
    yoke.add(*tube(ring, 0.014, 5, True), "iron")


def rounded(made):
    """What is thin, a cord or a tooth or a rivet, is round however few sides it has: that takes less room in a file."""
    mesh = made.data
    thin = []
    for face in mesh.polygons:
        at = [mesh.vertices[v].co for v in face.vertices]
        thin.append(face.area / max((a - b).length for a, b in zip(at, at[1:] + at[:1])) < 0.021)
    beside = {}
    for face in mesh.polygons:
        for key in face.edge_keys:
            beside.setdefault(key, []).append(thin[face.index])
    for edge in mesh.edges:
        if all(beside[edge.key]):
            edge.use_edge_sharp = False
    return made


def built():
    kit.fresh()
    kit.STUFFS.update(STUFFS)
    rng = random.Random(3)
    still, wheels, pole, yoke = (Part(name) for name in ("still", "wheels", "pole", "yoke"))
    x = MIDDLE
    # It has no floor, for whoever is in it stands on the ground: its boards go down to there, and hide that.
    many = 9
    wide = 2 * HALF / many
    for i in range(many):
        a = -HALF + (i + 0.5) * wide
        turn = math.atan2(bulge(a + 0.02) - bulge(a - 0.02), 0.04)
        top = 0.86 + 0.075 * math.cos(math.pi * a / (2 * HALF))
        board(still, Matrix.Translation((x + a, bulge(a), 0.045)) @ Matrix.Rotation(turn, 4, "Z"), wide + 0.004, top - 0.045, 0.070, i * 3 + i // 4, rng)
    along = [-HALF + 2 * HALF * i / 10 for i in range(11)]
    arch = lambda a: 0.075 * math.cos(math.pi * a / (2 * HALF))
    still.add(*rail([(x + a, bulge(a), 0.885 + arch(a)) for a in along], 0.120, 0.060, 0.014), "beam")
    still.add(*rail([(x + a, bulge(a) - 0.020, 0.800 + arch(a)) for a in along], 0.092, 0.110), "carved")
    still.add(*rail([(x + a, bulge(a), 0.085) for a in along], 0.125, 0.095), "beam")
    still.add(*tube([(x + a, bulge(a) - 0.066, 0.862 + arch(a)) for a in along], 0.009, 3), "brass")
    still.add(*tube([(x + a, bulge(a) - 0.066, 0.738 + arch(a)) for a in along], 0.009, 3), "brass")
    woven(still, x)
    for z in (0.235, 0.655):
        still.add(*rail([(x + a, bulge(a), z + 0.3 * arch(a) * (z > 0.5)) for a in along], 0.086, 0.040), "iron")
        for i in range(many):
            a = -HALF + (i + 0.5) * wide
            rivet(still, Matrix.Translation((x + a, bulge(a) - 0.043, z + 0.3 * arch(a) * (z > 0.5))) @ Matrix.Rotation(math.pi / 2, 4, "X"))
    # The rings that the goats pull at.
    for s in (-1, 1):
        for t in (-1, 1):
            a = s * GOAT + t * TIES[0]
            at = Vector((x + a, bulge(a) - 0.052, TIES[1]))
            still.add(*block((0.075, 0.020, 0.085), (at.x, bulge(a) - 0.042, at.z)), "iron")
            still.add(*tube([at + Vector((0.026 * math.cos(b), -0.012, 0.026 * math.sin(b))) for b in (2 * math.pi * k / 10 for k in range(8))], 0.0095, 3, True), "brass")
    for s in (-1, 1):
        # Its sides fall away to the back: three boards along, one over the other, behind posts.
        edge = x + s * HALF
        deep = BACK - FRONT
        lie = Matrix.Translation((edge, BACK, 0)) @ Matrix.Rotation(s * math.pi / 2, 4, "Z")
        for i in range(3):
            # (Each lies on its side: its foot is at its front or at its back.)
            to = lie @ Matrix.Translation((0, 0, 0.150 + i * 0.205)) @ Matrix.Rotation(-s * math.pi / 2, 4, "Y")
            board(still, to, 0.208, deep, 0.060, i + s + 1, rng)
        fall = lambda y: 0.735 + 0.150 * max(0, (BACK - y) / deep) ** 1.6
        steps = [FRONT + deep * i / 5 for i in range(6)]
        still.add(*rail([(edge, y, fall(y)) for y in steps], 0.100, 0.060, 0.012), "beam")
        still.add(*rail([(edge, FRONT, 0.080), (edge, BACK, 0.080)], 0.095, 0.080), "beam")
        for y in (0.50, 0.98):
            still.add(*block((0.088, 0.050, fall(y) - 0.10), (edge, y, 0.08 + (fall(y) - 0.10) / 2)), "iron")
            for z in (0.26, 0.62):
                rivet(still, Matrix.Translation((edge + s * 0.044, y, z)) @ Matrix.Rotation(s * math.pi / 2, 4, "Y"))
        still.add(*block((0.110, 0.085, 0.760), (edge, BACK - 0.010, 0.400), 0.012), "beam")
        still.add(*ball(0.046, (edge, BACK - 0.010, 0.815), (1, 1, 1), 8, 5), "brass")
        dragon(still, edge, s)
        wheel(wheels, x + s * (HALF + OUT), s)
        still.add(*block((OUT, 0.120, 0.105), (edge + s * OUT / 2, *AXLE), 0.010), "beam")
        still.add(*rail([(edge + s * 0.052, AXLE[0] - 0.10, 0.60), (edge + s * 0.052, AXLE[0] + 0.10, 0.60)], 0.030, 0.045), "iron")
    # A low board behind their heels, with a bar on it.
    for i in range(6):
        a = -HALF + (i + 0.5) * 2 * HALF / 6
        board(still, Matrix.Translation((x + a, BACK - 0.03, 0.045)) @ Matrix.Rotation(math.pi, 4, "Z"), 2 * HALF / 6 + 0.004, 0.330, 0.052, i * 3 + 1, rng)
    still.add(*rail([(x - HALF, BACK - 0.03, 0.395), (x + HALF, BACK - 0.03, 0.395)], 0.085, 0.050, 0.010), "beam")
    still.add(*rail([(x - HALF, BACK - 0.03, 0.080), (x + HALF, BACK - 0.03, 0.080)], 0.080, 0.080), "beam")
    # What it is pulled by, between the two.
    line = curve([(x, *POLE), (x, -0.42, 0.52), (x, -0.86, 0.87), (x, YOKE[0], 0.99), (x, YOKE[0] - 0.13, 1.045)], 3)
    pole.add(*tube(line, curve([0.056, 0.050, 0.043, 0.038, 0.030], 3), 7), "beam")
    pole.add(*ball(0.044, line[-1], (1, 1.15, 1), 8, 5), "brass")
    for i in (4, 7):
        way = (line[i + 1] - line[i - 1]).to_track_quat("Z", "Y").to_matrix().to_4x4()
        pole.add(*lathe([(0.053, -0.016), (0.053, 0.016)], 10), "brass", Matrix.Translation(line[i]) @ way)
    still.add(*block((0.170, 0.10, 0.150), (x, bulge(0) - 0.055, POLE[1] - 0.09)), "iron")
    yoked(yoke, x)
    objects = [rounded(it.built(42)) for it in (still, wheels, pole, yoke)]
    kit.opened(objects, far=0.26, least=0.58, steps=6)
    kit.mixed(objects)
    kit.told("goatcart", objects, "goatcart")
